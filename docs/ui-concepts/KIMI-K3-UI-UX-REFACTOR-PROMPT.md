# Kimi K3 — prompt do przygotowania planu refaktoryzacji UI/UX

## Uruchomienie

Uruchom nową sesję Kimi Code w repozytorium:

`C:\Users\Norbert\Downloads\B RACING GAME TEST - CUR - KOPIA PRZED BOTAMI - 11.07.2026\RACING GAME TEST - CUR`

Wybierz model `k3` i `reasoning_effort: high`, a następnie wklej poniższy prompt.

---

Jesteś principal game UI/UX designerem, product designerem i architektem frontendowym. Twoim zadaniem jest **przygotowanie kompletnego, opartego na dowodach planu refaktoryzacji UI/UX** przeglądarkowej gry wyścigowej B RACING.

Na tym etapie **nie implementuj zmian**. Nie edytuj kodu runtime, CSS, testów ani golden screenshots. Najpierw przeprowadź samodzielne discovery, research, audyt obecnego produktu i analizę wariantów. Efektem ma być plan gotowy do osobnego zatwierdzenia i późniejszego wdrożenia.

Nie zakładaj z góry konkretnego layoutu, stylu paneli, zestawu komponentów, breakpointów ani rozwiązania wyboru pojazdu. Masz je wyprowadzić z charakteru gry, obecnego kodu, referencji, ograniczeń technicznych, badań trendów i potrzeb gracza.

## Kontekst i twarde wymagania użytkownika

Obecne wdrożenie jest funkcjonalne, ale wymaga ponownego przemyślenia hierarchii, wygody i spójności wizualnej.

Plan musi rozwiązać pięć wymagań produktu:

1. W głównym menu i na ekranie wyboru toru header powinien zawierać informację o aktualnie wybranym modelu pojazdu.
2. W headerze ma znaleźć się uczciwy placeholder przyszłego globalnego leaderboardu. Nie ma obecnie backendu ani danych rankingu, więc nie wolno projektować fałszywych pozycji czy procentów jako działającej funkcji.
3. Główne menu na urządzeniach mobilnych ma mieścić się na jednym ekranie, bez przewijania całej strony. Kluczowy viewport referencyjny to 812×375, ale plan ma uwzględnić również typowe układy portrait.
4. Wybór pojazdu ma być znacznie wygodniejszy, szybszy i czytelniejszy niż obecne przechodzenie wyłącznie strzałkami.
5. Medale `Bronze / Silver / Gold / Author` mają tworzyć czytelny system progresji w dwóch trybach:
   - **Solo:** medal zdobywa się przez pobicie przypisanego do toru czasu;
   - **Race:** medal zdobywa się przez zajęcie 1. miejsca na odpowiadającym mu poziomie trudności: Easy → Bronze, Medium → Silver, Hard → Gold, Expert → Author. Każdy poziom trudności ma stanowić osobne wyzwanie do ukończenia.

To są wymagania rezultatu, a nie narzucone rozwiązania. Zbadaj i porównaj możliwe wzorce, zanim wskażesz rekomendację.

Obecny kod nie realizuje całego piątego wymagania. Solo ma istniejące medale wyliczane z najlepszego czasu, natomiast Race zapisuje najlepszą pozycję per tor bez rozróżnienia trudności i ukrywa medale. Potraktuj Race medals jako nowy kontrakt produktowy i element planu funkcjonalnego, a nie wyłącznie restyle UI.

## Źródła do zbadania

Najpierw przeczytaj:

1. `AGENTS.md`
2. `README.md`
3. `docs/ARCHITECTURE.md`
4. `docs/FEATURES.md`
5. `docs/UI.md`
6. `docs/DEBUG-API.md`
7. `docs/TESTING.md`

Następnie przeanalizuj rzeczywistą implementację, w szczególności:

- `js/ui/`
- `js/ui/lobby/`
- `js/ui/lobby/lobby.css`
- `js/ui/hud.css`
- `js/TrackMedals.js`
- `js/LapTimer.js`
- `js/ui/MedalToast.js`
- `js/settings/PlayerVehicles.js`
- `js/settings/PlayerPreferences.js`
- `js/app/RuntimeMode.js`
- `js/app/GameApp.js`
- `tests/e2e/lobby.spec.js`
- `tests/e2e/ui-visual.spec.js`
- `tests/unit/TrackMedals.test.js`
- `tests/unit/MedalToast.test.js`
- `scripts/visual-review.mjs`

Sprawdź aktualny `git status --short`. Worktree może zawierać wiele zmian użytkownika. W planie wyraźnie oddziel istniejący stan od proponowanej pracy i nie zakładaj możliwości resetowania lub nadpisywania cudzych zmian.

Materiały referencyjne:

- `docs/ui-mockups/mockup-1.png`
- `docs/ui-mockups/mockup-2.png`
- `docs/ui-mockups/mockup-3.png`
- aktualne screenshoty i golden screenshots dostępne w repozytorium;
- `docs/ui-concepts/kimi-k3-ui-refactor-desktop-v1.png`
- `docs/ui-concepts/kimi-k3-ui-refactor-mobile-v1.png`

Trzy pierwsze makiety pokazują pożądany poziom charakteru, hierarchii i czytelności, ale nie muszą być literalnie kopiowane.

Dwa pliki `kimi-k3-ui-refactor-*` są wyłącznie materiałem prowokującym dyskusję. **Nie traktuj ich jako zaakceptowanego projektu.** Oceń je krytycznie: wskaż trafne pomysły, słabe miejsca, nieuzasadnione założenia, problemy z gęstością, dostępnością oraz elementy niespójne z rzeczywistymi danymi gry. Możesz odrzucić ich układ i zaproponować lepszy.

## Research zewnętrzny

Przeprowadź aktualny research UI/UX dla webowych i mobilnych gier w 2025–2026. Korzystaj przede wszystkim z wiarygodnych źródeł: dokumentacji platform webowych, wytycznych dostępności gier, materiałów konferencyjnych, analiz uznanych narzędzi projektowych oraz dobrze udokumentowanych przykładów produkcyjnych.

Zbadaj co najmniej:

- współczesne wzorce lobby i race setup;
- wybór pojazdu lub postaci przy małej i średniej bibliotece elementów;
- game UI w mobile landscape i portrait;
- adaptacyjną gęstość zamiast zwykłego skalowania desktopu;
- hierarchię CTA w grach typu quick session;
- progresję, cele toru, medale i prezentację ukończenia wyzwań;
- czytelność HUD i menu na tle renderowanej sceny;
- nawigację myszą, klawiaturą, dotykiem i potencjalnie gamepadem;
- accessibility, target sizes, focus, reduced motion i użycie koloru;
- sposoby prezentacji funkcji „Coming Soon” bez mylenia gracza;
- trendy wizualne 2026, które mogą pasować do low-poly gry wyścigowej.

Nie kopiuj trendów bezkrytycznie. Dla każdego istotnego trendu określ:

- na czym polega;
- jakie zachowanie lub problem gracza rozwiązuje;
- czy pasuje do tej konkretnej gry;
- ryzyko użycia;
- decyzję: zastosować, przetworzyć albo odrzucić.

Podaj bezpośrednie linki do źródeł i oddziel wnioski ze źródeł od własnych rekomendacji.

## Pytania, na które audyt ma odpowiedzieć

