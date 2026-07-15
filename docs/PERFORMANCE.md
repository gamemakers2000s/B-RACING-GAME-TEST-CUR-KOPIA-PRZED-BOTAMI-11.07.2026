# Performance

## Quality levels

Configured in `js/rendering/QualitySettings.js`:

| Level | Max DPR | Shadows | Particles | Drift segments |
|-------|---------|---------|-----------|----------------|
| low | 1 | 2048 | 640 | 1024 |
| medium | 1.5 | 4096 | 1280 | 4096 |
| high | 2 | 4096 | 1280 | 4096 |
| test | 1 | 2048 | 640 | 1024 |

URL: `?quality=low|medium|high`. Test mode forces `test` profile.

**Never** use uncapped `window.devicePixelRatio`.

## Build budgets

`config/build-budgets.json` — raw byte totals for `dist/standalone/`.

| Variant | Warn | Fail |
|---------|------|------|
| standalone | 8 MiB | 20 MiB |

Checks:

- `npm run check:size` — directory scan + gzip per file
- `tests/e2e/initial-payload.spec.js` — bytes before `__GAME_READY__`

Source maps excluded when not published.

## Validation

Run `npm run validate` locally before release or integration handoffs. See `docs/TESTING.md`.
