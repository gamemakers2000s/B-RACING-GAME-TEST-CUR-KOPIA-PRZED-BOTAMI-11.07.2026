# Architecture

JavaScript port of Kenney Starter Kit Racing (Godot) using Three.js and crashcat.

## Entry points

| File | Role |
|------|------|
| `index.html` | Game — loads `js/main.js` via Vite |
| `editor.html` | Track editor — grid placement, shared validation, draft/library export |

## Bootstrap

`js/main.js` → `parseRuntimeMode()` → `createPlatform()` → `GameApp.init()` / `start()`.

`GameApp` (`js/app/GameApp.js`) owns scene setup, physics world, audio, render/sim loop, lap timer, ghost, HUD, and debug bridge. Do not treat `main.js` as the game loop owner.

## Module map (`js/`)

### Core runtime

| Module | Responsibility |
|--------|----------------|
| `main.js` | Bootstrap only |
| `app/GameApp.js` | Scene, physics, loop, feature wiring |
| `app/RuntimeMode.js` | URL flags, `storageKey()`, quality/test mode |
| `core/` | Clock, RNG, shared input helpers |
| `Loader.js` | GLB loading |
| `Track.js` | GridMap layout, piece placement, spawn, decorative NPC trucks |
| `Physics.js` | Wall colliders, sphere body (crashcat) |
| `Vehicle.js` | Arcade vehicle motion, drift, wheel visuals |
| `Controls.js` | Keyboard / touch input |
| `Camera.js` | Chase camera |
| `Particles.js` | Smoke trails |
| `DriftMarks.js` | Tire marks on track |
| `Audio.js` | Spatial mix, engine worklet, impacts, skid |
| `EngineWorklet.js` | Procedural engine DSP (also `public/js/`) |
| `ImpactSound.js` | Offline-rendered impact buffers |

### Gameplay features

| Module | Responsibility |
|--------|----------------|
| `LapTimer.js` | Lap timing + medal chips DOM |
| `TrackMedals.js` | Medal thresholds / ranking |
| `GhostCar.js` | Visual-only ghost mesh |
| `GhostRecorder.js` | Sample / encode / persist best-lap ghost |
| `GhostPlayer.js` | Lap-synced playback |
| `maps/` | Track library load, checkpoint orients |
| `vehicles/` | Vehicle entity / factory / registry (selectable meshes live in `public/models/`) |
| `drivers/` | Shared player/bot input adapters |
| `ai/` | Deterministic track navigation, bot control, tactics, recovery, replay/debug |
| `vehicles/VehicleEntity.js` | Shared player/bot `Vehicle` + crashcat body lifecycle |
| `vehicles/VehicleFactory.js` | Creates all race vehicles through one physics path |
| `vehicles/VehicleRegistry.js` | Stable-ID race vehicle registry |

### UI, settings, rendering, platform

| Module | Responsibility |
|--------|----------------|
| `ui/` | HUD (`hud.css`), speedometer, toasts, settings menu, practice-reset FX, fullscreen |
| `settings/` | Player prefs, vehicle roster, graphics / forest options |
| `rendering/` | Quality tiers, forest LOD, mesh merge |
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
- Player and bots use the same `Vehicle`, rigid-body creation, collision rules, power, grip and braking
- Bot AI writes only normalized driver input; ordinary recovery cannot write transforms or velocity
- Gameplay code reads/writes `Vehicle.spherePos` and `rigidBody` — do not replace without a physics plan

## Agent boundaries

See `AGENTS.md`. Frozen: Vehicle / Physics / Controls / Camera / Track layout (unless the task says otherwise). Fair game: `GameApp`, lap timer, ghost, medals, `js/ui/*`, `js/settings/*`.

## Related docs

- `docs/FEATURES.md` — lap, medals, ghost, speedometer, vehicles, storage keys
- `docs/UI.md` — HUD visual contract
- `docs/UPSTREAM-CONVENTIONS.md` — grid scale, colliders, orientation map
- `docs/TESTING.md` — validation commands
- `docs/DEBUG-API.md` — test harness API
- `docs/PERFORMANCE.md` — quality tiers, LOD, size budgets
- `docs/PLATFORM-INTEGRATION.md` — PlatformAdapter contract
- `docs/bots/ARCHITECTURE.md` — bot tick flow and vehicle boundary
- `docs/bots/TRACK-NAVIGATION-CONTRACT.md` — bot-compatible editor/map topology
- `docs/bots/DETERMINISM.md` — official deterministic envelope and rules
- `docs/bots/KNOWN-LIMITATIONS.md` — explicit first-version scope
