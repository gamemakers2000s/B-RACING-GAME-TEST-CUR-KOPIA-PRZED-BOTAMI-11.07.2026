# Testing

## Quick validation

```bash
npm ci
npm run validate:base
```

`validate:base` runs, in order:

1. `npm run typecheck` — TypeScript `checkJs` on `js/`, scripts, tests
2. `npm run lint` — ESLint
3. `npm run test:unit` — Vitest (no network)
4. `npm run check:no-cdn` — no CDN hosts in production sources
5. `npm run build` — Vite production build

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
| `npm run test:e2e:prod` | `npm run build` then E2E against preview |
| `npm run check:no-cdn` | Banned CDN / unapproved `http(s)` in sources |
| `npm run check` | typecheck + lint + test:unit |
| `npm run validate:base` | check + check:no-cdn + build |

## Browser checks (manual)

Required when changing rendering, audio, or controls:

1. `npm run dev` → open `http://127.0.0.1:4173`
2. Click canvas (audio unlock), press ArrowUp — engine audible
3. Drive into wall — no penetration
4. `editor.html` → place ≥2 cells → Play → game loads custom map
5. `npm run build && npm run preview` — repeat smoke test on production build

Evidence and screenshots live under `.logs/` per plan.

## Playwright

`@playwright/test` + Chromium. Plan 03 adds `npm run test:determinism` (debug API + fixed-step scenario).

Parallel workers default to `min(2, half of logical CPU cores)`. `PLAYWRIGHT_WORKERS` and `PLAYWRIGHT_MAX_WORKERS` are also capped at 2. `test:determinism` uses a single browser sequentially.

## Policy

- No skipped tests (`it.skip`, `describe.skip`) in committed code
- No whole-directory ESLint or `checkJs` disables
- `@ts-ignore` only with an explanatory comment on the same line
