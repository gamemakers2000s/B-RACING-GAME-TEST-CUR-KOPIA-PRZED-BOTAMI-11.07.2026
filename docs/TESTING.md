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
3. `npm run test:e2e:prod:reuse` — Playwright E2E on preview (reuses build from step 1; currently **33** tests in 11 files — confirm with `npx playwright test --list`)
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
| `npm run test:determinism` | Determinism scenario + fresh production preview build |
| `npm run test:determinism:reuse` | Determinism scenario reusing existing `dist/standalone/` |
| `npm run test:smoke` | Playwright smoke spec (`tests/e2e/smoke.spec.js`) |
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

## Feature specs (index)

| Spec / unit | Covers |
|-------------|--------|
| `tests/e2e/ghost.spec.js` | Best-lap ghost load / lap-sync / restart |
| `tests/e2e/speedometer.spec.js` | Units, persistence, layout vs editor link |
| `tests/unit/GhostRecorder.test.js` | Encode/decode, PB-only persist |
| `tests/unit/TrackMedals.test.js` | Thresholds, unlock list order |
| `tests/unit/MedalToast.test.js` | Toast render / queue start |

Full feature contracts: `docs/FEATURES.md`.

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
