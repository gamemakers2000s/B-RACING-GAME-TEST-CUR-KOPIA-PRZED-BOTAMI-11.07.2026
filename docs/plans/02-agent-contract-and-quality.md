# PLAN 02 — Kontrakt agentów i narzędzia jakości

## Wykonawca

Cursor Agent.

## Cel

Utworzyć jeden spójny kontrakt pracy dla Cursor i Codex oraz dodać statyczne sprawdzanie kodu, testy jednostkowe i podstawową dokumentację projektu.

Po tym planie każdy agent ma wiedzieć:

- które pliki przeczytać,
- jak uruchomić projekt,
- jakie testy wykonać,
- czego nie zmieniać bez osobnego zadania,
- kiedy zadanie można uznać za ukończone.

## Warunki wejściowe

Plan 1 został wykonany i zaakceptowany.

Muszą działać:

    npm ci
    npm run build
    npm run preview

Working tree musi być czysty.

## Gałąź

    chore/02-agent-contract-and-quality

## Zakres dozwolony

- `AGENTS.md`,
- reguły Cursor,
- TypeScript używany jako checker JavaScriptu,
- ESLint,
- Vitest,
- instalacja Playwright bez pełnego zestawu testów gry,
- dokumentacja,
- skrypty walidacyjne.

## Zakres zabroniony

Nie wolno:

- refaktoryzować pętli gry,
- zmieniać gameplayu,
- zmieniać fizyki,
- zmieniać sterowania,
- tworzyć debug API,
- integrować SDK portali,
- migrować plików gry do TypeScript.

## Etap 1 — instalacja narzędzi

Wykonaj:

    npm install --save-dev --save-exact \
      typescript \
      eslint \
      @eslint/js \
      globals \
      vitest \
      @vitest/coverage-v8 \
      @playwright/test \
      @types/node

Następnie:

    npx playwright install chromium

Zapisz dokładne wersje w `.logs/tool-versions.txt`.

## Etap 2 — statyczna kontrola JavaScriptu

Utwórz `tsconfig.json`.

Wymagania:

- `allowJs: true`,
- `checkJs: true`,
- `noEmit: true`,
- `moduleResolution: "Bundler"`,
- biblioteki DOM i WebWorker,
- `include`: `js/**/*.js`, `public/js/**/*.js`, skrypty, testy, konfiguracja,
- wykluczenie: `dist`, `node_modules`, `playwright-report`, `test-results`,
- `types`: `[ "node" ]` dla typów Node w testach i skryptach,
- na początku dopuszczalne jest `strict: false`.

Nie wolno wyłączać typecheck dla całych plików.

Dodaj skrypt:

    "typecheck": "tsc --noEmit"

## Etap 3 — ESLint

Utwórz `eslint.config.js`.

Konfiguracja ma:

- sprawdzać pliki JavaScript i MJS,
- obsługiwać środowisko przeglądarkowe,
- obsługiwać Node w skryptach,
- lintować `js/EngineWorklet.js` i `public/js/EngineWorklet.js` (AudioWorklet globals),
- nie lintować binarnych assetów `public/models`, `public/audio`, `public/sprites`,
- ignorować wygenerowane katalogi,
- wykrywać niezdefiniowane i nieużywane zmienne,
- nie wykonywać masowego formatowania upstreamowego kodu.

Dodaj skrypt:

    "lint": "eslint ."

Napraw błędy wpływające na poprawność. Nie wykonuj osobnego refaktoru stylistycznego.

## Etap 4 — Vitest

Utwórz `tests/unit/repository-baseline.test.js` oraz testy regresyjne `tests/unit/check-no-cdn.test.js`.

Test baseline potwierdza co najmniej:

- istnienie `index.html`, `editor.html`,
- wymagane katalogi w `public/`,
- dokładne wersje `three` i `crashcat`,
- brak import mapy CDN w HTML.

Testy anty-CDN używają katalogu tymczasowego (nie modyfikują produkcji).

Dodaj skrypty:

    "test:unit": "vitest run"
    "test:unit:watch": "vitest"

Test nie może wykonywać requestów sieciowych.

## Etap 5 — pliki sterujące agentami

Utwórz root `AGENTS.md` (kanoniczny, krótki) z:

- opisem stacku,
- podstawowymi komendami,
- kolejnością czytania dokumentów,
- obowiązkiem testów i weryfikacji w przeglądarce,
- zakazem SDK w gameplay,
- zakazem aktualizacji zależności przy niezwiązanych zadaniach,
- definicją ukończenia zadania.

Kolejność czytania:

1. `AGENTS.md`
2. `PLAN.md`
3. aktywny plik w `docs/plans/`
4. `docs/ARCHITECTURE.md`
5. `docs/TESTING.md`
6. ostatnie wpisy w `.logs/`

Utwórz `.cursor/rules/00-repository.mdc` — zawsze aktywna, wskazuje `AGENTS.md`, jeden plan naraz, diff przed commitem, brak pomijania failing tests.

## Etap 6 — dokumentacja

Utwórz:

- `PLAN.md`, `TASKS.md`
- `docs/ARCHITECTURE.md`, `docs/TESTING.md`, `docs/UPSTREAM-CONVENTIONS.md`
- `.logs/README.md`, `.logs/architecture-decisions.md`

`docs/UPSTREAM-CONVENTIONS.md` zachowuje informacje z `CLAUDE.md`. Nie usuwaj `CLAUDE.md`.

## Etap 7 — skrypty projektu

Dodaj:

    "check": "npm run typecheck && npm run lint && npm run test:unit"
    "validate:base": "npm run check && npm run check:no-cdn && npm run build"
    "check:no-cdn": "node scripts/check-no-cdn.mjs"

`scripts/check-no-cdn.mjs` skanuje rekurencyjnie:

- `index.html`, `editor.html`, `vite.config.js`
- `js/**/*.js`, `scripts/**/*.mjs`, `public/js/**/*.js`

Odrzuca zdalne importy/zasoby produkcyjne (static/dynamic import, Worker, addModule, script src, modulepreload, import mapy z http(s)). Blokuje bezwarunkowo `cdn.jsdelivr.net` i `esm.sh`. Zwykłe `<a href>` dokumentacyjne są dozwolone.

Utrzymuj synchronizację:

    cp js/EngineWorklet.js public/js/EngineWorklet.js

## Kryteria odbioru

Muszą przechodzić:

    npm ci
    npm run typecheck
    npm run lint
    npm run test:unit
    npm run check:no-cdn
    npm run build
    npm run validate:base

Dodatkowo:

- Cursor stosuje regułę projektu,
- `AGENTS.md` bez sprzecznych poleceń,
- dokumentacja wskazuje prawidłowe komendy,
- żaden test nie jest skipped,
- brak `@ts-ignore` bez komentarza,
- brak wyłączonego ESLint dla całych katalogów gry.

## Raport

Utwórz `.logs/02-agent-contract-and-quality.md` z wersjami narzędzi, skryptami, dokumentacją, wynikami testów, poluzowanymi regułami i zadaniami przed zaostrzeniem typecheck.

## Commit końcowy

    git commit -m "chore: add agent contract and quality checks"

Jeden commit nad `chore/01-baseline-and-build`.

## Procedura awaryjna (typecheck)

1. Sklasyfikuj błędy.
2. Popraw oczywiste typy/JSDoc.
3. Nie zmieniaj zachowania gry.
4. Stosuj lokalne adnotacje.
5. Opisz resztę w `TASKS.md`.
6. Nie wyłączaj `checkJs`.

Nie przechodź do planu 3, dopóki `npm run validate:base` nie przechodzi.
