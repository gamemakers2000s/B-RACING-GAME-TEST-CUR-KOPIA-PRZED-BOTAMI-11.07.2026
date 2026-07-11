# PLAN 03 — Deterministic runtime and debug API

## Summary

Introduce a controlled runtime for agents, automated tests, and debugging: fixed seed, manual simulation steps, programmatic input, serializable game state, and error collection — without changing normal gameplay behaviour.

**Branch:** `refactor/03-deterministic-runtime`
**Base:** `chore/02-agent-contract-and-quality`
**Report:** `.logs/03-deterministic-runtime.md`

---

## Goals

1. Extract game lifecycle from `js/main.js` into `GameApp` with explicit `init`, `start`, `pause`, `resume`, `restart`, `destroy`.
2. Parse runtime flags from URL (`test`, `debug`, `mute`, `seed`, `quality`, `map`).
3. Expose `window.__GAME_DEBUG__` only in dev or when `test=1` / `debug=1`.
4. Guarantee deterministic fixed-step simulation in test mode for replay and snapshot comparison.
5. Namespace `localStorage` keys so test runs cannot clobber normal player data.
6. Provide a Playwright determinism gate (`npm run test:determinism`).

## Non-goals

- Vehicle tuning, collider shapes, track layout, graphics overhaul
- Portal / platform SDK integration
- TypeScript migration of game files
- Replacing every `Math.random()` call (audio remains non-deterministic but is disabled in test mode)

---

## Architecture

```text
js/main.js          thin bootstrap → GameApp
js/app/
  GameApp.js        scene, physics, loop, restart contract
  RuntimeMode.js    URL params, storage namespace
js/core/
  SeededRandom.js   mulberry32 PRNG
  GameClock.js      frame counter, fixed step in test mode
  InputFormat.js    normalized steer/throttle/brake/reverse
js/debug/
  DebugBridge.js    window.__GAME_DEBUG__ surface
  DebugState.js     buildGameState, captureSnapshot, validation
  ErrorCollector.js global error / rejection hook
```

### Lifecycle contract

```text
const runtime = parseRuntimeMode(searchParams, import.meta.env);
const app = new GameApp({ runtime });
await app.init();   // load assets, build track, attach ErrorCollector
app.start();        // rAF loop in normal mode; idle in test=1
app.pause();
app.resume();
app.restart();      // deterministic reset (see below)
app.destroy();      // detach listeners, remove debug global
```

`window.__GAME_READY__` is set `true` after successful `init`. Boot failures set `window.__GAME_BOOT_ERROR__`.

### Normal vs test mode

| Area | Normal | Test (`test=1`) |
|------|--------|-----------------|
| Loop | `requestAnimationFrame` + `THREE.Timer` delta | Manual `step(n)` only |
| Timestep | `min(delta, 1/30)` | Fixed `1/60` |
| Audio | On (unless `mute=1`) | Off |
| Touch UI | On | Off |
| Particles RNG | `Math.random()` | `SeededRandom` from `seed` |
| localStorage | `racing.*` | `racing.test.*` |
| Drift marks key | `racing.driftMarks.<trackId>` | `racing.test.driftMarks.<trackId>` |
| Best lap key | `racing.bestLap.<trackId>` | `racing.test.bestLap.<trackId>` |

### URL parameters

| Param | Effect |
|-------|--------|
| `test=1` | Test mode (see table above) |
| `debug=1` | Expose `window.__GAME_DEBUG__` |
| `mute=1` | Skip audio init (`test=1` implies mute) |
| `seed=<int>` | Seed for `SeededRandom` (default `12345`) |
| `quality=<value>` | Reserved for future quality presets |
| `map=<encoded>` | Custom track cells |

Example test URL: `/?test=1&debug=1&mute=1&seed=123`

### Debug API (`window.__GAME_DEBUG__`)

Available when `import.meta.env.DEV` **or** `test=1` **or** `debug=1`. **Not** exposed in production preview builds without those flags.

| Method | Description |
|--------|-------------|
| `getState()` | Validated, rounded snapshot (same pipeline as `captureSnapshot`) |
| `captureSnapshot()` | JSON-serializable state; throws on NaN/Infinity |
| `getErrors()` | Collected runtime errors |
| `getRendererInfo()` | Three.js renderer stats |
| `getAssetStatus()` | Model load progress |
| `pause()` / `resume()` | Simulation pause |
| `step(frames)` | Advance N fixed frames (test mode) |
| `restart()` | Deterministic reset |
| `setInput(input)` | Inject normalized input |
| `clearInput()` | Clear test input |
| `setSeed(seed)` | Reset PRNG and `runtime.seed` |
| `teleportToSpawn()` | Reset vehicle to spawn |

### Deterministic `restart()`

`GameApp.restart()` must:

