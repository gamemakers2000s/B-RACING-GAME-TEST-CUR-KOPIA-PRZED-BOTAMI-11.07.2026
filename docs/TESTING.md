# Testing

## Quick validation

```bash
npm ci
npm run validate
```

`validate` is the **canonical full gate** (CI, before finishing any task). For small edits you may start with `npm run check`, but always end with `npm run validate`.

`validate` runs, in order:

1. `npm run typecheck` — TypeScript `checkJs` on `js/`, scripts, tests
2. `npm run lint` — ESLint
3. `npm run test:unit` — Vitest (no network)
4. `npm run test:determinism` — Playwright fixed-step determinism gate
5. `npm run test:e2e:prod` — standalone build + preview E2E (includes initial-payload spec)
6. `npm run check:size` — build size vs `config/build-budgets.json`
7. `npm run check:variants` — per-variant initial payload + external-request gates (standalone, poki, crazygames)

### Narrower baseline (Plan 01–04)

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
| `npm run test:determinism` | Playwright deterministic scenario (reload, step, pause, restart, localStorage, production) |
| `npm run test:smoke` | Playwright smoke spec (`tests/e2e/smoke.spec.js`) |
| `npm run test:e2e` | Full Playwright E2E suite against dev server |
| `npm run test:e2e:headed` | E2E with visible browser |
| `npm run test:e2e:ui` | Playwright UI mode |
| `npm run test:e2e:prod` | `build:standalone` then E2E against preview |
| `npm run build:standalone` | Production build to `dist/standalone/` |
| `npm run build:poki` / `build:crazygames` | Portal variant builds |
| `npm run check:size` | Gzip/dir size report vs budgets |
| `npm run check:external` | E2E external-request allowlist (standalone) |
| `npm run check:variant:standalone` | Build + payload/external gate for standalone |
| `npm run check:variant:poki` | Build + payload/external gate for poki |
| `npm run check:variant:crazygames` | Build + payload/external gate for crazygames |
| `npm run check:variants` | All variant gates |
| `npm run check:no-cdn` | Banned CDN / unapproved `http(s)` in sources |
| `npm run check` | typecheck + lint + test:unit |
| `npm run validate` | Full gate (see above) |
| `npm run validate:base` | check + check:no-cdn + build |

## Browser checks (manual)

Required when changing rendering, audio, or controls:

1. `npm run dev` → open `http://127.0.0.1:4173`
2. Click canvas (audio unlock), press ArrowUp — engine audible
3. Drive into wall — no penetration
4. `editor.html` → place ≥2 cells → Play → game loads custom map
5. `npm run build:standalone && npm run preview -- --mode standalone` — repeat smoke test on production build

Evidence and screenshots live under `.logs/` per plan.

## Playwright

`@playwright/test` + Chromium. Plan 03 adds `npm run test:determinism` (debug API + fixed-step scenario).

Parallel workers default to `min(2, half of logical CPU cores)`. `PLAYWRIGHT_WORKERS` and `PLAYWRIGHT_MAX_WORKERS` are also capped at 2. `test:determinism` uses a single browser sequentially.

## Policy

- No skipped tests (`it.skip`, `describe.skip`) in committed code
- No whole-directory ESLint or `checkJs` disables
- `@ts-ignore` only with an explanatory comment on the same line
