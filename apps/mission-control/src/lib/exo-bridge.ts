// EXO bridge — the control plane talks to a real exoharness process if available,
// else operates on the local mirror. Transparent to callers.
//
// When EXO_HTTP_URL is set, every method forwards to POST /request on the exoharness
// HTTP transport (see crates/exoharness/src/http/server.rs + docs/exoharness-http.md).
// The Request/Response wire schema is in crates/exoharness/src/protocol.rs.
//
// When unset, methods fall back to the local mirror in exo-mirror.ts (demo mode).

import {
  listExoAgents,
  getExoAgent,
  newExoAgent,
  getExoAgentConfig,
  putExoAgentConfig,
  listConversations,
  newConversation,
  getEvents as mirrorGetEvents,
  getEvent as mirrorGetEvent,
  appendEvent,
  forkConversation as mirrorFork,
  listSandboxes,
  createSandbox,
  snapshotSandbox,
  listSnapshots,
  listAdapters,
  mutateAdapters,
  listScheduledTasks,
  mutateScheduledTasks,
  listSecrets,
  listBindings,
  putBinding,
  getLineage,
  installAgentTool,
  uninstallAgentTool,
  listAgentTools,
} from "./exo-mirror";
import type {
  Uuid7,
  ExoAgentRecord,
  ExoAgentConfig,
  ConversationRecord,
  ExoEvent,
  EventData,
  StoredSandbox,
  StoredSnapshot,
  AdapterRecord,
  ScheduledTaskRecord,
  SecretMetadata,
  Binding,
  LineageGraph,
  EventQuery,
  GetEventsResult,
  SandboxProvider,
  SandboxScope,
} from "./types";

const EXO_HTTP = process.env.EXO_HTTP_URL || "";

export function isLiveExo(): boolean {
  return !!EXO_HTTP;
}

// ─── HTTP transport (mirrors crates/exoharness/src/http/server.rs) ────────────

interface ClientMessage {
  id: string;
  request: unknown;
}
interface ServerMessage {
  id: string;
  ok: boolean;
  response?: unknown;
  error?: string;
}

async function exoCall<T>(request: unknown): Promise<T> {
  if (!EXO_HTTP) throw new Error("EXO_HTTP_URL not set — running in mirror-only mode");
  const res = await fetch(`${EXO_HTTP}/request`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: cryptoRandomId(), request } as ClientMessage),
  });
  if (!res.ok) throw new Error(`exo HTTP ${res.status}: ${await res.text()}`);
  const msg = (await res.json()) as ServerMessage;
  if (!msg.ok) throw new Error(msg.error ?? "exo request failed");
  return msg.response as T;
}

function cryptoRandomId(): string {
  return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
}

// ─── Bridge surface — one method per Request variant in protocol.rs ──────────
// Each method dispatches to HTTP when live, else to the mirror.

