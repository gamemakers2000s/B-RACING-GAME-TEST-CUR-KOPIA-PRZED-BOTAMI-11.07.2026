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
| `npm run preview` | Serve `dist/standalone/` locally |
| `npm run typecheck` | TypeScript checker on JS (`checkJs`) |
| `npm run lint` | ESLint |
| `npm run test:unit` | Vitest unit tests |
| `npm run test:determinism` | Fixed-step determinism gate (fresh standalone build for production preview) |
| `npm run test:determinism:reuse` | Determinism gate reusing `dist/standalone/` (internal; used by `validate`) |
| `npm run test:smoke` | Playwright smoke (single spec) |
| `npm run test:e2e` | Playwright E2E (dev server) |
| `npm run test:e2e:prod` | Fresh `build:standalone` + Playwright E2E (preview) |
| `npm run test:e2e:prod:reuse` | Playwright E2E only — requires existing `dist/standalone/` (internal; used by `validate`) |
| `npm run check:size` | Build size report vs `config/build-budgets.json` |
| `npm run check:external` | Playwright external-request gate (standalone) |
| `npm run check` | typecheck + lint + unit tests |
| `npm run validate:base` | `check` + `check:no-cdn` + `build:standalone` |
| `npm run validate` | Full integration gate: one build in `validate:base`, then `:reuse` determinism and E2E |

## Reading order

1. `README.md` — quick start and layout
2. `AGENTS.md` (this file)
3. `docs/ARCHITECTURE.md`
4. `docs/FEATURES.md`
5. `docs/UI.md`
6. `docs/DEBUG-API.md`
7. `docs/TESTING.md`
8. `docs/PERFORMANCE.md`
9. `docs/PLATFORM-INTEGRATION.md`
10. `docs/UPSTREAM-CONVENTIONS.md`
11. `HANDOFF.md` — short status pointer (optional)

## Required workflow

- Start with `npm run check`, then run the smallest gameplay/browser gate that covers the changed area.
- Run full `npm run validate` before a release or integration handoff; do not use it as the default loop after each small edit.
- After visual changes, capture a screenshot in `test-results/screenshots/` when useful for review.
- After gameplay changes, add or extend a Playwright scenario (see feature → spec map in `docs/FEATURES.md`).
- After fixing a bug, add a regression test.
- Do not change golden artifacts without reviewing the diff.
- Integrate platform SDKs only under `js/platform/` — gameplay must use `PlatformAdapter`.

## Do not change without an explicit task

- Gameplay loop orchestration in `js/main.js` (bootstrap only — prefer `GameApp` for loop/feature work)
- Physics (`js/Physics.js`, crashcat colliders)
- Vehicle behaviour (`js/Vehicle.js`)
- Controls (`js/Controls.js`)
- Camera (`js/Camera.js`)
- Track layout logic (`js/Track.js`)
- Dependency versions (unless the active plan requires it)

**Not frozen** (edit when the task targets them): `js/app/GameApp.js`, `LapTimer.js`, ghost modules, `TrackMedals.js`, `js/ui/*`, `js/settings/*`.

## Forbidden without a dedicated plan

- Portal / platform SDK integration wired into gameplay
- **New** debug globals or cheat APIs on `window` (existing `__GAME_DEBUG__` / `__GAME_READY__` under test/debug are allowed)
- Mass TypeScript migration of game files
- Disabling `checkJs`, whole-file `@ts-ignore`, or repo-wide ESLint ignores

## Definition of done

A task is **done** when:

1. Scope matches the task only (no drive-by refactors).
2. The proportionate checks pass: `npm run check` plus the smallest relevant gameplay or browser gate.
3. Full `npm run validate` exits 0 when the task is an integration or release handoff.
4. Browser smoke check passes when UI/audio/controls were touched.
5. One focused commit with a clear message (unless the task says otherwise).

## Upstream conventions

See `docs/UPSTREAM-CONVENTIONS.md` for GridMap scale, collider rules, and module layout.
