# B RACING — Plan refaktoryzacji UI/UX (v3: plan wdrożeniowy, deterministyczny)

> **Status:** ZATWIERDZONY KIERUNEK — hybryda **A-baza + C-compact + B-treść progresji** (decyzja z rundy 2, zaakceptowana przez właściciela 2026-07-25).
> Ten dokument jest kompletnym planem wdrożeniowym. Każda faza (§14) ma zamknięty zakres, listę plików, testy i kryteria akceptacji — implementacja może ruszyć bez dalszych decyzji projektowych poza listą F0 (§16).
> Historia: runda 1 (audyt + 3 warianty + pakiet ImageGen) → §2–§6, §17.1–§17.6; runda 2 (ocena 6 renderów + rekomendacja) → załącznik §18.

---

## 1. Executive verdict

Lobby B RACING działa funkcjonalnie, ale jako interfejs jest „kontenerem na wszystko": jeden ekran łączy status, konfigurację wyścigu, wybór pojazdu, wybór toru, medale i rekordy, bez hierarchii i bez rozdzielenia trybów. Po dwóch rundach prac koncepcyjnych kierunek jest zamknięty:

**Docelowa architektura = bento Pit Wall (desktop) + Tab Shell RACE/GARAGE/TRACKS (mobile compact) + treść progresji celów z Trackside Poster.**

Twarde wymagania (niezmienne przez cały plan):

1. Model pojazdu i uczciwy placeholder GLOBAL RANK w headerze.
2. Wygodniejszy wybór pojazdu niż obecny pojedynczy rząd 13 miniaturek.
3. Mobile 812×375 bez page scroll (portrait: scroll tylko wewnątrz paneli).
4. Czytelna progresja medali Solo i Race.
5. Brak fikcyjnych rankingów, statystyk osiągów, cen, rarity, unlocków.
6. Spójność z low-poly światem gry (żółć CTA, ciemne panele teal, Istok Web).
7. Brak zmian kontraktu gameplayu bez osobnego planu.

---

## 2. Current-state audit (runda 1 — dowody)

### 2.1 Metodyka

Audyt wykonany na żywym kodzie: `js/ui/*`, `js/app/GameApp.js`, `js/TrackMedals.js`, `js/PlayerVehicles.js`, `css/ui-refresh.css`, testy E2E i golden screenshots. Każdy problem ma dowód `plik:linia`.

### 2.2 Struktura UI — co istnieje

- Lobby renderuje `js/ui/LobbyScreen.js`; wiring w `js/app/GameApp.js:599-632` (przyciski), `686-689` (pojazdy), `1088-1099` (medale/status).
- Tryby: Race / Solo / Quick Race — `js/RuntimeMode.js:120-127`.
- 34 pojazdów: 4 truck + 25 street + 5 formula (`js/settings/PlayerVehicles.js`).
- 4 tory biblioteki: `default`, `default1`, `default2`, `sprint-straight` (`public/maps/index.json`) + tory custom/`__draft__`.
- Medale Solo: progi zdefiniowane **tylko** dla toru `default` — `js/TrackMedals.js:26-28`; pozostałe tory nie mają progów (UI pokazuje je bez celów).
- Mobile CSS ma odwrócony układ z komunikatem „Swipe to explore ↕" — `css/ui-refresh.css:981-995`.
- Golden screenshots 1672×943: `tests/e2e/ui-visual.spec.js-snapshots/`.

### 2.3 Kluczowe problemy (z dowodami)