export const exoBridge = {
  isLive: isLiveExo,

  // ─── Agents (protocol.rs: ListAgents, NewAgent, GetAgent) ──────────────────
  async listAgents(): Promise<ExoAgentRecord[]> {
    if (isLiveExo()) return exoCall({ kind: "list_agents" });
    return listExoAgents();
  },

  async getAgent(id: Uuid7): Promise<ExoAgentRecord | null> {
    if (isLiveExo()) return exoCall({ kind: "get_agent", agent_id: id });
    return getExoAgent(id);
  },

  async newAgent(slug: string, name: string): Promise<ExoAgentRecord> {
    if (isLiveExo()) return exoCall({ kind: "new_agent", request: { slug, name } });
    return newExoAgent(slug, name);
  },

  // ─── Agent config (self-mod target — put_config) ───────────────────────────
  async getAgentConfig(agentId: Uuid7): Promise<ExoAgentConfig | null> {
    if (isLiveExo()) return exoCall({ kind: "get_agent_config", agent_id: agentId });
    return getExoAgentConfig(agentId);
  },

  async putAgentConfig(agentId: Uuid7, cfg: ExoAgentConfig): Promise<void> {
    if (isLiveExo()) {
      await exoCall({ kind: "put_agent_config", agent_id: agentId, config: cfg });
      return;
    }
    await putExoAgentConfig(agentId, cfg);
    // Mirror: log a self_mod custom event on the agent's first conversation (if any)
    const convs = await listConversations(agentId);
    if (convs[0]) {
      await appendEvent(agentId, convs[0].id, undefined, undefined, {
        type: "custom",
        eventType: "self_mod",
        payload: { tab: "executor_config", diff: cfg },
      });
    }
  },

  // ─── Conversations ─────────────────────────────────────────────────────────
  async listConversations(agentId: Uuid7): Promise<ConversationRecord[]> {
    if (isLiveExo()) return exoCall({ kind: "list_conversations", agent_id: agentId });
    return listConversations(agentId);
  },

  async newConversation(agentId: Uuid7, slug: string, name: string): Promise<ConversationRecord> {
    if (isLiveExo()) return exoCall({ kind: "new_conversation", agent_id: agentId, request: { slug, name } });
    return newConversation(agentId, slug, name);
  },

  // ─── Events (append-only log) ──────────────────────────────────────────────
  async getEvents(agentId: Uuid7, conversationId: Uuid7, query?: EventQuery): Promise<GetEventsResult> {
    if (isLiveExo()) return exoCall({ kind: "get_events", conversation_id: conversationId, query: query ?? null });
    return mirrorGetEvents(agentId, conversationId, query ?? {});
  },

  async getEvent(agentId: Uuid7, conversationId: Uuid7, eventId: Uuid7): Promise<ExoEvent | null> {
    if (isLiveExo()) return exoCall({ kind: "get_event", conversation_id: conversationId, event_id: eventId });
    return mirrorGetEvent(agentId, conversationId, eventId);
  },

  async appendEvent(
    agentId: Uuid7,
    conversationId: Uuid7,
    data: EventData,
    sessionId?: Uuid7,
    turnId?: Uuid7,
  ): Promise<ExoEvent> {
    if (isLiveExo()) {
      return exoCall({
        kind: "add_events",
        conversation_id: conversationId,
        session_id: sessionId ?? null,
        turn_id: turnId ?? null,
        data: [data],
      });
    }
    return appendEvent(agentId, conversationId, sessionId, turnId, data);
  },

  // ─── Fork (time-travel / rewind) ───────────────────────────────────────────
  async forkConversation(
    agentId: Uuid7,
    conversationId: Uuid7,
    upToInclusive?: Uuid7 | null,
  ): Promise<ConversationRecord> {
    if (isLiveExo()) {
      return exoCall({
        kind: "fork",
        conversation_id: conversationId,
        request: { up_to_inclusive: upToInclusive ?? null },
      });
    }
    return mirrorFork(agentId, conversationId, upToInclusive ?? null);
  },

  // ─── Sandboxes + snapshots ─────────────────────────────────────────────────
  async listSandboxes(agentId: Uuid7): Promise<StoredSandbox[]> {
    if (isLiveExo()) return exoCall({ kind: "list_sandboxes", agent_id: agentId });
    return listSandboxes(agentId);
  },

  async createSandbox(
    agentId: Uuid7,
    provider: SandboxProvider,
    image: string,
    scope: SandboxScope,
    ownerId: Uuid7,
  ): Promise<StoredSandbox> {
    if (isLiveExo()) {
      return exoCall({
        kind: "create_sandbox",
        agent_id: agentId,
        request: { provider, image, scope, owner_id: ownerId },
      });
    }
    return createSandbox(agentId, provider, image, scope, ownerId);
  },

  async snapshotSandbox(
    agentId: Uuid7,
    sandboxId: Uuid7,
    conversationId: Uuid7 | null,
  ): Promise<StoredSnapshot> {
    if (isLiveExo()) {
      return exoCall({ kind: "snapshot_sandbox", sandbox_id: sandboxId });
    }
    return snapshotSandbox(agentId, conversationId, sandboxId);
  },

  async listSnapshots(agentId: Uuid7, conversationId: Uuid7): Promise<StoredSnapshot[]> {
    if (isLiveExo()) return exoCall({ kind: "list_sandbox_snapshots", conversation_id: conversationId });
    return listSnapshots(agentId, conversationId);
  },

  async startSandbox(agentId: Uuid7, sandboxId: Uuid7, snapshotId?: Uuid7): Promise<void> {
    if (isLiveExo()) {
      await exoCall({ kind: "start_sandbox", sandbox_id: sandboxId, request: { snapshot_id: snapshotId ?? null } });
      return;
    }
    // Mirror: append a sandbox_started event if we have a conversation context
    // (real start happens via provider; mirror just logs it)
  },

  async runInSandbox(agentId: Uuid7, sandboxId: Uuid7, command: string[]): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    if (isLiveExo()) {
      return exoCall({ kind: "run_in_sandbox", sandbox_id: sandboxId, request: { command } });
    }
    // Mirror: simulate a successful no-op run
    return { stdout: `[mirror] would run: ${command.join(" ")}`, stderr: "", exitCode: 0 };
  },

  // ─── Adapters + scheduled tasks ────────────────────────────────────────────
  async listAdapters(): Promise<AdapterRecord[]> {
    if (isLiveExo()) return exoCall({ kind: "list_adapters" });
    return listAdapters();
  },

  async saveAdapters(adapters: AdapterRecord[]): Promise<void> {
    if (isLiveExo()) throw new Error("live mode: use create_adapter/delete_adapter instead of bulk save");
    await mutateAdapters(async (cur) => {
      cur.length = 0;
      cur.push(...adapters);
    });
  },

  async listScheduledTasks(): Promise<ScheduledTaskRecord[]> {
    if (isLiveExo()) return exoCall({ kind: "list_scheduled_tasks" });
    return listScheduledTasks();
  },

  async saveScheduledTasks(tasks: ScheduledTaskRecord[]): Promise<void> {
    if (isLiveExo()) throw new Error("live mode: use schedule_sandbox_task/cancel_scheduled_task");
    await mutateScheduledTasks(async (cur) => {
      cur.length = 0;
      cur.push(...tasks);
    });
  },

  // ─── Secrets + bindings ────────────────────────────────────────────────────
  async listSecrets(agentId: Uuid7): Promise<SecretMetadata[]> {
    if (isLiveExo()) return exoCall({ kind: "list_secrets", agent_id: agentId });
    return listSecrets(agentId);
  },

  async listBindings(agentId: Uuid7): Promise<Binding[]> {
    if (isLiveExo()) return exoCall({ kind: "list_bindings", agent_id: agentId });
    return listBindings(agentId);
  },

  async putBinding(agentId: Uuid7, binding: Binding): Promise<void> {
    if (isLiveExo()) {
      await exoCall({ kind: "put_binding", agent_id: agentId, request: binding });
      return;
    }
    await putBinding(agentId, binding);
  },

  // ─── Lineage ───────────────────────────────────────────────────────────────
  async getLineage(): Promise<LineageGraph> {
    if (isLiveExo()) {
      // Live mode: derive by scanning conversations (no dedicated RPC)
      // Fall back to mirror derivation for simplicity in v1.
      return (exoCall({ kind: "get_lineage" }).catch(() => getLineage())) as Promise<LineageGraph>;
    }
    return getLineage();
  },

  // ─── Self-mod (tools) ──────────────────────────────────────────────────────
  async installAgentTool(agentId: Uuid7, name: string, moduleSource: string): Promise<void> {
    if (isLiveExo()) {
      await exoCall({ kind: "install_agent_tool", agent_id: agentId, name, module_source: moduleSource });
      return;
    }
    await installAgentTool(agentId, name, moduleSource);
    const convs = await listConversations(agentId);
    if (convs[0]) {
      await appendEvent(agentId, convs[0].id, undefined, undefined, {
        type: "custom",
        eventType: "self_mod",
        payload: { tab: "tools", action: "install", name },
      });
    }
  },

  async uninstallAgentTool(agentId: Uuid7, name: string): Promise<void> {
    if (isLiveExo()) {
      await exoCall({ kind: "uninstall_agent_tool", agent_id: agentId, name });
      return;
    }
    await uninstallAgentTool(agentId, name);
  },

  async listAgentTools(agentId: Uuid7): Promise<string[]> {
    if (isLiveExo()) return exoCall({ kind: "list_agent_tools", agent_id: agentId });
    return listAgentTools(agentId);
  },
};
