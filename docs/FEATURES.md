# Features

Gameplay systems agents touch most often. Behavior lives in code; this page is the short contract.

Storage namespace: `racing.*` in normal play, `racing.test.*` when `?test=1` — via `storageKey(runtime, suffix)` in `js/app/RuntimeMode.js`. Track id comes from `?track=` (preferred), else legacy `?map=` hash, else `default`.

## Track maps

- **Modules:** `js/maps/TrackMap.js`, shared validator `js/maps/TrackValidator.js`
- Library files: `public/maps/{id}.json` + `public/maps/index.json`
- Format: `{ id, name, layout: "circuit"|"point-to-point", cells: [[gx,gz,type,orient],...], checkpoints: [{gx,gz,orient},...] }`; missing `layout` means `circuit`.
- `validateTrackMap(raw)` is fail-closed and returns the normalized map, ordered path, inferred start/finish, and stable diagnostics. Loader, editor, DEV save, and AI navigation share it.
- Load game: `?track=default` (or any library id). Legacy `?map=` base64 cells only (no checkpoints) defaults to circuit; add `trackLayout=point-to-point` for an open legacy map.
- Editor Play uses `?track=__draft__` with draft JSON in `localStorage` (`racing.track.draft`).
- Editor validation runs after every edit/layout/load change, marks problem cells, and blocks Play/Save/Download while invalid; draft autosave remains active.
- DEV editor Save posts to `/__save-map` (Vite middleware) → writes under `public/maps/` only; invalid topology returns `422` diagnostics.

## Game modes

- **Solo (best time)** — default. Infinite flying laps, best-lap ghost (HUD toggle), medals, practice **R**. Opponents forced to `0`.
- **Race** — finite race vs AI. Configured in the **lobby**: Laps (2/3/5) + Opponents (1–5, default 3) + difficulty. Ghost forced off; practice **R** disabled; medals / BEST hidden (current time, LAST, and lap toasts stay). Starts with a **3-2-1** countdown (cars held), then green.
- A standard Race ends when the **player** completes `N` laps → standings freeze + results overlay (`Race again` / `Solo best time` / `Change setup` back to the lobby). Campaign rounds use the separate 10-sim-second finish-window contract below.
- Each **bot** that completes its own `N` laps despawns immediately; its place stays in the standings / results.
- World nameplates show `P#` above the driver label (`YOU` / `Bot N`); the player plate is highlighted.
- URL: `?mode=solo|race&laps=3` (with `?opponents=` / `?botDifficulty=` as today).
- Modules: `js/race/*`, HUD `js/ui/RaceHud.js`, `RaceNameplates.js`, `RaceResultsOverlay.js`.
- On point-to-point maps, Solo is one timed sprint with PB/ghost and Restart;
  Race is always one sprint regardless of saved laps. The HUD shows progress
  percent plus a progress bar instead of laps, practice reset is disabled,
  and bot finish order is preserved.
- Circuit races show `LAP n / N` (and `FINAL LAP n / N` on the last lap when
  `N > 1`). Sprint races show `SPRINT · n%`.

## Lobby (race setup + track select)