1. Jaki jest faktyczny visual DNA gry wynikający z jej świata 3D, pojazdów, torów, typografii, kolorów i tempa rozgrywki?
2. Które części obecnego UI są wartościowe i powinny zostać zachowane?
3. Gdzie obecna hierarchia informacji i działań spowalnia gracza?
4. Czy główny problem wynika z layoutu, skali, gęstości, nawigacji, stylu, czy ich kombinacji?
5. Jakie informacje naprawdę powinny być stale obecne w headerze na każdym ekranie?
6. Jak pokazać aktualny model pojazdu bez przeciążenia headera?
7. Jak przedstawić przyszły globalny leaderboard, aby był widoczny, ale nie wyglądał na działającą funkcję?
8. Jaki wzorzec wyboru pojazdu najlepiej pasuje do faktycznej liczby i typów pojazdów w `PlayerVehicles.js`?
9. Jak menu może zmieścić się bez scrolla na 812×375 bez tworzenia mikroskopijnego, skompresowanego desktopu?
10. Jak rozwiązanie powinno reagować na portrait, małą wysokość, safe areas i różne metody wejścia?
11. Czy Setup, Track Select, Pause, Settings, Results i HUD powinny korzystać z jednego shellu lub zestawu wspólnych komponentów? Jeśli tak, gdzie przebiega sensowna granica?
12. Jak wdrożyć refaktor etapami bez zmiany gameplayu i bez utraty obecnych testów oraz flow?
13. Gdzie gracz powinien widzieć zdobyte i następne medale Solo oraz Race: na karcie toru, w szczegółach toru, Lobby, HUD, Results czy w osobnym widoku progresji?
14. Jak jednoznacznie odróżnić cel czasowy Solo od celu „wygraj na tym poziomie trudności” w Race, zachowując jedną rodzinę wizualną medali?
15. Jak powinien wyglądać model danych Race medals per tor i per difficulty, skoro obecny zapis przechowuje tylko najlepszą pozycję per tor?
16. Czy zwycięstwo na wyższej trudności przyznaje wyłącznie odpowiadający medal, czy również niższe medale? Wymaganie mówi, że każdy poziom jest osobnym wyzwaniem; jeśli rekomendujesz zachowanie kumulacyjne, oznacz to jako decyzję wymagającą akceptacji.
17. Jakie warunki kwalifikują zwycięstwo Race do medalu: liczba przeciwników, liczba okrążeń, sprint/circuit, restart i custom tracks? Nie wymyślaj reguł po cichu — przedstaw warianty i wskaż decyzje produktowe.

## Eksploracja rozwiązań

Przed wybraniem kierunku przygotuj **dokładnie 3 rzeczywiście różne koncepcje UI/UX: Variant A, Variant B i Variant C**. Nie mogą to być tylko warianty kolorystyczne ani ten sam layout z innym detalem stylistycznym. Każdy wariant ma stanowić wiarygodny, możliwy do wdrożenia kierunek produktu.

Dla każdej koncepcji opisz:

- główną ideę i charakter wizualny;
- architekturę informacji;
- zachowanie desktop i mobile;
- sposób wyboru toru i pojazdu;
- rolę headera;
- zalety dla gracza;
- koszty i ryzyka implementacyjne;
- zgodność z charakterem gry;
- dostępność i skalowalność.

Porównaj je w jednej macierzy decyzyjnej. Kryteria i ich wagi wyprowadź z produktu, zamiast dopasowywać je do z góry wybranego zwycięzcy.

Następnie wskaż rekomendowany kierunek lub uzasadnioną hybrydę. Wyraźnie nazwij elementy:

- potwierdzone przez kod lub dane;
- wynikające z badań;
- będące Twoją rekomendacją projektową;
- wymagające decyzji właściciela produktu.

Nie odrzucaj dwóch wariantów zbyt wcześnie. Wszystkie trzy muszą być rozwinięte na tyle, aby można je było uczciwie zwizualizować i porównać.

## Pakiet handoff do ImageGen

Po opisaniu trzech wariantów przygotuj sekcję `ImageGen handoff package`. Codex użyje później narzędzia ImageGen do stworzenia wizualizacji na podstawie Twoich briefów, a następnie przekaże Ci wygenerowane obrazy do dalszej, niezależnej oceny.

Dla każdego wariantu przygotuj dwa oddzielne briefy:

1. canonical desktop Lobby / Race Setup — 1672×943;
2. canonical mobile landscape Lobby / Race Setup — 812×375, cały główny ekran bez page scroll.

Łącznie przygotuj **6 samodzielnych briefów generacyjnych**. Każdy brief musi używać poniższej struktury:

