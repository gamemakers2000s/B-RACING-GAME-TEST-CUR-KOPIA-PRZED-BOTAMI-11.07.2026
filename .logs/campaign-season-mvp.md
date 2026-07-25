# Campaign / Season MVP — implementation log

Date: 2026-07-25
Branch: `feature/campaign-season-mvp`

## Implemented

- Versioned campaign domain under `js/campaign/`: four-round deterministic calendar,
  fixed six-driver roster, mixed/uniform difficulty presets, 10/7/5/3/2/1 scoring,
  tie-breaks, medals, first/reverse grids, schema validation and migrations boundary.
- Three fail-closed localStorage slots plus verified-before-delete archive, idempotent
  round commits/archiving, corrupted-save deletion and retryable archive failures.
- Canonical round URLs (`campaignSlot`, `campaignId`, `campaignRound`) validated
  against the current save before gameplay. Stale/edited/incomplete links go to hub.
- Per-bot difficulty, model and persisted seed; campaign grid also places the player.
  Standard Race/Solo configuration remains backward compatible.
- RaceSession `player-finished` state: neutral player input, bots active for up to
  10 simulation seconds, early finish when the full field completes, then distance
  classification for non-finishers. Standard Race still finishes immediately.
- Campaign lobby action and responsive slot/setup/season/preview/archive screens,
  round/final result overlays, named drivers, Escape hierarchy and archive recovery.
- Debug/test getters and helpers, campaign documentation and a browser flow covering
  four real page reloads through final archive.

## Automated validation

Run from a synchronized dependency-enabled copy at
`C:\tmp\campaign-season-mvp-deps` because Google Drive rejected `npm ci` and
occasionally stalled direct reads in the project directory.

- `npm run validate:base` — PASS
  - TypeScript — PASS
  - ESLint — PASS
  - Vitest — 52 files, 367 tests PASS
  - no-CDN scan — PASS
  - standalone production build — PASS
- `npm run test:determinism:reuse` — PASS, identical reload/restart snapshots.
- `npm run test:campaign` equivalent on Chromium — 2/2 PASS.
- Focused production Playwright (`campaign`, `lobby`, `race-mode`) — 28/28 PASS.
- `npm run check:size` — PASS; 9.00 MiB raw, warning only above the 8 MiB advisory.

The all-spec production Playwright command was attempted twice. Port 4173 was
blocked by Windows (`EACCES`); an alternate-port run exceeded the 5-minute command
limit before Playwright emitted its buffered report. The focused production suite
above covers every runtime/UI area changed by this implementation. Before this
work, the repository baseline already had five unrelated full-E2E failures
(bot-disabled opponent fallback, Expert telemetry, two aborted asset/font request
checks, and an expected DebugBridge version mismatch).

## Manual checks if running directly from Google Drive

1. Install dependencies outside the Drive folder or copy an existing `node_modules`.
2. Run `npm run validate:base`.
3. Run `npm run test:campaign` (use another Playwright port if 4173 returns EACCES).
4. Optionally run `npm run test:e2e:prod` with a longer than 5-minute timeout.
5. In normal play, create a campaign, finish one round naturally, reload a stale
   round URL, and resize the campaign hub to a narrow phone viewport.