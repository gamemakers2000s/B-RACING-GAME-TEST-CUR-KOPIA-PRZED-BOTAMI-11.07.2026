```markdown
# SYSTEM UI GRY WYŚCIGOWEJ
## Kierunek wizualny: TURBO FORGE

Status: rekomendowany wariant główny  
Platformy docelowe: desktop, przeglądarka, urządzenia mobilne  
Bazowy viewport projektowy: 1920 × 1080 px  
Bazowa jednostka: 4 px  
Tryb domyślny: ciemny  
Priorytet: czytelność podczas jazdy, szybkie rozpoznawanie informacji, wyrazista warstwowość i fizyczność elementów

---

# 0. FUNDAMENT SYSTEMU

## 0.1. Rdzeń wizualny przeniesiony z referencji

System powinien zachować następujące cechy obrazu referencyjnego:

- wyraźnie warstwowe, zwarte panele,
- mocne, ciemne obramowania oddzielające UI od świata gry,
- duże, proste kształty czytelne w krótkim spojrzeniu,
- hierarchię budowaną jednocześnie kolorem, rozmiarem, głębią i kontrastem,
- wizualną fizyczność przycisków i kontrolek,
- kolorowe akcenty stosowane funkcjonalnie, a nie dekoracyjnie,
- duże, rozpoznawalne ikony o uproszczonych sylwetkach,
- miękkie cienie, wewnętrzne highlighty i lekką wypukłość,
- jasne rozróżnienie między panelem, kartą, przyciskiem i stanem krytycznym,
- interfejs sprawiający wrażenie aktywnego, responsywnego i gotowego do dotknięcia.

Nie należy kopiować kompozycji ani konkretnych komponentów z referencji. Należy przenieść jej język wizualny na nową architekturę dostosowaną do gry wyścigowej.

## 0.2. Rekomendowany wariant

Nazwa kierunku:

**TURBO FORGE - Technical Arcade Motorsport**

Połączenie:

- 45% nowoczesny arcade,
- 30% techniczny motorsport,
- 15% fizyczny, warstwowy interfejs growy,
- 10% futurystyczna telemetria.

System nie powinien wyglądać jak realistyczny kokpit samochodu, aplikacja motoryzacyjna ani płaski panel administracyjny. Powinien przypominać interaktywny sprzęt wyścigowy zaprojektowany specjalnie dla tej gry.

## 0.3. Zasada hierarchii

Każda informacja należy do jednego z czterech poziomów:

1. **P0 - krytyczna**
   - prędkość,
   - aktualny bieg,
   - kierunek trasy,
   - krytyczne uszkodzenie,
   - ostrzeżenie o kolizji lub opuszczeniu trasy.

2. **P1 - główna**
   - pozycja,
   - okrążenie,
   - czas,
   - nitro,
   - komunikat checkpointu.

3. **P2 - pomocnicza**
   - najlepszy czas,
   - różnica czasowa,
   - stan paliwa,
   - cele dodatkowe,
   - dystans do przeciwnika.

4. **P3 - kontekstowa**
   - opisy,
   - wskazówki,
   - dane szczegółowe,
   - informacje ekonomiczne poza wyścigiem.

W jednym obszarze ekranu nie mogą znajdować się więcej niż:

- 1 element P0,
- 2 elementy P1,
- 3 elementy P2.

---

# 1. KIERUNEK ARTYSTYCZNY

## 1.1. Charakter

Interfejs ma być:

- dynamiczny,
- zwarty,
- sportowy,
- lekko futurystyczny,
- kolorowy, lecz kontrolowany,
- przestrzenny, lecz nie fotorealistyczny,
- techniczny, lecz łatwy do zrozumienia,
- atrakcyjny także bez tekstur i ilustracji.

## 1.2. Poziom realizmu

Rekomendowany poziom stylizacji:

- geometria komponentów: 80% stylizowana,
- materiały: 40% realistyczne,
- ikony: 75% symboliczne,
- efekty światła: 50% stylizowane,
- animacje: 70% arcade.

Nie stosować imitacji prawdziwego włókna węglowego, chromu, skóry ani fizycznych zegarów jako głównej warstwy UI. Takie materiały mogą pojawiać się wyłącznie jako subtelny motyw tła w garażu lub tuningu.

## 1.3. Budowanie głębi

Głębia ma powstawać przez:

- ciemny obrys zewnętrzny,
- jaśniejszy highlight na górnej krawędzi,
- mocniejszy cień przy dolnej krawędzi,
- różnicę jasności między zagnieżdżonymi powierzchniami,
- delikatne przesunięcie przy naciśnięciu,
- poświatę wyłącznie dla stanu aktywnego lub krytycznego.

Nie stosować rozmycia typu glassmorphism jako podstawowej powierzchni. Rozmycie tła może występować tylko pod modalami i dużymi nakładkami.

## 1.4. Intensywność wizualna

Poziomy intensywności:

- HUD podczas normalnej jazdy: 35%,
- HUD podczas zdarzenia: 60%,
- stan krytyczny: maksymalnie 80% przez 1-2 sekundy,
- menu główne: 55%,
- garaż: 45%,
- ekran nagrody: 75%,
- ustawienia: 25%.

## 1.5. Relacja UI do świata gry

HUD powinien wyglądać jak warstwa transmisyjno-telemetryczna, a nie element fizycznie znajdujący się w samochodzie.

Zasady:

- UI nie przechyla się razem z kamerą,
- ważne wartości pozostają stabilne,
- niewielkie reakcje na przyspieszenie mogą występować tylko w elementach dekoracyjnych,
- UI nie może drgać przy każdej kolizji,
- krytyczne elementy nie mogą być zakrywane przez efekty świata gry,
- komunikaty centralne mają korzystać z lokalnej maski kontrastowej.

## 1.6. Cechy rozpoznawcze projektu

Każdy ekran powinien zawierać co najmniej trzy z poniższych cech:

- ścięty narożnik o wartości 6-12 px,
- dwuwarstwową ramkę,
- akcent Turbo Orange,
- akcent Electric Cyan,
- mocny pasek nagłówkowy,
- duże liczby z tabularnymi cyframi,
- wąskie oznaczenia techniczne,
- krótką animację sprężystego wejścia,
- cienki pasek świetlny przy aktywnym elemencie.

---

# 2. PALETA KOLORÓW

## 2.1. Zasady ogólne

- Jednocześnie na ekranie może dominować tylko jeden kolor akcentowy.
- Turbo Orange służy do akcji głównej i energii.
- Electric Cyan służy do aktywności systemowej, nawigacji i informacji.
- Sun Yellow służy do nagród, pozycji i elementów wyjątkowych.
- Czerwony nie może być używany dekoracyjnie.
- Zielony oznacza wyłącznie sukces, poprawę lub przewagę czasową.
- Fiolet jest zarezerwowany dla nitro specjalnego, elementów epickich i waluty premium.

## 2.2. Kolory bazowe

| Token | HEX | RGB | Zastosowanie | Ograniczenia | Zalecany tekst |
|---|---|---:|---|---|---|
| color.bg.canvas | #080D17 | 8, 13, 23 | najciemniejsze tło aplikacji | nie jako powierzchnia kart | #F7FAFC |
| color.bg.game-overlay | #0B1220 | 11, 18, 32 | maski pod HUD-em | opacity 72-88% | #F7FAFC |
| color.surface.base | #111A2A | 17, 26, 42 | główne tło menu | nie dla aktywnych kart | #F7FAFC |
| color.surface.panel | #172235 | 23, 34, 53 | główne panele | podstawowa powierzchnia | #F7FAFC |
| color.surface.raised | #1E2D44 | 30, 45, 68 | karty i elementy podniesione | nie więcej niż 40% ekranu | #F7FAFC |
| color.surface.sunken | #0D1625 | 13, 22, 37 | pola wejściowe i sloty | wymaga obramowania | #DCE5F2 |
| color.surface.hover | #263954 | 38, 57, 84 | hover na ciemnych powierzchniach | tylko interaktywne | #FFFFFF |
| color.surface.disabled | #1A2230 | 26, 34, 48 | elementy nieaktywne | opacity dodatkowo 60% | #69778C |

## 2.3. Obramowania

| Token | HEX | Zastosowanie |
|---|---|---|
| color.border.strong | #050912 | zewnętrzna rama paneli |
| color.border.default | #344761 | standardowe obramowanie |
| color.border.subtle | #26364C | separatory i zagnieżdżenia |
| color.border.highlight | #526B8C | górny highlight powierzchni |
| color.border.focus | #6BE8FF | focus klawiatury i pada |
| color.border.active | #FF8A4D | aktywna akcja |
| color.border.critical | #FF7A84 | krytyczny stan |

## 2.4. Kolory marki i interakcji

| Token | HEX | Zastosowanie | Ograniczenia | Kontrast |
|---|---|---|---|---|
| color.brand.primary | #FF6B2C | główny CTA, energia, wyścig | maks. 12% powierzchni | tekst #0B1220 |
| color.brand.primary-hover | #FF824D | hover CTA | tylko hover | tekst #0B1220 |
| color.brand.primary-pressed | #D94A14 | pressed CTA | nie jako zwykłe tło | tekst #FFFFFF |
| color.brand.secondary | #22D3EE | focus, informacja, aktywna nawigacja | maks. 10% powierzchni | tekst #08131C |
| color.brand.secondary-hover | #62E5F6 | hover elementów cyan | nie dla błędów | tekst #08131C |
| color.accent.reward | #FFC83D | nagrody, 1. miejsce, bonus | nie jako ostrzeżenie | tekst #0B1220 |
| color.accent.premium | #B978FF | element premium i epicki | nie dla zwykłej nawigacji | tekst #0B1220 |

## 2.5. Tekst

| Token | HEX | Zastosowanie |
|---|---|---|
| color.text.primary | #F7FAFC | nagłówki, wartości, główne etykiety |
| color.text.secondary | #C8D3E1 | tekst opisowy |
| color.text.muted | #A9B4C6 | informacje pomocnicze |
| color.text.disabled | #69778C | nieaktywne etykiety |
| color.text.inverse | #0B1220 | tekst na jasnych akcentach |
| color.text.highlight | #FFFFFF | chwilowe wyróżnienia |
| color.text.link | #6BE8FF | link lub aktywna nawigacja |

Tekst `color.text.disabled` nie może być używany do informacji wymaganej do podjęcia decyzji.

## 2.6. Stany semantyczne

| Token | HEX | Zastosowanie |
|---|---|---|
| color.state.success | #30D17C | sukces, poprawa, dodatnia różnica |
| color.state.success-bg | #123626 | tło sukcesu |
| color.state.warning | #FFB020 | ostrzeżenie |
| color.state.warning-bg | #3A2A0B | tło ostrzeżenia |
| color.state.error | #FF5A67 | błąd i krytyczne uszkodzenie |
| color.state.error-bg | #3A151C | tło błędu |
| color.state.info | #30B9FF | komunikat systemowy |
| color.state.info-bg | #102B3A | tło informacji |
| color.state.neutral | #93A4BB | stan neutralny |

## 2.7. Telemetria wyścigu

| Token | HEX | Funkcja |
|---|---|---|
| color.telemetry.speed | #F7FAFC | aktualna prędkość |
| color.telemetry.speed-accent | #22D3EE | jednostka i skala prędkości |
| color.telemetry.rpm-normal | #30D17C | bezpieczne obroty |
| color.telemetry.rpm-high | #FFB020 | wysokie obroty |
| color.telemetry.rpm-limit | #FF5A67 | limiter |
| color.telemetry.gear | #FFC83D | aktualny bieg |
| color.telemetry.nitro | #30C7FF | standardowe nitro |
| color.telemetry.nitro-overdrive | #B978FF | specjalne nitro |
| color.telemetry.fuel | #FFC83D | paliwo lub energia |
| color.telemetry.damage | #FF5A67 | uszkodzenia |
| color.telemetry.position | #FFFFFF | pozycja |
| color.telemetry.position-leading | #FFC83D | pierwsze miejsce |
| color.telemetry.progress | #22D3EE | postęp okrążenia |
| color.telemetry.delta-positive | #30D17C | szybszy czas |
| color.telemetry.delta-negative | #FF5A67 | wolniejszy czas |
| color.telemetry.checkpoint | #6BE8FF | checkpoint |

## 2.8. Rzadkość i klasy

| Poziom | Token | HEX |
|---|---|---|
| standard | color.rarity.common | #A9B4C6 |
| ulepszony | color.rarity.uncommon | #43D17B |
| rzadki | color.rarity.rare | #36A7FF |
| epicki | color.rarity.epic | #B978FF |
| legendarny | color.rarity.legendary | #FFB020 |
| mistrzowski | color.rarity.master | #FF6B2C |

Rzadkość musi być komunikowana także przez:

- nazwę poziomu,
- ikonę lub symbol,
- wzór obramowania,
- liczbę segmentów lub gwiazd.

---

# 3. TYPOGRAFIA

## 3.1. Rodziny fontów

### Font główny nagłówków

**Barlow Condensed**

Zastosowanie:

- nagłówki ekranów,
- pozycja w wyścigu,
- duże etykiety,
- przyciski główne,
- wyniki,
- nazwy samochodów i tras.

Wagi:

- 600 SemiBold,
- 700 Bold,
- 800 ExtraBold.

### Font interfejsu

**Inter**

Zastosowanie:

- treść,
- ustawienia,
- opisy,
- tooltipy,
- etykiety formularzy,
- listy,
- menu pomocnicze.

Wagi:

- 400 Regular,
- 500 Medium,
- 600 SemiBold,
- 700 Bold.

### Font telemetrii

**Roboto Mono**

Zastosowanie:

- czas,
- delta,
- prędkość,
- dystans,
- wartości tuningu,
- wartości procentowe,
- liczby zmieniające się podczas jazdy.

Wymaganie:

- `font-variant-numeric: tabular-nums`,
- brak zmiany szerokości podczas aktualizacji wartości.

### Fallback

- Barlow Condensed: `"Arial Narrow", "Roboto Condensed", sans-serif`
- Inter: `system-ui, -apple-system, "Segoe UI", sans-serif`
- Roboto Mono: `"SFMono-Regular", Consolas, monospace`

Fonty powinny być bundlowane lokalnie, aby interfejs nie zależał od zewnętrznego requestu.

## 3.2. Skala typograficzna dla 1080p

| Token | Rozmiar | Line-height | Waga | Tracking | Zastosowanie |
|---|---:|---:|---:|---:|---|
| type.display.xl | 96 px | 0.88 | 800 | -0.03em | prędkość, wielki wynik |
| type.display.lg | 72 px | 0.92 | 800 | -0.025em | pozycja, nagroda |
| type.display.md | 56 px | 0.95 | 700 | -0.02em | wynik wyścigu |
| type.heading.xl | 40 px | 1.0 | 800 | -0.015em | tytuł ekranu |
| type.heading.lg | 32 px | 1.05 | 700 | -0.01em | tytuł panelu |
| type.heading.md | 24 px | 1.15 | 700 | 0 | nagłówek sekcji |
| type.heading.sm | 20 px | 1.2 | 700 | 0.01em | tytuł karty |
| type.body.lg | 18 px | 1.45 | 500 | 0 | ważny opis |
| type.body.md | 16 px | 1.5 | 400 | 0 | tekst bazowy |
| type.body.sm | 14 px | 1.45 | 500 | 0.005em | opis pomocniczy |
| type.label.md | 14 px | 1.15 | 700 | 0.07em | etykiety uppercase |
| type.label.sm | 12 px | 1.2 | 700 | 0.08em | mikroetykiety |
| type.caption | 11 px | 1.25 | 600 | 0.04em | dane techniczne |

Minimalny tekst wymagany do obsługi:

- desktop: 14 px,
- mobile: 13 px,
- informacje krytyczne: 16 px,
- tekst pomocniczy: 12 px tylko przy kontraście co najmniej 7:1.

## 3.3. Zasady kapitalizacji

Stosować uppercase dla:

- krótkich nagłówków,
- przycisków do 18 znaków,
- pozycji,
- okrążeń,
- statusów,
- nazw sekcji.

Nie stosować uppercase dla:

- długich opisów,
- tooltipów,
- komunikatów błędu,
- tekstu ustawień,
- treści powyżej jednej linii.

## 3.4. Wyrównanie

Wyśrodkowanie:

- pojedynczy wynik,
- pozycja,
- komunikat checkpointu,
- nazwa nagrody,
- przycisk główny,
- krótki modal potwierdzający.

Wyrównanie do lewej:

- ustawienia,
- listy,
- opisy,
- parametry tuningu,
- ekrany sklepu,
- rankingi,
- karty samochodów.

Wyrównanie do prawej:

- wartości liczbowe w tabelach,
- ceny,
- czasy,
- procenty,
- porównania parametrów.

## 3.5. Duże liczby

Duże liczby stosować tylko dla:

- prędkości,
- biegu,
- pozycji,
- wyniku,
- nagrody,
- czasu końcowego.

Liczba nie może konkurować z inną liczbą o podobnej wielkości w promieniu 240 px.

## 3.6. Czytelność na tle rozgrywki

Tekst HUD-u musi mieć przynajmniej dwa zabezpieczenia:

1. cień:
   - 0 2 px 4 px rgba(0, 0, 0, 0.75),

2. lokalną maskę lub obrys:
   - obrys 1-2 px `#050912`,
   - albo tło `rgba(11, 18, 32, 0.78)`.

