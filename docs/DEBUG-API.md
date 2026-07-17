# Debug API

Available when `test=1` and/or `debug=1` (dev server always enables debug via `enableDebugApi`).

## Globals

| Global | Meaning |
|--------|---------|
| `window.__GAME_READY__` | `true` after successful `GameApp.init()` |
| `window.__GAME_DEBUG__` | `DebugBridge` instance |
| `window.__GAME_BOOT_ERROR__` | Boot failure payload |

Production build without flags: `__GAME_DEBUG__` is **undefined**.

## DebugBridge (v1)

| Method | Purpose |
|--------|---------|
| `getState()` | Snapshot: vehicle, input, lap, rendering, frame |
| `getErrors()` | `ErrorCollector` entries |
| `getPhysicsInfo()` | `{ vehicleContacts, crashed }` |
| `getAssetStatus()` | Models + `customMapLoaded`, `trackCellCount` |
| `getRendererInfo()` | Three.js renderer stats |
| `getGhostInfo()` | Ghost recording visibility / pose / sync mode / `recorderActive` / scene count |
| `step(n)` | Advance `n` fixed frames |
| `pause()` / `resume()` | Simulation gate |
| `restart()` | Reset vehicle + lap (keeps best / ghost) |
| `resetBestLap()` | Clear best lap, medals, ghost storage + in-memory ghost |
| `setInput()` / `clearInput()` | Determinism harness only |
| `setSeed(n)` | Reseed RNG |
| `teleportToSpawn()` | Snap vehicle to spawn |
| `destroyGame()` / `rebootGame()` | Lifecycle tests |
| `induceFallForTest()` | Test-only crash precondition |

## DOM debug UI

When `enableDebugApi` is on, `GameApp` mounts `#debug-reset-best` (bottom-left, `data-testid="debug-reset-best"`). Same action as `resetBestLap()`.

## Test URL

    ?test=1&debug=1&mute=1&seed=123

See `docs/TESTING.md` for Playwright usage and `docs/FEATURES.md` for what reset clears.