- **Modules:** `js/ui/lobby/` (`Lobby.js`, `RaceSetupScreen.js`, `TrackSelectScreen.js`, `controls.js`, `icons.js`, `TrackThumbnail.js`, `trackMeta.js`, `lobby.css`) plus shared `js/ui/ui-refresh.css`.
- Opens at boot in normal play (`shouldShowLobbyAtBoot` in `js/app/RuntimeMode.js`); never in test mode, editor draft plays, legacy `?map=` shares, or explicit gameplay deep-links (`mode` / `laps` / `opponents` / `botDifficulty`). Test/debug hooks: `__GAME_DEBUG__.openLobby()` / `closeLobby()` / `isLobbyOpen()`.
- **Race setup screen:** 46/54 configuration/Race hierarchy, segmented Laps / Opponents / Difficulty, 480×270 static WebP vehicle preview (generated with `npm run build:vehicle-previews`), records, starting-grid CTA copy, and one-row **Solo / Practice** + **Quick race** cards. On point-to-point tracks Laps is disabled with a sprint note.
- **Track select screen:** All / Loop / Sprint filter, 2×2 grid for the current four tracks (auto-fill for a larger library), enhanced schematic thumbnails, and details panel with **Use Track**, **Back to setup**, and a second **Random track** action. Choosing another track navigates with preserved query params (drops legacy `map`).
- Lobby choices persist (mode, laps, opponents, difficulty, vehicle, last track); starting Solo/Race also persists the mode so a reload restores it. Esc backs out of track select or resumes when the lobby was opened over a live session; `body.lobby-open` hides in-game chrome while open.
- Results overlays link back with **Change setup**; the pause menu offers Resume / Restart session / Change setup.
- Track metadata (layout, approx. length, derived difficulty) is computed from validated map data — see `trackMeta.js`; thumbnails are schematic (cells + racing line), not 3D renders.

## Campaign / Season MVP

- **Entry:** third action in Lobby → Race setup. Three fail-closed local save slots,
  setup/preset selection, season standings, round preview/results, final medal and archive.
- **Calendar:** four deterministic rounds (`sprint-straight` 1, `default` / `default1`
  3 each in seeded middle order, `default2` 5) with six fixed driver IDs.
- **Scoring:** 10/7/5/3/2/1; documented multi-stage tie-break; player starts last in
  round one, then reverse standings grid. Grid and per-driver seeds persist.
- **Finish:** player input locks at the line; bots keep racing for at most 10 simulation
  seconds or until all finish. Remaining cars classify by distance.
- **Storage:** `racing[.test].campaign.*`, schema/rules/scoring/roster versioned.
  Archive is verified before its slot is freed; failed archive writes remain retryable.
- **Deep link:** `campaignSlot`, `campaignId`, `campaignRound` are validated against the
  save before loading gameplay. Stale or edited links return to the campaign hub.
- Full contract: [`CAMPAIGN.md`](CAMPAIGN.md).

## Lap timer

- **Module:** `js/LapTimer.js`
- **Enabled** when the track has a finish piece.
- **With checkpoints:** must cross ordered CP gates 1..N, then finish (same line-cross as finish).
- **Without checkpoints:** finish after visiting every required non-finish cell (legacy).
- Persists best lap: `racing[.test].bestLap.{trackId}`
- Persists PB splits: `racing[.test].splits.{trackId}` = `{ sectors, cumulative }`
- HUD: `#lap-timer` panel (top-left). Dom built inside `LapTimer` (not a `js/ui/` class). In **Race** mode, BEST/medals are hidden (`is-race-mode`); current + LAST times stay visible; lap count also shown on `RaceHud` as `LAP n / N`. Lap completion toasts still fire.
- **R key:** practice reset to ghost/PB pose **N s before finish** (default **1.0 s**, settings: 0.5–1.0 step 0.1) with matching pace; continues immediately with current controls. Requires a stored PB ghost longer than the selected lead; otherwise no-op. Not the same as debug Reset best. **Disabled in Race mode.**

## Checkpoints / sector times

- Gates from `checkpoints[]` on the track map (not a cell type in the 2-bit codec).
- Circuit gate forward is resolved from the loop walk off finish
  (`resolveCheckpointOrients`); point-to-point checkpoints already follow the
  validator's start-to-finish order.
- On CP cross: toast `CHECKPOINT i/n`, time (sector on CP1, cumulative lap time on later CPs), single Δ — vs stored PB in Solo, vs **best lap so far in the current race** in Race — `js/ui/CheckpointToast.js`.
- On lap finish: toast `LAP` with lap time only (no PB / Ghost deltas) — `showLapSplitToast`.
- Center stack: medal toast sits **above** split/lap toasts (higher on screen + higher `z-index`).
- Split toasts can be disabled or docked under `#lap-timer` via settings.

## Player vehicles