Nie stosować tekstu bezpośrednio na świecie gry bez maski, jeśli jego rozmiar jest mniejszy niż 32 px.

---

# 4. SIATKA, ODSTĘPY I SKALA

## 4.1. Bazowa jednostka

`1u = 4 px`

Wszystkie wartości powinny być wielokrotnością 4 px, poza:

- obramowaniami 1 px,
- obramowaniami 2 px,
- przesunięciem animacyjnym 2 px,
- korektą optyczną ikon.

## 4.2. Skala spacingu

| Token | Wartość |
|---|---:|
| space.0 | 0 px |
| space.0-5 | 2 px |
| space.1 | 4 px |
| space.2 | 8 px |
| space.3 | 12 px |
| space.4 | 16 px |
| space.5 | 20 px |
| space.6 | 24 px |
| space.8 | 32 px |
| space.10 | 40 px |
| space.12 | 48 px |
| space.16 | 64 px |
| space.20 | 80 px |
| space.24 | 96 px |

## 4.3. Zalecane paddingi

| Element | Padding |
|---|---|
| mała etykieta | 4 × 8 px |
| badge | 4 × 10 px |
| przycisk kompaktowy | 8 × 14 px |
| przycisk standardowy | 12 × 20 px |
| przycisk duży | 16 × 28 px |
| karta kompaktowa | 12 px |
| karta standardowa | 16 px |
| panel HUD | 12-16 px |
| panel menu | 24-32 px |
| modal | 28-40 px |

## 4.4. Odstępy między elementami

- ikona i etykieta: 8 px,
- etykieta i wartość: 4 px,
- elementy jednej grupy: 8-12 px,
- oddzielne sekcje: 24-32 px,
- karty w siatce: 16-24 px,
- przyciski w grupie: 12 px,
- przyciski o przeciwnym znaczeniu: minimum 20 px.

## 4.5. Wysokości kontrolek

| Token | Desktop | Mobile |
|---|---:|---:|
| control.height.sm | 36 px | 40 px |
| control.height.md | 48 px | 48 px |
| control.height.lg | 56 px | 56 px |
| control.height.xl | 64 px | 64 px |
| touch.target.min | 44 px | 48 px |

## 4.6. Szerokości

- przycisk minimalny z tekstem: 96 px,
- przycisk główny: 160-320 px,
- panel boczny desktop: 320-440 px,
- panel modalny: 420-720 px,
- karta samochodu: 260-360 px,
- tooltip: 220-360 px,
- toast: 320-480 px,
- menu ustawień: maks. 960 px.

## 4.7. Siatka ekranów

### Desktop

- 12 kolumn,
- margines: 48 px przy 1920 px,
- gutter: 24 px,
- maksymalna szerokość treści: 1600 px.

### Tablet

- 8 kolumn,
- margines: 24 px,
- gutter: 16 px.

### Mobile

- 4 kolumny,
- margines: 16 px,
- gutter: 12 px.

