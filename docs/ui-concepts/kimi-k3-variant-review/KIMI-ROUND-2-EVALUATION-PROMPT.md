# Kimi K3 — round 2 visual evaluation prompt

Kontynuuj poprzedni audyt i plan refaktoryzacji UI/UX B RACING. Codex wygenerował sześć wizualizacji ImageGen na podstawie przygotowanego przez Ciebie `ImageGen handoff package`.

Na tym etapie nadal **nie implementuj zmian**. Wykonaj niezależną ocenę porównawczą i zaktualizuj rekomendację projektową.

## Materiały

Oryginalny pakiet briefów:

- `docs/ui-concepts/kimi-k3-variant-review/imagegen-handoff-package.txt`

Variant A — Pit Wall:

- `docs/ui-concepts/kimi-k3-variant-review/variant-a-pit-wall-desktop-v1.png`
- `docs/ui-concepts/kimi-k3-variant-review/variant-a-pit-wall-mobile-landscape-v1.png`

Variant B — Trackside Poster:

- `docs/ui-concepts/kimi-k3-variant-review/variant-b-trackside-poster-desktop-v1.png`
- `docs/ui-concepts/kimi-k3-variant-review/variant-b-trackside-poster-mobile-landscape-v1.png`

Variant C — Tab Shell:

- `docs/ui-concepts/kimi-k3-variant-review/variant-c-tab-shell-desktop-v1.png`
- `docs/ui-concepts/kimi-k3-variant-review/variant-c-tab-shell-mobile-landscape-v1.png`

## Zasady oceny

1. Najpierw obejrzyj wszystkie sześć obrazów. Nie wybieraj zwycięzcy po pierwszym atrakcyjnym renderze.
2. Porównaj każdy obraz z odpowiadającym mu briefem.
3. Oddziel artefakty generatora obrazu od wad koncepcji. Literówki, niedokładny tekst, nietrafiona ikona lub drobna niespójność pojazdu nie dyskwalifikują architektury informacji. Błędna hierarchia, nadmierna gęstość, niewykonalny layout lub nieczytelny stan medali są problemem projektowym.
4. Nie premiuj wariantu za większą liczbę efektów, ilustracji albo wizualny „wow factor”.
5. Zachowaj twarde wymagania:
   - model pojazdu i uczciwy placeholder GLOBAL RANK w headerze;
   - wygodniejszy wybór pojazdu;
   - mobile 812×375 bez page scroll;
   - czytelna progresja medali Solo i Race;
   - brak fikcyjnych rankingów, statystyk osiągów, cen, rarity i unlocków;
   - spójność z low-poly światem B RACING;
   - brak zmian kontraktu gameplayu bez osobnego planu.

## Oczekiwany raport

### 1. Fidelity review

Dla A1, A2, B1, B2, C1 i C2 podaj:

- zgodność z briefem;
- artefakty ImageGen do zignorowania;
- rzeczywiste mocne strony;
- rzeczywiste problemy UX/UI;
- elementy warte zachowania;
- elementy wymagające zmiany.

### 2. Pair consistency

Dla każdej pary desktop/mobile oceń, czy reprezentuje jeden system, czy dwa przypadkowo podobne ekrany. Wskaż, które komponenty i priorytety mogą być wspólne, a które wymagają responsywnego reflow.

### 3. Updated decision matrix

Zaktualizuj wcześniej przygotowaną macierz decyzyjną na podstawie wizualizacji. Co najmniej oceń:

- szybkość przejścia do startu;
- czytelność ustawień;
- odkrywalność wyboru pojazdu;
- czytelność celów i stanu medali;
- skuteczność headera;
- mobile no-scroll;
- charakter i spójność z grą;
- dostępność;
- wykonalność w istniejącej architekturze;
- skalowalność do Track Select, Pause, Settings, Results i HUD.

Zachowaj wcześniej uzasadnione wagi albo jawnie wyjaśnij ich zmianę.

### 4. Recommendation

Wybierz:

- jeden wariant,
- kontrolowaną hybrydę,
- albo jedną dodatkową, celowaną iterację wizualną.

Jeżeli rekomendujesz hybrydę, nie używaj ogólnego „weźmy najlepsze elementy”. Podaj dokładnie:

- bazową architekturę informacji;
- elementy przejmowane z pozostałych wariantów;
- elementy odrzucane;
- sposób działania desktop;
- sposób działania mobile landscape i portrait;
- sposób prezentacji Garage, Track Select i medali;
- wpływ na fazy planu wdrożeniowego.

### 5. Product decisions

Na końcu przygotuj krótką listę decyzji wymagających akceptacji właściciela produktu. Nie rozpoczynaj implementacji.