- **Module:** `js/settings/PlayerVehicles.js` (roster); GLB meshes in `public/models/`
- Pref key: `…settings.playerVehicle` (see Settings below)
- **Default:** `vehicle-truck-yellow`
- **Roster:**
  - Trucks: `vehicle-truck-yellow`, `vehicle-truck-green`, `vehicle-truck-purple`, `vehicle-truck-red`
  - Street (Kenney Car Kit): `vehicle-ambulance`, `vehicle-delivery`, `vehicle-delivery-flat`, `vehicle-firetruck`, `vehicle-garbage-truck`, `vehicle-hatchback-sports`, `vehicle-kart-oobi`, `vehicle-kart-oodi`, `vehicle-kart-ooli`, `vehicle-kart-oopi`, `vehicle-kart-oozi`, `vehicle-police`, `vehicle-race`, `vehicle-race-future`, `vehicle-sedan`, `vehicle-sedan-sports`, `vehicle-suv`, `vehicle-suv-luxury`, `vehicle-taxi`, `vehicle-tractor`, `vehicle-tractor-police`, `vehicle-tractor-shovel`, `vehicle-truck`, `vehicle-truck-flat`, `vehicle-van`
  - F1: `vehicle-f1-red`, `vehicle-f1-yellow`, `vehicle-f1-green`, `vehicle-f1-purple`, `vehicle-f1-blue`
- **Decorative NPC trucks** (`NPC_TRUCKS` in `js/Track.js`): static scenery on the default track only — **not** AI opponents and not the best-lap ghost.

## AI opponents

- **Modules:** `js/ai/`, `js/drivers/BotDriver.js`, shared `js/vehicles/`
- Zero to five opponents; default is `0`.
- URL: `?opponents=3&botDifficulty=medium&botSeed=12345&botDebug=0`.
- Profiles: Easy, Medium, Hard, Expert. They change driver inputs only, never
  vehicle physics.
- Bots build a canonical path from default/editor map cells; no per-map training
  or manually authored bot waypoints.
- Player and bots use the same `Vehicle`, crashcat body and moving-vehicle
  collision handling.
- Bots share the player's spatial vehicle mix (engine worklet, skid loop,
  impacts). Volume is Settings → Audio → Bot sounds (`botAudioVolume`, 0–100%,
  default 60%; 100% matches player engine/SFX curves before distance fade).
- Bots leave the same rear-wheel tire marks as the player (`DriftMarks`); bot
  marks are session-only and are not persisted to localStorage.
- Bots also emit drift smoke (`SmokeTrails`) from the shared particle pool.
- Tire marks and drift smoke can be toggled in Settings → Graphics
  (`tireMarksEnabled`, `smokeVfxEnabled`; both default on).
- Normal recovery is physical: brake, reverse, realign, return to path. It never
  resets to the middle of the track.
- A body that falls below the world can be returned to its own original grid
  slot as a catastrophic fallback.
- Expert acceptance: best clean flying lap on the default map is `≤10.00 s`.

Full contracts: `docs/bots/`.

## Settings

- **Modules:** `js/settings/PlayerPreferences.js`, `js/ui/SettingsMenu.js`
- Gear button top-right (left of fullscreen) opens a centered modal with category tabs; Esc / backdrop closes.
- Panel tabs (default **Graphics** on open): **Graphics** → **Audio** → **HUD** → **Practice** → **Debug** (gated). Race setup (mode / laps / opponents / difficulty / track) and vehicle choice live in the **lobby**, not in Settings.
- Prefs (defaults):