## 4.8. Skala UI

Desktop:

`uiScale = clamp(0.80, min(viewportWidth / 1920, viewportHeight / 1080), 1.20)`

Mobile:

`uiScale = clamp(0.88, min(viewportWidth / 844, viewportHeight / 390), 1.15)`

Tekst nie powinien być skalowany poniżej ustawionego minimum. Przy braku miejsca należy uprościć układ, a nie zmniejszać tekst bez ograniczeń.

---

# 5. KSZTAŁTY, OBRAMOWANIA I POWIERZCHNIE

## 5.1. Promienie

| Token | Wartość | Zastosowanie |
|---|---:|---|
| radius.none | 0 px | wykresy, linie |
| radius.xs | 4 px | mikrobadges |
| radius.sm | 8 px | pola, sloty |
| radius.md | 12 px | przyciski, małe karty |
| radius.lg | 16 px | panele |
| radius.xl | 24 px | modale i duże karty |
| radius.full | 999 px | paski, przełączniki |

Domyślny promień systemu: `radius.md`.

Nie stosować więcej niż trzech różnych promieni na jednym ekranie.

## 5.2. Ścięte narożniki

Elementy sportowe mogą używać jednego ściętego narożnika:

- mały komponent: 6 px,
- przycisk: 8 px,
- panel HUD: 10 px,
- duży panel: 12 px.

Ścięcie powinno występować najczęściej w prawym górnym lub lewym dolnym narożniku. Nie ścinać wszystkich narożników.

## 5.3. Obramowania

| Token | Wartość |
|---|---|
| border.width.hairline | 1 px |
| border.width.default | 2 px |
| border.width.strong | 3 px |
| border.width.hero | 4 px |

Zasady:

- panel główny: 2 px `color.border.strong`,
- karta: 1 px `color.border.default`,
- aktywna karta: 2 px `color.brand.secondary`,
- krytyczny element: 2 px `color.state.error`,
- focus: 3 px, offset 2 px.

## 5.4. Konstrukcja panelu

Standardowy panel składa się z:

1. zewnętrznego cienia,
2. ciemnego obrysu,
3. powierzchni głównej,
4. górnego highlightu,
5. opcjonalnego nagłówka,
6. wewnętrznej sekcji lub slotu.

Panel nadrzędny:

- `color.surface.panel`,
- radius 16 px,
- border 2 px,
- padding 24 px.

Panel podrzędny:

- `color.surface.sunken` albo `color.surface.raised`,
- radius 8-12 px,
- border 1 px,
- padding 12-16 px.

Maksymalna liczba poziomów wizualnego zagnieżdżenia: 3.

## 5.5. Karty

Karta standardowa:

- min-height: 112 px,
- padding: 16 px,
- radius: 12 px,
- border: 1 px,
- cień depth 1.

Karta wyboru samochodu:

- proporcja: 4:5 lub 16:10,
- grafika: 55-65% wysokości,
- dane: 20-30%,
- akcje: 12-16%.

Wybrana karta:

- border 2 px cyan,
- górny pasek 4 px cyan,
- subtelna poświata,
- ikona potwierdzenia.

## 5.6. Modale

- szerokość: 420-720 px,
- maks. wysokość: 80vh,
- radius: 24 px,
- border: 3 px,
- padding: 32 px,
- overlay: rgba(4, 8, 15, 0.76),
- blur tła: maks. 6 px,
- tytuł i akcja główna muszą być widoczne bez scrollowania.

---

# 6. CIENIE, PODŚWIETLENIA I GŁĘBIA

## 6.1. Poziomy głębi

### Depth 0 - płaski

Zastosowanie:

- tekst,
- separatory,
- elementy wewnątrz kart.

Wartości:

- brak cienia,
- opcjonalny highlight 1 px.

### Depth 1 - podniesiony

Zastosowanie:

- karty,
- pola,
- przyciski drugorzędne.

Cień:

- `0 3px 0 rgba(3, 7, 14, 0.80)`
- `0 6px 12px rgba(0, 0, 0, 0.22)`

Highlight:

- `inset 0 1px 0 rgba(255, 255, 255, 0.08)`

### Depth 2 - aktywny

Zastosowanie:

- przycisk główny,
- aktywna karta,
- HUD P0.

Cień:

- `0 4px 0 rgba(3, 7, 14, 0.90)`
- `0 10px 24px rgba(0, 0, 0, 0.32)`

Highlight:

- `inset 0 2px 0 rgba(255, 255, 255, 0.13)`

### Depth 3 - modalny

Zastosowanie:

- modal,
- panel wyników,
- ekran nagrody.

Cień:

- `0 8px 0 rgba(3, 7, 14, 0.90)`
- `0 24px 64px rgba(0, 0, 0, 0.48)`

### Depth glow - specjalny

Zastosowanie:

- nitro,
- nagroda,
- focus,
- stan aktywny.

Cyan:

- `0 0 16px rgba(34, 211, 238, 0.30)`

Orange:

- `0 0 18px rgba(255, 107, 44, 0.30)`

Error:

- `0 0 16px rgba(255, 90, 103, 0.35)`

Poświata nie może być stała na więcej niż dwóch elementach jednocześnie.

## 6.2. Wciśnięcie

Stan pressed:

- przesunięcie Y: 2 px,
- cień dolny zmniejszony o 2 px,
- jasność powierzchni: -8%,
- skala: 0.985,
- czas: 70-90 ms.

## 6.3. Gradienty

Dozwolone:

- subtelny gradient pionowy powierzchni,
- gradient postępu,
- gradient krytycznego RPM,
- gradient przyciemnienia pod HUD-em.

Standardowy panel:

`linear-gradient(180deg, #1E2D44 0%, #172235 100%)`

Primary button:

`linear-gradient(180deg, #FF824D 0%, #FF6B2C 62%, #E95518 100%)`

Zakazane:

- gradienty tęczowe,
- więcej niż trzy kolory w jednym gradiencie,
- gradienty na długim tekście,
- losowe gradienty zależne od ekranu.

## 6.4. Nakładki

- overlay modalny: 76%,
- lokalna maska HUD: 72-84%,
- disabled overlay: 38%,
- locked overlay: 48%,
- hover tint: 6-10%,
- selected tint: 12-16%.

---

# 7. IKONOGRAFIA

## 7.1. Styl

Ikony powinny być:

- geometryczne,
- zwarte,
- czytelne po sylwetce,
- lekko zaokrąglone,
- o jednolitej grubości,
- z ograniczoną liczbą szczegółów,
- zgodne z fizycznością paneli.

Nie stosować fotorealistycznych ikon, cienkich ikon systemowych ani emoji.

## 7.2. Siatka

Projektowanie na siatce:

- 16 × 16 px dla mikroikon,
- 24 × 24 px dla standardu,
- 32 × 32 px dla HUD,
- 48 × 48 px dla kart i nagród,
- 64 × 64 px dla elementów hero.

Grubość linii:

- 16 px: 1.75 px,
- 24 px: 2 px,
- 32 px: 2.5 px,
- 48 px: 3 px,
- 64 px: 4 px.

Końce linii:

- `round`,
- łączenia: `round`.

## 7.3. Kolorowanie

Standardowa ikona:

- jedna barwa główna,
- jedna barwa cienia,
- opcjonalny highlight.

Maksymalna liczba kolorów:

- 2 dla ikon 16-24 px,
- 3 dla ikon 32-48 px,
- 4 dla ikon nagród.

Ikona nieaktywna:

- monochromatyczna,
- saturacja -75%,
- opacity 55%.

## 7.4. Zasady stosowania

Ikona bez tekstu jest dozwolona tylko wtedy, gdy:

- symbol jest standardowy,
- element ma tooltip,
- funkcja została już poznana przez gracza,
- ikona ma co najmniej 24 px,
- obszar interaktywny ma co najmniej 44 px.

Ikona z tekstem jest wymagana dla:

- pierwszego użycia,
- ustawień,
- tuningu,
- sklepu,
- działań nieodwracalnych,
- działań związanych z walutą.

## 7.5. Wymagane symbole

| Funkcja | Symbol |
|---|---|
| prędkość | uproszczony prędkościomierz lub strzałka ruchu |
| pozycja | flaga lub numer z wieńcem |
| okrążenie | pętla toru albo flaga okrążenia |
| czas | stoper |
| pojazd | prosta sylwetka samochodu z góry lub 3/4 |
| paliwo | dystrybutor lub bateria |
| nitro | płomień lub podwójny chevron |
| uszkodzenia | pęknięta tarcza albo samochód z alertem |
| ustawienia | koło zębate |
| mapa | schemat trasy |
| garaż | klucz i samochód |
| waluta standardowa | moneta z jednoznacznym znakiem projektu |
| waluta premium | kryształ |
| nagroda | skrzynka, medal lub puchar |
| blokada | zamknięta kłódka |
| ostrzeżenie | trójkąt z wykrzyknikiem |

## 7.6. Ikony HUD

W HUD:

- podstawowy rozmiar: 24-32 px,
- krytyczne: 32-40 px,
- minimalny kontrast do tła: 3:1,
- ikona krytyczna musi mieć dodatkowy kształt, nie tylko zmianę koloru,
- animacja pulsowania maks. 2 Hz.

---

# 8. KOMPONENTY PODSTAWOWE

## 8.1. Przycisk główny

Wymiary:

- wysokość: 56 px,
- min-width: 160 px,
- padding: 16 × 28 px,
- radius: 12 px,
- border: 2 px `#7A2C0C`,
- cień: depth 2.

Kolory:

- tło: Turbo Orange,
- tekst: `color.text.inverse`,
- ikona: `color.text.inverse`.

Typografia:

- Barlow Condensed,
- 18 px,
- 700,
- uppercase,
- tracking 0.05em.

Stany:

- hover: jasność +8%, przesunięcie Y -1 px,
- pressed: Y +2 px, skala 0.985,
- focus: cyan ring 3 px,
- disabled: saturacja -70%, opacity 48%, brak cienia.

## 8.2. Przycisk drugorzędny

- wysokość: 48 px,
- tło: `color.surface.raised`,
- border: 2 px `color.border.default`,
- tekst: `color.text.primary`,
- hover: `color.surface.hover`,
- aktywny: border cyan.

