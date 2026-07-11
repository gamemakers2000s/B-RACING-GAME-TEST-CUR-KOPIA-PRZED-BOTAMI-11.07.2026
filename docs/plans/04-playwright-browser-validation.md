# PLAN 04 — Playwright browser validation

## Summary

Add Playwright E2E tests around the Plan 03 debug API: real keyboard/pointer input, fixed `step(frames)` simulation, debug-state assertions, screenshots, and global error collection — on both dev and production preview builds.

**Branch:** `test/04-playwright-browser-validation`  
**Base:** `refactor/03-deterministic-runtime`  
**Report:** `.logs/04-playwright-browser-validation.md`

## Goals

1. `playwright.config.js` (dev) and `playwright.production.config.js` (preview).
2. `GamePage` helper wrapping `window.__GAME_DEBUG__`.
3. `ErrorWatch` for page/console/network/boot/game errors with explicit allowlist.
4. E2E specs: smoke, keyboard, touch (mobile), physics, lifecycle, editor, production.
5. npm scripts: `test:smoke`, `test:e2e`, `test:e2e:prod`, etc.

## Test rules

- Player actions via Playwright keyboard/pointer — not `setInput()` for gameplay tests.
- Assertions via `getState()` / `getErrors()` — not screenshots alone.
- No `waitForTimeout` for simulation; use `step(frames)`.
- Fixed seed `123` per test via `test=1&debug=1&mute=1`.
- Fresh browser context per test (Playwright default).
- Error check at end of every scenario.

## GamePage API

| Method | Purpose |
|--------|---------|
| `open(options)` | Navigate with default test query |
| `waitUntilReady()` | `__GAME_READY__ === true` |
| `getState()` / `getErrors()` | Debug bridge |
| `step(frames)` | Fixed simulation |
| `restart()` / `pause()` / `resume()` | Lifecycle |
| `screenshot(name)` | `test-results/screenshots/<name>.png` |
| `assertNoUnexpectedErrors()` | ErrorWatch + ErrorCollector |

## URL flags

| Param | Effect |
|-------|--------|
| `test=1` | Fixed step, no audio, test storage |
| `debug=1` | `window.__GAME_DEBUG__` |
| `mute=1` | Skip audio |
| `seed=123` | Deterministic RNG |
| `touch=1` | Enable touch UI in test mode |

## Playwright config

- Dev: spawns Vite via `node "<viteBin>" --host 127.0.0.1 --port 4173` (paths with spaces safe).
- Production: `vite preview` after `npm run build`.
- Chromium + SwiftShader for stable headless WebGL.
- Desktop 1280×720; mobile project for touch spec (iPhone 13 viewport, Chromium).
- `reuseExistingServer: false` — avoids stale dev server on Windows.
- Screenshot on failure, trace on first retry, video on failure.

## Spec files

| File | Coverage |
|------|----------|
| `smoke.spec.js` | Boot, canvas, assets, first frame |
| `keyboard-input.spec.js` | ArrowUp/Left/Right, restart |
| `touch-input.spec.js` | Pointer gestures, release, cancel, viewport |
| `physics.spec.js` | Wall collision, fall recovery |
| `lifecycle.spec.js` | Pause/resume, blur, reboot, single canvas |
| `editor.spec.js` | Editor → Play → custom `map=` |
| `production.spec.js` | No debug in prod; flags; relative URLs; worklet; editor |

## Acceptance

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:determinism
npm run test:smoke
npm run test:e2e
npm run test:e2e:prod
npm run validate:base
```

## Game changes (test support)

- `touch=1` enables touch UI in test mode (`RuntimeMode.touchUi`).
- Skip light-probe bake in `test=1` (faster, stable headless boot).
- `DebugBridge.destroyGame()` / `rebootGame()` for lifecycle tests.
- `GameApp.destroy()` removes WebGL canvas from DOM.

## Out of scope

- Golden WebGL screenshot CI gate.
- Gameplay tuning changes.
- Replacing `check-determinism.mjs` (kept as separate gate).
