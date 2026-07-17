# UI guidelines

DOM overlays on top of the Three.js canvas. No UI framework. Keep HUD readable while driving.

## Direction

Dark skeuomorphic-lite casual. Charcoal panels with soft depth (gradient, inset highlight, rounded corners). Accents are functional — green for CTA / success, orange warn, red error.

## Tokens

Use CSS custom properties in one shared HUD stylesheet (`js/ui/hud.css`):

| Token | Role | Example |
|-------|------|---------|
| `--ui-font` | System UI stack | `-apple-system, …` |
| `--ui-canvas` | Page / fallback behind canvas | `#141414` |
| `--ui-surface` | Panel fill base | `#242424` |
| `--ui-surface-raised` | Hover / raised control | `#2e2e2e` |
| `--ui-surface-top` / `--ui-surface-bottom` | Panel gradient stops | `#2c2c2c` / `#1c1c1c` |
| `--ui-border` | Panel edge | `#3a3a3a` |
| `--ui-text` | Primary labels and values | `#FFFFFF` |
| `--ui-text-muted` | Secondary labels | `#B0B0B0` |
| `--ui-accent` | CTA / interactive highlight | `#69B200` |
| `--ui-accent-deep` | CTA gradient end | `#4E8A00` |
| `--ui-success` | Positive / best | `#69B200` |
| `--ui-warn` | Caution | `#F5A623` |
| `--ui-error` | Failure / critical | `#E85D5D` |
| `--ui-medal-bronze` / `silver` / `gold` / `author` | Medal chip colors | `#CD7F32` … `#7AD7FF` |
| `--ui-panel-radius` | Shared panel radius | `18px` |
| `--ui-panel-shadow` | Outer + inset depth | (see `hud.css`) |

## Surfaces

Panels use `.ui-panel`: charcoal gradient, thin border, soft outer shadow + inset top highlight. No sharp “technical” accent bars. No light glassmorphism pills as the primary language.

## Layout

| Element | Placement |
|---------|-----------|
| Speedometer | Bottom-right (above editor link) |
| Lap timer + medals | Top-left |
| Split toast (CP / lap) | Mid-center below medals, or docked under medals when setting on |
| Medal toast | Upper-center, above split toasts |
| Settings gear | Top-right, left of GitHub |
| Settings panel | Overlay from top-right |
| Debug “Reset best” | Bottom-left (debug API only) |
| Corner links (GitHub / editor) | Styled in `index.html` to match HUD |

## HUD hierarchy

| Priority | Content | Rule |
|----------|---------|------|
| P0 | Speed | One dominant reading; nothing nearby should match its size |
| P1 | Lap time / lap count | Clear but secondary |
| P2+ | Medals / targets, toasts, settings, debug chrome | Must not compete with P0/P1 |

## Components

| Piece | Pattern |
|-------|---------|
| Speedometer | `js/ui/Speedometer.js` + `.speedometer` in `hud.css` |
| Lap timer / medals | DOM built in `LapTimer.js` + `#lap-timer` / `.medal*` in `hud.css` |
| Split toast | `js/ui/CheckpointToast.js` + `.checkpoint-toast` / `.split-toast` |
| Medal toast | `js/ui/MedalToast.js` + `.medal-toast` |
| Settings | `js/ui/SettingsMenu.js` + `.settings-*` |
| Debug reset | Mounted by `GameApp` + `.debug-reset-best` |

Prefer small JS class + CSS. Exception: `LapTimer` builds its own markup.

## Consistency

- Shared tokens for game HUD and corner chrome.
- See `docs/FEATURES.md` for medal thresholds, settings keys, and toast behavior.

## Do not

- Light frosted glass pills as primary surfaces.
- Flat single-color panels with no depth.
- Add garage or loading UX without a dedicated task.
- Expand this file into a full design system — keep it short.
