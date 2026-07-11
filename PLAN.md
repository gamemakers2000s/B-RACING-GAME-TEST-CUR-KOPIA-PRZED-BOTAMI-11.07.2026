# Project plans

Sequential migration of Kenney Starter Kit Racing (JS/Three.js port) to a reproducible, agent-friendly workflow.

| Plan | Branch | Status |
|------|--------|--------|
| 01 — Baseline & build | `chore/01-baseline-and-build` | Done |
| 02 — Agent contract & quality | `chore/02-agent-contract-and-quality` | Done |
| 03 — Deterministic runtime | `refactor/03-deterministic-runtime` | Done |
| 04 — Playwright browser validation | `test/04-playwright-browser-validation` | Done |
| 05 — Production & Codex handoff | `chore/05-production-and-codex-handoff` | In review |
| 06+ | TBD | Not started |

## Rules

- Finish and merge (or tag) one plan before starting the next.
- Each plan has a spec in `docs/plans/<nn>-*.md` and a report in `.logs/<nn>-*.md`.
- Agents must read `AGENTS.md` before any plan work.

## Current gate

Plan 05 — full validation:

    npm run validate

Tag after acceptance: `codex-ready-v1`
