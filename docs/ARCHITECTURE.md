# Architecture

JavaScript port of Kenney Starter Kit Racing (Godot 4.6) using Three.js and crashcat.

## Entry points

| File | Role |
|------|------|
| `index.html` | Game — loads `js/main.js` via Vite |
| `editor.html` | Track editor — grid placement, exports map query param |

## Bootstrap

`js/main.js` → `parseRuntimeMode()` → `createPlatform()` → `GameApp.init()` / `start()`.

`GameApp` (`js/app/GameApp.js`) owns scene setup, physics world, audio, render/sim loop, lap timer, ghost, HUD, and debug bridge. Do not treat `main.js` as the game loop owner.

## Module map (`js/`)

| Module | Responsibility |
|--------|----------------|
| `main.js` | Bootstrap only |
| `app/GameApp.js` | Scene, physics, loop, feature wiring |
| `app/RuntimeMode.js` | URL flags, `storageKey()`, quality/test mode |
| `Loader.js` | GLB loading |
| `Track.js` | GridMap layout, piece placement, spawn |
| `Physics.js` | Wall colliders, sphere body (crashcat) |
| `Vehicle.js` | Arcade vehicle motion, drift, wheel visuals |
| `Controls.js` | Keyboard / touch input |
| `Camera.js` | Chase camera |
| `Particles.js` | Smoke trails |
| `DriftMarks.js` | Tire marks on track |
| `Audio.js` | Spatial mix, engine worklet, impacts, skid |
| `EngineWorklet.js` | Procedural engine DSP (also `public/js/`) |
| `ImpactSound.js` | Offline-rendered impact buffers |
| `LapTimer.js` | Lap timing + medal chips DOM |
| `TrackMedals.js` | Medal thresholds / ranking |
| `GhostCar.js` | Visual-only ghost mesh |
| `GhostRecorder.js` | Sample / encode / persist best-lap ghost |
| `GhostPlayer.js` | Lap-synced playback |
| `ui/hud.css` | Shared HUD tokens and styles |
| `ui/Speedometer.js` | Speed HUD |
| `ui/MedalToast.js` | Medal unlock toast queue |
| `settings/PlayerPreferences.js` | Persisted prefs (speed unit) |
| `debug/DebugBridge.js` | `window.__GAME_DEBUG__` |
| `platform/` | `PlatformAdapter` + standalone/mock |

Feature behavior details: `docs/FEATURES.md`.

## Build pipeline

```
source HTML + js/  →  Vite  →  dist/
assets in public/  →  copied verbatim (base: './')
```

- Dev/preview bind `127.0.0.1:4173`
- Production bundles JS; AudioWorklet loaded from `public/js/EngineWorklet.js`

## Physics boundary

- **crashcat** provides rigid bodies and contact callbacks
- Wall shapes approximate Godot `ConcavePolygonShape3D` data with cuboids
- Gameplay code reads/writes `Vehicle.spherePos` and `rigidBody` — do not replace without a physics plan

## Agent boundaries

See `AGENTS.md`. Frozen: Vehicle / Physics / Controls / Camera / Track layout (unless the task says otherwise). Fair game: `GameApp`, lap timer, ghost, medals, `js/ui/*`.

## Related docs

- `docs/FEATURES.md` — lap, medals, ghost, speedometer, storage keys
- `docs/UI.md` — HUD visual contract
- `docs/UPSTREAM-CONVENTIONS.md` — grid scale, colliders, orientation map
- `docs/TESTING.md` — validation commands
- `docs/DEBUG-API.md` — test harness API
