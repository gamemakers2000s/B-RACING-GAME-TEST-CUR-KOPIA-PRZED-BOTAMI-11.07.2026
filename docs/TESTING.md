# Testing

## Quick validation

```bash
npm ci
npm run validate
```

`validate` is the **canonical full integration gate**: it establishes that the standalone game can be compiled, run in Chromium, remain deterministic, stay within delivery budgets, and avoid unapproved remote dependencies.

Use `npm run check` in the normal edit loop, then run the smallest relevant test (for example `test:smoke`, `test:determinism`, or one Playwright spec). Run full `validate` for integration handoffs and release candidates. Do not run it after every small edit.

`validate` runs, in order:

1. `npm run validate:base` — typecheck, lint, unit tests, production-source CDN scan, and **one** standalone build
2. `npm run test:determinism:reuse` — fixed-step replay, pause, restart, storage isolation, and production preview (reuses build from step 1)
3. `npm run test:e2e:prod:reuse` — Playwright E2E on preview (reuses build from step 1; currently **49** tests in 18 files — confirm with `npx playwright test --list`)
4. `npm run check:size` — build size vs `config/build-budgets.json`

### Public vs internal commands

| Command | Build behaviour |
|---------|-----------------|
| `test:determinism` | Always fresh — builds standalone for the production preview check |
| `test:e2e:prod` | Always fresh — `build:standalone` then Playwright |
| `test:determinism:reuse` | Internal — requires `dist/standalone/index.html`, fails fast if missing |
| `test:e2e:prod:reuse` | Internal — Playwright only, fails fast if build missing |

`:reuse` commands are for composing `validate` after `validate:base`. Do not run them standalone unless a build already exists.

### Narrower baseline

```bash
npm run validate:base
```

`validate:base` runs: typecheck, lint, unit, `check:no-cdn`, build.

## Individual commands

| Script | What it checks |
|--------|----------------|
| `npm run typecheck` | Static types via `tsc --noEmit` |
| `npm run lint` | ESLint recommended + unused vars |
| `npm run test:unit` | Repository baseline + core unit tests |
| `npm run test:unit:watch` | Vitest watch mode |
| `npm run test:bot:unit` | Bot/navigation/controller unit subset |
| `npm run test:bot:integration` | Shared snapshot → decision → vehicle-input pipeline |
| `npm run test:bot:e2e` | Full bot Playwright subset |
| `npm run test:bot:determinism` | Same-seed reload + debug hash equivalence |
| `npm run test:bot:recovery` | Physical wrong-way recovery without reset |
| `npm run test:bot:multi` | Five-bot race, tactics, stable IDs and laps |
| `npm run test:bot:custom-tracks` | Ten fixtures + editor-format E2E lap |
| `npm run test:bot:perf` | Five-bot CPU benchmark + JSON report |
| `npm run test:bot:race-benchmark -- --label before` | Record the fixed 60 Hz overtaking baseline (`control`) |
| `npm run test:bot:race-benchmark -- --label after` | Record current races and generate the before/after comparison |
| `npm run test:bot:race-benchmark -- --label experiment --experiment <id> --seeds … --laps …` | Screen or full-benchmark a racecraft experiment preset |
| `npm run test:bot:race-compare` | Rebuild comparison files without rerunning races |
| `npm run test:determinism` | Determinism scenario + fresh production preview build |
| `npm run test:determinism:reuse` | Determinism scenario reusing existing `dist/standalone/` |
|
pm run test:smoke | Playwright smoke spec (	ests/e2e/smoke.spec.js) |
|
pm run test:campaign | Four rounds, input lock/finish window, archive, stale URL, mobile width |
| `npm run test:e2e` | Full Playwright E2E suite against dev server |
| `npm run test:e2e:headed` | E2E with visible browser |
| `npm run test:e2e:ui` | Playwright UI mode |
| `npm run test:e2e:prod` | Fresh build + preview E2E |
| `npm run test:e2e:prod:reuse` | Preview E2E only (requires prior build) |
| `npm run build:standalone` | Production build to `dist/standalone/` |
| `npm run check:size` | Gzip/dir size report vs budgets |
| `npm run check:external` | E2E external-request allowlist (standalone) |
| `npm run check:variant:standalone` | Build + payload/external gate for standalone |
| `npm run check:variants` | Alias for standalone variant gate |
| `npm run check:no-cdn` | Banned CDN / unapproved `http(s)` in sources |
| `npm run check` | typecheck + lint + test:unit |
| `npm run validate` | Full gate (see above) |
| `npm run validate:base` | check + check:no-cdn + build |
| `npm run validate:bots` | Bot check + integration + E2E + benchmark + standalone build |

