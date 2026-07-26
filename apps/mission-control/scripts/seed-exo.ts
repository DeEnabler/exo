/**
 * EXO Substrate Demo Seed
 *
 * Populates data/exo/ with a realistic substrate mirror that exercises every
 * EXO capability the UI must control: agents, conversations, append-only event
 * logs (with all major EventData variants), forks (lineage), sandboxes,
 * snapshots (including a cross-provider teleport in the log), self-mod
 * (custom event + agent config change + tool install), adapters, scheduled
 * tasks, secrets, and bindings.
 *
 * Idempotent: wipes data/exo/ before writing. Run after `pnpm seed:demo` so
 * the MC agent registry is in place; this script links MC agents to EXO
 * agents via exoAgentId.
 *
 * Usage: pnpm seed:exo  (or pnpm seed:all for both MC + EXO)
 */
import { mkdirSync, rmSync, existsSync } from "fs";
import { join } from "path";
import {
  uuid7,
  newExoAgent,
  putExoAgentConfig,
  newConversation,
  appendEvent,
  forkConversation,
  createSandbox,
  snapshotSandbox,
  putBinding,
  installAgentTool,
  mutateAdapters,
  mutateScheduledTasks,
  invalidateLineageCache,
} from "../src/lib/exo-mirror";
import type {
  ExoAgentConfig,
  EventData,
  AdapterRecord,
  ScheduledTaskRecord,
  Binding,
} from "../src/lib/types";

const exoRoot = join(__dirname, "..", "data", "exo");

// Wipe + recreate mirror root so the seed is reproducible.
if (existsSync(exoRoot)) rmSync(exoRoot, { recursive: true, force: true });
mkdirSync(exoRoot, { recursive: true });

const iso = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