1. Remember whether the game was paused.
2. `pause()`, `clock.stop()`, `clock.reset()`, `clock.start()`.
3. `rng.reset(runtime.seed)`.
4. `lapTimer.reset()` — lap counter, timers, visited cells.
5. `controls.clearTestInput()`.
6. `particles.clear()`, `driftMarks.clear()`.
7. `teleportToSpawn()`.
8. Restore paused state if it was paused before restart.

### Debug state validation

`captureSnapshot()` pipeline:

1. Build raw state (unrounded numbers).
2. `validateSerializableState(raw)` — reject NaN/Infinity.
3. `roundValue(raw)` — `roundNumber` throws on non-finite values.
4. `validateSerializableState(rounded)` again.

`getState()` uses the same validated output.

### Error collection

`ErrorCollector` attaches to `window` in `GameApp` constructor (before `init`). Records:

- `error` events (`event.error ?? event.message`)
- `unhandledrejection` events (`event.reason`)

`stepSimulation()` wraps updates in `try/catch`, records, and rethrows.

Detached in `GameApp.destroy()`.

### First normal frame timing

In `start()`:

```javascript
this.clock.start();
if (this.runtime.test) return;
this._timer.reset();  // THREE.Timer — avoid stale delta on first rAF
this._raf = requestAnimationFrame(this._animate);
```

---

## Files to add / modify

### New

- `js/app/GameApp.js`, `js/app/RuntimeMode.js`
- `js/core/SeededRandom.js`, `GameClock.js`, `InputFormat.js`
- `js/debug/DebugBridge.js`, `DebugState.js`, `ErrorCollector.js`
- `scripts/check-determinism.mjs`
- `tests/unit/SeededRandom.test.js`, `RuntimeMode.test.js`, `GameClock.test.js`, `DebugState.test.js`, `InputNormalization.test.js`, `ErrorCollector.test.js`

### Modified

- `js/main.js` — thin bootstrap
- `js/Controls.js` — `setTestInput` / `clearTestInput`
- `js/Particles.js` — optional `SeededRandom`, `clear()`
- `js/DriftMarks.js` — configurable `storagePrefix`, `clear()`
- `js/LapTimer.js` — configurable `storagePrefix`, `reset()`
- `package.json` — `test:determinism` script
- `types/ambient.d.ts` — `__GAME_DEBUG__`, `__GAME_READY__`
- `AGENTS.md`, `PLAN.md`, `.logs/03-deterministic-runtime.md`

---

## Tests

### Unit (`npm run test:unit`)

- `SeededRandom` — same seed → same sequence
- `RuntimeMode` — param parsing, storage namespace
- `GameClock` — frame/step counter
- `InputFormat` — normalization
- `DebugState` — rounding, NaN/Infinity throw, `captureSnapshot` validation
- `ErrorCollector` — record, attach/detach, clear
- DriftMarks namespace via `storageKey(runtime, 'driftMarks.')`

### Determinism gate (`npm run test:determinism`)

Playwright script spawns local Vite (no `shell: true`) on port `4175`, single `BrowserContext` + `Page`:

| Check | Assertion |
|-------|-----------|
| Reload determinism | Same scenario twice (page reload between) → identical snapshots at ε=0.0001 |
| `step(60)` | `frame_before + 60 === frame_after` |
| `pause` | `step(60)` while paused → frame and vehicle position unchanged |
| `restart` | Scenario → `restart()` → same scenario → identical snapshot |
| localStorage | Sentinel in `racing.driftMarks.*` unchanged; test writes only under `racing.test.*` |
| `getErrors()` | Empty after each scenario |
| Production | `npm run build` + preview on port `4176`, no query params → `__GAME_DEBUG__ === undefined` |

Cleanup uses `process.exitCode = 1` (never `process.exit()` inside `try/finally`).

---

## Acceptance criteria

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:determinism
npm run build
npm run validate:base
git diff --check
```

### Definition of done (Plan 03+)

- `npm run validate:base` exits 0
- `npm run test:determinism` exits 0
- One commit on `refactor/03-deterministic-runtime` above Plan 02 base
- Report in `.logs/03-deterministic-runtime.md` with Status PASS

---

## Known limitations

| Item | Notes |
|------|-------|
| `Math.random()` in `Audio.js` | Disabled in test mode |
| `Math.random()` in `Particles.js` | Only when not in test mode |
| `simulationTime` in normal mode | Frame-based counter, not wall clock |
| Drift mark persistence | Cleared on `restart()`; test namespace isolated |

---

## Commit policy

Single squashed commit on top of `chore/02-agent-contract-and-quality`:

```text
feat: add deterministic runtime and debug bridge
```

Verify:

```bash
test "$(git rev-parse HEAD^)" = "$(git rev-parse chore/02-agent-contract-and-quality)"
test "$(git rev-list --count chore/02-agent-contract-and-quality..HEAD)" = "1"
```

Push with `--force-with-lease` only after full PASS.
