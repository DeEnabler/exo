// EXO substrate local mirror — filesystem layout mirroring crates/exoharness/src/basic.rs.
// When EXO_HTTP_URL is unset, this IS the store. When set, exo-bridge.ts forwards to the real
// exoharness process and this module is only used for read-through caching (future).

import { readFile, writeFile, readdir, mkdir, unlink, rename } from "fs/promises";
import path from "path";
import { Mutex } from "async-mutex";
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
  LineageNode,
  LineageEdge,
  EventQuery,
  GetEventsResult,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const EXO_DIR = path.join(DATA_DIR, "exo");
const AGENTS_DIR = path.join(EXO_DIR, "agents");

function agentDir(agentId: Uuid7): string {
  return path.join(AGENTS_DIR, agentId);
}
function convDir(agentId: Uuid7, convId: Uuid7): string {
  return path.join(agentDir(agentId), "conversations", convId);
}
function eventsDir(agentId: Uuid7, convId: Uuid7): string {
  return path.join(convDir(agentId, convId), "events");
}
function sandboxesDir(ownerId: Uuid7): string {
  return path.join(agentDir(ownerId), "sandboxes");
}
function snapshotsDir(agentId: Uuid7, convId: Uuid7): string {
  return path.join(convDir(agentId, convId), "snapshots");
}

