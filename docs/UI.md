# UI guidelines

DOM overlays on top of the Three.js canvas. No UI framework. Keep HUD readable while driving.

## Direction

Dark navy/green racing UI: translucent panels with a strong edge and depth, yellow CTA (`#ffcf24`) for the primary action, green/orange/red for semantic states. Lobby and in-game chrome share the same token set and local Montserrat display/body typography.

## Tokens

Base CSS custom properties live in `js/ui/hud.css`; the unified visual shell and responsive overrides live in `js/ui/ui-refresh.css`:

| Token | Role | Example |
|-------|------|---------|
| `--ui-font` / `--ui-display-font` | Local Montserrat body/display stacks | `Montserrat, …` |
| `--ui-canvas` | Page / fallback behind canvas | `#141414` |
| `--ui-surface` | Panel fill base | `#242424` |
| `--ui-surface-raised` | Hover / raised control | `#2e2e2e` |
| `--ui-surface-top` / `--ui-surface-bottom` | Panel gradient stops | `#2c2c2c` / `#1c1c1c` |
| `--ui-border` | Panel edge | `#3a3a3a` |
| `--ui-text` | Primary labels and values | `#FFFFFF` |
| `--ui-text-muted` | Secondary labels | `#B0B0B0` |
| `--ui-cta` / `--ui-cta-deep` / `--ui-cta-text` | Primary action (yellow) | `#ffc531` / `#e0a800` / `#1c1502` |
| `--ui-accent` | Interactive highlight | `#69B200` |
| `--ui-success` | Positive / best | `#69B200` |
| `--ui-warn` | Caution | `#F5A623` |
| `--ui-error` | Failure / critical | `#E85D5D` |
| `--ui-medal-bronze` / `silver` / `gold` / `author` | Medal chip colors | `#CD7F32` … `#7AD7FF` |
| `--ui-panel-radius` | Shared panel radius | `18px` |
| `--ui-panel-shadow` | Outer + inset depth | (see `hud.css`) |

## Surfaces

Panels use `.ui-panel`: charcoal gradient, thin border, soft outer shadow + inset top highlight. The primary action is always the yellow CTA gradient; secondary actions are quiet ghost buttons.

## Layout

| Element | Placement |
|---------|-----------|
| Lobby (race setup + track select) | Full-screen overlay over the paused scene; opens at boot in normal play, never in test mode (`shouldShowLobbyAtBoot`) |
| Speedometer | Bottom-right; `clamp(220px, 18vw, 300px)` desktop gauge with segmented arc, compact 140–160px short-landscape variant |
| Lap timer + medals | Top-left, second item in `#race-hud-stack` (in Race: current + LAST; BEST/medals hidden) |
| Race HUD (position / LAP n/N or SPRINT % + standings) | First item in flow-based `#race-hud-stack`; sprint shows progress % + bar instead of laps |
| Race nameplates | World-projected dark `P#` + name labels with a colored left rail and downward pointer; yellow rail identifies the player |
| Race results overlay | Centered modal after player finishes; includes Change setup (back to lobby) |
| Race start countdown | Center 3-2-1 (same overlay as practice reset; Race mode only) |
| Control hint | Bottom-center, auto-hides after first input or timeout |
| Minimap | Bottom-left fixed full-track SVG in Race and Solo; click opens the pause-owning marker legend |
| Split toast (CP / lap) | Mid-center below medals, or docked under medals when setting on |
| Medal toast | Upper-center, above split toasts |
| Pause button + menu | Shared top-right `#hud-controls` cluster; menu: Resume / Restart session / Change setup |
| Settings gear | Shared top-right cluster, between pause and fullscreen |
| Mute toggle | Top-right cluster (hidden when audio is disabled) |
| Reset lap | Top-right, left of pause (same as **R**: practice jump to PB − lead; no-op without usable PB; hidden in Race) |
| Settings panel | Centered modal with category tabs; fixed panel height so header/tabs stay put; scrollable tab body |
| Debug perf overlay | Top-right below `#hud-controls`: FPS-only pill by default; optional details grow downward |
| Bot debug overlay | Right side, below top controls (`botDebug=1` only) |
| Corner controls (fullscreen / editor) | Fullscreen: `js/ui/FullscreenToggle.js`; editor link in `index.html` + mobile rules in `hud.css` |

While the lobby is open, `body.lobby-open` hides all in-game chrome (HUD, corner buttons, hints) so nothing leaks through the overlay.

## Mobile (`max-width: 767px` or `max-height: 500px`)

Keep P0/P1 readable; shrink P2+ chrome. Touch targets ≥ ~40–44px. Use safe-area insets.

| Change | Rule |
|--------|------|
| Lobby | Setup remains a scrollable two-column short-landscape layout with a visible scroll cue, then collapses to one column in portrait; track details flow below the grid on mobile |
| Lap timer | Tighter padding; smaller medals/times; cap width |
| Landscape short | Hide medal row; hide editor link; smaller speedo |
| Settings | Centered tabbed modal, scrollable tab body, larger rows/checkboxes |
| Gear / fullscreen / pause / mute / lap reset | 44×44 hit areas |
| Speedometer | 140–160px wide and contained in the viewport |
| Minimap | 126–164px wide (212–272px desktop); hide detailed Race standings at ≤500px height and hide the minimap only below 300px |
| Perf | FPS-only pill below the top-right controls; details capped to the remaining viewport height |
| Bot debug | Compact right-side panel; clipped to viewport height |

## HUD hierarchy

