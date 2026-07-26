# AGENTS.md — EXO Mission Control

This is the Next.js app at `apps/mission-control/` inside a fork of `exoharness/exo`. It is a unified control plane over Mission Control task orchestration and the EXO recursive-self-improvement substrate.

## Ground truth (read these before touching EXO shapes)

EXO is Rust. The canonical types and wire protocol are in the repo root:

- `crates/exoharness/src/types.rs` — `Event`, `EventData`, `AgentRecord`, `ConversationRecord`, `StoredSandbox`, `StoredSnapshot`, `Binding`, `Secret`, `SnapshotKind`, `SandboxProvider`, `SandboxScope`.
- `crates/exoharness/src/protocol.rs` — 47 `Request` variants (the wire schema). `kind()` returns the snake_case name.
- `crates/executor/src/executor_types.rs` — `AgentConfig`, `CreateAgentRequest`, `SendRequest`, `ExecutionStreamEvent`.
- `crates/executor/src/adapter/types.rs` — `AdapterConfig`, `AdapterRecord`.
- `crates/executor/src/scheduler_types.rs` — `ScheduledTaskRecord`.
- `docs/spec.md` — substrate vs executor, event log + rewind semantics.
- `docs/RSI.md` — self-modification policy (agent can edit everything except the exoharness itself).
- `docs/sandbox-snapshots.md` — snapshot/restore/teleport flows.
- `docs/exoharness-http.md` — HTTP transport (unary only today).

The app mirrors these shapes in `src/lib/types.ts`. Never invent a field — if it's not in the Rust source, it doesn't belong here.

Mission Control ground truth (ported):

- `src/lib/types.ts` — MC entities (Task, Goal, Project, BrainDumpEntry, InboxMessage, DecisionItem, AgentDefinition, SkillDefinition, FieldTask, FieldMission, ...).
- `src/lib/data.ts` — JSON store with per-file `async-mutex` `mutate*()` helpers.
- `src/lib/validations.ts` — Zod schemas at every API boundary.

## Architecture rules

1. **JSON-first, no database.** State lives in `data/`. MC entities in flat files (`tasks.json`, ...). EXO mirror in `data/exo/` mirroring the exoharness on-disk layout (one file per event, named by Uuid7).
2. **Zod at every boundary.** Every API route validates input via `validateBody()`. EXO schemas (`exoAgentConfigSchema`, `exoBindingSchema`, `exoForkSchema`, ...) are in `validations.ts`.
3. **Mutex per file/agent.** MC uses `async-mutex` per file (`data.ts:fileMutexes`). EXO uses one mutex per agent (`exo-mirror.ts:agentWriteLocks`). **`async-mutex` is non-reentrant** — never call a locked function from inside another's lock. The `forkConversation` deadlock was exactly this bug; see `appendEventUnlocked`. When adding locked operations, extract an `*Unlocked` inner if a locked caller needs them.
4. **Substrate is trusted, executor is swappable.** The Substrate Inspector enforces this visually: left pane read-only, right pane editable. Never let the UI write to substrate-side fields (agent record, conversation record, bindings metadata) directly — only via `new_agent`/`new_conversation`/`put_binding`.
5. **Self-mod is event-sourced.** Every `put_agent_config` / `install_agent_tool` / `put_skill` writes a `custom:self_mod` event so the change is reversible via fork. Never mutate config without appending the event.
6. **Bridge is transparent.** `src/lib/exo-bridge.ts` dispatches to `POST /request` on exoharness HTTP when `EXO_HTTP_URL` is set, else to `src/lib/exo-mirror.ts`. Callers (`exo-api-helpers.ts`, the API routes) never know which mode. Client components NEVER import `exo-bridge` (it pulls `fs/promises`) — they get liveness from `/api/exo/status` via `useExoStatus()`.
7. **Fork = rewind.** EXO has no in-place event-log rewind. "Rewind" means `forkConversation` from a point. The UI's "Fork from here" button is the time-travel control.

## Coding conventions

- TypeScript strict. No `any` (lint blocks it). Use `import("@/lib/types").X` for inline types in route handlers.
- Dark-first tokens in `tailwind.config.ts`. Glass surfaces via `backdrop-blur-md bg-white/5 border border-white/10`.
- Keyboard-first: every interactive surface reachable via `Cmd+K` or `g` + letter. ARIA labels on all icon-only buttons.
- Optimistic updates + 5s undo toasts on every write (`sonner`).
- No modals for detail; use slide-in panels (Radix Dialog used only for confirm/destroy).

## Fork policy

The app lives in `apps/mission-control/` only. Never modify `crates/`, `typescript/`, `examples/`, `docs/`, or any other EXO file from the app. The fork preserves upstream EXO untouched; the app is an additive layer.

## Running

```bash
pnpm install
pnpm seed:all
pnpm dev
```

`pnpm verify` must pass before commit: `tsc --noEmit && next lint && next build && vitest run`.
