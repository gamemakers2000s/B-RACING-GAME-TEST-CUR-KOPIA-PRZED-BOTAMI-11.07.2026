# Features

Gameplay systems agents touch most often. Behavior lives in code; this page is the short contract.

Storage namespace: `racing.*` in normal play, `racing.test.*` when `?test=1` — via `storageKey(runtime, suffix)` in `js/app/RuntimeMode.js`. Track id comes from `?track=` (preferred), else legacy `?map=` hash, else `default`.

## Track maps

- **Module:** `js/maps/TrackMap.js`
- Library files: `public/maps/{id}.json` + `public/maps/index.json`
- Format: `{ id, name, cells: [[gx,gz,type,orient],...], checkpoints: [{gx,gz,orient},...] }`
- Load game: `?track=default` (or any library id). Legacy `?map=` base64 cells only (no checkpoints).
- Editor Play uses `?track=__draft__` with draft JSON in `localStorage` (`racing.track.draft`).
- DEV editor Save posts to `/__save-map` (Vite middleware) → writes under `public/maps/` only; otherwise Download JSON.

## Lap timer

- **Module:** `js/LapTimer.js`
- **Enabled** when the track has a finish piece.
- **With checkpoints:** must cross ordered CP gates 1..N, then finish (same line-cross as finish).
- **Without checkpoints:** finish after visiting every required non-finish cell (legacy).
- Persists best lap: `racing[.test].bestLap.{trackId}`
- Persists PB splits: `racing[.test].splits.{trackId}` = `{ sectors, cumulative }`
- HUD: `#lap-timer` panel (top-left). Dom built inside `LapTimer` (not a `js/ui/` class).
- **R key:** practice reset stages the player at the ghost/PB pose **0.8 s before finish**. Held input cannot start it: controls must return to neutral before a new driving input. Until then the current timer stays at zero, the ghost remains hidden, and the car is stationary. Requires a stored PB ghost longer than 0.8 s; otherwise no-op. Not the same as debug Reset best.

## Checkpoints / sector times

- Gates from `checkpoints[]` on the track map (not a cell type in the 2-bit codec).
- Gate forward is resolved from the loop walk off finish (`resolveCheckpointOrients`), not raw cell mesh orient.
- On CP cross: toast `CHECKPOINT i/n`, time (sector on CP1, cumulative lap time on later CPs), single Δ vs PB — `js/ui/CheckpointToast.js`.
- On lap finish: toast `LAP` with lap time only (no PB / Ghost deltas) — `showLapSplitToast`.
- Center stack: medal toast sits **above** split/lap toasts (higher on screen + higher `z-index`).
- Split toasts can be disabled or docked under `#lap-timer` via settings.

## Settings

- **Modules:** `js/settings/PlayerPreferences.js`, `js/ui/SettingsMenu.js`
- Gear button top-right (left of GitHub) opens panel; Esc / backdrop closes.
- Prefs (defaults):

| Pref | Key | Default |
|------|-----|---------|
| Ghost | `racing[.test].settings.ghostEnabled` | on |
| Split time toasts (CP + lap) | `…settings.splitToastsEnabled` | on |
| Dock split toasts under lap timer | `…settings.splitToastsDocked` | off |
| Speed unit | `…settings.speedUnit` | `kmh` |

- Ghost off: hide ghost, skip record/playback. Medal toasts are not controlled by split-toast toggle.

## Medals

- **Module:** `js/TrackMedals.js` + medal row in `LapTimer` + `js/ui/MedalToast.js`
- Derived from **best lap** only (no separate medal storage).
- Targets for track `default` only (strict less-than):

| Medal | Threshold |
|-------|-----------|
| Author | `t < 8.5` |
| Gold | `t < 10` |
| Silver | `t < 11` |
| Bronze | `t < 12` |

- Custom `?map=` / non-default track ids without targets: no medal row.
- On tier-up: chip flash + toast queue **weakest → strongest** (~2.2s each, short gap).

## Ghost (best-lap replay)

- **Modules:** `GhostCar.js`, `GhostRecorder.js`, `GhostPlayer.js` — wired in `GameApp` when lap timer is enabled.
- Records poses while the lap timer runs; commits to localStorage **only on personal best** (`isBetterGhostRecording`).
- Disabled when `settings.ghostEnabled` is off.
- Key: `racing[.test].ghost.{trackId}`
- Format: v2 delta-encoded (`a` + `d` channels); optional `splits: number[]` (cumulative at each CP + finish).
- Playback: lap-synced to `currentLapTime` (clamps at recording end; no free-loop while racing).
- Visual: translucent purple truck clone (`vehicle-truck-purple` preferred).

## Practice reset (R)

- **Key:** `R` (edge-triggered; ignored while settings are open or a form field is focused).
- With a stored ghost/PB longer than 0.8 s: teleport to its pose at `lapTime − 0.8`, but wait stationary with timer `0:00.00` and the ghost hidden.
- After controls return to neutral, the next driving input restores the PB pace, arms all checkpoints (finish-only), sets the timer and ghost playhead to `lapTime − 0.8`, shows the lap-synced ghost, and seeds the recorder with PB poses through that time.
- Finishing an R-started practice lap does not show the `LAP` completion-time toast.
- The player's linear and rolling angular velocity are reconstructed from a short local window of PB poses. `linearSpeed` is set to the matching drive scale so normal drive maintains that pace without stacking a second "turbo" velocity or accelerating from rest.
- Implausible stored pose jumps above the vehicle's nominal maximum speed are capped during playback and momentum reconstruction. Normal PB motion remains sampled exactly.
- Without a PB recording, or when its duration is ≤ 0.8 s: no-op.
- Does not clear best lap / medals and does not call the full restart flow.

## Speedometer

- **Modules:** `js/ui/Speedometer.js`, `js/ui/SpeedUnits.js`, `js/settings/PlayerPreferences.js`
- P0 HUD (bottom-right). Horizontal speed with smoothing + deadzone.
- Toggle km/h ↔ mph; preference key: `racing[.test].settings.speedUnit`
- Playwright hooks: `data-testid` on speedometer root / value / unit.

## Debug reset best

- When `enableDebugApi` (dev / `?debug=1` / `?test=1`): DOM button `#debug-reset-best` (bottom-left) and `__GAME_DEBUG__.resetBestLap()`.
- Clears best lap storage, splits storage, medal UI, medal toasts, ghost storage, and in-memory ghost.

## Spec map

| Area | Tests |
|------|-------|
| Ghost | `tests/e2e/ghost.spec.js`, `tests/unit/GhostRecorder.test.js` |
| Speedometer | `tests/e2e/speedometer.spec.js` |
| Medals / toast | `tests/unit/TrackMedals.test.js`, `tests/unit/MedalToast.test.js` |
| Tracks / checkpoints | `tests/unit/TrackMap.test.js`, `tests/e2e/editor.spec.js`, `tests/e2e/smoke.spec.js` |
| Settings / prefs | `tests/unit/PlayerPreferences.test.js` |

See `docs/TESTING.md` for the full validation gate.