// ─── Uuid7 generator (timestamp-ordered, lex-sortable) ──────────────────────
// RFC 9562 v7: 48-bit unix-ms timestamp + 12-bit rand_a + 2-bit variant + 62-bit rand_b.
// Stored as canonical 8-4-4-4-12 lowercase hex.
export function uuid7(): Uuid7 {
  const ts = Date.now();
  const tsBuf = Buffer.alloc(8);
  tsBuf.writeBigUInt64BE(BigInt(ts), 0);
  // rand_a (12 bits) + variant (2 bits) + rand_b (62 bits) = 12 bytes
  const rand = Buffer.alloc(10);
  for (let i = 0; i < 10; i++) rand[i] = Math.floor(Math.random() * 256);
  // version 7 in the high nibble of byte 6 (tsBuf[5]'s position is byte 6 overall)
  // Layout: ts[0..7] (8 bytes) | rand_a_hi[0] rand_a_lo[1] | rand_b[8 bytes]
  // Total 16 bytes. rand_a is 12 bits: top nibble = 0x7 (version), low 3 nibbles = random.
  const b = Buffer.alloc(16);
  tsBuf.copy(b, 0);
  b[6] = 0x70 | (rand[0] & 0x0f); // version 7 + low nibble of rand
  b[7] = rand[1];
  b[8] = (rand[2] & 0x3f) | 0x80; // variant 10
  for (let i = 0; i < 7; i++) b[9 + i] = rand[3 + i];
  const hex = b.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ─── Per-agent write lock (mirrors BasicExoHarnessInner.write_lock) ──────────
const agentWriteLocks = new Map<Uuid7, Mutex>();
function lockFor(agentId: Uuid7): Mutex {
  let m = agentWriteLocks.get(agentId);
  if (!m) {
    m = new Mutex();
    agentWriteLocks.set(agentId, m);
  }
  return m;
}

async function ensureDir(p: string): Promise<void> {
  await mkdir(p, { recursive: true });
}

async function readJson<T>(p: string): Promise<T | null> {
  try {
    const raw = await readFile(p, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeJsonAtomic(p: string, data: unknown): Promise<void> {
  await ensureDir(path.dirname(p));
  const tmp = `${p}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2), "utf-8");
  // rename is atomic on POSIX
  await rename(tmp, p);
}

// ─── Agents ──────────────────────────────────────────────────────────────────

export async function listExoAgents(): Promise<ExoAgentRecord[]> {
  await ensureDir(AGENTS_DIR);
  const dirs = await readdir(AGENTS_DIR, { withFileTypes: true });
  const agents: ExoAgentRecord[] = [];
  for (const d of dirs) {
    if (!d.isDirectory()) continue;
    const rec = await readJson<ExoAgentRecord>(path.join(AGENTS_DIR, d.name, "record.json"));
    if (rec) agents.push(rec);
  }
  return agents.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export async function getExoAgent(id: Uuid7): Promise<ExoAgentRecord | null> {
  return readJson<ExoAgentRecord>(path.join(agentDir(id), "record.json"));
}

export async function newExoAgent(slug: string, name: string): Promise<ExoAgentRecord> {
  const id = uuid7();
  const rec: ExoAgentRecord = { id, slug, name, createdAt: new Date().toISOString() };
  await ensureDir(agentDir(id));
  await writeJsonAtomic(path.join(agentDir(id), "record.json"), rec);
  return rec;
}

export async function getExoAgentConfig(agentId: Uuid7): Promise<ExoAgentConfig | null> {
  return readJson<ExoAgentConfig>(path.join(agentDir(agentId), "config", "executor.json"));
}

export async function putExoAgentConfig(agentId: Uuid7, cfg: ExoAgentConfig): Promise<void> {
  await writeJsonAtomic(path.join(agentDir(agentId), "config", "executor.json"), cfg);
}

// ─── Conversations ───────────────────────────────────────────────────────────

export async function listConversations(agentId: Uuid7): Promise<ConversationRecord[]> {
  const dir = path.join(agentDir(agentId), "conversations");
  const entries = await readJson<string[] | null>(dir) ? null : null;
  let dirs: string[] = [];
  try {
    dirs = await readdir(dir);
  } catch {
    return [];
  }
  const convs: ConversationRecord[] = [];
  for (const d of dirs) {
    const rec = await readJson<ConversationRecord>(path.join(dir, d, "record.json"));
    if (rec) convs.push(rec);
  }
  return convs;
}

export async function newConversation(agentId: Uuid7, slug: string, name: string): Promise<ConversationRecord> {
  const id = uuid7();
  const rec: ConversationRecord = {
    id,
    agentId,
    slug,
    name,
    latestEventId: undefined,
    createdAt: new Date().toISOString(),
  };
  await ensureDir(convDir(agentId, id));
  await writeJsonAtomic(path.join(convDir(agentId, id), "record.json"), rec);
  // Append conversation_created event
  await appendEvent(agentId, id, undefined, undefined, { type: "conversation_created", slug, name });
  return rec;
}

// ─── Events (append-only, one file per event) ────────────────────────────────

export async function appendEvent(
  agentId: Uuid7,
  conversationId: Uuid7,
  sessionId: Uuid7 | undefined,
  turnId: Uuid7 | undefined,
  data: EventData,
): Promise<ExoEvent> {
  return lockFor(agentId).runExclusive(() =>
    appendEventUnlocked(agentId, conversationId, sessionId, turnId, data),
  );
}

// Unlocked inner — call only when already holding lockFor(agentId).
// async-mutex is non-reentrant, so forkConversation (which holds the lock)
// must call this instead of appendEvent to avoid deadlock.
async function appendEventUnlocked(
  agentId: Uuid7,
  conversationId: Uuid7,
  sessionId: Uuid7 | undefined,
  turnId: Uuid7 | undefined,
  data: EventData,
): Promise<ExoEvent> {
  const id = uuid7();
  const event: ExoEvent = {
    id,
    conversationId,
    sessionId,
    turnId,
    createdAt: new Date().toISOString(),
    data,
  };
  await ensureDir(eventsDir(agentId, conversationId));
  await writeJsonAtomic(path.join(eventsDir(agentId, conversationId), `${id}.json`), event);
  // Update conversation record's latestEventId
  const convRecPath = path.join(convDir(agentId, conversationId), "record.json");
  const conv = await readJson<ConversationRecord>(convRecPath);
  if (conv) {
    conv.latestEventId = id;
    await writeJsonAtomic(convRecPath, conv);
  }
  return event;
}

export async function getEvents(
  agentId: Uuid7,
  conversationId: Uuid7,
  query: EventQuery = {},
): Promise<GetEventsResult> {
  const dir = eventsDir(agentId, conversationId);
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    return { events: [], hasMore: false };
  }
  // Uuid7 sorts lexically = chronologically
  files.sort();
  // Filter by cursor
  if (query.afterExclusive) {
    const afterIdx = files.indexOf(`${query.afterExclusive}.json`);
    if (afterIdx >= 0) files = files.slice(afterIdx + 1);
  }
  if (query.beforeExclusive) {
    const beforeIdx = files.indexOf(`${query.beforeExclusive}.json`);
    if (beforeIdx >= 0) files = files.slice(0, beforeIdx);
  }
  // Read + filter by type
  const limit = query.limit ?? 200;
  const types = query.types ? new Set(query.types) : null;
  const events: ExoEvent[] = [];
  let hasMore = false;
  for (const f of files) {
    if (events.length >= limit) {
      hasMore = true;
      break;
    }
    const ev = await readJson<ExoEvent>(path.join(dir, f));
    if (!ev) continue;
    if (types && !types.has(ev.data.type)) continue;
    events.push(ev);
  }
  return { events, hasMore };
}

export async function getEvent(agentId: Uuid7, conversationId: Uuid7, eventId: Uuid7): Promise<ExoEvent | null> {
  return readJson<ExoEvent>(path.join(eventsDir(agentId, conversationId), `${eventId}.json`));
}

// ─── Fork (time-travel) ──────────────────────────────────────────────────────

export async function forkConversation(
  agentId: Uuid7,
  sourceConversationId: Uuid7,
  upToInclusive: Uuid7 | null,
): Promise<ConversationRecord> {
  return lockFor(agentId).runExclusive(async () => {
    const newId = uuid7();
    const sourceConv = await readJson<ConversationRecord>(
      path.join(convDir(agentId, sourceConversationId), "record.json"),
    );
    if (!sourceConv) throw new Error("source conversation not found");

    // Derive unique slug
    const forkSlug = `${sourceConv.slug}-fork-${newId.slice(0, 8)}`;
    const forkRec: ConversationRecord = {
      id: newId,
      agentId,
      slug: forkSlug,
      name: `${sourceConv.name} (fork)`,
      latestEventId: undefined,
      createdAt: new Date().toISOString(),
    };
    await ensureDir(convDir(agentId, newId));
    await writeJsonAtomic(path.join(convDir(agentId, newId), "record.json"), forkRec);

    // Copy events up to (and including) the cutoff
    const sourceEventsDir = eventsDir(agentId, sourceConversationId);
    let eventFiles: string[] = [];
    try {
      eventFiles = await readdir(sourceEventsDir);
    } catch {
      eventFiles = [];
    }
    eventFiles.sort();
    const destEventsDir = eventsDir(agentId, newId);
    await ensureDir(destEventsDir);

    let latestEventId: Uuid7 | undefined;
    for (const f of eventFiles) {
      const ev = await readJson<ExoEvent>(path.join(sourceEventsDir, f));
      if (!ev) continue;
      if (upToInclusive && ev.id > upToInclusive) break;
      // Re-id the event (mirrors basic.rs:2305-2318)
      const newEventId = uuid7();
      const newEvent: ExoEvent = {
        ...ev,
        id: newEventId,
        conversationId: newId,
        createdAt: new Date().toISOString(),
      };
      await writeJsonAtomic(path.join(destEventsDir, `${newEventId}.json`), newEvent);
      latestEventId = newEventId;
    }

    // Append ConversationForked marker (unlocked — we already hold lockFor)
    const forkMarker = await appendEventUnlocked(agentId, newId, undefined, undefined, {
      type: "conversation_forked",
      sourceConversationId,
      upToInclusive,
    });
    latestEventId = forkMarker.id;

    // Update fork record
    forkRec.latestEventId = latestEventId;
    await writeJsonAtomic(path.join(convDir(agentId, newId), "record.json"), forkRec);

    // Invalidate lineage cache
    await invalidateLineageCache();

    return forkRec;
  });
}

// ─── Sandboxes + snapshots ───────────────────────────────────────────────────

export async function listSandboxes(agentId: Uuid7): Promise<StoredSandbox[]> {
  const dir = sandboxesDir(agentId);
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }
  const sandboxes: StoredSandbox[] = [];
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    const sb = await readJson<StoredSandbox>(path.join(dir, f));
    if (sb) sandboxes.push(sb);
  }
  return sandboxes;
}

export async function createSandbox(
  agentId: Uuid7,
  provider: StoredSandbox["provider"],
  image: string,
  scope: StoredSandbox["scope"],
  ownerId: Uuid7,
): Promise<StoredSandbox> {
  const id = uuid7();
  const sb: StoredSandbox = {
    id,
    provider,
    image,
    scope,
    ownerId,
    runningHandle: `local-${id.slice(0, 8)}`,
    createdAt: new Date().toISOString(),
  };
  await ensureDir(sandboxesDir(agentId));
  await writeJsonAtomic(path.join(sandboxesDir(agentId), `${id}.json`), sb);
  // Append sandbox_created event if owner is a conversation
  if (scope === "Conversation") {
    await appendEvent(agentId, ownerId, undefined, undefined, {
      type: "sandbox_created",
      sandboxId: id,
      provider,
      image,
      scope,
      ownerId,
    });
  }
  return sb;
}

export async function snapshotSandbox(
  agentId: Uuid7,
  conversationId: Uuid7 | null,
  sandboxId: Uuid7,
): Promise<StoredSnapshot> {
  const sbPath = path.join(sandboxesDir(agentId), `${sandboxId}.json`);
  const sb = await readJson<StoredSandbox>(sbPath);
  if (!sb) throw new Error("sandbox not found");

  const snapId = uuid7();
  const snap: StoredSnapshot = {
    id: snapId,
    sandboxId,
    kind: sb.provider === "Docker" ? "DockerImageTar" : "SpritesSnapshot",
    createdAt: new Date().toISOString(),
    bytesSize: 0, // payload.bin omitted in mirror mode
  };

  // Persist snapshot manifest under the conversation (or agent if no conv)
  const sDir = conversationId
    ? snapshotsDir(agentId, conversationId)
    : path.join(sandboxesDir(agentId), "snapshots");
  await ensureDir(sDir);
  await writeJsonAtomic(path.join(sDir, `${snapId}.json`), snap);
  // Empty payload.bin placeholder (real exoharness writes docker save tarball)
  await writeFile(path.join(sDir, `${snapId}.bin`), Buffer.alloc(0));

  // Update sandbox.latestSnapshotId
  sb.latestSnapshotId = snapId;
  await writeJsonAtomic(sbPath, sb);

  // Append event
  if (conversationId) {
    await appendEvent(agentId, conversationId, undefined, undefined, {
      type: "sandbox_snapshotted",
      sandboxId,
      snapshotId: snapId,
    });
  }
  return snap;
}

export async function listSnapshots(agentId: Uuid7, conversationId: Uuid7): Promise<StoredSnapshot[]> {
  const dir = snapshotsDir(agentId, conversationId);
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }
  const snaps: StoredSnapshot[] = [];
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    const s = await readJson<StoredSnapshot>(path.join(dir, f));
    if (s) snaps.push(s);
  }
  return snaps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

// ─── Adapters + scheduled tasks (JSON sidecars) ──────────────────────────────

const ADAPTERS_FILE = path.join(EXO_DIR, "adapters.json");
const SCHED_FILE = path.join(EXO_DIR, "scheduled-tasks.json");
const adaptersMutex = new Mutex();
const schedMutex = new Mutex();

export async function listAdapters(): Promise<AdapterRecord[]> {
  const f = await readJson<{ adapters: AdapterRecord[] }>(ADAPTERS_FILE);
  return f?.adapters ?? [];
}

export async function saveAdapters(adapters: AdapterRecord[]): Promise<void> {
  await ensureDir(EXO_DIR);
  await writeJsonAtomic(ADAPTERS_FILE, { adapters });
}

export async function mutateAdapters<T>(fn: (data: AdapterRecord[]) => Promise<T>): Promise<T> {
  return adaptersMutex.runExclusive(async () => {
    const data = await listAdapters();
    const result = await fn(data);
    await saveAdapters(data);
    return result;
  });
}

export async function listScheduledTasks(): Promise<ScheduledTaskRecord[]> {
  const f = await readJson<{ tasks: ScheduledTaskRecord[] }>(SCHED_FILE);
  return f?.tasks ?? [];
}

export async function saveScheduledTasks(tasks: ScheduledTaskRecord[]): Promise<void> {
  await ensureDir(EXO_DIR);
  await writeJsonAtomic(SCHED_FILE, { tasks });
}

export async function mutateScheduledTasks<T>(fn: (data: ScheduledTaskRecord[]) => Promise<T>): Promise<T> {
  return schedMutex.runExclusive(async () => {
    const data = await listScheduledTasks();
    const result = await fn(data);
    await saveScheduledTasks(data);
    return result;
  });
}

// ─── Secrets + bindings (metadata only — values encrypted by vault-crypto.ts) ─

export async function listSecrets(agentId: Uuid7): Promise<SecretMetadata[]> {
  const dir = path.join(agentDir(agentId), "secrets");
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }
  const metas: SecretMetadata[] = [];
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    const m = await readJson<SecretMetadata>(path.join(dir, f));
    if (m) metas.push(m);
  }
  return metas;
}

export async function listBindings(agentId: Uuid7): Promise<Binding[]> {
  const dir = path.join(agentDir(agentId), "bindings");
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }
  const bindings: Binding[] = [];
  for (const f of files) {
    const b = await readJson<Binding>(path.join(dir, f));
    if (b) bindings.push(b);
  }
  return bindings;
}

export async function putBinding(agentId: Uuid7, binding: Binding): Promise<void> {
  const dir = path.join(agentDir(agentId), "bindings");
  await ensureDir(dir);
  await writeJsonAtomic(path.join(dir, `${binding.name}.json`), binding);
}

// ─── Lineage (derived from ConversationForked events) ────────────────────────

const LINEAGE_FILE = path.join(EXO_DIR, "lineage.json");
const lineageMutex = new Mutex();

async function scanLineage(): Promise<LineageGraph> {
  const nodes: LineageNode[] = [];
  const edges: LineageEdge[] = [];

  // Agent nodes
  const agents = await listExoAgents();
  for (const a of agents) {
    nodes.push({ id: `agent:${a.id}`, kind: "agent", label: a.name, refId: a.id, createdAt: a.createdAt });
  }

  // Conversation nodes + fork edges
  for (const a of agents) {
    const convs = await listConversations(a.id);
    for (const c of convs) {
      nodes.push({
        id: `conv:${c.id}`,
        kind: c.slug.includes("-fork-") ? "fork" : "conversation",
        label: c.name,
        refId: c.id,
        createdAt: c.createdAt,
      });
      // agent -> conversation (created)
      edges.push({ id: `e:${a.id}->${c.id}`, source: `agent:${a.id}`, target: `conv:${c.id}`, kind: "created" });

      // Scan events for ConversationForked markers
      const { events } = await getEvents(a.id, c.id, { types: ["conversation_forked"], limit: 1000 });
      for (const ev of events) {
        if (ev.data.type === "conversation_forked") {
          edges.push({
            id: `e:${ev.data.sourceConversationId}->${c.id}`,
            source: `conv:${ev.data.sourceConversationId}`,
            target: `conv:${c.id}`,
            kind: "forked_from",
            upToInclusive: ev.data.upToInclusive,
          });
        }
      }
    }
  }

  return { nodes, edges };
}

export async function getLineage(): Promise<LineageGraph> {
  const cached = await readJson<LineageGraph>(LINEAGE_FILE);
  if (cached) return cached;
  return scanLineage();
}

export async function invalidateLineageCache(): Promise<void> {
  try {
    await unlink(LINEAGE_FILE);
  } catch {
    // ok if missing
  }
  // Rebuild immediately
  const graph = await scanLineage();
  await lineageMutex.runExclusive(async () => {
    await writeJsonAtomic(LINEAGE_FILE, graph);
  });
}

// ─── Self-mod helpers ────────────────────────────────────────────────────────

export async function installAgentTool(agentId: Uuid7, name: string, moduleSource: string): Promise<void> {
  const dir = path.join(agentDir(agentId), "config", "agent-tools");
  await ensureDir(dir);
  await writeJsonAtomic(path.join(dir, `${name}.ts`), { name, source: moduleSource });
}

export async function uninstallAgentTool(agentId: Uuid7, name: string): Promise<void> {
  try {
    await unlink(path.join(agentDir(agentId), "config", "agent-tools", `${name}.ts`));
  } catch {
    // ok if missing
  }
}

export async function listAgentTools(agentId: Uuid7): Promise<string[]> {
  const dir = path.join(agentDir(agentId), "config", "agent-tools");
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }
  return files.filter((f) => f.endsWith(".ts")).map((f) => f.slice(0, -3));
}
