# Trading book

Osobisty dziennik zagrań tradingowych. Działa lokalnie na Twoim komputerze i otwierasz go w przeglądarce.

## Co potrafi (MVP)

- **Instrumenty**: dodawane wcześniej, z wielkością pipsa (np. 0,0001 dla EURUSD, 0,01 dla par z JPY, 1 dla indeksów).
- **Tagi w grupach** (np. Setup, Błąd, Emocje), z kolorami. Tagi i instrumenty można archiwizować: znikają z nowych zagrań, ale zostają na starych.
- **Zagrania**: instrument, kierunek, data i godzina otwarcia i zamknięcia, cena otwarcia i zamknięcia, wielkość pozycji, zysk/strata (wpisywany ręcznie), ocena 1–5, opis, tagi.
- **Pipsy** liczone automatycznie z cen i wielkości pipsa instrumentu.
- **Screenshoty**: przeciągnij pliki, wklej ze schowka (Ctrl+V) albo wybierz z dysku. Podgląd na pełnym ekranie (strzałki przełączają, Esc zamyka).
- **Lista z filtrami**: tagi (wszystkie wybrane albo dowolny z nich), instrument, kierunek, wynik, ocena, zakres dat. Pod filtrami podsumowanie: liczba zagrań, wynik, pipsy, skuteczność, średnia ocena. Filtr jest w adresie strony, więc widok można dodać do zakładek.

## Uruchomienie (Windows, macOS, Linux)

Wymagany Node.js 22 lub nowszy.

```bash
npm install
npm run dev
```

Potem otwórz http://localhost:3000.

Do codziennego używania szybsza jest wersja produkcyjna:

```bash
npm run build
npm start
```

## Dane i kopia zapasowa

Baza (SQLite) i screenshoty są w folderze `data/` w katalogu projektu. Folder jest w `.gitignore`, więc Twoje zagrania nie trafiają do repozytorium. Kopia zapasowa to skopiowanie folderu `data/`, najlepiej przy wyłączonej aplikacji.

Inny folder na dane możesz ustawić zmienną `DATA_DIR`, np. `DATA_DIR=D:\trading-data npm start` (w PowerShell: `$env:DATA_DIR="D:\trading-data"; npm start`).

## Dla programisty

- Next.js 16 (App Router, Server Actions, Cache Components), React 19, TypeScript, Tailwind CSS 4.
- SQLite przez `better-sqlite3` i Drizzle ORM. Schemat: `src/db/schema.ts`.
- Migracje są w `drizzle/` i wykonują się same przy starcie aplikacji. Po zmianie schematu: `npm run db:generate`.
- Testy: `npm test` (Vitest).

## Plany

1. Statystyki per tag, instrument, dzień tygodnia i godzina; krzywa kapitału.
2. Import historii z XTB z pliku .xlsx eksportowanego z xStation (XTB nie udostępnia już API). Pola `source` i `broker_position_id` w tabeli `trades` są na to przygotowane.
3. Kolejni brokerzy (CMC, IBKR), ewentualnie hosting z logowaniem.
