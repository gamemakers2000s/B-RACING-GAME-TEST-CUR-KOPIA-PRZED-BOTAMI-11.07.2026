# Architecture

JavaScript port of Kenney Starter Kit Racing (Godot 4.6) using Three.js and crashcat.

## Entry points

| File | Role |
|------|------|
| `index.html` | Game — loads `js/main.js` via Vite |
| `editor.html` | Track editor — grid placement, exports map query param |

## Module map (`js/`)

| Module | Responsibility |
|--------|----------------|
| `main.js` | Scene, lights, load assets, physics world, game loop |
| `Loader.js` | GLB loading |
| `Track.js` | GridMap layout, piece placement, spawn |
| `Physics.js` | Wall colliders, sphere body (crashcat) |
| `Vehicle.js` | Arcade vehicle motion, drift, wheel visuals |
| `Controls.js` | Keyboard / touch input |
| `Camera.js` | Chase camera |
| `Particles.js` | Smoke trails |
| `DriftMarks.js` | Tire marks on track |
| `Audio.js` | Spatial mix, engine worklet, impacts, skid sample |
| `EngineWorklet.js` | Procedural engine DSP (also copied to `public/js/`) |
| `ImpactSound.js` | Offline-rendered impact buffers |
| `LapTimer.js` | Lap timing HUD |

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

See `AGENTS.md`. Game loop, physics, controls, and camera are frozen unless a plan explicitly targets them.

## Related docs

- `docs/UPSTREAM-CONVENTIONS.md` — grid scale, colliders, orientation map
- `docs/TESTING.md` — validation commands
- `CLAUDE.md` — short upstream reference (kept in sync conceptually)