| Pref | Key | Default |
|------|-----|---------|
| Mode | `…settings.gameMode` | `solo` (`solo` / `race`) |
| Laps (race) | `…settings.raceLaps` | `3` (lobby: 2 / 3 / 5; URL may use `1` for tests) |
| Last track | `…settings.lastTrackId` | `default` |
| Last race position | `…settings.lastRacePosition` | `null` |
| Best race position per track | `racing[.test].raceBestPos.{trackId}` | — |
| Opponents | `…settings.botOpponents` | `0` (lobby: 0 / 1 / 3 / 5; forced `0` in Solo, ≥1 in Race) |
| Bot difficulty | `…settings.botDifficulty` | `medium` |
| Graphics | `…settings.graphicsQuality` | `auto` |
| Lower resolution | `…settings.reduceResolution` | off (caps DPR at 1×) |
| Tire marks | `…settings.tireMarksEnabled` | on |
| Drift smoke | `…settings.smokeVfxEnabled` | on |
| Forest trees | `…settings.forestTrees` | `classic` |
| Mute | `…settings.audioMuted` | off |
| Master volume | `…settings.masterVolume` | `1` (0–1) |
| SFX volume | `…settings.sfxVolume` | `1` (0–1) |
| Engine volume | `…settings.engineVolume` | `1` (0–1) |
| Bot sounds | `…settings.botAudioVolume` | `0.6` (0–1; 100% = full bot mix) |
| Vehicle | `…settings.playerVehicle` | `vehicle-truck-yellow` |
| Speed unit | `…settings.speedUnit` | `kmh` (also HUD click) |
| Ghost | `racing[.test].settings.ghostEnabled` | on |
| Split time toasts (CP + lap) | `…settings.splitToastsEnabled` | on |
| Dock split toasts under lap timer | `…settings.splitToastsDocked` | off |
| R reset lead before finish | `…settings.practiceResetLead` | `1` (0.5–1.0 / 0.1) |
| R reset flash | `…settings.practiceResetFxEnabled` | on |
| R reset countdown | `…settings.practiceResetCountdownEnabled` | on |
| Perf details (debug overlay) | `…settings.perfDetailsEnabled` | off (FPS-only pill; click overlay or Settings to expand) |

- Track select lives in the **lobby** (see above): grid loads `maps/index.json` (excludes `__draft__`); choosing another track navigates via `?track=` (preserves other query params, drops legacy `map`). Stored PB/ghost for other track ids are kept.
- Settings mute zeros listener gain; URL `?mute=1` / `?test=1` still skips constructing `GameAudio` entirely.
- Active AI opponents get the same engine / skid / impact voices as the player,
  positional on each bot container, scaled by `botAudioVolume`.
- **Perf details** appears in Settings only when the debug API / perf overlay is mounted (`?debug=1` / dev / `?test=1`). Off = top-right FPS number below the controls; on = full ms/draw/tris/models panel expanding downward within the viewport.
- Opponent count and bot difficulty update the roster live and persist in normal
  play. Explicit `opponents` / `botDifficulty` URL values win and lock those
  controls in test mode.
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
- With a stored ghost/PB longer than the selected lead (default **1.0 s**, settings 0.5–1.0 step 0.1): teleport to its pose at `lapTime − lead` with matching pace; continues immediately with current controls.
- Arms finish approach (checkpoints cleared for finish-only), sets the timer and ghost playhead to that time, and seeds the recorder with PB poses through that time when ghost is enabled.
- Soft dark iris crossfade (~280 ms, zoom in/out) + camera snap on successful reset (`js/ui/PracticeResetFx.js`); can be disabled via Settings (`practiceResetFxEnabled`).
- Optional **3-2-1 countdown** (~0.5 s/digit) after teleport (`js/ui/PracticeResetCountdown.js`); physics/input held until done. Toggle via Settings (`practiceResetCountdownEnabled`, default on).
- Finishing an R-started practice lap does not show the `LAP` completion-time toast.
- The player's linear and rolling angular velocity are reconstructed from a short local window of PB poses. `linearSpeed` is set to the matching drive scale so normal drive maintains that pace without stacking a second "turbo" velocity or accelerating from rest.
- Implausible stored pose jumps above the vehicle's nominal maximum speed are capped during playback and momentum reconstruction. Normal PB motion remains sampled exactly.
- Without a PB recording, or when its duration is ≤ lead: no-op.
- Does not clear best lap / medals and does not call the full restart flow.

