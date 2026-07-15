# Platform integration

Gameplay must **not** import portal SDKs. Use `js/platform/` only.

## Contract (`PlatformAdapter`)

`init`, `loadingStart`, `loadingProgress`, `loadingFinished`, `gameplayStart`, `gameplayStop`, `showCommercialBreak`, `showRewardedBreak`, `loadSave`, `save`, `getPlayer`, `getSystemInfo`.

## Implementations

| Class | Status |
|-------|--------|
| `StandalonePlatform` | Production no-op + localStorage save |
| `MockPlatform` | Test-controlled responses (`VITE_MOCK_PLATFORM=true`) |

## Build variant

`createPlatform(import.meta.env)` selects adapter from Vite `mode`:

- `standalone` → `StandalonePlatform({ variant: 'standalone' })`

## Deferred (`TASKS.md`)

- Ad + save Playwright scenarios

External request allowlist for the standalone build is **empty**.