- `Use case: ui-mockup`
- `Variant ID and hypothesis`
- `Asset type and viewport`
- `Reference images and role of each reference`
- `Primary request`
- `Player goal represented by the screen`
- `Information hierarchy`
- `Required UI regions and states`
- `Composition and responsive behavior`
- `Visual language`
- `Typography`
- `Color and material direction`
- `Vehicle-selection interaction represented in the static frame`
- `Medal progression represented in the static frame`
- `Header treatment for vehicle model and GLOBAL RANK placeholder`
- `Exact visible text — keep it short and quote verbatim`
- `Constraints and invariants`
- `Avoid`
- `Questions or intentional ambiguities`

Briefy mają przekazywać hipotezę projektową, a nie wymuszać dekoracyjne szczegóły bez uzasadnienia. Wskaż, które elementy muszą być zgodne między wszystkimi wariantami, a które celowo różnią się w eksperymencie.

Nie wymagaj od ImageGen tworzenia prawdziwego działającego interfejsu ani wiarygodnych danych, których gra nie posiada. Ogranicz ilość tekstu w wizualizacji. Zabroń fikcyjnych rankingów, czasów, statystyk osiągów, cen i unlocków. GLOBAL RANK ma pozostać placeholderem, a medale mają pokazywać logiczny stan przykładowy wyraźnie opisany w briefie.

Na tym etapie nie generuj obrazów samodzielnie i nie oceniaj obrazów, których jeszcze nie otrzymałeś.

## Druga runda po otrzymaniu wizualizacji

Gdy w kolejnym kroku Codex przekaże Ci sześć wizualizacji ImageGen, wykonaj osobną rundę oceny. Nie przechodź wtedy jeszcze do implementacji.

Dla każdej wizualizacji:

- sprawdź zgodność z briefem i założeniem wariantu;
- oddziel artefakty generatora obrazu, takie jak błędny tekst lub drobna geometria, od rzeczywistych wad projektu;
- oceń hierarchię, czytelność, spójność z grą, wygodę wyboru pojazdu, widoczność progresji medali, header oraz mobile no-scroll;
- wskaż elementy warte zachowania, poprawienia lub odrzucenia;
- zaktualizuj macierz decyzyjną na podstawie tego, co stało się widoczne dopiero po wizualizacji;
- zaproponuj: wybór jednego wariantu, kontrolowaną hybrydę albo jedną celowaną iterację wizualną.

Nie wybieraj wariantu wyłącznie dlatego, że ImageGen wygenerował go bardziej efektownie. Oceniaj rozwiązanie produktu, a nie jakość renderu.

## Ograniczenia architektoniczne

Plan nie może zakładać zmian:

- fizyki, AI, deterministycznej symulacji, kamery, sterowania i layoutu tras;
- `js/Physics.js`, `js/Vehicle.js`, `js/Controls.js`, `js/Camera.js`, `js/Track.js`;
- ID torów i pojazdów;
- formatu `maps/index.json`;
- istniejących query parameters i kluczy preferencji;
- zależności bez osobnego uzasadnienia;
- debug globals;
- gameplayowych parametrów pojazdów.

Nie projektuj fikcyjnych statystyk Speed / Handling / Acceleration, cen, rarity, unlocków ani rankingów, jeśli nie istnieje ich autorytatywny kontrakt.

Nie zmieniaj znaczenia istniejących kluczy preferencji i rekordów. Jeżeli Race medals wymagają nowego zapisu per `trackId + difficulty`, zaplanuj osobny, wersjonowalny kontrakt storage, migrację/fallback oraz testy. Nie próbuj wyprowadzać medali Race wyłącznie z obecnego `bestRacePosition`, ponieważ nie zawiera on poziomu trudności.

W planie uwzględnij aktualny kontrakt Solo:

- kolejność `bronze → silver → gold → author`;
- medal wynika z najlepszego czasu i progów toru, bez osobnego zapisu medalu;
- progi mają semantykę strict less-than;
- obecnie progi istnieją tylko dla toru `default`, więc pozostałe aktualne tory wymagają decyzji o konfiguracji i kalibracji;
- zdobycie wyższego progu może uruchomić kolejkę nowo odblokowanych słabszych medali;
- custom tracks bez skonfigurowanych progów nie mogą otrzymywać fikcyjnych celów.

