# Known bot limitations

This first production scope intentionally supports the track and physics model
that the current game/editor can express.

- Maximum production roster: five bots plus the player.
- Bot vehicle audio reuses the player `GameAudio` bus (engine / skid / impact)
  at a fixed quieter scale; there is no separate bot-audio settings slider.
- Supported maps are either one closed, non-branching circuit or one open,
  non-branching point-to-point path with exactly one finish.
- Drivable pieces are straight, corner, finish, and bump at the four supported
  orientations.
- Current track width is fixed; variable-width metadata is not yet authored by
  the editor.
- The canonical adapter currently emits a flat `+Y` surface normal. Full
  vertical loops, wall driving, banking metadata, and arbitrary 3D road
  surfaces require a richer piece contract.
- Extreme jumps and discontinuous airborne routes are outside the navigation
  acceptance set. Bump pieces are supported within the present vehicle physics.
- Dynamic obstacles are other registered vehicles. Generic moving world
  obstacles are not yet represented in `staticObstacles`.
- Branches, alternate routes, pit lanes, and shortcuts are rejected rather
  than guessed. Point-to-point tracks are supported as one-stage sprints.
- Track-hash compatibility depends on the ordered map export, not only
  geometrical equivalence.
- Determinism is guaranteed only inside the pinned Playwright Chromium/build/
  dependency/platform envelope described in [Determinism](DETERMINISM.md).

Recovery does not provide a convenient mid-track teleport. A stuck or wrong-way
bot must reverse, turn, and drive back. Only a rigid body that physically falls
below the world can be reset, and that emergency returns it to its own original
grid slot.

Racecraft experiment presets (`botExperiment`) are **test-mode only**. Outside
`?test=1`, the runtime always uses `control`. Controlled contact still forbids
wall-pinning (pushing a rival into the edge) and attacks on a recovering target.

The default-map Expert target is a best clean flying lap of at most ten seconds,
not a guaranteed standing-start first lap in traffic.

Future extensions should preserve the existing snapshot, stable-ID, standard
input, and shared-physics contracts.
