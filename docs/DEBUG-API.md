# Debug API

Available when `test=1` and/or `debug=1` (dev server always enables debug via `enableDebugApi`).

## Globals

| Global | Meaning |
|--------|---------|
| `window.__GAME_READY__` | `true` after successful `GameApp.init()` |
| `window.__GAME_DEBUG__` | `DebugBridge` instance |
| `window.__GAME_BOOT_ERROR__` | Boot failure payload |

Production build without flags: `__GAME_DEBUG__` is **undefined**.

## DebugBridge (v9)

| Method | Purpose |
|--------|---------|
| `getState()` | Snapshot: vehicle, input, lap, rendering, frame |
| `getErrors()` | `ErrorCollector` entries |
| `getPhysicsInfo()` | `{ vehicleContacts, crashed }` |
| `getAssetStatus()` | Models + `customMapLoaded`, `trackCellCount` |
| `getRendererInfo()` | Three.js renderer stats |
| `getGhostInfo()` | Ghost recording visibility / pose / sync mode / `recorderActive` / scene count |
| `getPlayerTelemetry()` | Current player input/pose/speed/track/opponent telemetry JSON, or `null` when disabled |
| `downloadPlayerTelemetry()` | Download the current player telemetry as JSON |
| `step(n)` | Advance `n` fixed frames |
| `pause()` / `resume()` | Simulation gate |
| `restart()` | Reset vehicle + lap (keeps best / ghost) |
| `resetBestLap()` | Clear current-track Solo PB, splits, time-medal state, and ghost |
| `setInput()` / `clearInput()` | Determinism harness only |
| `setSeed(n)` | Reseed RNG |
| `teleportToSpawn()` | Snap vehicle to spawn |
| `destroyGame()` / `rebootGame()` | Lifecycle tests |
| `induceFallForTest()` | Test-only crash precondition |
| `openLobby()` / `closeLobby()` / `isLobbyOpen()` | Lobby overlay control (test hooks; lobby never opens at boot in test mode) |

### Bot methods

| Method | Purpose |
|--------|---------|
| `getBots()` | Stable roster: bot ID, profile, derived seed, model |
| `getBotState(botId)` | AI, progress, speed, trajectory, target/gap/pass side, corridor risks, confirmation, tactical and recovery state |
| `getBotInput(botId)` | Last normalized bot controls |
| `getBotTelemetry(botId)` | Tick-derived lap/recovery/contact, confirmed/aborted pass and tactical-time metrics |
| `getTrackNavigation()` | Canonical immutable navigation model as debug JSON |
| `getSimulationTick()` | Current fixed simulation frame |
| `getBotStateHash()` | Current deterministic hash + 30-tick series |
| `getBotReplay()` | Current replay metadata and cloned frames |
| `setSelectedBot(botId)` | Select bot for read-only visualization |
| `setBotTrackPoseForTest(...)` | Test-only controlled recovery precondition |
| `setBotTrackSpeedForTest(botId, s, lateral, speed)` | Test-only pose + forward speed |
| `setPlayerActiveForTest(active)` | Test-only clean solo pace setup |

Player telemetry is enabled with `playerTelemetry=1`, sampled at 20 Hz, and
downloads automatically when the configured race distance is complete. In Solo,
`laps=5` acts as the telemetry capture length. Press `F9` for a partial export.
`playerGrid=last` assigns the player to the final grid slot without changing grid
geometry.

The bot getters and `setSelectedBot()` are read-only. The two pose/activity
helpers throw outside `?test=1` and are not gameplay APIs.

## DOM debug UI

When `enableDebugApi` is on, `GameApp` mounts:

- `#perf-overlay` (top-right below `#hud-controls`, `data-testid="perf-overlay"`): FPS, frame ms, draw calls, triangles, estimated verts (`tris * 3`), geometries, textures. Details expand downward and stay bounded by the viewport. Draw/tris/verts accumulate the whole frame including bloom/post-FX (`renderer.info.autoReset = false`). Below that, a per-model list (`data-testid="perf-overlay-models"`) shows authored/scene tris and verts by `userData.modelId` (not frustum-culled GPU submits).
- `#bot-debug-overlay` (right side, `data-testid="bot-debug-overlay"`) when `botDebug=1`: selected-bot path, nine trajectory candidates, input, target/gap/side, corridor risks, pass confirmation, `racingLinePhase` / `plannedRacingOffset`, `pressurePhase` / `pressureTargetId` / `pressureAbortReason`, and recovery diagnostics. The matching Three.js lines/markers are read-only.

`resetBestLap()` remains API-compatible, but no reset button is mounted in the
gameplay HUD. The player-facing action is in Lobby → Garage → Player data.

## Test URL

    ?test=1&debug=1&mute=1&seed=123&opponents=3&botDifficulty=medium&botSeed=12345&botDebug=1&playerTelemetry=1

See `docs/TESTING.md` for Playwright usage, `docs/FEATURES.md` for what reset
clears, and `docs/bots/DEBUGGING.md` for bot diagnostics.