Plan ma objąć pełny cykl progresji medali: cel przed startem, status na ekranie toru/setupu, informację podczas próby tylko jeśli nie przeszkadza w jeździe, moment zdobycia, Results oraz trwały stan po powrocie do Lobby. Dokładne rozmieszczenie i priorytet masz zbadać i zaproponować, a nie przyjąć z góry.

`GameApp` pozostaje właścicielem stanu i integracji z gameplayem. UI ma pozostać warstwą prezentacji, nawigacji i wywoływania istniejących callbacków.

Teksty interfejsu pozostają po angielsku i powinny być gotowe do przyszłego i18n.

## Oczekiwany rezultat

Przygotuj jeden dokument planistyczny w Markdown zawierający:

1. **Executive verdict** — najważniejsze problemy i rekomendowany kierunek.
2. **Current-state audit** — dowody ze screenshotów, kodu i testów, z odwołaniami do plików i linii.
3. **Player journeys** — obecne i docelowe flow dla Race, Quick Race, Solo, Track Select, wyboru pojazdu, Pause/Results → Setup.
4. **Research 2025–2026** — źródła, wnioski, użyteczne i odrzucone trendy.
5. **Visual DNA** — opis charakteru wynikający z gry, nie z generycznego trend reportu.
6. **Krytykę wszystkich materiałów referencyjnych**, w tym obu konceptów ImageGen.
7. **Dokładnie 3 alternatywne kierunki: Variant A/B/C** oraz macierz decyzyjną.
8. **Rekomendowaną architekturę informacji** i priorytety informacji.
9. **Screen-by-screen plan** dla Lobby, Track Select, Garage/vehicle selection, HUD, Pause, Settings i Results, z uwzględnieniem progresji medali Solo i Race.
10. **Responsive strategy** dla 1672×943, 1280×720, 812×375, 390×844 oraz 375×812.
11. **Accessibility and input strategy** dla myszy, klawiatury, dotyku i przyszłego gamepada.
12. **Design-system plan**: typografia, kolory, powierzchnie, ikony, spacing, motion i stany — bez implementowania CSS.
13. **Architecture impact map** — istniejące komponenty do zachowania, rozszerzenia, wydzielenia lub przebudowy.
14. **Fazowany backlog wdrożeniowy** z zależnościami, plikami, ryzykiem, kryteriami akceptacji i testami dla każdego etapu. Oddziel restyle UI od nowego kontraktu Race medals i jego persystencji.
15. **Visual QA plan** z deterministycznymi stanami, viewportami, geometrią i golden screenshots.
16. **Ryzyka, pytania otwarte i decyzje wymagające akceptacji użytkownika**.
17. **ImageGen handoff package** zawierający 6 kompletnych briefów: desktop i mobile landscape dla każdego z trzech wariantów.

Każdy element backlogu ma być wystarczająco konkretny, aby inny agent mógł go później wdrożyć, ale dokument nie może zawierać dużych gotowych fragmentów kodu ani udawać, że decyzje projektowe zostały już zaakceptowane.

## Warunek zakończenia

W pierwszej rundzie zakończ po dostarczeniu planu i pakietu briefów ImageGen. Nie przechodź automatycznie do implementacji. Codex wygeneruje na ich podstawie wizualizacje i przekaże je w kolejnym kroku do Twojej oceny.

Po drugiej rundzie, obejmującej ocenę przekazanych wizualizacji, nadal nie przechodź do implementacji. W ostatniej sekcji poproś właściciela produktu o zatwierdzenie:

- rekomendowanego kierunku wizualnego;
- architektury mobilnego menu;
- wzorca wyboru pojazdu;
- zakresu placeholdera globalnego leaderboardu;
- modelu progresji i kwalifikacji medali Race;
- sposobu prezentacji medali Solo i Race na poszczególnych ekranach;
- wybranego wariantu lub zakresu zaakceptowanej hybrydy po ocenie wizualizacji;
- kolejności faz wdrożenia.
