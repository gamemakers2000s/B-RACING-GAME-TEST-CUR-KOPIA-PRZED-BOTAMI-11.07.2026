# Manual check — baseline

Date: 2026-07-11T10:08:03.420Z
Server: http://127.0.0.1:4173

## Obserwowalne wyniki

- [PASS] Scena renderuje canvas
- [PASS] ArrowUp — pojazd/kamera w ruchu (diff pikseli) — 36.57%
- [PASS] ArrowRight — widoczna zmiana kadru (skręt w prawo) — diff po ArrowRight 0.9s: 69.20%
- [PASS] ArrowLeft — widoczna zmiana kadru (skręt w lewo) — diff po ArrowLeft 0.9s: 72.84%
- [PASS] Kolizja — pojazd nie przenika ściany (obserwacja po zatrzymaniu) — diff 0.823% (maskowany HUD) między kadrami 1s po zwolnieniu klawiszy; próg PASS < 2%
- [N/A] Reset pojazdu (KeyR) — Controls.js nie definiuje KeyR w upstream
- [PASS] AudioWorklet — asset HTTP 200 — 200 [application/javascript; charset=UTF-8]
- [PASS] AudioContext.state po geście — running
- [PASS] Parametry worklet rpm i load — rpm=true, load=true
- [PASS] Słyszalny dźwięk silnika (ręcznie) — potwierdzone: silnik słyszalny po kliknięciu canvasu i ArrowUp (gamemakers2000s)
- [PASS] Brak błędów audio w konsoli — brak
- [PASS] Edytor — localStorage po dodaniu drogi (≥2 komórki) — encoded=gIANgYAB… cells=2 bytes=6
- [PASS] Edytor → Play — parametr map (≥2 komórki, ≥6 bajtów) — map=gIANgYAB cells=2 bytes=6
- [PASS] Gra z mapy edytora — canvas bez błędów — http://127.0.0.1:4173/index.html?map=gIANgYAB
- [PASS] CDN (baseline — oczekiwane) — 38 zewnętrznych
- [PASS] Brak 404 / failed — brak
- [PASS] Typy MIME — 101 OK
- [PASS] Brak błędów konsoli (wszystkie karty) — 0 błędów

## Screenshoty

- game-start.png, game-accelerating.png (ArrowUp)
- game-turn-right.png (ArrowRight), game-turn-left.png (ArrowLeft)
- game-collision-1.png, game-collision-2.png (1s po kolizji, ArrowUp wciśnięty)
- game-collision-settle-1.png, game-collision-settle-2.png (headed: 1s po zwolnieniu klawiszy)
- editor.png, game-from-editor.png

## Uwagi

- Wyniki oparte na diffie pikseli i walidacji mapy (≥2 komórki).
- Reset KeyR: N/A w upstream.
- Słyszalny dźwięk: PASS — potwierdzone ręcznie (gamemakers2000s).
- Skrypt weryfikacyjny poza repozytorium (Playwright przez npx).

## Walidacja headed (2026-07-11T10:38:27.254Z)

- Kolizja: PASS — diff 0.823% (maskowany HUD) między kadrami 1s po zwolnieniu klawiszy; próg PASS < 2%
- Audio: PASS — silnik słyszalny po geście i ArrowUp (gamemakers2000s)