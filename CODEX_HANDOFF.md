# Codex handoff — Starter Kit Racing

**Current status:** Production baseline (standalone)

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
| `npm run validate` | **Full integration gate** — one standalone build, then `:reuse` determinism and E2E |
| `npm run check` | Default fast loop: typecheck + lint + unit |
| `npm run test:e2e` | Dev-server E2E |
| `npm run test:e2e:prod` | Fresh `build:standalone` + preview E2E |
| `npm run build:standalone` | `dist/standalone/` |

Public commands always use a fresh build. `:reuse` variants are internal pipeline steps after `validate:base`.

Use `check` and the smallest test that covers a change while developing. Reserve `validate` for integration or release handoffs.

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

## Build variant

| Mode | Output | Adapter |
|------|--------|---------|
| `standalone` | `dist/standalone/` | `StandalonePlatform` |

Budgets: `config/build-budgets.json` (initial payload + `check-build-size.mjs`).

## Known limitations

- Default track infinite ground — fall tests use `induceFallForTest()` after keyboard attempt
- No golden WebGL screenshot CI gate yet

## Deferred decisions

- Cloud save schema
- Ad frequency / monetization
- Golden screenshot regression

## Recommended first Codex gameplay task

**Lap timer HUD accuracy in test mode** — add a Playwright scenario asserting `lap.currentTime` advances monotonically over `step(60)` with fixed throttle input; acceptance: new spec and `npm run check` pass, then run `npm run validate` when the task is handed off as an integrated change; screenshot optional.

## Agent reading order

1. `README.md` 2. `AGENTS.md` 3. This file 4. `docs/ARCHITECTURE.md` 5. `docs/TESTING.md`
