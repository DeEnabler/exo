# EXO Mission Control

**Mission Control for Recursive Agents** — the complete human control plane over task orchestration AND the agent's evolutionary substrate.

This is a Next.js 15 app that lives inside a fork of [`exoharness/exo`](https://github.com/exoharness/exo). It preserves every feature of [MeisnerDan/mission-control](https://github.com/MeisnerDan/mission-control) (Eisenhower matrix, Kanban, goals, brain dump, crew, skills, inbox, decisions, autopilot, Field Ops, cost tracking, Cmd+K) and elevates it with full UI control over every EXO capability: append-only event log with time-travel/rewind, sandboxes + snapshots, agent lineage, substrate vs executor inspection, live tool/prompt/memory editor with diff + "apply + rebuild", autonomy slider, emergency stop, approval queues, and dry-run.

## Vision

EXO is a recursive self-improving agent architecture with two layers:

- **Trusted durable substrate** (`crates/exoharness`): identity, append-only event log, artifacts, AES-256-GCM secrets, sandbox lifecycle.
- **Swappable executor** (`crates/executor`): prompts, tools, memory, turn loop, policy — fully editable by the agent at runtime.

Mission Control is a local-first task system for the agentic era. This app unifies them: the UI is the control plane over both task orchestration AND the agent's evolutionary substrate.

### Parallels map

| EXO capability | Mission Control feature it elevates | Unified UI surface |
|---|---|---|
| Event log + `fork` rewind | Activity log + checkpoints | **Event Stream** — live tail, scrub slider, "fork from here" |
| Sandboxes + snapshots | Field Ops missions + emergency stop | **Sandboxes** — snapshot timeline, restore, teleport, dry-run |
| Self-mod (tools/prompt/executor/config) | Crew + Skills library | **Self-Editor** — diff, apply, "apply + rebuild", lineage per change |
| Substrate vs executor split | Agent registry | **Substrate Inspector** — two-pane, trusted vs swappable |
| Secrets + bindings | Encrypted vault + spend limits | **Vault** (unified: substrate secrets + field creds) |
| Adapters + scheduled tasks | Autopilot daemon | **Autopilot** (unified daemon control) |
| Lineage (fork graph) | Inbox + decisions | **Lineage Graph** — DAG of agents/conversations/forks |
| `ConversationHandle::send`/`send_stream` | One-click launch | **LaunchRail** — dry-run, stream view, cost tracking |
| `put_config` (agent config) | Agent crew editing | **Agent Studio** — instructions/model/harness/skills/memory |

```mermaid
flowchart LR
  subgraph EXO[EXO substrate]
    ELog[Append-only event log]
    Sand[Sandboxes + snapshots]
    Self[Self-mod: prompts/tools/executor]
    Sec[Secrets + bindings]
    Adapt[Adapters + scheduler]
    Lin[Lineage via fork events]
  end
  subgraph MC[Mission Control]
    Act[Activity log]
    FOps[Field Ops missions]
    Crew[Crew + Skills]
    Vault[Vault + spend limits]
    Daemon[Autopilot daemon]
    Inbox[Inbox + Decisions]
  end
  ELog --- Act
  Sand --- FOps
  Self --- Crew
  Sec --- Vault
  Adapt --- Daemon
  Lin --- Inbox
```

## Quick start

```bash
# from apps/mission-control/
pnpm install
pnpm seed:all        # loads MC demo data + EXO substrate demo data
pnpm dev             # http://localhost:3000
```

`pnpm seed:all` runs `seed:demo` (MC agents, tasks, goals, projects, inbox, decisions, Field Ops) then `seed:exo` (2 EXO agents, 6 conversations, 75+ events, 2 forks, 4 sandbox snapshots, 10-node lineage graph, 1 self-mod event, 1 adapter, 2 scheduled tasks). The EXO seed asserts it exercises the full vision and exits non-zero if it doesn't.

### Live substrate mode (optional)

The app runs in **mirror mode** by default — the UI controls a local JSON mirror of the substrate in `data/exo/`. This needs no Rust toolchain and is fully functional for demo/eval.

To control a real exoharness process:

```bash
# in the repo root (needs Rust + cargo)
cargo build -p exo
exo serve --bind 127.0.0.1:4766 &

# then in apps/mission-control/
EXO_HTTP_URL=http://127.0.0.1:4766 pnpm dev
```

Every `exoBridge` method dispatches to `POST /request` on the exoharness HTTP transport (wire schema in `crates/exoharness/src/protocol.rs`) when `EXO_HTTP_URL` is set, else falls back to the local mirror. The Substrate Inspector shows live vs mirror status.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15.3 App Router, React 19, TypeScript 5.8 strict |
| Styling | Tailwind 3.4 + CSS vars (dark-first), shadcn/ui vendored + Radix primitives |
| DnD | dnd-kit core/sortable/utilities |
| Validation | Zod 4 at every API boundary |
| Command palette | cmdk (Cmd+K global) |
| State | Custom hook factory + polling (no Redux/Zustand/React Query) |
| Storage | Local JSON files with per-file `async-mutex` `mutate*()` helpers |
| Crypto | Node `crypto` (AES-256-GCM + scrypt) for vault |
| IDs | nanoid (MC) + Uuid7 strings (EXO-compatible) |
| Graph viz | @xyflow/react (lineage DAG) |
| Diff | diff (self-editor) |
| Scheduling | node-cron (daemon) |
| Testing | vitest (193 tests) |

## How the UI embodies EXO + Mission Control

### EXO control surfaces (new)

- **`/substrate`** — Two-pane inspector. Left (substrate, lock icon): agent records, conversation records, bindings, secrets metadata, sandbox registry, artifacts. Right (executor, pencil icon): agent config (instructions/harness/model/maxToolRoundTrips), tools, skills, memory, adapters, scheduled tasks. Editable on the right, read-only on the left — visually enforces the EXO policy "substrate is trusted, executor is swappable."
- **`/events`** — Live event-log stream with pause/live toggle, scrub bar (event-density histogram + fork markers), type filters, and "Fork from here" (calls `ConversationHandle::fork`). Renders every `EventData` variant (messages, tool_requested, tool_result, sandbox_created, sandbox_snapshotted, custom:self_mod, etc.).
- **`/sandboxes`** — Sandbox cards with provider/image/scope/status. Snapshot timeline (vertical). Restore / Teleport (cross-provider dropdown) / Snapshot buttons. Calls `start_sandbox(sandboxId, snapshotId)` and `snapshot_sandbox`.
- **`/lineage`** — @xyflow/react DAG. Nodes: agents (squares), conversations (circles), forks (diamonds). Edges: agent→conversation (created), conversation→fork (forked-from, labeled with `upToInclusive` event id). Built from `ConversationForked` events across all conversations.
- **`/self`** — Self-editor with tabs: Prompt / Tools / Skills / Memory / ExecutorConfig. Side-by-side diff. "Apply" writes via `put_agent_config` / `install_agent_tool` / `put_skill` / `remember`. "Apply + rebuild" additionally queues a guardian restart. Every apply creates a `custom:self_mod` event so the change is in the event log and reversible via fork.
- **`/approvals`** — Unified queue: EXO tool approvals (from `tool_requested` events when autonomy requires) + MC Field Ops task approvals + MC decision items. Dry-run toggle on every action. Bulk approve/reject (max 50).

### Mission Control surfaces (preserved + elevated)

Every MC route is intact: `/` (Command Center), `/priority-matrix`, `/status-board`, `/objectives`, `/ventures`, `/brain-dump`, `/inbox`, `/decisions`, `/activity`, `/crew`, `/team/[role]`, `/skills`, `/autopilot`, `/checkpoints`, `/field-ops/*`. Elevations:

- Task cards show EXO agent badge + sandbox status.
- Task detail panel has a "View in event stream" deep link.
- Run button is wrapped in `LaunchRail` (dry-run, stream view, cost tracking).
- Autopilot page is unified with EXO adapters + scheduler (one emergency stop).

### HCI

- **Dark-first**: glass surfaces (`backdrop-blur-md bg-white/5`), 13px base density, system UI typography.
- **Keyboard-first**: `Cmd+K` search (tasks/goals/projects/conversations/events/sandboxes), `g` then letter route jumps (`g e` → `/events`, `g s` → `/sandboxes`, `g l` → `/lineage`, `g x` → `/self`), `?` cheatsheet, `[`/`]` back/forward, `Space` pause/live event stream, `F` fork from cursor.
- **Progressive disclosure**: task cards expand inline; event rows expand to JSON; sandbox snapshots collapse to timeline dots.
- **Optimistic + undo**: every mutation is optimistic with `sonner` undo toasts (5s window). EXO mutations (fork, snapshot, apply-config) are undoable.
- **No modal hell**: detail panels slide in from right. Approvals inline. Self-editor is a full page.

## Architecture

```
apps/mission-control/
├── data/                          # JSON store (gitignored, seeded on first run)
│   ├── tasks.json, goals.json, projects.json, agents.json, ...  # MC entities
│   ├── field-ops/                 # MC Field Ops (vault, safety-limits, service-catalog)
│   └── exo/                       # EXO substrate mirror (mirrors exoharness on-disk layout)
│       ├── agents/<id>/{record.json, config/executor.json, bindings/, secrets/, conversations/<id>/events/<event_id>.json, snapshots/}
│       ├── adapters.json, scheduled-tasks.json, lineage.json
├── scripts/
│   ├── seed-demo.ts               # MC demo data
│   ├── seed-exo.ts                # EXO substrate demo data (asserts full vision)
│   ├── daemon/                    # autopilot (ported from MC)
│   └── ...
└── src/
    ├── app/                       # Next.js App Router pages + API routes
    │   ├── api/exo/               # EXO control-plane endpoints (bridge passthrough)
    │   └── ...                    # MC API routes
    ├── components/                # EventStream, SandboxTimeline, SelfEditor, LineageGraph, SubstrateInspector, LaunchRail, ApprovalQueue + all MC components
    ├── hooks/                     # use-events, use-exo, use-data, use-active-runs, ...
    └── lib/
        ├── types.ts               # MC + EXO types (mirror crates/exoharness/src/types.rs)
        ├── validations.ts         # Zod schemas (MC + EXO)
        ├── data.ts                # MC JSON store (mutex per file)
        ├── exo-mirror.ts          # EXO local mirror (mutex per agent)
        ├── exo-bridge.ts          # EXO_HTTP_URL → live exoharness, else mirror
        └── ...
```

## Known limitations

- **Streaming over HTTP**: EXO's HTTP transport is unary today (`docs/exoharness-http.md`). The event stream polls `get_events` every 2s in mirror mode. Upgrade path to SSE when exoharness adds it.
- **Daemon EXO execution**: the autopilot daemon is ported from MC and spawns the `claude` CLI for MC tasks. Routing EXO-linked agents through `exoBridge.send_stream` is the next enhancement (requires a live exoharness process).
- **Live substrate features needing a real exoharness**: cross-provider sandbox teleport, real `guardian_action` rebuilds, and real tool installation require `exo serve` running with a Rust toolchain. Mirror mode simulates these by writing the corresponding events.

## Scripts

```bash
pnpm dev            # next dev (http://localhost:3000)
pnpm build         # next build
pnpm test          # vitest run (193 tests)
pnpm verify        # tsc --noEmit + lint + build + test
pnpm seed:demo     # MC demo data
pnpm seed:exo      # EXO substrate demo data (asserts full vision)
pnpm seed:all      # both
pnpm daemon:start  # autopilot daemon
pnpm daemon:stop
pnpm daemon:status
```

Or use the start/stop scripts: `./start-mission-control.sh` / `./stop-mission-control.sh`.

## License

MIT. See `LICENSE` at the repo root. EXO upstream files retain their original MIT license.

## Credits

- EXO substrate architecture: [`exoharness/exo`](https://github.com/exoharness/exo) by Ankur Goyal.
- Mission Control task system: [`MeisnerDan/mission-control`](https://github.com/MeisnerDan/mission-control) by Dan Meisner.
