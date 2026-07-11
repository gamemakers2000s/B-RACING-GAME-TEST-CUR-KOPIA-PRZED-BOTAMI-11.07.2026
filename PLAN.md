# Project plans

Sequential migration of Kenney Starter Kit Racing (JS/Three.js port) to a reproducible, agent-friendly workflow.

| Plan | Branch | Status |
|------|--------|--------|
| 01 — Baseline & build | `chore/01-baseline-and-build` | Done |
| 02 — Agent contract & quality | `chore/02-agent-contract-and-quality` | Done |
| 03+ | TBD | Not started |

## Rules

- Finish and merge (or tag) one plan before starting the next.
- Each plan has a spec in `docs/plans/<nn>-*.md` and a report in `.logs/<nn>-*.md`.
- Agents must read `AGENTS.md` before any plan work.

## Current gate

Plan 03 may start after Plan 02 merge. Baseline gate:

    npm run validate:base