## Speedometer

- **Modules:** `js/ui/Speedometer.js`, `js/ui/SpeedUnits.js`, `js/settings/PlayerPreferences.js`
- P0 HUD (bottom-right). Horizontal speed with smoothing + deadzone.
- Segmented SVG gauge arc above the digital reading; desktop width is `clamp(220px, 18vw, 300px)`, with 140–160px short-landscape fallback. The fill uses a green → yellow (`--ui-cta`) → red gradient. Scale tops out at 80 km/h / 50 mph.
- Toggle km/h ↔ mph via HUD click or Settings → HUD; preference key: `racing[.test].settings.speedUnit`
- Playwright hooks: `data-testid` on speedometer root / value / unit.

## Minimap

- **Module:** `js/ui/Minimap.js`, mounted by `GameApp` for Race and Solo when `trackNavigation` is available.
- Fixed full-track SVG projection: white route, heading-aware white player triangle, blue active bots, yellow circuit start/finish or yellow start + green sprint finish, and red checkpoint gates.
- Checkpoint centers/directions come from `js/maps/TrackGateGeometry.js`, shared with `LapTimer`; the minimap never changes physics, AI, or race progress.
- Clicking opens an accessible marker legend and pauses the `GameClock`. Close/backdrop/Escape restores focus and resumes only when the legend owned the pause.
- Desktop width 212–272px; compact 126–164px. Short landscape hides detailed Race standings; the minimap is the final fallback and disappears only below 300px viewport height.

## Solo record reset

- Available to every player in **Lobby → Garage → Player data**, with an explicit confirmation.
- Clears the current track’s Solo PB, splits, derived time-medal state, medal/checkpoint toasts, ghost storage, and in-memory ghost. It preserves the selected vehicle, Race medals, and all other tracks.
- `__GAME_DEBUG__.resetBestLap()` remains available when the debug API is enabled; there is no longer a debug reset button in the gameplay HUD.
- Harness details: `docs/DEBUG-API.md`.

## Spec map

Canonical feature → test index (current counts are reported by the Playwright run).

| Area | Tests |
|------|-------|
| Smoke / boot | `tests/e2e/smoke.spec.js` |
| Lobby / race setup / track select | `tests/e2e/lobby.spec.js` |
| Ghost | `tests/e2e/ghost.spec.js`, `tests/unit/GhostRecorder.test.js` |
| Race / Solo modes + minimap | `tests/e2e/race-mode.spec.js`, `tests/unit/RaceMode.test.js`, `tests/unit/Minimap.test.js`, `tests/unit/TrackGateGeometry.test.js` |
| Speedometer | `tests/e2e/speedometer.spec.js` |
| Stable UI goldens | `tests/e2e/ui-visual.spec.js` |
| Medals / toast | `tests/unit/TrackMedals.test.js`, `tests/unit/MedalToast.test.js` |
| Tracks / checkpoints / editor | `tests/unit/TrackMap.test.js`, `tests/e2e/editor.spec.js` |
| Settings / prefs | `tests/unit/PlayerPreferences.test.js` |
| Practice reset FX | `tests/unit/PracticeResetFx.test.js` |
| Practice reset countdown | `tests/unit/PracticeResetCountdown.test.js` |
| Physics | `tests/e2e/physics.spec.js` |
| Lifecycle | `tests/e2e/lifecycle.spec.js` |
| Keyboard / touch | `tests/e2e/keyboard-input.spec.js`, `tests/e2e/touch-input.spec.js` |
| Production / payload / external | `tests/e2e/production.spec.js`, `tests/e2e/initial-payload.spec.js`, `tests/e2e/external-requests.spec.js` |
| Bots / determinism / recovery / settings | `tests/e2e/bots/*.spec.js`, `tests/unit/ai/*.test.js`, `tests/integration/bots/BotPipeline.test.js` |

See `docs/TESTING.md` for the full validation gate (`check` vs `validate`).
