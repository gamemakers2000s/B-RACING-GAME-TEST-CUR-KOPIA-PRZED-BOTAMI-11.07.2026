# PLAN 01 - Baseline i powtarzalny build

## Wykonawca

Cursor Agent.

## Cel

Przenieść upstreamowy Starter Kit Racing do kontrolowanego środowiska npm i Vite bez zmiany fizyki, sterowania, grafiki, dźwięku ani zasad gry.

Po wykonaniu planu projekt ma:

- działać bez CDN,
- mieć przypięte zależności,
- uruchamiać się przez npm,
- budować grę i edytor trasy,
- działać z produkcyjnego katalogu `dist`,
- mieć zapisany punkt odniesienia do wykrywania regresji.

## Warunki wejściowe

- repozytorium jest własnym forkiem `mrdoob/Starter-Kit-Racing`,
- working tree jest czysty,
- aktywna gałąź bazuje bezpośrednio na aktualnie wybranym commicie upstreamu,
- Node.js i npm są dostępne,
- Cursor może wykonywać komendy terminalowe i otwierać lokalną stronę.

## Gałąź

    chore/01-baseline-and-build

## Zakres dozwolony

- konfiguracja Git,
- npm i Vite,
- lokalne zależności,
- ścieżki assetów,
- konfiguracja buildu,
- dokumentacja baseline,
- minimalne poprawki wymagane do działania buildu.

## Zakres zabroniony

Nie wolno:

- zmieniać `Vehicle.js`,
- zmieniać parametrów fizyki,
- zmieniać `Controls.js`,
- modyfikować układu trasy,
- zmieniać kamery,
- przebudowywać `main.js`,
- migrować projektu do TypeScript,
- aktualizować Three.js lub crashcat względem upstreamu,
- zmieniać wyglądu gry.

## Etap 1 - zabezpieczenie upstreamu

Wykonaj:

    git status --short
    git rev-parse HEAD
    git remote -v
    git log -1 --oneline

Zapisz commit bazowy w:

    .logs/baseline/upstream-commit.txt

Utwórz tag:

    git tag upstream-baseline

Jeżeli tag istnieje, nie nadpisuj go. Zgłoś konflikt i zapisz istniejący tag w logu.

Zapisz drzewo plików:

    git ls-files > .logs/baseline/files.txt

Zapisz rozmiary katalogów i assetów w:

    .logs/baseline/asset-sizes.txt

## Etap 2 - uruchomienie wersji niezmodyfikowanej

Uruchom tymczasowy serwer:

    npx --yes http-server@14.1.1 . -p 4173 -c-1

Otwórz przez przeglądarkę Cursor:

    http://127.0.0.1:4173/
    http://127.0.0.1:4173/editor.html

Sprawdź ręcznie:

- wyrenderowanie sceny,
- start pojazdu,
- przyspieszanie,
- skręt w lewo i prawo,
- kolizję,
- reset pojazdu,
- kamerę,
- dźwięk po pierwszej interakcji,
- otwarcie edytora,
- otwarcie gry z mapą wygenerowaną przez edytor.

Zapisz:

    .logs/baseline/game-start.png
    .logs/baseline/game-driving.png
    .logs/baseline/editor.png
    .logs/baseline/manual-check.md
    .logs/baseline/console.txt
    .logs/baseline/network.txt

`manual-check.md` ma zawierać wyłącznie obserwowalne wyniki, nie przypuszczenia.

## Etap 3 - przypięcie środowiska

Zapisz pełną wersję Node:

    node --version

Usuń prefiks `v` i zapisz wynik do:

    .node-version

Utwórz `package.json`:

    npm init -y

Zainstaluj dokładne wersje zależności produkcyjnych używane przez upstream:

    npm install --save-exact three@0.185.1 crashcat@0.0.3

Zainstaluj Vite jako dokładnie przypiętą zależność:

    npm install --save-dev --save-exact vite

Nie edytuj ręcznie numerów wersji wygenerowanych w `package-lock.json`.

Od tego momentu wszystkie instalacje w czystym repozytorium mają używać:

    npm ci

## Etap 4 - konfiguracja Vite

Utwórz `vite.config.js`.

Wymagania:

- `base` ustawione na `./`,
- host `127.0.0.1`,
- port `4173`,
- `strictPort: true`,
- wielostronicowy build dla:
  - `index.html`,
  - `editor.html`,
- bez produkcyjnych source map,
- katalog wyjściowy `dist`.

Dodaj skrypty:

    "dev": "vite --host 127.0.0.1 --port 4173 --strictPort"
    "build": "vite build"
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort"

## Etap 5 - lokalne assety

Przenieś:

    audio/   -> public/audio/
    models/  -> public/models/
    sprites/ -> public/sprites/

Zachowaj dotychczasowe publiczne adresy:

    audio/...
    models/...
    sprites/...

Usuń import mapy z:

    index.html
    editor.html

Pozostaw importy modułowe używające nazw pakietów:

    three
    three/addons/...
    crashcat

Vite ma rozwiązywać te importy z `node_modules`.

Sprawdź osobno:

- wszystkie modele GLB,
- tekstury,
- pliki OGG,
- `EngineWorklet.js`,
- assety edytora,
- parametr `map` w query string.

## Etap 6 - build deweloperski i produkcyjny

Wykonaj:

    npm ci
    npm run dev

Sprawdź grę i edytor w przeglądarze.

Następnie:

    npm run build
    npm run preview

Ponownie sprawdź:

    http://127.0.0.1:4173/
    http://127.0.0.1:4173/editor.html

Sprawdź w Network:

- brak requestów do jsDelivr,
- brak requestów do esm.sh,
- brak nieoczekiwanych requestów zewnętrznych,
- brak odpowiedzi 404,
- poprawne typy MIME,
- poprawne ładowanie AudioWorklet.

## Kryteria odbioru

Wszystkie warunki muszą być spełnione:

- `npm ci` kończy się kodem 0,
- `npm run build` kończy się kodem 0,
- istnieje `dist/index.html`,
- istnieje `dist/editor.html`,
- gra działa z `npm run dev`,
- gra działa z `npm run preview`,
- edytor działa w obu trybach,
- trasa z edytora otwiera się w grze,
- brak requestów do CDN,
- brak nowych błędów konsoli,
- pojazd zachowuje się tak samo jak w baseline,
- dźwięk działa po interakcji,
- working tree zawiera wyłącznie zamierzone zmiany.

## Raport

Utwórz:

    .logs/01-baseline-and-build.md

Raport ma zawierać:

- bazowy commit upstreamu,
- wersję Node,
- wszystkie zainstalowane wersje,
- zmienione pliki,
- wykonane komendy,
- wyniki ręcznego testu,
- wykryte błędy,
- sposób ich naprawienia,
- znane ograniczenia.

## Commit końcowy

    git add .
    git commit -m "build: establish reproducible Vite baseline"

Nie wykonuj merge, jeżeli którekolwiek kryterium odbioru nie jest spełnione.

## Procedura awaryjna

Jeżeli migracja do Vite zepsuje grę:

1. nie modyfikuj fizyki ani gameplayu,
2. porównaj requesty z baseline,
3. sprawdź ścieżki assetów,
4. sprawdź importy `three/addons`,
5. sprawdź URL AudioWorklet,
6. cofnij wyłącznie problematyczny fragment,
7. ponów build i test.

Nie przechodź do planu 2, dopóki plan 1 nie przejdzie w całości.
