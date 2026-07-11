# Plan 04 — Playwright browser validation

**Branch:** `test/04-playwright-browser-validation`  
**Date:** 2026-07-11  
**Status:** PASS

## Summary

Playwright E2E suite exercises real keyboard/CDP touch input, fixed `step(frames)` simulation, `window.__GAME_DEBUG__` assertions, screenshots, and a global `errorWatch` fixture on dev (Vite) and production (`vite preview`) builds.

## Config

| File | Server | Notes |
|------|--------|-------|
| `playwright.config.js` | Vite dev `:4173` | Desktop + mobile projects, SwiftShader |
| `playwright.production.config.js` | `vite preview` `:4173` | Same projects after `npm run build` |

- Workers: `resolvePlaywrightWorkers()` — half of logical CPU cores (override `PLAYWRIGHT_WORKERS` / `PLAYWRIGHT_MAX_WORKERS`)
- `reuseExistingServer: false` — avoids stale dev server on Windows
- Timeout 120s; screenshot on failure, trace on first retry, video on failure

## Helpers

| Module | Role |
|--------|------|
| `tests/helpers/test.js` | Extended `test` fixture with `{ auto: true }` `errorWatch`: attaches to page + popups, asserts `getErrors()` + boot/network/console after every test |
| `tests/helpers/GamePage.js` | `open`, `waitUntilReady`, `getState`, `getPhysicsInfo`, `step`, `screenshot` (`step(0)` render before capture) |
| `tests/helpers/ErrorWatch.js` | `pageerror`, `console.error`, `requestfailed`, 4xx; allowlist only (no blanket `ERR_ABORTED` ignore) |
| `tests/helpers/touchCdp.js` | CDP `Input.dispatchTouchEvent` helpers |
| `tests/helpers/listenerTracker.js` | `addInitScript` hook counting `keydown`/`keyup`/`blur` listeners |
| `tests/helpers/constants.js` | Seed `123`, default query `test=1&debug=1&mute=1`, screenshot dir |

## Scenarios

| Spec | Scenarios | Input method | Typical duration (dev) |
|------|-----------|--------------|------------------------|
| `smoke.spec.js` | Boot, canvas, assets, `render.calls > 0` | — | ~3–19s |
| `keyboard-input.spec.js` | ArrowUp accel, ArrowLeft/Right steer, restart | Playwright keyboard | ~8–15s each |
| `touch-input.spec.js` | Steer zone touch, release, cancel | CDP touch (mobile project) | ~10–15s |
| `physics.spec.js` | `vehicleContacts` increase on wall hit; fall precondition + restart | Keyboard + `step` | ~11–25s each |
| `lifecycle.spec.js` | Pause/resume, blur clears input, listener leak check on reboot | Keyboard + debug API | ~6–16s each |
| `editor.spec.js` | Editor drag-draw → Play → `customMapLoaded` + `trackCellCount > 1` | UI + popup | ~29–47s |
| `production.spec.js` | No debug without flags; `?seed=123` prod boot; relative URLs; worklet; editor | — | skipped on dev |

Production specs use `test.info().config.configFile` to skip when not on `playwright.production.config.js`.

## Screenshots (on success)

Written to `test-results/screenshots/`:

| File | Spec |
|------|------|
| `start.png` | smoke |
| `driving.png` | keyboard-input |
| `collision.png` | physics |
| `mobile.png` | touch-input |
| `editor.png` | editor |

## Game changes (test support)

- `touch=1` → `RuntimeMode.touchUi`; touch listeners on steer zone (pointer + touch)
- `Controls.destroy()` removes keyboard/blur handlers and touch DOM; `GameApp.destroy()` calls it
- `customMapLoaded` / `trackCellCount` on `GameApp`; exposed via `getAssetStatus()`
- `_vehicleContactCount` + `getPhysicsInfo()` for collision telemetry
- `induceFallForTest()` when default infinite ground prevents natural falls (after keyboard drive attempt)
- Skip light-probe bake when `test=1`; `DebugBridge.destroyGame()` / `rebootGame()`; canvas removed on destroy

## Flaky / environment notes

- **Port 4173 conflict:** stale Vite/Playwright `webServer` → `strictPort` failures or `__GAME_READY__` timeouts.
- **Auto fixture:** `errorWatch` uses `{ auto: true }` — verified with `__error_watch_probe__` console probe
- **Editor popup:** `#btn-play` opens popup (assert `map=`); game loads on fresh page via `__editorEncodeMap()`; closed popups skipped in teardown
- **Fall recovery:** keyboard cannot reach `y < -5` on default track; test uses `induceFallForTest()` after 900-frame drive attempt.
- **Parallel load:** occasional `Failed to fetch` on GLB during heavy parallel boot (logged by Vite, tests still pass).
- **Flaky gate:** `touch-input`, `physics`, `lifecycle`, `editor` — 5 consecutive runs PASS (50 tests).

## Validation

| Command | Result |
|---------|--------|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm run test:unit` | PASS (44 tests) |
| `npm run test:determinism` | PASS |
| `npm run test:smoke` | PASS |
| `npm run test:e2e` | PASS — 15 passed, 5 skipped (prod specs on dev) |
| `npm run test:e2e:prod` | PASS — 20 passed |
| `npm run validate:base` | PASS |
| Flaky specs ×5 | PASS — 50/50 |

## Out of scope (unchanged)

- Golden WebGL screenshot CI gate
- Gameplay tuning
- Replacing `check-determinism.mjs` as separate gate