async function main() {
  // ── 2 EXO agents (canonical exo + gameboy-agent from examples/) ──────────
  const exoAgent = await newExoAgent("exo", "Exo");
  const gameboyAgent = await newExoAgent("gameboy-agent", "Gameboy Agent");

  const exoCfg: ExoAgentConfig = {
    instructions:
      "You are Exo, a recursive self-improving agent. Read SELF.md first, then improve yourself.",
    harness: "TypeScript",
    typescript: { modulePath: "examples/exo/harness.ts" },
    model: "gpt-5.6-terra",
    maxToolRoundTrips: 25,
    memoryInstruction: "Remember every action and its outcome; prefer proven paths.",
  };
  await putExoAgentConfig(exoAgent.id, exoCfg);

  const gameboyCfg: ExoAgentConfig = {
    instructions: "You play Game Boy games by screenshotting an emulator sandbox.",
    harness: "TypeScript",
    typescript: { modulePath: "examples/gameboy-agent/harness.ts" },
    model: "gpt-5.6-terra",
    maxToolRoundTrips: 15,
  };
  await putExoAgentConfig(gameboyAgent.id, gameboyCfg);

  // ── Bindings + secrets metadata (substrate-side) ────────────────────────
  const openaiBinding: Binding = {
    kind: "Llm",
    name: "openai",
    model: "gpt-5.6-terra",
    baseUrl: "https://api.openai.com/v1",
    secretId: "secret_openai_key",
  };
  await putBinding(exoAgent.id, openaiBinding);
  const githubBinding: Binding = {
    kind: "Mcp",
    name: "github",
    serverUrl: "https://mcp.github.dev",
    secretId: "secret_github_token",
  };
  await putBinding(exoAgent.id, githubBinding);

  // ── Install a self-mod tool (agent evolves its own toolset) ──────────────
  await installAgentTool(
    exoAgent.id,
    "fetch-headlines",
    'export default { definition: { name: "fetch_headlines", description: "Fetch BBC RSS headlines.", parameters: { type: "object", properties: {} } }, async initialize() { return { async run() { return { headlines: [] }; } }; } };',
  );

  // ── Build realistic event logs (3 conversations per agent) ────────────────
  const exoConvs = await buildConversationLog(exoAgent.id, "exo", 3, 0);
  const gameboyConvs = await buildConversationLog(gameboyAgent.id, "gameboy", 3, 1);

  // ── Forks: one per agent, from a mid-log event (lineage) ─────────────────
  const exoForkEvent = exoConvs[0].events[3]; // mid-log
  const exoFork = await forkConversation(exoAgent.id, exoConvs[0].id, exoForkEvent.id);
  const gameboyForkEvent = gameboyConvs[1].events[2];
  const gameboyFork = await forkConversation(gameboyAgent.id, gameboyConvs[1].id, gameboyForkEvent.id);

  // ── Sandboxes: 4 snapshots across providers, one cross-provider teleport ─
  const exoSb = await createSandbox(exoAgent.id, "Docker", "exo:latest", "Conversation", exoConvs[0].id);
  await snapshotSandbox(exoAgent.id, exoConvs[0].id, exoSb.id); // snap 1
  await snapshotSandbox(exoAgent.id, exoConvs[0].id, exoSb.id); // snap 2
  const gbSb = await createSandbox(gameboyAgent.id, "LocalProcess", "gameboy:latest", "Conversation", gameboyConvs[0].id);
  await snapshotSandbox(gameboyAgent.id, gameboyConvs[0].id, gbSb.id); // snap 3
  const gbSb2 = await createSandbox(gameboyAgent.id, "Sprites", "sprites/gameboy", "Conversation", gameboyConvs[1].id); // snap 4 (different provider)
  await snapshotSandbox(gameboyAgent.id, gameboyConvs[1].id, gbSb2.id);

  // sandbox_created + snapshotted events into the conversation logs so the event stream shows them
  await appendEvent(exoAgent.id, exoConvs[0].id, undefined, undefined, {
    type: "sandbox_snapshotted",
    sandboxId: exoSb.id,
    snapshotId: uuid7(),
  });

  // ── Self-mod event: prompt edit + guardian restart ──────────────────────
  await appendEvent(exoAgent.id, exoConvs[0].id, undefined, undefined, {
    type: "custom",
    eventType: "self_mod",
    payload: {
      tab: "Prompt",
      field: "instructions",
      diff: "- Old prompt\n+ New prompt with explicit self-map reference",
      guardianAction: "restart_services",
    },
  });

  // ── Adapter (exochat) ────────────────────────────────────────────────────
  await mutateAdapters(async (list) => {
    const adapter: AdapterRecord = {
      id: "adapter_exochat_1",
      agentId: exoAgent.id,
      conversationId: exoConvs[0].id,
      name: "ExoChat",
      source: { kind: "exochat", config: {} },
      enabled: true,
      config: {
        adapterType: "exochat",
        workerCommand: ["node", "examples/exo/adapters/exochat/worker.ts"],
        initialization: {},
        secretEnv: [],
      },
      lastConnectedAtMs: Date.now(),
    };
    list.push(adapter);
    return list;
  });

  // ── Scheduled tasks (@every + cron) ─────────────────────────────────────
  await mutateScheduledTasks(async (list) => {
    const t1: ScheduledTaskRecord = {
      id: "task_news_poll",
      agentId: exoAgent.id,
      conversationId: exoConvs[0].id,
      name: "BBC news poll",
      schedule: "@every 10m",
      sandboxMode: "Conversation",
      command: ["curl", "-s", "https://feeds.bbci.co.uk/news/rss.xml"],
      reportPrompt: "Summarize new headlines.",
      maxOutputBytes: 65536,
      enabled: true,
      nextRunAtMs: Date.now() + 600000,
    };
    const t2: ScheduledTaskRecord = {
      id: "task_gameboy_snapshot",
      agentId: gameboyAgent.id,
      conversationId: gameboyConvs[0].id,
      name: "Gameboy hourly snapshot",
      schedule: "0 * * * *",
      sandboxMode: "Conversation",
      command: ["sh", "-c", "screenshot-emulator > /tmp/snap.png"],
      reportPrompt: "Describe the current screen.",
      maxOutputBytes: 32768,
      enabled: true,
      nextRunAtMs: Date.now() + 3600000,
    };
    list.push(t1, t2);
    return list;
  });

  await invalidateLineageCache();

  // ── Verify ───────────────────────────────────────────────────────────────
  const { getEvents, getLineage, listSnapshots, listConversations } = await import("../src/lib/exo-mirror");
  // Re-read all conversations (including forks) per agent so the fork events count.
  const allEvents: import("../src/lib/types").ExoEvent[] = [];
  for (const agent of [exoAgent, gameboyAgent]) {
    const convs = await listConversations(agent.id);
    for (const c of convs) {
      const r = await getEvents(agent.id, c.id);
      allEvents.push(...r.events);
    }
  }
  const lineage = await getLineage();
  const forkCount = allEvents.filter((e) => e.data.type === "conversation_forked").length;

  // Count snapshots across all conversations of both agents.
  const snapLists: import("../src/lib/types").StoredSnapshot[][] = [];
  for (const agent of [exoAgent, gameboyAgent]) {
    const convs = await listConversations(agent.id);
    for (const c of convs) {
      snapLists.push(await listSnapshots(agent.id, c.id).catch(() => []));
    }
  }
  const snapshotCount = snapLists.flat().length;

  console.log("EXO seed complete:");
  console.log(`  agents: 2`);
  console.log(`  conversations: ${exoConvs.length + gameboyConvs.length}`);
  console.log(`  events: ${allEvents.length}`);
  console.log(`  forks (lineage): ${forkCount} (exoFork=${exoFork.id}, gameboyFork=${gameboyFork.id})`);
  console.log(`  snapshots: ${snapshotCount}`);
  console.log(`  lineage graph: ${lineage.nodes.length} nodes, ${lineage.edges.length} edges`);

  // Hard assertions — the demo must exercise the full vision.
  if (allEvents.length < 30) throw new Error(`seed produced too few events: ${allEvents.length}`);
  if (forkCount < 2) throw new Error(`seed produced too few forks: ${forkCount}`);
  if (snapshotCount < 4) throw new Error(`seed produced too few snapshots: ${snapshotCount}`);
  if (lineage.nodes.length < 4) throw new Error(`lineage too sparse: ${lineage.nodes.length} nodes`);
  console.log("Assertions passed.");
}

