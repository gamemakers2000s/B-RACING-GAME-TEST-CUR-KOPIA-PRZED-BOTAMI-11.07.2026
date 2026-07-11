# Platform integration

Gameplay must **not** import portal SDKs. Use `js/platform/` only.

## Contract (`PlatformAdapter`)

`init`, `loadingStart`, `loadingProgress`, `loadingFinished`, `gameplayStart`, `gameplayStop`, `showCommercialBreak`, `showRewardedBreak`, `loadSave`, `save`, `getPlayer`, `getSystemInfo`.

## Implementations

| Class | Status |
|-------|--------|
| `StandalonePlatform` | Production no-op + localStorage save |
| `MockPlatform` | Test-controlled responses (`VITE_MOCK_PLATFORM=true`) |

## Build variants

`createPlatform(import.meta.env)` selects adapter from Vite `mode`:

- `standalone` → `StandalonePlatform({ variant: 'standalone' })`
- `poki` / `crazygames` → same adapter until SDK plans land

## Deferred (`TASKS.md`)

- Poki SDK
- CrazyGames SDK
- Ad + save Playwright scenarios

External request allowlist for portal builds is **empty** until integration.
