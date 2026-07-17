# Codex handoff — Starter Kit Racing

**Status:** Production baseline (standalone). Lap timer, medals, best-lap ghost, and speedometer are shipped — see `docs/FEATURES.md`.

## Test mode URL

    http://127.0.0.1:4173/?test=1&debug=1&mute=1&seed=123

Fixed `1/60` step via `__GAME_DEBUG__.step(n)`; mute; RNG seed; storage prefix `racing.test.*`.

## Pointers

| Doc | Use when |
|-----|----------|
| `AGENTS.md` | Commands, freeze rules, definition of done |
| `docs/ARCHITECTURE.md` | Module map (`main` → `GameApp`) |
| `docs/FEATURES.md` | Ghost / medals / lap / speedo / storage keys |
| `docs/DEBUG-API.md` | Harness methods + reset best |
| `docs/TESTING.md` | `check` vs `validate`, Playwright |

## Known limitations

- Default track infinite ground — fall tests use `induceFallForTest()` after a keyboard attempt
- No golden WebGL screenshot CI gate yet
