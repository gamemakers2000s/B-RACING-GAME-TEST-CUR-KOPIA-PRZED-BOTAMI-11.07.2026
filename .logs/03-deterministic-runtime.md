# Plan 03 — Deterministic runtime and debug API

**Branch:** `refactor/03-deterministic-runtime`  
**Date:** 2026-07-11  
**Status:** PASS

## Lifecycle

`js/main.js` bootstraps `GameApp`:

1. `parseRuntimeMode()` from URL + `import.meta.env`
2. `await app.init()` — scene, physics, models; `ErrorCollector.attach()` in constructor
3. `app.start()` — `requestAnimationFrame` in normal mode; no auto loop in `test=1`

Contract: `init`, `start`, `pause`, `resume`, `restart`, `destroy`.

## Test mode

Query: `?test=1&debug=1&mute=1&seed=123`

- `data-test-mode="true"` on `<html>`
- Fixed step `1/60` via `GameClock` + `stepSimulation`
- No audio, no touch UI, test localStorage prefix `racing.test.`
- `SeededRandom` drives smoke particles (not all `Math.random()`)

## localStorage namespaces

| Data | Normal | Test |
|------|--------|------|
| Drift marks | `racing.driftMarks.*` | `racing.test.driftMarks.*` |
| Best lap | `racing.bestLap.*` | `racing.test.bestLap.*` |

## Example snapshot (determinism run, seed 123, 120 throttle + 60 steer steps)

```json
{
  "ready": true,
  "mode": "test",
  "frame": 180,
  "simulationTime": 3,
  "vehicle": {
    "position": [-2.5788, 0.4088, 20.8589],
    "velocity": [-9.0974, 0, -3.8482],
    "speed": 9.8778,
    "heading": -0.0601,
    "angularSpeed": -3.9363,
    "grounded": true,
    "crashed": false
  },
  "input": { "steer": 1, "throttle": 1, "source": "determinism" },
  "errors": []
}
```

Two identical Playwright runs (single page + reload) — diff `0` at epsilon `0.0001`.  
`restart()` reproduces the same snapshot after full physics/input reset.

## Validation

| Command | Result |
|---------|--------|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm run test:unit` | PASS (44 tests) |
| `npm run test:determinism` | PASS (reload, step, pause, restart, localStorage, production) |
| `npm run build` | PASS |
| `npm run validate:base` | PASS |

## `Math.random()` still used (known)

| File | Usage |
|------|-------|
| `js/Audio.js` | Skid/impact synthesis and playback variation |
| `js/Particles.js` | Smoke emit jitter when **not** in test mode |

Audio is disabled in `test=1`; particles use `SeededRandom` in test mode.

## Limitations

- Normal-mode `simulationTime` in `getState()` uses fixed-step frame counter, not wall clock
- Determinism script uses Vite dev server on port `4175` and preview on `4176`
- Debug API requires `test=1` and/or `debug=1` and/or Vite dev build
- `restart()` recreates the sphere rigid body for deterministic physics reset

## Files added / changed

- `js/app/GameApp.js`, `js/app/RuntimeMode.js`
- `js/core/SeededRandom.js`, `js/core/GameClock.js`, `js/core/InputFormat.js`
- `js/debug/DebugBridge.js`, `js/debug/DebugState.js`, `js/debug/ErrorCollector.js`
- `scripts/check-determinism.mjs`
- `tests/unit/SeededRandom.test.js`, `RuntimeMode.test.js`, `GameClock.test.js`, `DebugState.test.js`, `InputNormalization.test.js`, `ErrorCollector.test.js`
