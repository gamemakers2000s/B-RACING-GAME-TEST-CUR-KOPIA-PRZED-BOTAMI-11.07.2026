# Track navigation contract

Bots consume canonical map data, never renderer object order or manually
authored waypoints. The same builder handles the default map and maps exported
by the editor.

## Input

```js
{
  id: "track-id",
  layout: "circuit", // or "point-to-point"
  cells: [[gx, gz, type, orient], ...],
  checkpoints: [{ gx, gz, orient }, ...]
}
```

- `gx` and `gz` are integer grid coordinates.
- Missing `layout` is normalized to `circuit` for older map JSON.
- Supported pieces are `track-straight`, `track-corner`, `track-finish`, and
  `track-bump`.
- Supported Godot orientations are `0`, `10`, `16`, and `22`.
- The current editor and navigation adapter use one fixed drivable half-width:
  `3.2` world units.

Grid directions are north `gz - 1`, south `gz + 1`, east `gx + 1`, and west
`gx - 1`.

| Piece | Orient | Connectors |
|-------|--------|------------|
| Straight / finish / bump | `0`, `10` | north ↔ south |
| Straight / finish / bump | `16`, `22` | east ↔ west |
| Corner | `0` | south ↔ west |
| Corner | `10` | north ↔ east |
| Corner | `16` | south ↔ east |
| Corner | `22` | north ↔ west |

The finish orientation also defines the forward traversal direction:
`0 → south`, `10 → north`, `16 → east`, `22 → west`.

## Required topology

A bot-compatible map always contains exactly one finish, has reciprocal
connectors, uses every cell in one route, and rejects branches, duplicates,
and disconnected islands.

For `circuit`, every cell has two connected neighbours and traversal from the
finish in its forward direction closes the loop. For `point-to-point`, exactly
two cells have one connected neighbour, the finish is one endpoint and its
orientation points out of the route, and the other endpoint is the inferred
start. Checkpoints are optional, unique, internal route cells in travel order.

The validator returns stable diagnostic codes such as `MISSING_FINISH`,
`MULTIPLE_FINISH`, `BROKEN_CONNECTION`, `DISCONNECTED_CELLS`,
`AMBIGUOUS_BRANCH`, and `CHECKPOINT_OFF_TRACK`. `TrackNavigationBuilder`
surfaces them as `TrackNavigationError.diagnostics`.

## Canonical model

After validation, the path is sampled by world distance at approximately
`0.75` units. Straight pieces use line segments and corners use geometric
quarter-arcs. Sample count and spacing depend only on map data, never FPS.

Every immutable navigation point contains:

```js
{
  index,
  s,
  position,
  tangent,
  surfaceNormal,
  lateral,
  leftWidth,
  rightWidth,
  curvature,
  slope,
  banking,
  baseSpeedLimit,
  segmentId
}
```

For circuits, `s` increases from the finish and `sampleAtS()` wraps. For
point-to-point, `s` increases from the inferred start to the finish and sampling
clamps at both endpoints (spawn-grid code may explicitly extrapolate behind the
start). The normal projection search is local to the previous cursor; recovery
can request a full search.

Curvature is computed from fixed neighboring samples. Circuits use wrapped
neighbours; point-to-point endpoints use one-sided neighbours and the speed
profile applies a terminal braking pass to zero at the finish.

## Hash and cache

`TrackHash` is an explicit-order FNV-1a hash over layout, cells, checkpoints,
and quantized canonical samples. An identical ordered map produces the same hash.
The built model is cached by track input plus sample spacing and reused for the
race.

Changing cell order currently changes the hash even if the geometry is
equivalent. Preserve editor/export ordering when replay compatibility matters.

## Adding editor pieces

A new drivable piece is not bot-compatible merely because it renders. Its
connector mask, canonical center path, width, surface normal, and special
surface behavior must first be added to the navigation adapter and covered by
topology/path tests. Until then, the validator must reject it with a useful
diagnostic.

See [Known limitations](KNOWN-LIMITATIONS.md) for the current flat-grid and
non-branching scope.