## 8.3. Przycisk ikonowy

- rozmiar wizualny: 40 × 40 px,
- obszar interaktywny: min. 48 × 48 px,
- ikona: 24 px,
- radius: 10 px,
- tooltip po 450 ms,
- na padzie tooltip po focusie 250 ms.

## 8.4. Przełącznik

- track: 52 × 28 px,
- thumb: 22 px,
- border: 2 px,
- off: `color.surface.sunken`,
- on: cyan,
- thumb on: `#08131C`,
- animacja: 140 ms ease-out.

Etykieta musi znajdować się obok przełącznika. Sam kolor nie może być jedynym wskaźnikiem, należy użyć pozycji thumb i opcjonalnych symboli `I/O`.

## 8.5. Suwak

- track: 6 px,
- hit area: 44 px,
- thumb: 20 px,
- focus thumb: 24 px,
- wypełnienie: cyan,
- tło: `color.surface.sunken`,
- wartość wyświetlana po prawej,
- zmiana klawiaturą: 1 jednostka,
- Shift: 10 jednostek.

## 8.6. Zakładki

- wysokość: 48 px,
- min-width: 112 px,
- aktywna zakładka:
  - tekst biały,
  - dolny pasek 4 px cyan,
  - powierzchnia jaśniejsza o 8%.

Na mobile zakładki mogą przewijać się poziomo. Pierwsza i ostatnia muszą mieć widoczne marginesy.

## 8.7. Karty

Karta wyboru:

- min-width: 240 px,
- border: 1 px,
- hover: skala 1.02,
- selected: border cyan 2 px,
- locked: overlay 48%, kłódka 32 px, warunek odblokowania.

Karta nie może wykonywać akcji nieodwracalnej po jednym kliknięciu. Kliknięcie wybiera, osobny CTA potwierdza.

## 8.8. Paski postępu

Standard:

- wysokość: 12 px,
- radius: full,
- track: `color.surface.sunken`,
- fill: cyan,
- minimalna szerokość: 80 px.

HUD:

- wysokość: 8-14 px,
- fill może zmieniać kolor według progów,
- zmiana wartości animowana 120-220 ms,
- gwałtowna strata może pokazywać opóźniony pasek utraty przez 350 ms.

## 8.9. Liczniki

- font: Roboto Mono,
- cyfry tabularne,
- wartości rosnące: animacja 180-420 ms,
- wartości krytyczne zmieniają się natychmiast,
- tysiące grupować spacją lub krótkim formatem `12,4K`,
- waluta zawsze z ikoną.

## 8.10. Etykiety i znaczniki

Badge:

- wysokość: 24-28 px,
- padding: 4 × 10 px,
- font: 12 px 700,
- radius: full lub 8 px,
- maks. 12 znaków.

Status krytyczny nie może być badge'em bez ikony.

## 8.11. Tooltip

- szerokość: 220-360 px,
- padding: 12-16 px,
- radius: 8 px,
- border: 1 px,
- cień: depth 2,
- tytuł: 14 px 700,
- opis: 13-14 px,
- opóźnienie: 450 ms,
- zamknięcie: 100 ms po opuszczeniu.

Tooltip nie może zawierać krytycznej informacji niedostępnej w inny sposób.

## 8.12. Powiadomienie toast

- szerokość: 320-480 px,
- min-height: 64 px,
- ikona: 24 px,
- czas:
  - sukces: 3 s,
  - informacja: 4 s,
  - ostrzeżenie: 6 s,
  - błąd: do ręcznego zamknięcia lub min. 8 s.

Maksymalnie trzy toasty jednocześnie.

## 8.13. Modal

Hierarchia:

1. ikona stanu,
2. tytuł,
3. opis,
4. konsekwencja,
5. akcje.

Destrukcyjna akcja:

- po prawej,
- czerwona,
- wymaga jednoznacznej etykiety,
- nie może być domyślnie fokusowana.

## 8.14. Listy

- wysokość wiersza: 52-64 px,
- separator: 1 px,
- hover całego wiersza,
- wartości wyrównane do prawej,
- aktywny wiersz: lewy pasek 4 px cyan.

## 8.15. Nawigacja

Desktop:

- pionowa lub pozioma,
- maks. 7 pozycji głównych,
- ikona 24 px,
- etykieta 14-16 px.

Mobile:

- maks. 5 pozycji na dolnym pasku,
- ikona 24 px,
- etykieta 11-12 px,
- aktywna pozycja ma ikonę, tekst i wypełnienie.

---

# 9. HUD PODCZAS WYŚCIGU

## 9.1. Ogólna architektura

Rekomendowany układ:

- dół prawa strona: prędkość, bieg, RPM, nitro,
- góra lewa strona: pozycja i okrążenie,
- góra środek: czas i delta,
- góra prawa lub dół lewa: minimapa,
- środek: komunikaty chwilowe,
- krawędzie: ostrzeżenia kontekstowe.

HUD powinien pozostawić wolne:

- centralne 50% szerokości,
- centralne 55% wysokości,
- strefę punktu skupienia kierowcy.

## 9.2. Licznik prędkości

Priorytet: P0  
Pozycja: prawy dolny narożnik  
Wymiary bazowe: 220 × 150 px  
Prędkość: 72-96 px Roboto Mono 700  
Jednostka: 14-16 px  
Aktualny bieg: 48-64 px Barlow Condensed 800

Zachowanie:

- liczba aktualizowana maks. 30 razy na sekundę,
- cyfry tabularne,
- brak animowanego przewijania każdej cyfry,
- wzrost prędkości może zwiększać jasność akcentu o maks. 8%,
- jednostka `km/h` domyślna,
- opcjonalne `mph`,
- ustawienie zapamiętywane między sesjami.

Przy przekroczeniu progu maksymalnej prędkości:

- jednorazowy flash cyan 120 ms,
- bez ciągłego pulsowania.

## 9.3. Obrotomierz

Priorytet: P1  
Forma rekomendowana: segmentowy łuk lub poziomy pasek  
Liczba segmentów: 12-18  
Grubość: 10-14 px

Progi:

- 0-69%: zielony lub cyan,
- 70-87%: żółty,
- 88-100%: czerwony.

Limiter:

- miganie 2 razy przez 200 ms,
- subtelny dźwięk,
- brak pełnoekranowego flasha.

## 9.4. Bieg

Priorytet: P0  
Minimalny rozmiar: 48 px  
Format:

- `N`,
- `R`,
- `1-8`.

Zmiana biegu:

- skala 1.0 → 1.12 → 1.0,
- 120 ms,
- kolor chwilowo biały lub żółty,
- opcjonalny krótki dźwięk mechaniczny.

## 9.5. Pozycja

Priorytet: P1  
Format:

`2 / 8`

Pierwsza liczba:

- 48-64 px,
- kolor biały lub żółty dla lidera.

Druga liczba:

- 20-24 px,
- kolor muted.

Zmiana pozycji:

- awans: zielona strzałka w górę, 600 ms,
- spadek: czerwona strzałka w dół, 600 ms,
- brak pełnoekranowego komunikatu przy każdej zmianie.

## 9.6. Okrążenie

Priorytet: P1  
Format:

`OKRĄŻENIE 2 / 3`

- etykieta: 12-14 px uppercase,
- wartość: 24-32 px,
- ostatnie okrążenie:
  - akcent żółty,
  - komunikat centralny maks. 1,2 s.

## 9.7. Czas okrążenia

Priorytet: P1  
Font: Roboto Mono  
Rozmiar: 24-32 px  
Format:

`01:23.456`

Nie zmieniać szerokości sekcji. Milisekundy mogą być o 20% mniejsze.

## 9.8. Najlepszy czas

Priorytet: P2  
Rozmiar: 14-18 px  
Format:

`BEST 01:20.188`

Ukrywać:

- na bardzo małych ekranach,
- przed ukończeniem pierwszego pełnego okrążenia.

## 9.9. Delta czasowa

Priorytet: P1/P2  
Format:

- `-0.428`,
- `+0.317`.

Kolory:

- ujemna: zielony,
- dodatnia: czerwony,
- neutralna ±0.050: biały lub muted.

Zmiana:

- interpolacja maks. 100 ms,
- brak migania co klatkę,
- po przekroczeniu ±1 s wyświetlić jedną cyfrę dziesiętną, jeśli brakuje miejsca.

## 9.10. Minimapa

Priorytet: P1  
Rozmiar desktop: 180-260 px  
Rozmiar mobile: 120-180 px

Zawartość:

- linia trasy: 4-6 px,
- gracz: 10-14 px,
- przeciwnicy: 6-10 px,
- meta: 12 px,
- następny checkpoint: cyan.

Zasady:

- obrót zgodny z kierunkiem jazdy jako opcja,
- domyślnie północ lub kierunek trasy stabilny,
- nie pokazywać pełnych nazw graczy,
- lider może mieć żółty znacznik,
- przeciwnicy poza skalą mogą być ukryci.

## 9.11. Nitro

Priorytet: P1  
Forma:

- poziomy pasek,
- pionowy zbiornik,
- segmentowany łuk obok prędkości.

Zalecane wymiary:

- 140 × 14 px,
- albo 18 × 120 px.

Stany:

- gotowe: cyan,
- aktywne: cyan + poświata,
- overdrive: fiolet,
- puste: muted,
- regeneracja: animowany kierunkowy highlight maks. 1 raz na 1,2 s.

Aktywacja:

- skala komponentu 1.0 → 1.04,
- 100 ms,
- poświata,
- opcjonalna haptyka 20-30 ms.

## 9.12. Stan pojazdu

Priorytet: P2, P0 przy stanie krytycznym  
Forma:

- sylwetka samochodu,
- 3-5 stref,
- uszkodzone strefy oznaczone kolorem i wzorem.

Progi:

- 100-61%: neutralny,
- 60-31%: warning,
- 30-1%: error,
- 0%: krytyczny.

Stan krytyczny:

- ikona pękniętej tarczy,
- czerwony border,
- krótki alert,
- tekst `KRYTYCZNE USZKODZENIE`,
- puls maks. 2 razy.

## 9.13. Paliwo lub energia

Priorytet: P2  
Pokazywać stale tylko wtedy, gdy wpływa na wynik wyścigu.

Progi:

- powyżej 35%: neutralny,
- 35-16%: warning,
- 15-0%: error.

Przy 15%:

- jednorazowy komunikat,
- ikona i tekst,
- dźwięk,
- bez stałego alarmu.

## 9.14. Komunikaty wyścigowe

Typy:

- start,
- checkpoint,
- ostatnie okrążenie,
- nieprawidłowy kierunek,
- powrót na trasę,
- kara,
- rekord,
- meta.

Rozmiar:

- 32-56 px,
- maks. dwie linie,
- czas wyświetlenia: 800-1800 ms.

Hierarchia:

- komunikat główny,
- opcjonalny podtekst,
- brak przycisków podczas jazdy.

## 9.15. Checkpoint

- krótka etykieta,
- numer lub nazwa,
- akcent cyan,
- wejście scale 0.92 → 1.0,
- zniknięcie fade 160 ms,
- nie zasłaniać drogi przez więcej niż 600 ms.

## 9.16. Cele dodatkowe

Priorytet: P2/P3  
Maksymalnie dwa jednocześnie.

Format:

- ikona,
- krótka etykieta,
- postęp.

Przykład:

`DRIFT 340 / 500 m`

Ukrywać po 4 sekundach braku zmian, pozostawiając mały znacznik.

## 9.17. Ostrzeżenia

Nieprawidłowy kierunek:

- centralny chevron,
- tekst,
- czerwony akcent,
- brak pełnego czerwonego overlayu.

Opuszczenie trasy:

- ostrzeżenie dolne lub centralne,
- pasek czasu do resetu,
- dokładny komunikat.

Kolizja:

- nie pokazywać alertu dla każdej drobnej kolizji,
- tylko dla uszkodzenia lub kary.

## 9.18. Informacje o przeciwnikach

Pokazywać tylko:

- nazwę lub skrót najbliższego przeciwnika,
- różnicę czasu,
- strzałkę kierunku,
- status wyprzedzania.

Nie wyświetlać pełnej listy zawodników podczas aktywnej jazdy. Pełna klasyfikacja może pojawić się po przytrzymaniu dedykowanego przycisku.

## 9.19. Tryb uproszczony HUD

Może ukrywać:

- najlepszy czas,
- szczegółowy stan samochodu,
- paliwo, gdy nie jest krytyczne,
- cele dodatkowe,
- etykiety jednostek po zapoznaniu.

Nigdy nie ukrywać:

- prędkości,
- biegu,
- pozycji,
- okrążenia,
- minimapy lub alternatywnego kierunku,
- krytycznego ostrzeżenia.

---

# 10. MENU I EKRANY POZA WYŚCIGIEM

## 10.1. Wspólna architektura

Każdy ekran powinien mieć:

1. nagłówek,
2. główny obszar treści,
3. obszar informacji kontekstowej,
4. stałe miejsce akcji głównej,
5. spójną nawigację wstecz.

Akcja główna znajduje się:

- desktop: prawa dolna część panelu,
- mobile: sticky footer,
- pad: domyślny fokus na bezpiecznej akcji głównej.

## 10.2. Menu główne

- maks. 5 głównych akcji,
- największy przycisk: `GRAJ`,
- tło może zawierać pojazd i trasę,
- UI powinno zajmować 30-45% ekranu,
- zasoby gracza w górnym pasku,
- ustawienia i profil jako akcje pomocnicze.

## 10.3. Wybór trybu

Karta trybu zawiera:

- ilustrację,
- nazwę,
- jednozdaniowy opis,
- liczbę graczy,
- przewidywany czas,
- nagrody,
- stan blokady.

Wybranie karty nie uruchamia wyścigu. Uruchamia go osobny CTA.

## 10.4. Wybór trasy

Priorytety:

- podgląd trasy,
- długość,
- liczba okrążeń,
- trudność,
- nawierzchnia,
- rekord,
- warunki.

Mapa trasy musi być czytelna bez polegania na kolorze.

## 10.5. Garaż

Układ desktop:

- samochód centralnie,
- kategorie po lewej,
- parametry po prawej,
- akcje na dole.

UI nie powinno zasłaniać więcej niż 40% modelu samochodu.

Zmiana kategorii:

- kamera może zmienić pozycję,
- czas 300-450 ms,
- UI zmienia się w 180-240 ms.

## 10.6. Wybór samochodu

Każda karta pokazuje:

- nazwę,
- klasę,
- obraz,
- cztery najważniejsze parametry,
- status własności,
- rzadkość,
- warunek odblokowania.

Porównanie parametrów:

- strzałka,
- liczba,
- kolor,
- opis dla daltonistów.

## 10.7. Tuning

Kategorie:

- osiągi,
- prowadzenie,
- nitro,
- wytrzymałość,
- wygląd.

Każda zmiana musi pokazywać:

- wartość przed,
- wartość po,
- koszt,
- konsekwencję,
- możliwość cofnięcia.

Nie używać wyłącznie nieopisanych pasków. Co najmniej wartość lub krótka etykieta musi być dostępna.

## 10.8. Personalizacja

- duży podgląd,
- lista kategorii,
- siatka elementów,
- stan posiadania,
- cena,
- przycisk zastosowania.

Kolory lakieru powinny mieć:

- próbkę,
- nazwę,
- oznaczenie wzorem przy trybie daltonizmu.

## 10.9. Wyniki wyścigu

Hierarchia:

1. pozycja,
2. czas,
3. zmiana rekordu,
4. zdobyte nagrody,
5. postęp,
6. szczegóły,
7. akcje.

Ekran nie powinien pokazywać wszystkich informacji jednocześnie. Sekwencja wejścia:

- pozycja: 0-300 ms,
- czas: 250-500 ms,
- nagrody: 450-900 ms,
- akcje: od 700 ms.

Przycisk pominięcia animacji dostępny po 300 ms.

## 10.10. Nagrody

- pojedyncza główna nagroda może być centralna,
- wiele nagród wyświetlać w siatce,
- kolor rzadkości tylko na obramowaniu i efekcie,
- nazwa i liczba muszą być zawsze widoczne,
- nie wymagać otwierania każdej drobnej nagrody osobno.

## 10.11. Ranking

Kolumny:

- pozycja,
- gracz,
- samochód lub klasa,
- czas,
- różnica,
- status.

Wiersz gracza:

- osobne tło,
- border cyan,
- etykieta `TY`.

Pierwsze trzy miejsca:

- dodatkowy symbol,
- nie tylko kolor.

## 10.12. Ustawienia

Kategorie:

- sterowanie,
- obraz,
- dźwięk,
- rozgrywka,
- interfejs,
- dostępność,
- język.

Każda zmiana:

- stosowana natychmiast, gdy bezpieczna,
- albo wymaga jawnego `ZASTOSUJ`.

Destrukcyjne przywrócenie ustawień wymaga potwierdzenia.

## 10.13. Profil

- poziom,
- statystyki,
- osiągnięcia,
- ulubiony samochód,
- rekordy,
- personalizacja.

Nie prezentować więcej niż 6 głównych statystyk na pierwszym widoku.

## 10.14. Sklep

Karta produktu musi zawierać:

- zawartość,
- cenę,
- walutę,
- status własności,
- warunek użycia,
- informację o limicie, jeśli istnieje.

Przed zakupem:

- dokładna cena,
- saldo po zakupie,
- zawartość,
- potwierdzenie.

## 10.15. Ekran ładowania

Musi zawierać:

- nazwę trasy,
- mapę lub podgląd,
- pasek postępu,
- krótki status,
- opcjonalną poradę.

Pasek nie może cofać się wizualnie. Jeżeli dokładny progres nie jest znany, użyć animacji indeterminate bez fałszywego procentu.

---

# 11. STANY KOMPONENTÓW

| Stan | Kolor | Skala i ruch | Border | Cień | Ikona | Dźwięk/haptyka |
|---|---|---|---|---|---|---|
| default | bazowy | 1.0 | standard | depth 1 | bazowa | brak |
| hover | +6-10% jasności | Y -1 px lub 1.01 | jaśniejszy | +10% | jaśniejsza | subtelny tick opcjonalnie |
| focus | bez zmiany treści | 1.0 | cyan 3 px, offset 2 | glow cyan | bez zmiany | tick przy zmianie focusu |
| pressed | -8% jasności | Y +2 px, 0.985 | ciemniejszy | spłaszczony | Y +1 px | klik, haptyka 15 ms |
| active | akcent funkcjonalny | 1.0 | akcent 2 px | lekki glow | aktywna | aktywacja |
| selected | tint 12% | 1.0 | cyan 2 px | depth 2 | check | potwierdzenie |
| disabled | saturacja -70% | 1.0 | subtle | brak | opacity 45% | brak |
| locked | overlay 48% | 1.0 | subtle | brak | kłódka | krótki neutralny sygnał |
| loading | neutralny | brak skali | standard | depth 1 | spinner | brak |
| success | green | 1.0 → 1.03 | green | glow green | check | pozytywny sygnał |
| warning | yellow | mikro-pulse 1 raz | yellow | glow minimalny | alert | pojedynczy alert |
| error | red | shake 4 px maks. 2 razy | red | glow red | error | alert błędu |
| cooldown | ciemniejszy | 1.0 | subtle | brak | radialny progress | gotowość po zakończeniu |
| unavailable | muted | 1.0 | subtle dashed | brak | zakaz | brak |

## 11.1. Loading

- spinner: 18-24 px,
- jeden pełny obrót: 800 ms,
- tekst przycisku pozostaje widoczny, jeśli miejsce pozwala,
- przycisk nie zmienia szerokości,
- akcja nie może zostać wysłana ponownie.

## 11.2. Cooldown

- radialne wypełnienie przeciwne do ruchu wskazówek albo od góry,
- liczba sekund tylko powyżej 1 s,
- ostatnie 0,3 s może mieć krótką poświatę,
- gotowość potwierdzona dźwiękiem lub haptyką.

## 11.3. Locked i unavailable

Locked:

- gracz może poznać warunek odblokowania.

Unavailable:

- funkcja chwilowo niedostępna,
- podać przyczynę,
- nie używać samej kłódki.

---

# 12. ANIMACJE I MIKROINTERAKCJE

## 12.1. Czasy

