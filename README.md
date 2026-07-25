# Starter Kit Racing

JavaScript/Three.js port of [Kenney's Starter Kit Racing](https://github.com/KenneyNL/Starter-Kit-Racing).

## Quick start

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:4173` — click the canvas to unlock audio, then use arrow keys to drive.

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run build` | Production build → `dist/standalone/` |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Typecheck, lint, unit tests |
|
pm run validate:bots | Bot unit/integration/E2E/performance gate |
|
pm run test:campaign | Four-round campaign E2E flow |
| `npm run validate` | Full integration gate |

Full command list: [`AGENTS.md`](AGENTS.md). Validation policy: [`docs/TESTING.md`](docs/TESTING.md).

## Features

Lap timer with best-time persistence, medal targets (default track), best-lap ghost replay, speedometer (km/h ↔ mph), player vehicle roster (trucks + F1), up to five deterministic physics-driven AI opponents, and a four-round Campaign / Season mode with three save slots and an archive. Details: [`docs/FEATURES.md`](docs/FEATURES.md).

Campaign starts from the third action in the lobby. A saved round launches through
validated `campaignSlot`, `campaignId`, and `campaignRound` query parameters; stale
or edited links return to the campaign hub instead of starting a mismatched race.
See [`docs/CAMPAIGN.md`](docs/CAMPAIGN.md) for scoring, storage and recovery rules.
Bot example:

```text
http://127.0.0.1:4173/?opponents=3&botDifficulty=medium&botSeed=12345
```

Bots on the editor draft map use the draft ID plus the same race parameters:

```text
http://127.0.0.1:4173/?track=__draft__&opponents=5&botDifficulty=hard&botSeed=12345
```

The draft must already be saved in the editor (`racing.track.draft` in local
storage). `track=**draft` is not a valid ID; use `track=__draft__`.

## Project layout

| Path | Contents |
|------|----------|
| `js/` | Game code (ES modules) |
| `public/` | Models, audio, sprites, maps |
| `tests/` | Vitest unit tests and Playwright E2E |
| `AGENTS.md` | Instructions for coding agents |
| `HANDOFF.md` | Short status / reading-order pointer |
| `docs/ARCHITECTURE.md` | Module map and build pipeline |
| `docs/FEATURES.md` | Gameplay feature contracts |
| `docs/UI.md` | HUD visual guidelines |
| `docs/DEBUG-API.md` | Test / debug harness |
| `docs/TESTING.md` | Validation commands and policy |
| `docs/PERFORMANCE.md` | Quality tiers, LOD, size budgets |
| `docs/bots/` | Bot architecture, track contract, determinism, replay and limitations |
| `docs/PLATFORM-INTEGRATION.md` | PlatformAdapter boundary |
| `docs/UPSTREAM-CONVENTIONS.md` | Godot → JS port constants |

## Credits

- Game assets by [Kenney](https://kenney.nl/) (CC0)
- Physics: [crashcat](https://github.com/isaac-mason/crashcat)
