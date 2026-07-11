# Debug API

Available when `test=1` and/or `debug=1` (dev server always enables debug).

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
| `step(n)` | Advance `n` fixed frames |
| `pause()` / `resume()` | Simulation gate |
| `restart()` | Reset vehicle + lap |
| `setInput()` / `clearInput()` | Determinism harness only |
| `setSeed(n)` | Reseed RNG |
| `destroyGame()` / `rebootGame()` | Lifecycle tests |
| `induceFallForTest()` | Test-only crash precondition |

## Test URL

    ?test=1&debug=1&mute=1&seed=123

See `docs/TESTING.md` for Playwright usage.