| Token | Czas | Zastosowanie |
|---|---:|---|
| motion.duration.instant | 70 ms | pressed |
| motion.duration.fast | 120 ms | hover, focus |
| motion.duration.normal | 180 ms | zmiana komponentu |
| motion.duration.slow | 260 ms | panel |
| motion.duration.screen | 360 ms | przejście ekranu |
| motion.duration.hero | 600 ms | nagroda, wynik |

## 12.2. Easing

| Token | Wartość |
|---|---|
| motion.ease.standard | cubic-bezier(0.2, 0, 0, 1) |
| motion.ease.enter | cubic-bezier(0.16, 1, 0.3, 1) |
| motion.ease.exit | cubic-bezier(0.4, 0, 1, 1) |
| motion.ease.spring | cubic-bezier(0.34, 1.56, 0.64, 1) |
| motion.ease.linear | linear |

Spring stosować wyłącznie dla:

- nagród,
- małych badge,
- potwierdzenia wyboru,
- zmiany biegu.

## 12.3. Kliknięcie

- pressed: 70 ms,
- powrót: 100 ms,
- ruch: 2 px,
- skala: minimum 0.975,
- nie skalować dużych paneli poniżej 0.99.

## 12.4. Zmiana wartości

Wartości regularne:

- 120-180 ms,
- interpolacja liczb tylko dla wyniku i waluty.

Wartości telemetrii:

- bez animowanego liczenia,
- możliwe wygładzenie danych 50-100 ms.

## 12.5. Wejście panelu

Desktop:

- opacity 0 → 1,
- Y 12 px → 0,
- 220 ms,
- ease enter.

Panel boczny:

- X 32 px → 0,
- 260 ms.

Mobile bottom sheet:

- Y 100% → 0,
- 300 ms.

## 12.6. Zamknięcie

- 160-220 ms,
- ease exit,
- bez sprężyny,
- blokada interakcji maks. przez czas animacji.

## 12.7. Nagrody

- główna nagroda: 400-600 ms,
- skala 0.7 → 1.05 → 1.0,
- maks. 10 cząsteczek,
- bez ciągłego błysku,
- redukcja ruchu: prosty fade 160 ms.

## 12.8. Błąd

- shake: ±4 px,
- 2 cykle,
- 180 ms,
- tylko komponent z błędem,
- brak shake całego ekranu.

## 12.9. Ostrzeżenie

- pojedynczy pulse 1.0 → 1.04 → 1.0,
- 260 ms,
- maks. raz na 2 sekundy dla tego samego alertu.

## 12.10. Paski postępu

- wzrost: 180-260 ms,
- spadek krytyczny: 80-120 ms,
- utracona wartość może pozostać jako ghost bar przez 350 ms.

## 12.11. Ograniczenia ruchu

Jednocześnie:

- maks. 3 animowane komponenty UI,
- maks. 1 duża animacja,
- maks. 2 pulsujące elementy,
- żadna stała animacja w ustawieniach,
- żadna animacja dekoracyjna w centralnej strefie jazdy.

---

# 13. RESPONSYWNOŚĆ I SKALOWANIE

## 13.1. Breakpointy

| Token | Zakres |
|---|---|
| breakpoint.xs | 0-479 px |
| breakpoint.sm | 480-767 px |
| breakpoint.md | 768-1023 px |
| breakpoint.lg | 1024-1439 px |
| breakpoint.xl | 1440-1919 px |
| breakpoint.2xl | 1920 px i więcej |

## 13.2. Proporcje

Obsługiwane:

- 16:9,
- 16:10,
- 21:9,
- 32:9,
- 4:3,
- pionowe menu mobilne,
- pozioma rozgrywka mobilna.

Bazowe projektowanie HUD:

- 16:9,
- adaptacja przez kotwiczenie do safe area,
- nie przez rozciąganie całego HUD-u.

## 13.3. Safe area

Desktop:

- minimum 24 px od krawędzi,
- rekomendowane 32-48 px.

Mobile:

- `env(safe-area-inset-top)`,
- `env(safe-area-inset-right)`,
- `env(safe-area-inset-bottom)`,
- `env(safe-area-inset-left)`.

HUD:

`safeInset = max(16px, platformSafeArea)`

## 13.4. Ultrawide

Na 21:9 i 32:9:

- HUD pozostaje w logicznej strefie odpowiadającej maks. 21:9,
- elementów nie przesuwać bezpośrednio do skrajnych rogów monitora,
- maksymalny dystans prędkościomierza od centrum: 44vw,
- boczne przestrzenie mogą zawierać dekorację, ranking lub chat, ale nie informacje P0.

## 13.5. Małe ekrany

Przy szerokości poniżej 768 px:

- ukryć opisy pomocnicze,
- połączyć pozycję i okrążenie,
- zmniejszyć minimapę,
- zastąpić tekst ikoną tylko dla poznanych funkcji,
- panele menu zmieniać na jedną kolumnę,
- akcję główną przypiąć do dołu.

## 13.6. Mobile gameplay

Rozgrywka wyłącznie w poziomie, jeśli sterowanie tego wymaga.

Minimalna przestrzeń dla HUD:

- 640 × 360 CSS px.

Elementy sterowania:

- min. 56 px,
- odstęp min. 12 px,
- obszar sterowania nie może nachodzić na informacje P0,
- opacity sterowania: 45-70%, wzrost przy dotknięciu.

## 13.7. High DPI

- renderować ikony jako SVG lub wielokrotne bitmapy,
- tekst jako natywny tekst,
- obrazy rasteryzowane co najmniej w 2x,
- maksymalny DPR renderera gry powinien być kontrolowany niezależnie od UI,
- UI nie może być rasteryzowane w rozdzielczości 1x i skalowane CSS.

## 13.8. Zawijanie

- przyciski: maks. 2 linie,
- zakładki: bez zawijania, przewijanie poziome,
- nagłówki: maks. 2 linie,
- tooltip: dowolne zawijanie w limicie wysokości,
- wartości i jednostki: bez zawijania.

## 13.9. Elementy nigdy nieukrywane

- akcja powrotu lub zamknięcia,
- fokus,
- błąd krytyczny,
- koszt przed zakupem,
- aktualna waluta w potwierdzeniu,
- prędkość,
- bieg,
- pozycja,
- okrążenie,
- kierunek trasy lub jego dostępny odpowiednik.

---

# 14. DOSTĘPNOŚĆ

## 14.1. Kontrast

Minimalne wymagania:

- tekst standardowy: 4.5:1,
- tekst duży: 3:1,
- ikony funkcjonalne: 3:1,
- focus: 3:1 względem tła i sąsiedniego komponentu,
- krytyczne informacje HUD: zalecane 7:1.

Nie umieszczać białego tekstu bezpośrednio na Turbo Orange. Na pomarańczowym używać `color.text.inverse`.

## 14.2. Klawiatura i pad

Każdy element interaktywny:

- dostępny przez Tab lub nawigację kierunkową,
- ma widoczny focus,
- ma logiczną kolejność,
- działa przez Enter/Space lub przycisk potwierdzenia,
- może zostać opuszczony bez pułapki focusu.

Modal:

- focus trap,
- Escape zamyka tylko bezpieczne modale,
- focus wraca do elementu wywołującego.

## 14.3. Focus

Focus:

- ring 3 px cyan,
- offset 2 px,
- opcjonalny zewnętrzny cień,
- nigdy wyłącznie zmiana koloru tekstu.

## 14.4. Daltonizm

Dostępne tryby:

- protanopia,
- deuteranopia,
- tritanopia,
- wysoki kontrast.

Każdy stan musi mieć kombinację:

- koloru,
- ikony,
- kształtu,
- etykiety lub wzoru.

Przykłady:

- przewaga czasowa: zielony + strzałka w dół,
- strata czasowa: czerwony + strzałka w górę,
- uszkodzenie: czerwony + pęknięcie,
- nitro: cyan + płomień.

## 14.5. Ograniczony ruch

Tryb reduced motion:

- brak scale spring,
- brak shake,
- brak paralaksy,
- brak pulsowania stałego,
- wejście paneli przez fade 120-160 ms,
- liczniki aktualizowane natychmiast,
- cząsteczki nagród wyłączone.

## 14.6. Skalowanie tekstu

Opcje:

- 100%,
- 115%,
- 130%,
- 150%.

Przy 150%:

- tekst nie może być przycinany,
- przyciski mogą rosnąć w pionie,
- listy mogą mieć większe wiersze,
- HUD może przejść do trybu uproszczonego.

## 14.7. Napisy i komunikaty

Napisy:

- min. 18 px przy 1080p,
- maska tła 75-90%,
- maks. 42 znaki na linię,
- maks. 2 linie,
- opcjonalne oznaczenie mówcy,
- regulacja rozmiaru i tła.

Komunikat dźwiękowy wpływający na grę musi mieć odpowiednik wizualny.

## 14.8. Minimalne obszary interakcji

- desktop: 44 × 44 px,
- mobile: 48 × 48 px,
- kluczowa akcja mobilna: 56 × 56 px,
- odległość między niezależnymi celami: min. 8 px, zalecane 12 px.

## 14.9. Czas reakcji

- komunikaty nie mogą znikać przed upływem 3 sekund, jeśli wymagają przeczytania,
- powiadomienia krytyczne pozostają do rozwiązania lub potwierdzenia,
- limit czasowy powinien mieć ostrzeżenie co najmniej 5 sekund wcześniej, jeśli mechanika pozwala.

---

# 15. TOKENY PROJEKTOWE

## 15.1. Format nazewnictwa

Schemat:

`category.role.variant.state`

Przykłady:

- `color.surface.panel`
- `color.action.primary.hover`
- `type.telemetry.speed`
- `shadow.depth.2`
- `motion.duration.fast`

Nie stosować tokenów zależnych od pojedynczego ekranu, takich jak:

- `garageBlue`,
- `menuPadding`,
- `raceButtonOrange`.

## 15.2. Zestaw tokenów