The observational race benchmark runs five inactive-player bots for three laps
on Medium, Hard, and Expert with seeds `100` and `12345`. It independently
confirms pair-order changes after 2.75 m for 20 ticks and writes ignored local
artifacts to `_benchmark/overtaking/` (`before.json`, `after.json`, and the JSON
and Markdown comparisons). Each report includes a SHA-256 fingerprint of the AI
behavior files.

Test-only racecraft experiment presets (`control`, `recovery-maneuver`,
`recovery-detector`, `recovery-combined`, `contact-geometry-only`,
`flow-timeout-only`, `flow-switch-only`, `flow-hold-only`,
`traffic-styles-only`, `contact-candidate-a`; plus deprecated bots.3 aliases)
are selected with
`--experiment <id>` (or `?test=1&botExperiment=<id>` in the browser). CLI shape:

```bash
node scripts/benchmark-bot-racing.mjs --label <name> --experiment <id> [--seeds 100,12345] [--laps 2|3] [--screening]
```

When `experiment != control`, or when `--experiments-dir` is used, reports use
format `5` and write under `_benchmark/overtaking/experiments/<preset>-<timestamp>.json`.
Use `--player-active --family stationary-player-race` for parked-player baselines
(separate from the inactive-player overtaking family).
`control` with `--label before|after` still writes `before.json` / `after.json`
for compatibility. See `docs/bots/RACECRAFT-EXPERIMENTS.md`.

`npm run validate:bots` remains the focused bot gate (check + integration + E2E +
perf + standalone build).

## Feature specs

Feature → test map (canonical): `docs/FEATURES.md` § Spec map.

E2E suite files under `tests/e2e/`: `smoke`, `ghost`, `editor`,
`speedometer`, `physics`, `lifecycle`, `keyboard-input`, `touch-input`,
`production`, `initial-payload`, `external-requests`, plus seven specs under
`tests/e2e/bots/`.

Bot coverage includes one/three laps, Expert's clean flying lap `≤10 s`,
same-seed hashes, wrong-way physical recovery with zero reset, five-bot
tactics/laps, editor-format navigation, settings persistence/URL authority, and
the `opponents=0` regression path. Custom-track coverage also includes shared
fail-closed validation and a deterministic point-to-point fixture: open
sampling, finish braking, spawn positions behind the start, non-wrapping
progress, and finish-order standings.

## Browser checks (manual)

Required when changing rendering, audio, or controls:

1. `npm run dev` → open `http://127.0.0.1:4173`
2. Click canvas (audio unlock), press ArrowUp — engine audible
3. Drive into wall — no penetration
4. `editor.html` → place ≥2 cells → Play → game loads custom map
5. `npm run build:standalone && npm run preview -- --mode standalone` — repeat smoke test on production build

## Playwright

`@playwright/test` + Chromium. `npm run test:determinism` exercises the debug API and fixed-step scenario.

Parallel workers default to `min(2, half of logical CPU cores)`. `PLAYWRIGHT_WORKERS` and `PLAYWRIGHT_MAX_WORKERS` are also capped at 2. `test:determinism` uses a single browser sequentially.

Port `4173` must be free before Playwright starts its webServer (kill leftover Vite if needed).

## Policy

- No skipped tests (`it.skip`, `describe.skip`) in committed code
- No whole-directory ESLint or `checkJs` disables
- `@ts-ignore` only with an explanatory comment on the same line

## Campaign coverage

`tests/unit/campaign-*.test.js` covers deterministic calendar/seeds, mixed and
uniform difficulty, scoring, tie-breaks, grids, medals, schema rejection, three
slot storage, idempotent commits and archive retry. `tests/unit/RaceMode.test.js`
covers the standard instant finish plus the campaign 10-second simulation window.
`tests/e2e/campaign.spec.js` drives all four rounds through real reloads and verifies
final archive cleanup, the post-player input lock and an invalid deep link on a
390 px viewport.