| Priority | Content | Rule |
|----------|---------|------|
| P0 | Speed, race position | One dominant reading each; nothing nearby should match their size |
| P1 | Lap time / lap count / sprint progress | Clear but secondary |
| P2+ | Medals / targets, toasts, settings, pause, mute, debug chrome | Must not compete with P0/P1 |

## Components

| Piece | Pattern |
|-------|---------|
| Lobby | `js/ui/lobby/Lobby.js` + screens `RaceSetupScreen.js` / `TrackSelectScreen.js` + `lobby.css` / `ui-refresh.css`; SVG set in `icons.js`; segmented controls in `controls.js`; schematic thumbnails in `TrackThumbnail.js`; track metadata in `trackMeta.js` |
| Vehicle previews | `PlayerVehicleOption.previewSrc` points to generated 480×270 WebP files in `public/ui/vehicles/`; regenerate with `npm run build:vehicle-previews` |
| Speedometer | `js/ui/Speedometer.js` + `.speedometer` in `hud.css` / `ui-refresh.css`; segmented SVG gauge arc with green→yellow→red gradient fill scaled per unit |
| Lap timer / medals | DOM built in `LapTimer.js` + `#lap-timer` / `.medal*` in `hud.css` |
| Race HUD | `js/ui/RaceHud.js` + `.race-hud`; `LAP n / N` on circuits (`FINAL LAP` on the last one), `SPRINT · n%` + progress bar on point-to-point |
| Minimap | `js/ui/Minimap.js` + `.minimap`; projection from `trackNavigation.points`, presentation-only vehicle snapshots, shared checkpoint geometry from `TrackGateGeometry.js` |
| Race nameplates | `js/ui/RaceNameplates.js` + `.race-nameplate*` |
| Race results | `js/ui/RaceResultsOverlay.js` / `SprintResultsOverlay.js` + `.race-results*` |
| Split toast | `js/ui/CheckpointToast.js` + `.checkpoint-toast` / `.split-toast` |
| Medal toast | `js/ui/MedalToast.js` + `.medal-toast` |
| Settings | `js/ui/SettingsMenu.js` + `.settings-*` |
| Pause menu | `js/ui/PauseMenu.js` + `.pause-menu` / `#pause-toggle` |
| Mute toggle | `js/ui/MuteToggle.js` + `#mute-toggle` |
| Control hint | `js/ui/ControlHint.js` + `.control-hint` |
| Reset lap | Mounted by `GameApp` + `.lap-reset` (calls `resetLapPractice()`, same as **R**) |
| Practice reset FX | `js/ui/PracticeResetFx.js` + `.practice-reset-fx` |
| Practice reset countdown | `js/ui/PracticeResetCountdown.js` + `.practice-reset-countdown` (3-2-1 hold; Settings toggle) |
| Fullscreen | `js/ui/FullscreenToggle.js` + `#fullscreen-toggle` (top-right; enter/exit icons) |
| Debug perf overlay | `js/ui/PerfOverlay.js` + `.perf-overlay` — FPS pill (`.perf-overlay--fps-only`) or full details; toggle via Settings **Perf details** or click on overlay |
| Bot debug overlay | `js/ai/debug/BotDebugRenderer.js` + `.bot-debug-overlay`; read-only selected-bot diagnostics |

The Settings panel is a **centered modal with category tabs** (gear stays top-right). Race setup (mode, laps, track, opponents, difficulty) and the vehicle picker live in the **lobby**, not in Settings. Tabs show one group at a time:

| Tab | Controls |
|-----|----------|
| **Graphics** | Graphics quality, Lower resolution, Tire marks, Drift smoke, Forest trees |
| **Audio** | Mute, Master / SFX / Engine / Bot sounds volume |
| **HUD** | Speed unit, Ghost, Split toasts, Dock toasts |
| **Practice** | R reset lead / flash / countdown |
| **Debug** | Perf details (only when debug API / perf overlay is mounted) |

Default tab on open is **Graphics**. Tab bar scrolls horizontally on narrow viewports. Panel height is fixed so the header and tabs do not jump when switching tabs; the active panel body scrolls vertically when needed.

Prefer small JS class + CSS. Exception: `LapTimer` builds its own markup.

## Lobby

Two screens under one chrome (`#lobby`):

- **Race setup**: 46/54 upper split (configuration + Race panel), current track card, segmented Laps / Opponents / Difficulty, static WebP vehicle preview, per-track records, primary **Race** CTA with starting-grid copy, and the two Other Modes cards in one row. On point-to-point tracks Laps is disabled with a “Sprint track — one run to the finish line” note.
- **Garage**: grouped vehicle picker followed by **Player data → Reset Solo record**. Confirmation clears only the current track’s Solo PB, splits, time medals, and ghost.
- **Track select**: type filter (All / Loop / Sprint), responsive card grid from `maps/index.json` (schematic thumbnail, type + difficulty badges, approx. length), details panel (type, difficulty, length, checkpoints, records) with **Use Track**, **Random track** and **Back to setup**. Picking a different track navigates with preserved query params.

Lobby choices persist via `PlayerPreferences` (mode, laps, opponents, difficulty, vehicle, last track); the speed unit keeps its own key. Status chips in the top bar mirror track / mode / difficulty / last race result. Esc backs out of track select or resumes when the lobby was opened over a live session.

## Consistency

- Shared tokens for game HUD, lobby and corner chrome.
- See `docs/FEATURES.md` for medal thresholds, settings keys, and toast behavior.

## Do not

- Light frosted glass pills as primary surfaces.
- Flat single-color panels with no depth.
- Add loading UX without a dedicated task.
- Expand this file into a full design system — keep it short.