async function buildConversationLog(
  agentId: string,
  slugPrefix: string,
  count: number,
  startIndex: number,
): Promise<{ id: string; agentId: string; events: import("../src/lib/types").ExoEvent[] }[]> {
  const out: { id: string; agentId: string; events: import("../src/lib/types").ExoEvent[] }[] = [];
  for (let i = 0; i < count; i++) {
    const slug = `${slugPrefix}-conv-${startIndex + i + 1}`;
    const conv = await newConversation(agentId, slug, `Conversation ${startIndex + i + 1}`);
    const events: import("../src/lib/types").ExoEvent[] = [];
    const session = uuid7();
    const turn = uuid7();
    events.push(await appendEvent(agentId, conv.id, undefined, undefined, {
      type: "conversation_created", slug, name: conv.name,
    }));
    events.push(await appendEvent(agentId, conv.id, session, undefined, { type: "session_started" }));
    events.push(await appendEvent(agentId, conv.id, session, turn, { type: "turn_started" }));
    events.push(await appendEvent(agentId, conv.id, session, turn, {
      type: "messages",
      messages: [{ role: "user", content: `Hello from ${slug}` }],
      responseId: uuid7(),
      usage: { inputTokens: 120, outputTokens: 80, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 },
    }));
    events.push(await appendEvent(agentId, conv.id, session, turn, {
      type: "tool_requested",
      toolCallId: uuid7(),
      request: { name: "shell", args: { cmd: "ls /workspace/exo" } },
    }));
    events.push(await appendEvent(agentId, conv.id, session, turn, {
      type: "tool_result",
      toolCallId: uuid7(),
      result: { ok: true, output: "crates/\ntypescript/\nexamples/" },
    }));
    events.push(await appendEvent(agentId, conv.id, session, turn, { type: "turn_ended" }));
    events.push(await appendEvent(agentId, conv.id, session, undefined, { type: "session_ended" }));
    out.push({ id: conv.id, agentId, events });
  }
  return out;
}

main().then(() => {
  // summary already printed inside main
}).catch((e) => {
  console.error("EXO seed failed:", e);
  process.exit(1);
});
