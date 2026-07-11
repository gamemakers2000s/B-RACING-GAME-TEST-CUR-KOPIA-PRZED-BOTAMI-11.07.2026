# Codex handoff — Starter Kit Racing

**Target tag after acceptance:** `codex-ready-v1`
**Current status:** Plan 05 — In review
**Upstream Kenney commit:** `40942fbcefc833a80db6583040fcba27e0e7e6c1` (see `.logs/baseline/upstream-commit.txt`)

## Architecture (short)

- `js/main.js` — bootstrap: `parseRuntimeMode()` → `createPlatform()` → `GameApp`
- `js/app/GameApp.js` — scene, physics, audio, render loop
- `js/debug/DebugBridge.js` — `window.__GAME_DEBUG__` (test/debug only)
- `js/platform/` — `PlatformAdapter`, `StandalonePlatform`, `MockPlatform`, `createPlatform()`
- `js/rendering/QualitySettings.js` — DPR cap, shadows, particles, drift limits
- `tests/e2e/` — Playwright gameplay validation via real input + `step(frames)`
- `tests/helpers/test.js` — auto `errorWatch` fixture

## Commands

| Command | When |
|---------|------|
| `npm ci` | Clean install |
| `npm run dev` | Local dev server |
| `npm run validate` | **Canonical full gate** (CI, before/after tasks) |
| `npm run check` | Fast: typecheck + lint + unit |
| `npm run test:e2e` | Dev-server E2E |
| `npm run test:e2e:prod` | Standalone build + preview E2E |
| `npm run build:standalone` | `dist/standalone/` |
| `npm run build:poki` / `build:crazygames` | Portal variants (adapter placeholder) |

## Test mode URL

    http://127.0.0.1:4173/?test=1&debug=1&mute=1&seed=123

- Fixed `1/60` step via `__GAME_DEBUG__.step(n)`
- No audio; deterministic RNG; isolated `localStorage` prefix `racing.test.*`

## Debug API

See `docs/DEBUG-API.md`. Not exposed in normal production (`__GAME_DEBUG__` undefined).

## Playwright control

- Keyboard / CDP touch for player input
- `GamePage` helper: `open()`, `step()`, `getState()`, `screenshot()`
- Global `errorWatch` fixture after every test

## Build variants

| Mode | Output | Adapter |
|------|--------|---------|
| `standalone` | `dist/standalone/` | `StandalonePlatform` |
| `poki` | `dist/poki/` | Standalone placeholder |
| `crazygames` | `dist/crazygames/` | Standalone placeholder |

Budgets: `config/build-budgets.json` (initial payload + `check-build-size.mjs`).

## Known limitations

- Portal SDKs not integrated (see `TASKS.md`)
- Default track infinite ground — fall tests use `induceFallForTest()` after keyboard attempt
- No golden WebGL screenshot CI gate yet

## Deferred decisions

- Poki / CrazyGames SDK wiring
- Cloud save schema
- Ad frequency / monetization
- Golden screenshot regression

## Recommended first Codex gameplay task

**Lap timer HUD accuracy in test mode** — add Playwright scenario asserting `lap.currentTime` advances monotonically over `step(60)` with fixed throttle input; acceptance: new spec passes, `npm run validate` green, screenshot optional.

## Agent reading order

1. `AGENTS.md` 2. `PLAN.md` 3. This file 4. `docs/ARCHITECTURE.md` 5. `docs/TESTING.md` 6. `.logs/`
