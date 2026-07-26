# Performance

## Quality levels

Configured in `js/rendering/QualitySettings.js`:

| Level | Max DPR | Shadows | Bloom | AA | Deco cast | forestPad | probeStep | Particles | Drift | forestLodFrac | forestCullFrac |
|-------|---------|---------|-------|----|----------|-----------|-----------|-----------|-------|---------------|----------------|
| low | 1.5 | 2048 | off | off | off | 2 | 6 | 640 | 1024 | 0.72 | 0.95 |
| medium | 1.5 | 4096 | on | on | on | 3 | 4 | 1280 | 4096 | 0.82 | 1.00 |
| high | 2 | 4096 | on | on | on | 3 | 4 | 1280 | 4096 | 0.90 | 1.05 |
| test | 1 | 2048 | off | off | off | 2 | 6 | 640 | 1024 | 0.82 | 1.00 |

In-game **Settings → Graphics**: Auto / Low / Medium / High (persisted). URL `?quality=low|medium|high` overrides the preference (for e2e). Test mode forces `test`.

**Settings → Lower resolution** (separate, default off): caps DPR at **1×** on any quality level — optional pixelation trade for FPS on high-DPR phones. Not tied to Low.

**Live** when changing Graphics / Lower resolution: DPR, shadow map, bloom, forest LOD distances, forest pad, deco cast shadows (rebuilds track). **Deco cast** gates empty/tents, forest near trees, track pieces (including finish/barriers), and NPC trucks — not player/bot vehicles.

**Next page load only**: antialias (MSAA), LightProbeGrid density. Particle/drift pool sizes stay fixed for the session.

**Never** use uncapped `window.devicePixelRatio`.

## Forest LOD baseline

Forest ground/trees are `InstancedMesh` bands (near / mid / far-cull) in `js/rendering/ForestLod.js`.

| Path | Forest cells (`pad=3`) | Source |
|------|------------------------|--------|
| `default.json` (`customCells`) | **72** | auto-fill only — `DECO_CELLS` skipped |
| no map (`customCells` null) | **242** | `DECO_CELLS` + auto-fill |

Low/test use `forestPad=2` (fewer cells). Authored tris per cell: classic trees **1248**, alt trees **1526**, ground **662**.

| Style | Tris @72 | Tris @242 |
|-------|----------|-----------|
| trees classic | ~90k | ~302k |
| trees alt | ~110k | ~369k |
| ground | ~48k | ~160k |

LOD1 (~30%): classic **372** tris, alt **448** tris per cell (`npm run build:forest-lod`).

Mid band uses `decoration-forest-trees-*-lod.glb` (required). Ground has far-cull only (no geo LOD). PerfOverlay “Models” = authored × `mesh.count` (no shadow-pass cost).

**Alt trees draw collapse:** `decoration-forest-trees-alt` is 7× `tree-alt` children; `ForestLod` merges them at build time (`mergeStaticMeshes`) so near/mid are **1 InstancedMesh each** (same as classic), not 7+7.

## Build budgets

`config/build-budgets.json` — raw byte totals for `dist/standalone/`.

| Variant | Warn | Fail |
|---------|------|------|
| standalone | 8 MiB | 20 MiB |

Checks:

- `npm run check:size` — directory scan + gzip per file
- `tests/e2e/initial-payload.spec.js` — bytes before `__GAME_READY__`

Source maps excluded when not published.

## Bot CPU benchmark

`npm run test:bot:perf` measures canonical track construction and deterministic
decision work for five bots. Timing uses `performance.now()` only around the
benchmark; it is never exposed to AI decisions.

The report is written to `test-results/bot-benchmark.json` and includes:

- navigation builder time;
- all-bot decision time per tick;
- derived decision time per bot;
- bot count and sample/tick counts.

The current functional budget is at most five bots. Navigation is built once
and cached, projection normally searches around the previous path cursor, and
the local trajectory candidate/horizon counts are fixed.

## Validation

Run `npm run validate:bots` for the focused bot gate and `npm run validate`
before release or integration handoffs. See `docs/TESTING.md`.
