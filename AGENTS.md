# Agent contract — Starter Kit Racing

Canonical instructions for Cursor, Codex, and other coding agents working in this repository.

## Stack

- **Runtime:** plain JavaScript (ES modules), Three.js `0.185.1`, crashcat `0.0.3`
- **Build:** Vite `8.x`, npm, Node `24.x` (see `.node-version`)
- **Assets:** `public/` (audio, models, sprites, static worklet copy)
- **Game code:** `js/` — do not migrate to TypeScript

## Commands

| Command | Purpose |
|---------|---------|
| `npm ci` | Install pinned dependencies |
| `npm run dev` | Dev server at `http://127.0.0.1:4173` |
| `npm run build` | Alias for `build:standalone` → `dist/standalone/` |
| `npm run build:standalone` | Standalone production build |
| `npm run build:poki` | Poki variant build → `dist/poki/` |
| `npm run build:crazygames` | CrazyGames variant build → `dist/crazygames/` |
| `npm run preview` | Serve `dist/standalone/` locally |
| `npm run typecheck` | TypeScript checker on JS (`checkJs`) |
| `npm run lint` | ESLint |
| `npm run test:unit` | Vitest unit tests |
| `npm run test:determinism` | Playwright fixed-step determinism gate |
| `npm run test:smoke` | Playwright smoke (single spec) |
| `npm run test:e2e` | Playwright E2E (dev server) |
| `npm run test:e2e:prod` | Build + Playwright E2E (preview) |
| `npm run check:size` | Build size report vs `config/build-budgets.json` |
| `npm run check:external` | Playwright external-request gate (standalone) |
| `npm run check` | typecheck + lint + unit tests |
| `npm run validate:base` | `check` + `check:no-cdn` + `build:standalone` |
| `npm run validate` | Full gate: `validate:base`, determinism, E2E prod, size, all variant gates |

## Reading order

1. `AGENTS.md` (this file)
2. `PLAN.md`
3. `CODEX_HANDOFF.md`
4. Active plan in `docs/plans/`
4. `docs/ARCHITECTURE.md`
5. `docs/TESTING.md`
6. Latest entries in `.logs/`

## Required workflow

- Before starting a task, run `npm run validate` (or a narrower test for tiny doc-only edits).
- Before finishing a task, always run full `npm run validate`.
- After visual changes, capture a screenshot in `.logs/` or `test-results/screenshots/`.
- After gameplay changes, add or extend a Playwright scenario.
- After fixing a bug, add a regression test.
- Do not change golden artifacts without reviewing the diff.
- Integrate platform SDKs only under `js/platform/` — gameplay must use `PlatformAdapter`.
- Implement **one plan at a time**; do not start the next plan until the current one passes `npm run validate`.

## Do not change without an explicit task

- Gameplay loop (`js/main.js` orchestration)
- Physics (`js/Physics.js`, crashcat colliders)
- Vehicle behaviour (`js/Vehicle.js`)
- Controls (`js/Controls.js`)
- Camera (`js/Camera.js`)
- Track layout logic (`js/Track.js`)
- Dependency versions (unless the active plan requires it)

## Forbidden without a dedicated plan

- Portal / platform SDK integration wired into gameplay
- Debug globals or cheat APIs exposed on `window`
- Mass TypeScript migration of game files
- Disabling `checkJs`, whole-file `@ts-ignore`, or repo-wide ESLint ignores

## Definition of done

A task is **done** when:

1. Scope matches the active plan only (no drive-by refactors).
2. `npm run validate` exits 0 (Plan 05+).
3. For Plan 03+: `npm run test:determinism` exits 0.
4. For Plan 04+: `npm run test:e2e` and `npm run test:e2e:prod` exit 0.
5. Browser smoke check passes when UI/audio/controls were touched.
6. Report written to `.logs/<plan-id>.md` if the plan requires it.
7. One focused commit with a clear message (unless the plan says otherwise).

## Upstream conventions

See `docs/UPSTREAM-CONVENTIONS.md` and `CLAUDE.md` for GridMap scale, collider rules, and module layout.