designTokens:
  color:
    bg:
      canvas: "#080D17"
      gameOverlay: "#0B1220"
    surface:
      base: "#111A2A"
      panel: "#172235"
      raised: "#1E2D44"
      sunken: "#0D1625"
      hover: "#263954"
      disabled: "#1A2230"
    border:
      strong: "#050912"
      default: "#344761"
      subtle: "#26364C"
      highlight: "#526B8C"
      focus: "#6BE8FF"
      active: "#FF8A4D"
      critical: "#FF7A84"
    text:
      primary: "#F7FAFC"
      secondary: "#C8D3E1"
      muted: "#A9B4C6"
      disabled: "#69778C"
      inverse: "#0B1220"
      highlight: "#FFFFFF"
      link: "#6BE8FF"
    brand:
      primary: "#FF6B2C"
      primaryHover: "#FF824D"
      primaryPressed: "#D94A14"
      secondary: "#22D3EE"
      secondaryHover: "#62E5F6"
    accent:
      reward: "#FFC83D"
      premium: "#B978FF"
    state:
      success: "#30D17C"
      successBg: "#123626"
      warning: "#FFB020"
      warningBg: "#3A2A0B"
      error: "#FF5A67"
      errorBg: "#3A151C"
      info: "#30B9FF"
      infoBg: "#102B3A"
      neutral: "#93A4BB"
    telemetry:
      speed: "#F7FAFC"
      speedAccent: "#22D3EE"
      rpmNormal: "#30D17C"
      rpmHigh: "#FFB020"
      rpmLimit: "#FF5A67"
      gear: "#FFC83D"
      nitro: "#30C7FF"
      nitroOverdrive: "#B978FF"
      fuel: "#FFC83D"
      damage: "#FF5A67"
      position: "#FFFFFF"
      positionLeading: "#FFC83D"
      progress: "#22D3EE"
      deltaPositive: "#30D17C"
      deltaNegative: "#FF5A67"
      checkpoint: "#6BE8FF"
    rarity:
      common: "#A9B4C6"
      uncommon: "#43D17B"
      rare: "#36A7FF"
      epic: "#B978FF"
      legendary: "#FFB020"
      master: "#FF6B2C"

  font:
    family:
      display: '"Barlow Condensed", "Arial Narrow", sans-serif'
      ui: '"Inter", system-ui, sans-serif'
      telemetry: '"Roboto Mono", Consolas, monospace'
    weight:
      regular: 400
      medium: 500
      semibold: 600
      bold: 700
      extrabold: 800
    size:
      11: "11px"
      12: "12px"
      14: "14px"
      16: "16px"
      18: "18px"
      20: "20px"
      24: "24px"
      32: "32px"
      40: "40px"
      56: "56px"
      72: "72px"
      96: "96px"
    lineHeight:
      tight: 0.92
      heading: 1.1
      ui: 1.3
      body: 1.5

  spacing:
    0: "0px"
    0_5: "2px"
    1: "4px"
    2: "8px"
    3: "12px"
    4: "16px"
    5: "20px"
    6: "24px"
    8: "32px"
    10: "40px"
    12: "48px"
    16: "64px"
    20: "80px"
    24: "96px"

  radius:
    none: "0px"
    xs: "4px"
    sm: "8px"
    md: "12px"
    lg: "16px"
    xl: "24px"
    full: "999px"

  border:
    hairline: "1px"
    default: "2px"
    strong: "3px"
    hero: "4px"

  size:
    control:
      sm: "36px"
      md: "48px"
      lg: "56px"
      xl: "64px"
    icon:
      xs: "16px"
      sm: "20px"
      md: "24px"
      lg: "32px"
      xl: "48px"
      hero: "64px"
    touchTarget:
      desktop: "44px"
      mobile: "48px"

  opacity:
    disabled: 0.48
    muted: 0.68
    overlay: 0.76
    hudMask: 0.82
    locked: 0.52
    hoverTint: 0.08
    selectedTint: 0.14

  shadow:
    depth0: "none"
    depth1:
      base: "0 3px 0 rgba(3,7,14,.80)"
      soft: "0 6px 12px rgba(0,0,0,.22)"
      inset: "inset 0 1px 0 rgba(255,255,255,.08)"
    depth2:
      base: "0 4px 0 rgba(3,7,14,.90)"
      soft: "0 10px 24px rgba(0,0,0,.32)"
      inset: "inset 0 2px 0 rgba(255,255,255,.13)"
    depth3:
      base: "0 8px 0 rgba(3,7,14,.90)"
      soft: "0 24px 64px rgba(0,0,0,.48)"
    glow:
      cyan: "0 0 16px rgba(34,211,238,.30)"
      orange: "0 0 18px rgba(255,107,44,.30)"
      error: "0 0 16px rgba(255,90,103,.35)"

  motion:
    duration:
      instant: "70ms"
      fast: "120ms"
      normal: "180ms"
      slow: "260ms"
      screen: "360ms"
      hero: "600ms"
    easing:
      standard: "cubic-bezier(.2,0,0,1)"
      enter: "cubic-bezier(.16,1,.3,1)"
      exit: "cubic-bezier(.4,0,1,1)"
      spring: "cubic-bezier(.34,1.56,.64,1)"
      linear: "linear"

  layer:
    world: 0
    worldOverlay: 100
    hud: 200
    hudCritical: 250
    navigation: 300
    dropdown: 400
    tooltip: 500
    toast: 600
    modalOverlay: 700
    modal: 710
    systemCritical: 800
    debug: 900

  breakpoint:
    xs: "0px"
    sm: "480px"
    md: "768px"
    lg: "1024px"
    xl: "1440px"
    2xl: "1920px"

## 15.3. Semantyczne tokeny komponentów

componentTokens:
  buttonPrimary:
    background: "{color.brand.primary}"
    backgroundHover: "{color.brand.primaryHover}"
    backgroundPressed: "{color.brand.primaryPressed}"
    text: "{color.text.inverse}"
    height: "{size.control.lg}"
    radius: "{radius.md}"
    borderWidth: "{border.default}"
    shadow: "{shadow.depth2}"

  buttonSecondary:
    background: "{color.surface.raised}"
    backgroundHover: "{color.surface.hover}"
    text: "{color.text.primary}"
    border: "{color.border.default}"
    height: "{size.control.md}"
    radius: "{radius.md}"

  panel:
    background: "{color.surface.panel}"
    border: "{color.border.strong}"
    radius: "{radius.lg}"
    padding: "{spacing.6}"
    shadow: "{shadow.depth2}"

  card:
    background: "{color.surface.raised}"
    border: "{color.border.default}"
    radius: "{radius.md}"
    padding: "{spacing.4}"
    shadow: "{shadow.depth1}"

  focus:
    color: "{color.border.focus}"
    width: "3px"
    offset: "2px"

---

# 16. PRZYKŁADY UŻYCIA

## 16.1. HUD wyścigu

Komponenty:

- `RacePosition`,
- `LapCounter`,
- `RaceTimer`,
- `TimeDelta`,
- `MiniMap`,
- `SpeedCluster`,
- `NitroMeter`,
- `CriticalAlertLayer`.

Hierarchia:

1. `SpeedCluster` jako P0,
2. `RacePosition` i `LapCounter` jako P1,
3. `RaceTimer` i `MiniMap` jako P1,
4. `TimeDelta` i `NitroMeter` jako P2/P1,
5. alerty jako warstwa tymczasowa.

Tokeny:

- panel: `color.bg.gameOverlay`,
- speed: `color.telemetry.speed`,
- gear: `color.telemetry.gear`,
- active: `color.brand.secondary`,
- critical: `color.state.error`,
- shadow: `shadow.depth2`.

Interakcja:

- HUD nie przejmuje focusu,
- opcjonalne rozwinięcie klasyfikacji po przytrzymaniu,
- alerty nie mogą blokować sterowania.

## 16.2. Garaż

Komponenty:

- `CategoryNavigation`,
- `VehicleViewport`,
- `VehicleStats`,
- `UpgradeCard`,
- `CurrencyCounter`,
- `PrimaryAction`.

Hierarchia:

1. samochód,
2. aktywna kategoria,
3. parametry,
4. koszt,
5. CTA.

Tokeny:

- główny panel: `color.surface.panel`,
- karta: `color.surface.raised`,
- aktywne: `color.brand.secondary`,
- zakup: `color.brand.primary`,
- poprawa parametru: `color.state.success`,
- pogorszenie: `color.state.error`.

Interakcja:

- hover karty pokazuje podgląd,
- kliknięcie wybiera,
- CTA kupuje lub instaluje,
- Escape wraca do poprzedniego stanu.

## 16.3. Wybór trasy

Komponenty:

- `TrackCardGrid`,
- `TrackPreview`,
- `TrackMap`,
- `TrackMetadata`,
- `DifficultyBadge`,
- `StartRaceButton`.

Karta trasy:

- grafika,
- nazwa,
- długość,
- nawierzchnia,
- trudność,
- rekord,
- status.

Aktywna karta:

- border cyan,
- subtelny glow,
- powiększenie maks. 2%.

## 16.4. Wyniki wyścigu

Komponenty:

- `PlacementHero`,
- `FinalTime`,
- `RecordDelta`,
- `RewardSummary`,
- `ProgressSummary`,
- `ActionGroup`.

Hierarchia:

1. miejsce,
2. czas,
3. rekord,
4. nagrody,
5. akcje.

Akcje:

- primary: `JEDŹ PONOWNIE` lub `DALEJ`,
- secondary: `WYNIKI`,
- tertiary: `MENU`.

## 16.5. Ustawienia

Komponenty:

- `SettingsNavigation`,
- `SettingsSection`,
- `ToggleField`,
- `SliderField`,
- `SelectField`,
- `KeyBindingField`,
- `ApplyBar`.

Zasady:

- wyrównanie do lewej,
- wartości po prawej,
- wiersz minimum 56 px,
- opis pod etykietą,
- focus wyraźny,
- brak efektów dekoracyjnych.

## 16.6. Sklep

Komponenty:

- `ShopCategoryTabs`,
- `ProductCard`,
- `Price`,
- `Balance`,
- `PurchaseModal`.

Hierarchia produktu:

1. zawartość,
2. nazwa,
3. cena,
4. status,
5. CTA.

Modal zakupu pokazuje:

- kupowany element,
- cenę,
- aktualne saldo,
- saldo po zakupie,
- potwierdzenie.

---

# 17. BŁĘDY I ANTYWZORCE

## 17.1. Kolory

Nie należy:

- używać czerwieni do dekoracji,
- używać wielu kolorów akcentowych z takim samym priorytetem,
- dodawać nowych kolorów bez tokenu,
- używać koloru rzadkości jako pełnego tła dużego panelu,
- używać białego tekstu na pomarańczowym CTA,
- komunikować stanu wyłącznie kolorem.

## 17.2. Typografia

Nie należy:

- stosować więcej niż trzech rodzin fontów,
- używać wąskiego fontu do długich opisów,
- zmniejszać tekstu, aby zmieścić zbyt dużo treści,
- używać uppercase w akapitach,
- mieszać cyfry proporcjonalne z tabularnymi w telemetrii,
- stosować kilku efektów tekstowych jednocześnie.

## 17.3. Panele

Nie należy:

- zagnieżdżać więcej niż trzech powierzchni,
- używać przypadkowych promieni,
- mieszać ostrych i mocno zaokrąglonych komponentów bez reguły,
- stosować obramowania o różnych grubościach bez hierarchii,
- dodawać cienia do każdego separatora,
- używać przezroczystego panelu bez zabezpieczenia kontrastu.

## 17.4. HUD

Nie należy:

- umieszczać ważnych danych na środku drogi,
- pokazywać pełnej klasyfikacji stale,
- używać małych ikon poniżej 20 px,
- animować każdej zmiany wartości,
- pulsować wszystkimi wskaźnikami,
- zasłaniać widoku komunikatami dłużej niż to konieczne,
- zmniejszać HUD-u poniżej minimalnego rozmiaru zamiast go upraszczać.

## 17.5. Interakcje

Nie należy:

- ukrywać focusu,
- wykonywać zakupu po pojedynczym przypadkowym kliknięciu,
- łączyć wybrania i potwierdzenia w nieodwracalnej akcji,
- zmieniać położenia przycisku podczas loadingu,
- używać disabled bez podania przyczyny,
- umieszczać głównej i destrukcyjnej akcji obok siebie bez odstępu.

## 17.6. Animacje

Nie należy:

- stosować animacji dłuższych niż 600 ms bez możliwości pominięcia,
- shake'ować całego ekranu przy błędzie formularza,
- używać spring dla zamykania,
- dodawać stałych cząsteczek w HUD,
- pulsować elementem częściej niż 2 Hz,
- opóźniać informacji krytycznej przez animację.

## 17.7. Ikony

Nie należy:

- mieszać ikon liniowych i wypełnionych przypadkowo,
- używać fotorealistycznych miniatur jako ikon,
- stosować szczegółów niewidocznych przy 24 px,
- używać ikony bez tooltipa dla nieznanej funkcji,
- stosować kilku znaczeń dla tego samego symbolu,
- używać podobnych symboli dla paliwa i nitro.

---

# 18. KRYTERIA AKCEPTACJI

## 18.1. Checklista ekranu

### Kierunek wizualny

- [ ] Ekran jest zgodny z kierunkiem Technical Arcade Motorsport.
- [ ] Widoczne są co najmniej trzy cechy rozpoznawcze systemu.
- [ ] Interfejs nie przypomina płaskiego panelu administracyjnego.
- [ ] Głębia jest budowana zgodnie z poziomami depth.
- [ ] Efekty nie dominują nad treścią.

### Kolor

- [ ] Wszystkie kolory pochodzą z tokenów.
- [ ] Na ekranie dominuje maksymalnie jeden kolor akcentowy.
- [ ] Czerwony oznacza wyłącznie błąd, zagrożenie lub krytyczny stan.
- [ ] Zielony oznacza sukces, poprawę lub przewagę.
- [ ] Rzadkość nie jest przekazywana wyłącznie kolorem.
- [ ] Tekst na akcjach ma poprawny kontrast.

### Typografia

- [ ] Użyte są właściwe rodziny fontów.
- [ ] Dane liczbowe mają cyfry tabularne.
- [ ] Tekst bazowy ma co najmniej 14 px na desktopie.
- [ ] Hierarchia nagłówków jest jednoznaczna.
- [ ] Uppercase nie jest używany w długich treściach.
- [ ] Żaden tekst nie jest przycięty przy skalowaniu 150%.

### Spacing i siatka

- [ ] Odstępy są wielokrotnością 4 px.
- [ ] Elementy jednej grupy są bliżej siebie niż oddzielne sekcje.
- [ ] Zachowano minimalne marginesy safe area.
- [ ] Obszary dotykowe spełniają minimalny rozmiar.
- [ ] Ekran korzysta z właściwej liczby kolumn.
- [ ] Nie zastosowano przypadkowych szerokości paneli.

### Kształty i obramowania

- [ ] Na ekranie występują maksymalnie trzy promienie.
- [ ] Obramowania mają poprawną grubość względem hierarchii.
- [ ] Liczba poziomów zagnieżdżenia nie przekracza trzech.
- [ ] Aktywne elementy mają jednoznaczne wyróżnienie.
- [ ] Ścięte narożniki są stosowane konsekwentnie.
- [ ] Cienie odpowiadają poziomowi głębi.

### Komponenty

- [ ] Każdy element interaktywny ma wszystkie wymagane stany.
- [ ] Loading nie zmienia wymiaru komponentu.
- [ ] Disabled i unavailable mają podaną przyczynę.
- [ ] Locked pokazuje warunek odblokowania.
- [ ] Destrukcyjna akcja wymaga potwierdzenia.
- [ ] Ikona bez tekstu ma tooltip lub znane znaczenie.

### Hierarchia informacji

- [ ] Informacje P0 są natychmiast widoczne.
- [ ] Informacje P1 nie konkurują z P0.
- [ ] Elementy pomocnicze można ukryć lub uprościć.
- [ ] Na ekranie nie ma wielu równorzędnych CTA.
- [ ] Akcja główna znajduje się w przewidywalnym miejscu.
- [ ] Koszt i konsekwencja akcji są widoczne przed potwierdzeniem.

### HUD

- [ ] Centralna strefa jazdy pozostaje wolna.
- [ ] Prędkość, bieg, pozycja i okrążenie są zawsze czytelne.
- [ ] Telemetria nie zmienia szerokości przy aktualizacji.
- [ ] Ostrzeżenia nie zasłaniają trasy.
- [ ] Animacje HUD nie przekraczają limitu intensywności.
- [ ] HUD działa na jasnym i ciemnym tle świata gry.
- [ ] HUD ma tryb uproszczony.
- [ ] Jednostka prędkości może być zmieniona i zapamiętana.

### Responsywność

- [ ] Układ działa w 16:9, 16:10 i 21:9.
- [ ] Ultrawide nie odsuwa P0 do skrajnych krawędzi.
- [ ] Mobile używa odpowiednich obszarów dotykowych.
- [ ] Safe area urządzenia jest respektowane.
- [ ] Przy małej szerokości układ jest reorganizowany, nie tylko skalowany.
- [ ] Obrazy i ikony są ostre na wysokim DPI.

### Dostępność

- [ ] Tekst spełnia wymagania kontrastu.
- [ ] Interfejs można obsłużyć klawiaturą i padem.
- [ ] Focus jest zawsze widoczny.
- [ ] Stan nie zależy wyłącznie od koloru.
- [ ] Dostępny jest reduced motion.
- [ ] Dźwiękowe informacje mają odpowiednik wizualny.
- [ ] Tekst można skalować do 150%.
- [ ] Tryby daltonizmu nie usuwają informacji.

### Animacje

- [ ] Animacje korzystają z tokenów czasu i easing.
- [ ] Nie animują się więcej niż trzy komponenty jednocześnie.
- [ ] Informacje krytyczne pojawiają się natychmiast.
- [ ] Duże animacje można pominąć.
- [ ] Reduced motion zastępuje ruch prostym fade.
- [ ] Nie występują stałe, rozpraszające animacje.

### Implementacja

- [ ] Nie występują kolory wpisane bezpośrednio poza tokenami.
- [ ] Nie występują lokalne, ekranowe odpowiedniki globalnych tokenów.
- [ ] Komponent korzysta z jednego źródła prawdy dla stanu.
- [ ] Stany hover, focus i pressed są rozdzielone.
- [ ] Komponent jest testowalny w izolacji.
- [ ] Komponent ma wariant desktop i mobile.
- [ ] Zmiana języka nie łamie układu.
- [ ] Layout został sprawdzony przy tekście dłuższym o 30%.

## 18.2. Warunki końcowej akceptacji systemu

System można uznać za wdrożony, gdy:

- wszystkie podstawowe komponenty korzystają z tokenów,
- HUD spełnia hierarchię P0-P3,
- każdy komponent ma pełny zestaw stanów,
- wszystkie kluczowe ekrany działają w breakpointach,
- kontrast został zweryfikowany automatycznie,
- nawigacja klawiaturą i padem została przetestowana,
- reduced motion działa globalnie,
- tekst 150% nie powoduje utraty funkcjonalności,
- paleta nie jest rozszerzana lokalnymi kolorami,
- istnieje dokumentacja komponentów wraz z przykładami poprawnego i błędnego użycia,
- screenshoty regresyjne obejmują co najmniej:
  - HUD normalny,
  - HUD krytyczny,
  - menu główne,
  - garaż,
  - wybór samochodu,
  - wyniki,
  - ustawienia,
  - modal zakupu,
  - mobile landscape,
  - ultrawide.

---

# 19. REGUŁA DECYZYJNA DLA NOWYCH KOMPONENTÓW

Przed utworzeniem nowego komponentu należy odpowiedzieć:

1. Czy istniejący komponent może obsłużyć ten przypadek przez wariant?
2. Jaki jest poziom informacji P0-P3?
3. Czy komponent jest akcją, informacją, statusem czy nawigacją?
4. Jaki token powierzchni powinien wykorzystywać?
5. Czy potrzebuje głębi, czy wystarczy separator?
6. Jak wygląda w stanie disabled, loading i error?
7. Jak działa na padzie, klawiaturze i dotyku?
8. Co dzieje się przy tekście dłuższym o 30%?
9. Co dzieje się w trybie reduced motion?
10. Czy znaczenie pozostaje czytelne bez koloru?

Jeżeli na którekolwiek pytanie nie ma jednoznacznej odpowiedzi, komponent nie jest gotowy do wdrożenia.
```
