<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/exo_badge_dark.svg">
    <img src="docs/images/exo_badge_light.svg" alt="exo logo" width="160" />
  </picture>

# EXO Mission Control

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/typescript-5.x-3178c6.svg?logo=typescript&logoColor=white)](tsconfig.json)

**A complete human control plane for recursive agents.** This is a UI fork of [exoharness/exo](https://github.com/exoharness/exo) — the EXO Rust/TypeScript agent harness lives at the repo root as an upstream dependency, but the primary deliverable is the Next.js Mission Control app at [`apps/mission-control/`](apps/mission-control/).

[Quick Start](#quick-start) · [Architecture](#architecture) · [`apps/mission-control/` README](apps/mission-control/README.md)

</div>

## What this is

This fork ships **[`apps/mission-control/`](apps/mission-control/)** — a beautiful, dark-first, keyboard-first Next.js 15 control plane that unifies [Mission Control](https://github.com/MeisnerDan/mission-control) task orchestration with the EXO recursive-self-improvement substrate. Every EXO capability gets a visual control surface:

- **Event stream** with time-travel and fork-from-here
- **Sandbox timeline** with snapshots, restore, and teleport
- **Agent lineage** as an interactive DAG
- **Self-editor** with diff, apply, and apply+rebuild
- **Substrate vs executor** two-pane inspector
- **Approval queue** with dry-run, unified across EXO and MC
- **All of Mission Control** — Eisenhower matrix, Kanban, goals, brain dump, crew, skills, inbox, decisions, autopilot, Field Ops, vault, Cmd+K

The upstream EXO harness (`crates/`, `examples/`, `exo.sh`) is preserved as a **compatible backend** — the app runs in mirror mode out of the box (no Rust needed), and can optionally control a live `exo serve` process for full recursive self-improvement.

## Quick start

```bash
# The UI app — no Rust toolchain needed
cd apps/mission-control
pnpm install
pnpm seed:all        # loads demo data (MC + EXO substrate)
pnpm dev             # http://localhost:3000
```

See [`apps/mission-control/README.md`](apps/mission-control/README.md) for the full quick start, architecture, and keyboard shortcuts.

### Live EXO backend (optional)

```bash
# From the repo root — needs Rust + cargo
cargo build -p exo
exo serve --bind 127.0.0.1:4766 &

# Then in apps/mission-control/
EXO_HTTP_URL=http://127.0.0.1:4766 pnpm dev
```

## Architecture

```
apps/mission-control/     ← the UI (this fork's deliverable)
├── data/                  JSON store (gitignored)
├── scripts/               seed, daemon, utilities
└── src/                   Next.js app (pages, API routes, components, hooks, lib)

crates/exo/                ← upstream EXO Rust harness (compatible backend)
examples/                  ← upstream EXO TypeScript examples
exo.sh                     ← upstream EXO CLI
```

The UX is fully functional in **mirror mode** — no EXO harness needed. Set `EXO_HTTP_URL` to point at a running `exo serve` to control a live recursive agent.

## What changed

Only one upstream file was modified (`README.md` — this file). All 285 new files are under `apps/mission-control/`. Nothing in the EXO Rust, TypeScript, or toolchain was touched.

## License

MIT. See `LICENSE` at the repo root. EXO upstream files retain their original MIT license.

## Credits

- EXO recursive-self-improvement substrate: [`exoharness/exo`](https://github.com/exoharness/exo) by Ankur Goyal.
- Mission Control task system: [`MeisnerDan/mission-control`](https://github.com/MeisnerDan/mission-control) by Dan Meisner.