# Plan 01 — Baseline and Reproducible Build

**Branch:** `chore/01-baseline-and-build`  
**Date:** 2026-07-11  
**Status:** PASS (domknięcie Planu 1)

## Upstream baseline

| Item | Value |
|------|-------|
| Upstream commit | `40942fbcefc833a80db6583040fcba27e0e7e6c1` |
| Tag `upstream-baseline` | `40942fbcefc833a80db6583040fcba27e0e7e6c1` |
| `HEAD^` | `40942fbcefc833a80db6583040fcba27e0e7e6c1` ✓ |
| Pliki baseline | `.logs/baseline/files.txt` (35 plików z `git ls-tree upstream-baseline`) |

## Remotes (fork)

| Remote | URL | Status |
|--------|-----|--------|
| `upstream` | `https://github.com/mrdoob/Starter-Kit-Racing.git` | ✓ |
| `origin` | `https://github.com/gamemakers2000s/Starter-Kit-Racing.git` | ✓ |

Skonfigurowano 2026-07-11 — fork `gamemakers2000s/Starter-Kit-Racing`, `upstream` → `mrdoob/Starter-Kit-Racing`.

## Node i zależności

- Node: `24.14.1` (`.node-version`)
- `three@0.185.1`, `crashcat@0.0.3`, `vite@8.1.4`
- Instalacja: `npm ci`

## Wyniki testów (baseline / dev / preview)

### Sterowanie (osobno dla każdego kierunku)

| Test | baseline | dev | preview |
|------|----------|-----|---------|
| ArrowUp (diff pikseli) | PASS 36.57% | PASS 36.57% | PASS 36.57% |
| ArrowRight | PASS 69.20% | PASS 69.20% | PASS 69.20% |
| ArrowLeft | PASS 72.84% | PASS 72.83% | PASS 72.84% |

Screenshoty: `game-turn-left.png`, `game-turn-right.png` w każdym katalogu `.logs/*/`.

### Edytor (≥2 komórki, nie gIAM/gIAO)

| Test | Wynik |
|------|-------|
| localStorage po dodaniu drogi | PASS — `gIANgYAB`, 2 komórki, 6 bajtów |
| Play → parametr `map` | PASS — `gIANgYAB`, walidacja node |
| Gra z mapy edytora | PASS — canvas, 0 błędów |

### Kolizja

**PASS** we wszystkich trybach (walidacja headed, Chromium `headless: false`) — po jeździe w ścianę (ArrowUp+ArrowRight 5s) i 5s stabilizacji bez inputu, diff między `game-collision-settle-1.png` i `game-collision-settle-2.png` (maskowany HUD) < 2%:

| Tryb | Wynik | Diff settle |
|------|-------|-------------|
| baseline | PASS | 0.823% |
| dev | PASS | 1.770% |
| preview | PASS | 1.619% |

Wcześniejszy test headless (przy wciśniętym ArrowUp) pozostaje INCONCLUSIVE — diff ~70–73% z powodu ruchu kamery.

### Audio

| Test | Wynik |
|------|-------|
| AudioWorklet asset HTTP 200 | PASS |
| AudioContext.state po geście | `running` |
| Parametry `rpm`, `load` | PASS |
| Słyszalny silnik | **PASS** — potwierdzone ręcznie (gamemakers2000s): słyszalny po geście i ArrowUp |

### Sieć (post-migracja)

- dev / preview: 0 zewnętrznych requestów — PASS
- baseline: CDN oczekiwany — PASS

## Zmiany względem upstream (poza Vite)

- `js/Audio.js` — minimalna poprawka AudioWorklet (ścieżka `public/js/`, init po geście)
- `public/js/EngineWorklet.js` — kopia statyczna workletu

**Bez zmian:** `Vehicle.js`, `Controls.js`, `main.js`, fizyka, kamera.

## Kryteria odbioru

Plan 1 **zamknięty** — baseline, build, walidacja i fork skonfigurowane.

- [x] `npm ci`, `npm run build` → 0
- [x] `dist/index.html`, `dist/editor.html`
- [x] `files.txt` niepusty, tylko pliki upstream-baseline
- [x] Tag i `HEAD^` = `40942fb`
- [x] Edytor: ≥2 komórki, mapa `gIANgYAB`
- [x] Sterowanie: osobne PASS dla ArrowUp/Left/Right z diffem pikseli
- [x] Fork `origin` — `gamemakers2000s/Starter-Kit-Racing`
- [x] Kolizja — PASS (walidacja headed, settle diff < 2%)
- [x] Słyszalny dźwięk — PASS (potwierdzenie ręczne, gamemakers2000s)

## Artefakty

- `.logs/baseline/`, `.logs/dev/`, `.logs/preview/` — `manual-check.md`, `mime-check.txt`, `audioworklet-check.txt`, screenshoty
- `docs/plans/01-baseline-and-build.md`