| # | Problem | Dowód |
|---|---------|-------|
| P1 | Wybór pojazdu to jeden poziomy rząd 13 miniaturek; brak grupowania, brak info o pozycji (np. „3/13") | `GameApp.js:686-689`, `LobbyScreen.js` |
| P2 | Medale Solo istnieją tylko dla 1 z 4 torów — progresja nieczytelna i niespójna | `TrackMedals.js:26-28` |
| P3 | Brak medali Race (wygrane vs boty nie są śledzone jako cele) | brak klucza w storage; `raceBestPos` tylko liczbowo |
| P4 | Na 812×375 lobby wymaga przewijania strony | `ui-refresh.css:981-995` |
| P5 | Status (tor/tryb/pojazd) rozproszony; brak uczciwego miejsca na GLOBAL RANK | `GameApp.js:1088-1099` |
| P6 | Przyciski SOLO / QUICK RACE konkurują z RACE wizualnie bez wyjaśnienia różnicy | `LobbyScreen.js` |
| P7 | Brak celów na ekranie: gracz nie wie „co zdobyć następnym razem" | brak modułu goals |

### 2.4 Co jest wartościowe i zostaje

- Silnik wizualny paneli (ciemny teal, zaokrąglenia, typografia Istok Web), żółte CTA `#FFCF24`, brand „B RACING".
- Struktura danych medali Solo (`TrackMedals.js`) — rozszerzana, nie zastępowana.
- `__GAME_DEBUG__` / testid — kontrakt testów E2E zostaje zachowany i rozszerzony.

### 2.5 Odpowiedzi na pytania audytowe (skrót)

1. Najgorszy problem: P1+P2 razem (wybór pojazdu i progresja). 2. GLOBAL RANK: placeholder chip w headerze, nieinteraktywny. 3. Mobile: główna oś bólu. 4. Desktop: akceptowalny bento, wymaga porządku. 5. Medale Race: nowy system, niekumulacyjny. 6. Bez fikcyjnych danych — twarde. 7. Portrait: kolumna + sticky CTA. 8. Custom tracks: brak hero-renderów, fallback na miniaturę mapy. 9–17. Patrz decyzje §16.

---

## 3. Player journeys

### 3.1 Obecne flow

- Wejście → scroll po jednym długim ekranie → RACE. Wybór pojazdu: 1 klik na miniaturce, ale bez kontekstu (który to, ile ich jest). Medale: widoczne tylko dla `default`.

### 3.2 Docelowe flow

**Desktop (≥1024px):** Header statusowy → bento: [tor + cele] | [RACE + tryby] | [pojazd] → start w ≤2 kliknięciach z dowolnego stanu. Jeden ekran, zero scrolla przy ≥900px wysokości.

**Mobile compact (≤1023px, landscape i portrait):** Tab bar RACE / GARAGE / TRACKS. Zakładka RACE = tor + segmenty trybu + medale + CTA (domyślna). GARAGE = picker pojazdu. TRACKS = lista torów. Start z zakładki RACE w 1 tap.

**Portrait:** kolumna pełnej szerokości, sticky CTA na dole, scroll wyłącznie wewnątrz aktywnego panelu (lista pojazdów / torów), nigdy page scroll.

---

## 4. Research 2025–2026 (skrót z rundy 1)

Wnioski przyjęte: (R1) status bar zamiast oddzielnego ekranu „profile"; (R2) cele „next unlock/next medal" na ekranie głównym podnoszą retencję sesji; (R3) mobile-first tab shell to standard w grach arcade 2024+; (R4) segmented control dla 2–4 opcji trybu; (R5) hero-rendery per tor nie skalują się na treść custom; (R6) jeden akcent CTA na ekran; (R7) placeholdery uczciwe („COMING SOON", nie fikcyjne liczby); (R8) low-poly estetyka = płaskie panele, mocny akcent, bez glassmorphism.

Odrzucone trendy: rarity/looter frame'y, battle-pass paski, social feed, kolorowe rangi wielopoziomowe.

---

## 5. Visual DNA (zamrożone)

- CTA: `#FFCF24` (tekst ciemny), tylko jeden primary na ekranie.
- Panele: ciemny teal gradient, radius 12–16px, cienkie separatory.
- Typografia: Istok Web; nagłówki paneli 11–12px caps, treść 14–16px.
- Ikony: liniowe, monochromatyczne, `currentColor`; brak emoji w UI produkcyjnym.
- Świat gry low-poly: UI ma być „pit wall" — funkcjonalny, spokojny, bez efekciarstwa.
- Inspiracja zasadami Kimi design skill (§12.4) — jako dyscyplina stanów/spacingu, nie jako zmiana tokenów gry.

---

## 6. Krytyka materiałów referencyjnych (skrót)

- `docs/ui-mockups/mockup-1/2/3.png` — wczesne kierunki; zachowane: bento i pasek statusu; odrzucone: gęstość i brak mobile.
- `docs/ui-concepts/kimi-k3-ui-refactor-*.png` — prowokacja rundy 1, niezaakceptowana (za dużo dekoracji).
- Render rundy 2: 6 plików w `docs/ui-concepts/kimi-k3-variant-review/` — ocena w §18. Uwaga procesowa: rendery mobile wyszły 1844×853 zamiast 812×375 — brief I1 (§17.7) wymusza dokładny viewport.

---

## 7. Warianty, macierze i DECYZJA

### 7.1 Trzy kierunki (definicje z rundy 1)

- **Variant A — Pit Wall:** bento dashboard; header statusowy; panele: tor+cele, tryby+CTA, pojazd. Desktop-first, ewolucja obecnego.
- **Variant B — Trackside Poster:** hero-render toru, tryb jako przełącznik RACE|SOLO, silna narracja celów. Emocjonalny, ale nie skaluje się na custom tracks i miesza tryby.
- **Variant C — Tab Shell:** mobile-first, zakładki RACE/GARAGE/TRACKS, każda prosta i no-scroll. Desktop w wariancie czystym był zbyt rozproszony.

### 7.2 Macierz decyzyjna (runda 2, wagi niezmienne z rundy 1)

Wagi: start 20%, mobile no-scroll 15%, wykonalność 15%, pojazd 10%, medale 10%, header 10%, charakter 8%, a11y 6%, ustawienia 3%, skalowalność 3%.

| Kryterium (waga) | A Pit Wall | B Poster | C Tab Shell | **Hybryda** |
|---|:---:|:---:|:---:|:---:|
| Szybkość do startu (20) | 4 | 3 | 5 | **5** |
| Mobile no-scroll (15) | 2 | 2 | 5 | **5** |
| Wykonalność (15) | 5 | 2 | 4 | **5** |
| Odkrywalność pojazdu (10) | 4 | 3 | 4 | **5** |
| Cele i medale (10) | 3 | 5 | 3 | **5** |
| Header (10) | 5 | 3 | 3 | **5** |
| Charakter/spójność (8) | 4 | 5 | 3 | **4** |
| Dostępność (6) | 4 | 3 | 4 | **4** |
| Czytelność ustawień (3) | 4 | 3 | 4 | **4** |
| Skalowalność (3) | 5 | 2 | 5 | **5** |
| **Suma ważona** | **3,92** | **2,93** | **4,20** | **4,90** |

### 7.3 DECYZJA (zatwierdzona)

**Hybryda kontrolowana:**

- **Bazowa architektura informacji: Variant A (Pit Wall).** Header statusowy + bento; desktop to A1 z poprawkami.
- **Z Variant C przejmujemy:** tab shell RACE/GARAGE/TRACKS jako **jedyne** zachowanie compact (≤1023px); no-scroll budżety px; zakładka GARAGE jako pełny picker.
- **Z Variant B przejmujemy:** treść progresji — TRACK GOALS jako checklista „NEXT: …" (tekstowo, nie jako hero-grafikę).
- **Odrzucamy:** hero-render per tor (pęka na custom/`__draft__`); przełącznik RACE|SOLO (miesza tryby); wielokolorowe segmenty; podpisy pod medalami w trybie compact; panel-kłódkę na GLOBAL RANK; zakładkę RECORDS (rekordy zostają w TRACKS/Results).

Konsekwencje dla faz: patrz §14 (F2 zależy od renderu I1; F3–F5 niezależne).

---

## 8. Docelowa architektura informacji

```
┌ HEADER (wszystkie viewporty) ────────────────────────────────┐
│ TRACK chip · MODE chip („Race · Medium") · VEHICLE chip      │
│ (mini 36px + label + chevron) · GLOBAL RANK (placeholder)    │
│ LAST RACE chip tylko ≥1180px                                 │
└──────────────────────────────────────────────────────────────┘
DESKTOP ≥1024px (bento, bez zakładek):
┌ TRACK PANEL ──────┐ ┌ RACE PANEL ──────────┐ ┌ VEHICLE ─────┐
│ nazwa + mini mapy │ │ CTA RACE (primary)   │ │ mini 3D/2D   │
│ segmenty trybu    │ │ SOLO · QUICK RACE    │ │ nazwa        │
│ TRACK GOALS       │ │ (secondary)          │ │ „3/13"       │
│  (Solo + Race)    │ │                      │ │ [CHANGE] →   │
│ medal badges      │ │                      │ │ picker modal │
└───────────────────┘ └──────────────────────┘ └──────────────┘
COMPACT ≤1023px (tab shell):
[TAB BAR: RACE | GARAGE | TRACKS]  (36px)
RACE    = track card + segmenty trybu + medale (1 rząd) + CTA RACE + SOLO/QUICK
GARAGE  = VehiclePicker (siatka kart, grupy TRUCKS/FORMULA, pozycja „3/13")
TRACKS  = lista torów (nazwa, długość, mini, medale zdobyte) + custom/draft
```

Zasady IA: (1) start zawsze ≤1 tap z zakładki RACE; (2) pojazd i tor zmieniane w ich kontekstach, nigdy jako modal nad CTA; (3) medale widoczne tam, gdzie podejmowana jest decyzja o starcie; (4) SETTINGS i RECORDS pozostają istniejącymi modalami — bez zmian kontraktu.

---

## 9. Screen-by-screen plan (spec implementacyjny)

### 9.1 Header statusowy

Regiony (kolejność DOM): `lobby-status-track` (istniejący, restyl), `lobby-status-mode` (scalony „Race · Medium"), **nowy** `lobby-status-vehicle` (przycisk: mini pojazdu 36px + label + chevron; otwiera picker), **nowy** `lobby-status-rank` (chip nieinteraktywny), `lobby-status-last` (tylko ≥1180px, istniejący).

Copy EN: MODE: `Race · Medium` / `Solo · Time Attack` / `Quick Race`. RANK: `GLOBAL RANK — COMING SOON` (tooltip: „Global rankings are not available yet.").

Stany: default / hover (tylko interaktywne: vehicle) / focus-visible / pressed / disabled (rank: `aria-disabled="true"`, bez hover, bez kursora pointer, bez dialogu w v1).

### 9.2 Panel TRACK + TRACK GOALS (desktop) / sekcja toru (compact RACE)

- Track card: nazwa toru + miniatura mapy (istniejący renderer miniaturek; dla custom/`__draft__` ten sam fallback co dziś — brak nowych assetów).
- Segmenty trybu: RACE / SOLO / QUICK — segmented control, 44px wysokości na compact, jednokolorowe (aktywny = fill, nie obwódka).
- **TRACK GOALS** (`data-testid="track-goals"`): checklista 2 linie:
  - `goal-solo-next`: „SOLO — NEXT: Beat 12.0s for BRONZE" lub „SOLO — ALL MEDALS EARNED ✓".
  - `goal-race-next`: „RACE — NEXT: Win on MEDIUM" / „RACE — ALL WINS ✓".
- Medal badges: `medal-badge-solo-{bronze|silver|gold|author}` oraz **nowe** `medal-badge-race-{easy|medium|hard|expert}`. Stan: earned (pełny kolor) / locked (40% alpha, ten sam kształt). W compact: jeden rząd, bez podpisów tekstowych (aria-label niesie nazwę).

### 9.3 Panel RACE (CTA)

- Primary: `RACE` (żółty, jedyny primary na ekranie). Secondary: `SOLO`, `QUICK RACE` (outline/ghost).
- Pod CTA mikro-linia „3 · 2 · 1" (istniejący countdown hint, restyl) — 28px.
- Brak zmian w `RuntimeMode.js` poza mapowaniem labeli.

### 9.4 VehiclePicker (zakładka GARAGE na compact; modal na desktop po [CHANGE])

- `data-testid="vehicle-picker"`; karty `vehicle-card-{id}`.
- Grupy: `vehicle-family-trucks` (7 kart), `vehicle-family-formula` (6 kart) — nagłówki grup.
- Karta: mini pojazdu, nazwa, zaznaczenie = fill + check; brak statystyk, brak rarity.
- Pozycja: `vehicle-position` = „3/13" aktualizowane przy wyborze.
- Zachowane istniejące testid wyboru pojazdu w lobby (kompatybilność E2E); picker re-używa tej samej funkcji wyboru z `GameApp.js:686-689`.

### 9.5 Zakładka TRACKS (compact) / Track Select

- Wiersz toru: mini, nazwa, długość, badges medali zdobytych (Solo 4 + Race 4), wiersz custom/draft bez badge'y gdy brak danych.
- Brak hero-renderów; brak nowych assetów graficznych.

### 9.6 Results / Pause / Settings

- Results: **nowy** `results-medal-earned` — pasek „MEDAL EARNED: SILVER" (Solo) / „FIRST WIN ON HARD" (Race), renderowany tylko gdy zdarzenie wystąpiło.
- Pause/Settings: bez zmian struktury; tylko tokeny stylu (§12).

### 9.7 System medali — kontrakt danych (deterministyczny)

**Solo (rozszerzenie istniejącego):** progi czasowe per tor, strict less-than, kolejność bronze→silver→gold→author. Kalibracja v0.9 z długości toru (potwierdzenie w F0):

| Tor | Długość | bronze | silver | gold | author |
|---|---|---|---|---|---|
| `default` (istniejące) | — | 12.0 | 11.0 | 10.0 | 8.5 |
| `default1` | ≈176 m | 19.2 | 17.6 | 16.0 | 13.6 |
| `default2` | ≈216 m | 23.5 | 21.5 | 19.5 | 16.5 |
| `sprint-straight` | ≈60 m | 6.5 | 6.0 | 5.5 | 4.6 |

Tory custom/`__draft__`: brak progów → UI pokazuje „NO MEDAL TARGETS".

**Race (nowy, niekumulacyjny):** klucz storage `racing[.test].raceMedals.v1.{trackId}` = `{"v":1,"wins":{"easy":bool,"medium":bool,"hard":bool,"expert":bool}}`. Zapis: `recordRaceWin(trackId, difficulty)` wywoływane przy freeze standings, gdy `playerPosition === 1`. Kwalifikacja: tryb Race, opponents ≥ 1, laps ∈ {2,3,5} lub sprint, tylko tory biblioteki. `raceBestPos` pozostaje nietknięty; brak migracji danych.

---

## 10. Responsive strategy (budżety px — wiążące)

### 10.1 Breakpointy

- `≥1024px` = desktop bento (bez tabów). `<1024px` = compact tab shell. Portrait dodatkowo: kolumna + sticky CTA.
- Bramka testowa: dokładnie **812×375** (landscape) i **375×667** (portrait).

### 10.2 Budżet 812×375 (compact landscape) — rachunek zamknięty

Padding strony 8px góra/dół, 10px boki → obszar roboczy **792×359**.

| Element | Wysokość |
|---|---|
| Header (4 chipy) | 40 + 8 gap |
| Tab bar RACE/GARAGE/TRACKS | 36 + 8 gap |
| Content (zakładka RACE) | **267** |
| **Suma** | **359 ✓** |

Content RACE (267px), dwie kolumny:

- Lewa: track card 56 + 3 segmenty ×48 = 144 + medale 40 = **240 ✓** (reszta gap).
- Prawa: CTA RACE 96 + countdown „3·2·1" 28 + SOLO/QUICK 48 + gapy = **≤267 ✓**.

Reguły: segmenty min. 44px wysokości; medale w compact bez podpisów; żaden element zakładki RACE nie może przekroczyć budżetu — nadmiar treści idzie do TRACKS/GARAGE, nie do scrolla.

### 10.3 Portrait (np. 375×667)

Kolumna pełnej szerokości; sticky CTA RACE na dole (safe-area); scroll wyłącznie wewnątrz GARAGE/TRACKS; page scroll zabroniony (kontrola: `document.scrollingElement.scrollHeight ≤ innerHeight` na zakładce RACE w teście E2E).

### 10.4 Desktop

Bento 3-kolumnowe (§8), max szerokość contentu 1280px, wyśrodkowane; bez scrolla przy ≥900px wysokości viewportu; przy <900px scroll dopuszczalny tylko w panelu VEHICLE.

---

## 11. Accessibility and input strategy

Kontrakty stanów dla **każdego** nowego kontrolera (przejęte z zasad „Components Are Contracts"): default, hover (tylko `hover: hover` i `pointer: fine`), pressed (skala 0.97, 100–160ms), focus-visible (pierścień 2px, kolor focus z tokenów), disabled, loading (tam gdzie async), error (tam gdzie możliwy).

- Taby: `role="tablist"` / `role="tab"` / `aria-selected`; strzałki ←→ przełączają, Enter/Space aktywuje; panel `role="tabpanel"` z `aria-labelledby`.
- Segmenty trybu: `role="radiogroup"`; pełna obsługa klawiatury.
- Medal badges: `aria-label` z nazwą i stanem („Gold medal earned" / „Silver medal locked"); nigdy sam kolor jako nośnik stanu — earned ma pełny kolor + brak znacznika „locked", dodatkowo różnica kształtu ramki.
- GLOBAL RANK chip: `aria-disabled="true"`; czytnik czyta „Global rank, coming soon, unavailable".
- Cele dotykowe: min. 44×44px na compact.
- `prefers-reduced-motion`: redukcja, nie zero — zostają przejścia opacity/koloru, znikają przesunięcia i countdown-pulse.
- Kontrast: żółty CTA z ciemnym tekstem ≥4.5:1; teksty na panelach teal ≥4.5:1 (weryfikacja w F1).
- Tekst minimalny: 14px na desktop, 12px wyłącznie na badges/metadata (zgodnie z progiem czytelności; 10px zabronione).

---

## 12. Design-system plan

### 12.1 Tokeny gry (zamrożone, niezmieniane tym planem)

`--cta: #FFCF24`; panele: ciemny teal (istniejące gradienty z `ui-refresh.css`); typografia Istok Web; radius paneli 12–16px; separatory 1px z niską alfą.

### 12.2 Nowe tokeny pomocnicze (do dodania w F1, bez nadpisywania istniejących)

| Token | Wartość | Użycie |
|---|---|---|
| `--state-focus` | `#1783ff` | pierścień focus-visible |
| `--state-positive` | `#16c456` | „earned", ✓ w TRACK GOALS |
| `--state-danger` | `#ff3849` | błędy formularzy (settings) |
| `--fill-hover` | rgba(255,255,255,0.06) | hover na chipach/tabach |
| `--fill-active` | rgba(255,255,255,0.12) | aktywny tab/segment (fill, nie stroke) |
| `--space-unit` | 8px | rytm: 4/8/12/16/20/24/32 |
| `--z-header` | 500 | header |
| `--z-modal(-backdrop)` | 810/800 | picker na desktopie |
| `--z-toast` | 1000 | toasty |

Wartości kolorów stanów przejęte z palety Kimi (`positiveGreen`, `kimiBlue`, `danger`) — pasują do ciemnych paneli po weryfikacji kontrastu w F1; jeśli kontrast < 4.5:1, korekta odcienia z odnotowaniem odstępstwa w tym pliku.

### 12.3 Motion (wiążące wartości)

- Tylko `transform` i `opacity`. Press: `scale(0.97)` 100–160ms. Hover: kolor/fill, bez liftu na kartach pojazdów (częste interakcje). Tab switch: cross-fade 150ms ease-out `cubic-bezier(0.23,1,0.32,1)`. Wejście modala pickera: opacity + `scale(0.96→1)` 150–200ms. Zakazane: `ease-in`, bounce/elastic, `transition: all`, animacje >300ms w UI poza countdown.

### 12.4 Zasady Kimi design skill — zastosowanie jako dyscyplina

Przyjęte zasady: Quiet Utility (zero dekoracyjnych gradientów/glass), Token First (nowe style tylko przez tokeny §12.2), Semantic Hierarchy (jeden primary na ekran), pełne stany komponentów (§11), Purposeful Motion (§12.3), Surface over Stroke (aktywne stany = fill), jeden overlay naraz (picker zamyka się przed otwarciem innego modala), lekkie separatory, spacing rhythm 4/8/12/16/20/24/32, radius wg wysokości komponentu (≤32px → 8px; >32px → 12px), ikony liniowe `currentColor` 16–20px w kwadratowych ramkach (istniejące ikony gry dostroić do tej reguły, bez nowej biblioteki). Zarejestrowane token gaps: gra nie ma odpowiedników `labels.quaternary` i `background.secondary` — mapowane na istniejące muted text / panel teal; nie tworzymy nowych nazw bez potwierdzenia.

---

## 13. Architecture impact map

| Plik | Zmiana | Faza |
|---|---|---|
| `js/ui/LobbyScreen.js` | header 4-chip, bento/tab shell, TRACK GOALS, medale Race | F1, F2, F4, F5 |
| `js/app/GameApp.js` | wiring vehicle chip→picker, tab state, recordRaceWin hook (freeze standings) | F2, F3, F5 |
| `js/TrackMedals.js` | progi dla default1/default2/sprint-straight | F4 |
| **nowy** `js/RaceMedals.js` | storage + `recordRaceWin` + read API | F5 |
| **nowy** `js/ui/VehiclePicker.js` | siatka kart + grupy + pozycja | F3 |
| `css/ui-refresh.css` | tokeny §12.2, budżety §10, stany §11; usunięcie „Swipe to explore ↕" | F1, F2 |
| `js/RuntimeMode.js` | tylko mapowanie labeli (bez logiki) | F1 |
| `public/maps/index.json` | bez zmian | — |
| Zamrożone: `js/main.js`, `js/Physics.js`, `js/Vehicle.js`, `js/Controls.js`, `js/Camera.js`, `js/Track.js` | brak zmian | — |

Nowe testid (pełna lista): `lobby-status-vehicle`, `lobby-status-rank`, `lobby-tabs`, `lobby-tab-race`, `lobby-tab-garage`, `lobby-tab-tracks`, `vehicle-picker`, `vehicle-card-{id}`, `vehicle-family-trucks`, `vehicle-family-formula`, `vehicle-position`, `track-goals`, `goal-solo-next`, `goal-race-next`, `medal-badge-solo-{bronze|silver|gold|author}`, `medal-badge-race-{easy|medium|hard|expert}`, `results-medal-earned`.

---

## 14. Fazowany backlog wdrożeniowy (deterministyczny)

Każda faza: pliki → zakres → testy → akceptacja. Kolejność jest wiążąca; F3–F5 mogą iść równolegle po F1.

### F0 — Decyzje produktowe + brief I1 (0,5 dnia, bez kodu)

- Sign-off listy §16; potwierdzenie progów Solo z §9.7 (kalibracja v0.9).
- Wysłanie briefu I1 (§17.7) do ImageGen; wymagany viewport dokładnie 812×375.
- Akceptacja: owner zatwierdza §16; render I1 dostarczony.

### F1 — Header + tokeny + labele (1–2 dni)

- Pliki: `LobbyScreen.js`, `GameApp.js` (tylko wiring chipów), `RuntimeMode.js` (labele), `ui-refresh.css`.
- Zakres: header 4-chip wg §9.1 (VEHICLE chip tymczasowo otwiera istniejący rząd pojazdów), GLOBAL RANK placeholder, scalony MODE, LAST RACE ≥1180px; tokeny §12.2; weryfikacja kontrastów.
- Testy: `npm run check`; nowy E2E: obecność i stany chipów, `aria-disabled` na rank; golden header 1672×943.
- Akceptacja: zero regresu w istniejących specach lobby; kontrasty ≥4.5:1 udokumentowane.

### F2 — Compact tab shell (2–3 dni; START DOPIERO PO RENDERZE I1)

- Pliki: `LobbyScreen.js`, `ui-refresh.css`, `GameApp.js` (tab state).
- Zakres: tab bar RACE/GARAGE/TRACKS ≤1023px; zakładka RACE wg budżetu §10.2; GARAGE tymczasowo renderuje istniejący rząd pojazdów (picker przyjdzie w F3); usunięcie „Swipe to explore ↕".
- Testy: E2E 812×375 — brak page scroll na wszystkich trzech zakładkach; budżety px asertowane (header 40, tab bar 36, content ≤267); role/aria tabów; portrait 375×667 sticky CTA.
- Akceptacja: asercje budżetowe przechodzą; odchylenie od renderu I1 ≤ kategoria „drobiazg" (§15).

### F3 — VehiclePicker (2 dni)

- Pliki: **nowy** `js/ui/VehiclePicker.js`, `LobbyScreen.js`, `GameApp.js`, `ui-refresh.css`.
- Zakres: §9.4 — siatka kart, grupy trucks/formula, „3/13", desktop = modal (jeden overlay naraz), compact = zakładka GARAGE.
- Testy: E2E wybór pojazdów przez picker; kompatybilność starego testid; licznik pozycji; fokus-trap w modalu.
- Akceptacja: wybór pojazdu ≤2 interakcje z dowolnego stanu lobby.

### F4 — Progi Solo + TRACK GOALS (1–2 dni)

- Pliki: `js/TrackMedals.js`, `LobbyScreen.js`.
- Zakres: progi §9.7 dla 3 torów; TRACK GOALS checklista + `goal-solo-next`; fallback „NO MEDAL TARGETS" dla custom.
- Testy: unit na granicach progów (strict less-than: 12.0 nie zdobywa bronze, 11.999 zdobywa); E2E tekst NEXT dla każdego toru.
- Akceptacja: cele renderują się dla 4 torów biblioteki; custom pokazuje fallback.

### F5 — Race medals (2 dni)

- Pliki: **nowy** `js/RaceMedals.js`, `GameApp.js` (hook przy freeze standings), `LobbyScreen.js`, `js/ui/ResultsScreen*` (`results-medal-earned`).
- Zakres: kontrakt §9.7; badges `medal-badge-race-*`; `goal-race-next`; pasek w Results.
- Testy: unit zapisu/odczytu storage (klucz, wersja, niekumulatywność); E2E wygranej na medium → badge + NEXT aktualizacja; regresja `raceBestPos`.
- Akceptacja: wygrana na każdej trudności ustawia właściwy bit; przegrana nic nie zmienia; brak migracji.

### F6 — Modale Results/Pause/Settings: polish (1 dzień)

- Zakres: tylko tokeny/stany §11–§12; brak zmian struktury.
- Testy: golden modali; `npm run validate` (pełna bramka integracyjna).
- Akceptacja: `npm run validate` exit 0; screenshoty w `test-results/screenshots/`.

**Definition of done całości:** `npm run validate` exit 0 + nowe specy zielone + goldeny zaktualizowane po review diffów + mobile 812×375 bez page scroll + wszystkie wymagania §1 spełnione.

---

## 15. Visual QA plan

- **Bramka I1 (przed F2):** porównanie renderu I1 z §10.2. Kategorie odchyleń: *drobiazg* (ikona, kerning, ≤4px) — ignorujemy; *projektowe* (hierarchia, gęstość, budżet, czytelność medali) — blokada F2 do korekty briefu.
- Goldeny: `tests/e2e/ui-visual.spec.js-snapshots/` — nowe: lobby-desktop-header, lobby-compact-race, lobby-compact-garage, lobby-compact-tracks, vehicle-picker-modal, results-medal. Diffy goldenów wymagają review (reguła repo).
- Screenshots do review po każdej fazie wizualnej: `test-results/screenshots/`.
- Bramka zewnętrznych requestów i budżety rozmiaru: bez zmian (`check:external`, `check:size` w validate).

---

## 16. Decyzje produktowe

### 16.1 Przyjęte defaulty (nie wymagają dyskusji; można unieważnić w F0)

1. GLOBAL RANK: chip nieinteraktywny, bez dialogu w v1.
2. Zakładka RECORDS nie powstaje; rekordy w TRACKS i Results.
3. Segmenty trybu jednokolorowe; medale w compact bez podpisów.
4. Brak hero-renderów torów — wszędzie miniatury map (istniejący renderer).
5. Progi Solo dla 3 nowych torów wg tabeli §9.7 (kalibracja v0.9).

### 16.2 Wymagają akceptacji właściciela (F0, blokujące)

- **D1:** Zatwierdzenie progów Solo z §9.7 (tak / korekta liczb).
- **D2:** Copy placeholdera GLOBAL RANK: „COMING SOON" vs „NOT AVAILABLE YET".
- **D3:** Desktop picker jako modal (rekomendacja) vs inline panel w kolumnie VEHICLE.
- **D4:** Kolejność tabów compact: RACE | GARAGE | TRACKS (rekomendacja) vs inna.
- **D5:** Zgoda na render I1 jako bramkę startu F2 (tak / F2 bez renderu).

Po F0 decyzje są zamrożone; zmiana = nowa runda planu.

---

## 17. ImageGen briefs

### 17.1–17.6 Briefy rundy 1 (zrealizowane)

Pełne teksty briefów A1, A2, B1, B2, C1, C2 zachowane w `docs/ui-concepts/kimi-k3-variant-review/imagegen-handoff-package.txt`. Renderowane pliki i ich ocena: §18.

### 17.7 Brief I1 — hybryda, mobile compact landscape (NOWY, do realizacji w F0)

```
SUBJECT: Mobile game lobby screen for "B RACING" — low-poly arcade racing game UI.
VIEWPORT: EXACTLY 812×375 pixels (landscape phone). The composition must fit with
zero page scroll. This is the hard constraint of the brief — verify before finishing.

STRUCTURE (top to bottom):
1. STATUS HEADER (40px tall): four chips in one row —
   [TRACK: "Canyon Loop"] [MODE: "Race · Medium"] [VEHICLE: small low-poly truck
   thumbnail + "Ranger" + chevron-down] [GLOBAL RANK — COMING SOON, greyed,
   non-interactive look]. Dark teal translucent chips, thin separators.
2. TAB BAR (36px): three equal tabs — RACE (active, filled background, not outline),
   GARAGE, TRACKS. Flat, single accent color, caps labels.
3. CONTENT AREA (267px), two columns:
   LEFT: compact track card (track name + small flat minimap thumbnail), below it
   three mode segments 44px tall each: RACE (active), SOLO, QUICK RACE; below them
   one row of medal badges: 4 Solo time medals (bronze silver gold author) with
   GOLD earned (full color) and others dimmed, plus 4 Race win medals
   (easy medium hard expert) with BRONZE and SILVER earned. Small badges, no labels.
   RIGHT: one large primary yellow (#FFCF24) button "RACE" (~96px tall), below it a
   subtle "3 · 2 · 1" countdown hint line, below it two secondary outline buttons
   side by side: "SOLO" and "QUICK RACE".
4. Below the mode segments, a two-line checklist: "SOLO — NEXT: Beat 12.0s for
   BRONZE" and "RACE — NEXT: Win on HARD" (small secondary text with a green check
   only where a goal is complete).

STYLE: dark teal translucent panels over a blurred low-poly racetrack background;
flat design, no glassmorphism, no gradients on buttons, no rarity frames, no fake
stats, no prices, no locks. Single yellow accent. Font: geometric sans, caps for
labels. Calm "pit wall" functional mood, consistent with a low-poly toy-like world.

INVARIANT MEDAL STATE (must be exactly this): Solo GOLD earned; Race BRONZE and
SILVER earned; everything else locked/dimmed.
DO NOT: add any extra screens, modals, hero car renders, leaderboards with numbers,
or decorative effects. Do not let content exceed the 812×375 frame.
```

---

## 18. Załącznik: runda 2 — ocena renderów (skrót archiwalny)

Pełna ocena 6 renderów (A1/A2/B1/B2/C1/C2) z 2026-07-25: fidelity review, pair consistency, macierz — wersja robocza w historii dokumentu. Kluczowe ustalenia przyjęte do planu:

- **A1** (desktop, viewport poprawny): najlepsza baza — header, bento, czytelne CTA. Wady: dwa żółte stany konkurujące, brak licznika pojazdów, cele jako dekoracja. Poprawki weszły do §9.
- **A2/B2/C2** (mobile): wszystkie wyrenderowane 1844×853 zamiast 812×375 — artefakt generatora; architekturę oceniano mimo to. Stąd brief I1 z twardym viewportem (§17.7).
- **B1:** najlepsza treść progresji (NEXT-goals) — przejęta do §9.2; hero-render odrzucony (custom tracks).
- **C1/C2:** jedyny wariant z realnym no-scroll compact — przejęty jako zachowanie ≤1023px; desktop czystego C odrzucony (rozproszenie).
- Pair consistency: tylko para C reprezentowała jeden system; hybryda bierze A-desktop + C-compact jako dwa spójne tryby jednego systemu (wspólne: header, tokeny, medale, segmenty; reflow: bento→taby, picker inline→zakładka GARAGE).

---

## 19. Status

- [x] Runda 1: audyt, warianty, macierz, pakiet briefów.
- [x] Runda 2: ocena renderów, rekomendacja hybrydy.
- [x] v3: plan wdrożeniowy deterministyczny (ten dokument).
- [x] Korekty kompozycji desktopu (2026-07-25, na żądanie właściciela): track select jako pełno szerokościowy prostokątny przycisk nad „Laps" (cały klikalny, chevron); Track goals jako dwa wiersze z ikonami, licznikami `n/4` i pulsującym medalem „next"; panel Vehicle przeniesiony pod RACE (desktop 2-kolumnowy: config | RACE+Vehicle); chipy headera bez ucięć; chip MODE odzwierciedla konfigurację CTA („Race · {difficulty}"). Bramki: `check` ✓, lobby e2e 15/15 ✓, ui-visual 5/5 ✓ (goldeny zaktualizowane po review), smoke ✓. Uwaga: `PlayerVehicles.js` ma obecnie 34 pojazdy (25 street / 5 formula / 4 trucks) — dokumentacja i stare goldeny mówiły o 13.
- [ ] F0: decyzje D1–D5 + brief I1.
- [ ] F1–F6 wg §14.

**Następna bramka:** akceptacja §16.2 (D1–D5) przez właściciela produktu, potem render I1 i start F1.
