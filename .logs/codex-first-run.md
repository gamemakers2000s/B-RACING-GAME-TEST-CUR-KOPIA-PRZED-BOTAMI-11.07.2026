# Codex first-run — Session 1

**Date:** 2026-07-11 18:37:48 +02:00
**Branch:** `chore/05-production-and-codex-handoff`
**Git state before onboarding:** clean (`## chore/05-production-and-codex-handoff...origin/chore/05-production-and-codex-handoff`); this report was then added to the Plan 05 handoff commit.
**Node:** `v24.14.1`
**npm:** `11.11.0`

Git was not available through `PATH`; status was read safely through Git for Windows at `C:\Program Files\Git\cmd\git.exe`.

## Runtime and architecture

The actual bootstrap path is:

```
js/main.js
  -> parseRuntimeMode(URL, import.meta.env)
  -> createPlatform(import.meta.env)
  -> platform.init/loading lifecycle
  -> new GameApp({ runtime, platform }).init()
  -> GameApp.start() and platform.gameplayStart()
```

`createPlatform()` selects `StandalonePlatform` for `standalone`, `poki`, and `crazygames` until portal SDK work is planned; `VITE_MOCK_PLATFORM` selects `MockPlatform` for tests. `GameApp` owns scene setup, crashcat world/colliders and vehicle body, controls, audio (when enabled), rendering, particles/drift marks, camera, and `LapTimer`. Its normal animation loop advances the clock, updates physics and vehicle state, then camera/effects/audio/lap timer, then renders. Test mode uses fixed simulation: `stepSimulation(n)` advances `n` frames at the runtime fixed step and renders once.

## Validation contracts

- `npm run check` is the fast local baseline: `typecheck` + `lint` + `test:unit`.
- `npm run validate` is the canonical full gate: `validate:base` (`check`, no-CDN scan, standalone build), then determinism, production E2E, size, and every variant gate.
- `npm run check:variants` runs `check:variant:standalone`, `check:variant:poki`, and `check:variant:crazygames`; each variant gate builds that mode and applies payload/external-request checks.

## Test and debug contract

Test URL:

```
http://127.0.0.1:4173/?test=1&debug=1&mute=1&seed=123
```

In this mode `window.__GAME_DEBUG__` provides the documented debug bridge, including `getState()`, `getErrors()`, `step(n)`, pause/resume, restart, controlled input, and test fall support. The fixed-step assertion mechanism is `__GAME_DEBUG__.step(n)` at 1/60. Playwright scenarios use the `GamePage` helper (`open()`, `step()`, `getState()`, `screenshot()`) and the automatic `errorWatch` fixture, which fails a test for recorded game/boot/network/console errors.

## Plan and backlog status

- `PLAN.md`: Plans 01–04 are Done; Plan 05 is **In review** on this branch; Plan 06+ is not started. Its current gate is `npm run validate`; the listed acceptance tag is `codex-ready-v1`.
- `TASKS.md`: portal SDKs, commercial/rewarded and cloud-save tests, screenshot regression, progressive typecheck strictness, and package metadata remain deferred. No task was modified.

## Required command results (run sequentially)

| Command | Exit code | Result |
|---|---:|---|
| `npm ci` (initial) | `-4048` | Failed with Windows `EPERM` while unlinking `node_modules/@rolldown/binding-win32-x64-msvc/rolldown-binding.win32-x64-msvc.node`; an active Vite process on port `4175` held the native file. No destructive cleanup was attempted. |
| `npm ci` (rerun) | `0` | PASS after the Vite process was stopped. |
| `npx playwright install chromium` | `0` | Completed successfully; produced no additional console output. |
| `npm run test:smoke` | `0` | PASS: 1/1 test passed. |
| `npm run validate` | `0` | PASS: 52 unit tests; production E2E 22 passed with 1 expected skip; standalone, Poki, and CrazyGames variant gates all passed. |

## Difference from `.logs/05-production-and-codex-handoff.md`

The Plan 05 report records a previous green `npm run validate` (exit `0`, 51 unit tests, production E2E 22 passed/1 skipped). This Session 1 rerun is also green after the successful clean-install rerun, with 52 unit tests and the required production and variant gates passing. The initial Windows `EPERM` was an environmental file-lock caused by Vite on port `4175`; it is no longer active.

## Follow-up

No gameplay, test, plan, or dependency was changed. The mandatory validation gate is green, and the handoff is ready for Plan 05 acceptance and the target tag.
