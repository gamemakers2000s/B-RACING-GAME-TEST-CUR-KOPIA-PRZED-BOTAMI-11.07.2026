# PLAN 05 — Production, CI & Codex handoff

## Summary

Close production readiness: quality settings, platform adapter, build variants, payload/request gates, canonical `npm run validate`, GitHub Actions CI, Codex handoff docs, and tag `codex-ready-v1`.

**Branch:** `chore/05-production-and-codex-handoff`  
**Base:** `test/04-playwright-browser-validation`  
**Report:** `.logs/05-production-and-codex-handoff.md`

## Goals

1. `js/rendering/QualitySettings.js` — low/medium/high/test/auto DPR and effect caps.
2. `js/platform/` — `PlatformAdapter`, `StandalonePlatform`, `MockPlatform`, `createPlatform()`.
3. Vite modes: `standalone`, `poki`, `crazygames` → `dist/<variant>/`.
4. `scripts/check-build-size.mjs` + `config/build-budgets.json`.
5. E2E: `initial-payload.spec.js`, `external-requests.spec.js`.
6. `npm run validate` — canonical full gate for agents and CI.
7. `.github/workflows/ci.yml`.
8. `CODEX_HANDOFF.md`, `docs/DEBUG-API.md`, `docs/PLATFORM-INTEGRATION.md`, `docs/PERFORMANCE.md`.
9. Codex instruction check + readonly review logs.
10. Clean checkout validation; commit + tag `codex-ready-v1`.

## Out of scope

- Real Poki / CrazyGames SDK integration
- Monetization, secrets, physics/gameplay changes, TypeScript migration

## Acceptance

- `npm run validate` passes on clean `npm ci`
- CI green
- Initial payload within budgets
- No unapproved external requests in standalone build
- `CODEX_HANDOFF.md` current; Codex reads `AGENTS.md` / `validate` correctly
