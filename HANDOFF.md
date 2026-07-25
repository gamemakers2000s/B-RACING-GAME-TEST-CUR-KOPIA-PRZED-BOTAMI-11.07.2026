# Handoff — Starter Kit Racing

**Status:** Production baseline (standalone). Solo best-time (ghost / medals) and Race-with-bots modes are shipped — see [`docs/FEATURES.md`](docs/FEATURES.md) § Game modes.

Port of the Kenney "Starter Kit Racing" Godot project to plain JavaScript, Three.js, and crashcat.

## Reading order

1. [`AGENTS.md`](AGENTS.md) — workflow, freeze rules, commands, definition of done
2. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — module map (`main` → `GameApp`)
3. [`docs/FEATURES.md`](docs/FEATURES.md) — gameplay contracts
4. [`docs/UPSTREAM-CONVENTIONS.md`](docs/UPSTREAM-CONVENTIONS.md) — GridMap scale, colliders, orientation, assets under `public/`

## Test mode URL

```
http://127.0.0.1:4173/?test=1&debug=1&mute=1&seed=123
```

Fixed `1/60` step via `__GAME_DEBUG__.step(n)`; mute; RNG seed; storage prefix `racing.test.*`. Full harness: [`docs/DEBUG-API.md`](docs/DEBUG-API.md).

## Pointers

| Doc | Use when |
|-----|----------|
| `AGENTS.md` | Commands, freeze rules, definition of done |
| `docs/ARCHITECTURE.md` | Module map (`main` → `GameApp`) |
| `docs/FEATURES.md` | Ghost / medals / lap / speedo / vehicles / storage keys |
| `docs/DEBUG-API.md` | Harness methods + reset best |
| `docs/TESTING.md` | `check` vs `validate`, Playwright |
| `docs/UI.md` | HUD visual contract |
| `docs/PERFORMANCE.md` | Quality tiers, LOD, size budgets |
| `docs/PLATFORM-INTEGRATION.md` | PlatformAdapter boundary |

## Known limitations

- Default track infinite ground — fall tests use `induceFallForTest()` after a keyboard attempt
- No golden WebGL screenshot CI gate yet
