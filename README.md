# EL-VISION

Aplikacja dla projektanta instalacji elektrycznych (BIURO), który jest też inspektorem nadzoru na budowach (INSPEKTOR).
Działa w przeglądarce na iPhonie, iPadzie i Macu (PWA – „Dodaj do ekranu początkowego”), dane synchronizują się przez serwer.

> Status: **POC** – priorytetem są funkcje, nie bezpieczeństwo.

## Funkcje

- **Ekran główny**: kafelki BIURO · INSPEKTOR · KALENDARZ · LISTY TO DO, „Dzisiaj”, „Zbliżające się terminy (7 dni)”, faktury do wystawienia / zaległe, „Czekam na…”.
- **Biuro i budowy** (każda z własnym kolorem używanym w całej aplikacji):
  - wiele list to do, terminy z oznaczeniami: *Za 2 dni / Jutro / Dzisiaj* (pomarańczowe), *Po terminie — X dni* (czerwone), *Bez terminu*,
  - kalendarz (kliknięcie dnia → spotkanie / wizyta / zadanie z tą datą), notatki, „Czekam na…”, checklisty z szablonów, kontakty (kliknięcie numeru dzwoni).
- **Budowa** dodatkowo: Wizyty i notatki, Na następną wizytę, Faktury, Dokumenty (linki z rewizjami), Dane budowy (adres + „Prowadź”, dojazd, dane do faktury, folder w chmurze).
  - Statusy: Przyszła / W trakcie / Zakończona; „Zakończ i archiwizuj”, „Wznów budowę”, „Usuń do kosza”, przywracanie, usuwanie na zawsze.
- **Wizyty**: „Wizyta teraz”, notatka z autozapisem (dyktowanie mikrofonem klawiatury iOS lub przyciskiem „Dyktuj”), zdjęcia (miniatury i podgląd generowane na serwerze, oryginał zachowany), **oznaczanie zdjęć** strzałką/kółkiem/pisakiem/tekstem (zapis kopii), checklisty wizyty, przygotowanie do wizyty, **raport PDF** (druk / „zapisz jako PDF”).
- **Usterki**: status *Do poprawy → Do sprawdzenia → Zamknięta*, termin, osoba odpowiedzialna, lokalizacja (budynek / piętro / lokal / miejsce – zapamiętywane podpowiedzi), zdjęcia *przed* i *po*, **historia** (z powiązaniem do wizyty), „Dodaj do to do”.
- **Faktury** (za nadzór): planowane → wystawione → opłacone, netto/VAT/brutto, plik PDF/zdjęcie, zaległości, sumy, **co miesiąc** (po wystawieniu planuje się kolejna).
- **Kalendarz zbiorczy** z filtrami (biuro / budowy, terminy zadań), widok miesiąca i listy, nazwa budowy przy wpisach.
- **Kalendarz Google**: subskrypcja ICS (Ustawienia → Kalendarz Google) + przycisk „Google Calendar” przy spotkaniu/wizycie.
- **Szybkie dodawanie „+”** z każdego ekranu (przypisuje bieżącą budowę), **wyszukiwanie we wszystkim** (także archiwum), edycja (ołówek) wszystkiego, co wpisane ręcznie.

## Technologia

| Warstwa | Lokalnie | Docelowo na AWS |
|---|---|---|
| Frontend | React 19 + Vite + Tailwind 4 (SPA/PWA) | S3 + CloudFront (lub serwowany przez API) |
| API | Node.js + Fastify 5 + TypeScript | ECS Fargate / App Runner (kontener) lub Lambda |
| Baza | PostgreSQL – wbudowany **PGlite** (zero konfiguracji) albo Postgres z `docker-compose` | RDS / Aurora PostgreSQL |
| Pliki | dysk lokalny (`fs`) albo MinIO (S3) z `docker-compose` | S3 |
| ORM / migracje | Drizzle ORM + drizzle-kit | to samo |

Monorepo (npm workspaces):

```
apps/api        – REST API (/api/*), migracje w apps/api/drizzle, seed z danymi demo
apps/web        – aplikacja webowa
packages/shared – wspólne schematy (zod), typy i etykiety
```

## Uruchomienie lokalne

Wymagany Node.js ≥ 22.

```bash
npm install
cp .env.example .env        # domyślnie: PGlite + pliki na dysku, bez Dockera
npm run db:seed             # dane demo (fikcyjne): demo@example.com / demo1234
npm run dev                 # API :3001 + web :5173
```

Otwórz http://localhost:5173. Z telefonu w tej samej sieci: `http://<IP-komputera>:5173`.

> PGlite to baza w jednym procesie – `db:seed` / `db:reset` uruchamiaj przy zatrzymanym API.
> `npm run db:reset` – usuwa użytkownika demo i tworzy dane od nowa. Wszystkie dane demo są fikcyjne.

### Wariant z Postgresem i MinIO (bliżej AWS)

```bash
npm run infra:up            # docker compose: postgres:17 + minio (S3)
# w .env:
# DATABASE_URL=postgres://elvision:elvision@localhost:54329/elvision
# STORAGE_DRIVER=s3
npm run dev
```

### Build produkcyjny (jeden proces)

```bash
npm run build               # web -> apps/web/dist, api -> apps/api/dist (esbuild)
npm start                   # API serwuje też aplikację webową na :3001
```

Migracje uruchamiają się automatycznie przy starcie API. Zmiana schematu: edytuj `apps/api/src/db/schema.ts`, potem `npm run db:generate -w @el/api`.

## Model danych (skrót)

`users`, `sessions`, `scopes` (biuro = `kind: office`, budowy = `kind: site`), `task_lists`, `tasks`, `events`, `visits`, `defects`, `defect_events` (historia usterek), `waiting_items`, `checklist_templates`, `checklists`, `contacts`, `invoices`, `documents`, `notes`, `files`. Wszystkie rekordy mają `owner_id` – dane każdego użytkownika są oddzielne.

## API (skrót)

- `POST /api/auth/register|login|logout`, `GET|PATCH /api/auth/me`
- `GET /api/data` – wszystkie dane zalogowanego użytkownika (aplikacja odświeża je co 30 s i po powrocie do karty)
- `POST /api/:entity`, `PATCH /api/:entity/:id`, `DELETE /api/:entity/:id` – encje: `scopes, taskLists, tasks, events, visits, defects, defectEvents, waiting, checklistTemplates, checklists, contacts, invoices, documents, notes`
- `POST /api/files` (multipart), `GET /api/files/:id/thumb|preview|original|download`, `PATCH|DELETE /api/files/:id`
- `GET /api/calendar/:token.ics` – publiczna subskrypcja kalendarza

## Poza zakresem POC / następne kroki

- Bezpieczeństwo produkcyjne (Cognito / logowanie Google, CSRF, limity, walidacja plików).
- Pełna, dwukierunkowa synchronizacja z Google Calendar (OAuth) – teraz: subskrypcja ICS + dodawanie pojedynczych wpisów.
- Powiadomienia push (Web Push / iOS) – teraz: kolorowe oznaczenia terminów w aplikacji.
- Tryb offline (service worker + kolejka zmian).
- Infrastruktura AWS (IaC), CI/CD, kopie zapasowe.
