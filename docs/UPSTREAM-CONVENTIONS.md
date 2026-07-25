# Upstream conventions

Porting constants from the Godot Kenney Starter Kit Racing project. Keep these aligned when touching track, colliders, or models.

## Module layout

- `js/` — JavaScript port (game logic)
- `public/models/` — GLB models
- `public/audio/` — sample assets (`skid.ogg`; engine and impacts are synthesized)
- `public/sprites/` — sprite assets

## GridMap / track

| Constant | Value | Location |
|----------|-------|----------|
| Cell size (raw) | `9.99` units | `CELL_RAW` in `Track.js` |
| Grid scale | `0.75` | `GRID_SCALE` in `Track.js` |
| Track group Y offset | `-0.5` | track group `position.y` |

## Models

- Godot vehicle models use `root_scale = 0.5`

## Colliders

| Property | Value |
|----------|-------|
| Wall friction | `0.0` |
| Wall restitution | `0.1` |
| Corner arc center (local) | `(-CELL_HALF, +CELL_HALF)` |
| Outer wall radius | `2 * CELL_HALF - 0.25` |

Shapes in the JS port use crashcat cuboids approximating Godot `ConcavePolygonShape3D` vertices from the upstream Kenney project (`_godot/models/Library/mesh-library.tscn`). That `_godot/` tree is **not shipped** in this repository — treat the path as upstream-only reference when aligning colliders.

## Orientation mapping (Godot GridMap index → degrees)

| Index | Rotation |
|-------|----------|
| 0 | 0° |
| 10 | 180° |
| 16 | 90° |
| 22 | 270° |

## Audio

- Engine and impacts: synthesized (`EngineWorklet.js`, `ImpactSound.js`)
- Skid: `public/audio/skid.ogg` with tone/pitch variation
- Spatial sources on vehicle; distance lowpass and outdoor reverb in `Audio.js`

Agent entry: `AGENTS.md`. Short status pointer: `HANDOFF.md`.
