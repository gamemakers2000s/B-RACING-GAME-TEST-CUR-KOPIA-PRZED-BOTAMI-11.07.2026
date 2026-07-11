# Plan 02 — Agent contract and quality tools

**Branch:** `chore/02-agent-contract-and-quality`  
**Date:** 2026-07-11  
**Status:** PASS

## Tool versions

See `.logs/tool-versions.txt`:

| Package | Version |
|---------|---------|
| typescript | 7.0.2 |
| eslint | 10.7.0 |
| @eslint/js | 10.0.1 |
| globals | 17.7.0 |
| vitest | 4.1.10 |
| @vitest/coverage-v8 | 4.1.10 |
| @types/node | 26.1.1 |
| @playwright/test | 1.61.1 |
| vite | 8.1.4 |
| three | 0.185.1 |
| crashcat | 0.0.3 |

Playwright Chromium installed via `npx playwright install chromium`.

## npm scripts (active)

| Script | Purpose |
|--------|---------|
| `dev` | Vite dev server |
| `build` | Production build |
| `preview` | Serve `dist/` |
| `typecheck` | `tsc --noEmit` (checkJs) |
| `lint` | ESLint flat config |
| `test:unit` | Vitest baseline tests |
| `test:unit:watch` | Vitest watch |
| `check:no-cdn` | CDN guard on production sources |
| `check` | typecheck + lint + test:unit |
| `validate:base` | check + check:no-cdn + build |

## Documentation created

| File | Role |
|------|------|
| `AGENTS.md` | Canonical agent contract |
| `.cursor/rules/00-repository.mdc` | Cursor pointer rule (always apply) |
| `PLAN.md` | Plan index |
| `TASKS.md` | Deferred tightening backlog |
| `docs/plans/02-agent-contract-and-quality.md` | Full Plan 02 spec |
| `docs/ARCHITECTURE.md` | Module map |
| `docs/TESTING.md` | Validation commands |
| `docs/UPSTREAM-CONVENTIONS.md` | GridMap / collider constants |
| `.logs/README.md` | Logs layout |
| `.logs/architecture-decisions.md` | ADRs 001–004 |

## Plan 02 review fixes (this revision)

- `@types/node@26.1.1` — Node types for tests and scripts
- `tsconfig.json` — `public/js/**/*.js` in typecheck scope; `types: ["node"]`
- ESLint — `js/EngineWorklet.js` and `public/js/EngineWorklet.js` (AudioWorklet globals); binary `public/` assets excluded
- `check:no-cdn` — extended scan (`scripts/`, `public/js/`); static/dynamic import, template literals (`import()`, `Worker`, `addModule`), remote re-exports, importmap detection
- `tests/unit/check-no-cdn.test.js` — regression tests via temp directories
- `docs/plans/02-agent-contract-and-quality.md` — full self-contained spec

## Validation results

| Command | Result |
|---------|--------|
| `npm ci` | PASS |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm run test:unit` | PASS (16 tests, 0 skipped) |
| `npm run check:no-cdn` | PASS |
| `npm run build` | PASS |
| `npm run validate:base` | PASS |

## Temporarily relaxed rules

| Area | Setting | Follow-up (`TASKS.md`) |
|------|---------|------------------------|
| TypeScript | `strict: false` | Enable `strict` incrementally |
| crashcat | `types/crashcat.d.ts` stub | Replace with upstream types if published |
| check:no-cdn | Scans HTML, `js/`, `scripts/` (excl. self), `public/js/`; excludes scanner meta-file | — |

## Minimal source edits (non-gameplay)

Lint/typecheck-only fixes in existing `js/` files:

- JSDoc grid cell types (`Track.js`)
- crashcat Vec3/Quat annotations (`Physics.js`)
- `@ts-expect-error` for GLTFLoader plugin API (`Loader.js`)
- Unused import removal (`main.js`)
- Empty `catch` comments (`LapTimer.js`, `DriftMarks.js`)
- Prefix unused constants (`Vehicle.js`, `EngineWorklet.js`)

No changes to gameplay logic, physics parameters, or controls behaviour.

## Before tightening typecheck

See `TASKS.md`:

- JSDoc on public exports where inference is weak
- `strict: true` phased rollout
- Playwright smoke tests (Plan 03+)
