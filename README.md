# EL-VISION

Web app (PWA) for an electrical installation designer working as a site inspector: office work, construction sites, visits, defects, invoices.

Status: **POC** — functionality first, security not hardened. UI language: Polish.

## Stack

| Layer | Local | AWS target |
|---|---|---|
| Web | React 19, Vite, Tailwind 4, TanStack Query | S3 + CloudFront, or served by API |
| API | Node.js, Fastify 5, TypeScript | ECS Fargate / App Runner / Lambda |
| DB | PostgreSQL via PGlite (embedded) or docker-compose | RDS / Aurora PostgreSQL |
| Files | local fs or MinIO (S3 API) | S3 |
| ORM | Drizzle ORM + drizzle-kit | same |

```
apps/api         Fastify REST API, migrations (apps/api/drizzle), seed
apps/web         React SPA/PWA
packages/shared  zod schemas, types, labels
```

## Run

Requires Node.js ≥ 22.

```bash
npm install
cp .env.example .env    # PGlite + fs storage, no Docker needed
npm run db:seed         # fictional demo data: demo@example.com / demo1234
npm run dev             # API :3001, web :5173
```

PGlite is single-process: run `db:seed` / `db:reset` with the API stopped.

### Postgres + MinIO

```bash
npm run infra:up        # postgres:17 + minio
# .env:
# DATABASE_URL=postgres://elvision:elvision@localhost:54329/elvision
# STORAGE_DRIVER=s3
npm run dev
```

### Production build

```bash
npm run build           # apps/web/dist + apps/api/dist (esbuild)
npm start               # single process, API serves the web app on :3001
```

Migrations run on API startup. Schema changes: edit `apps/api/src/db/schema.ts`, then `npm run db:generate -w @el/api`.

## Scripts

| Script | Description |
|---|---|
| `dev` | API (tsx watch) + web (Vite) |
| `build` / `start` | production build / run |
| `typecheck` | tsc in all workspaces |
| `db:migrate` / `db:seed` / `db:reset` | migrations / seed demo user / recreate demo user |
| `infra:up` / `infra:down` | docker-compose Postgres + MinIO |

## Data model

`users`, `sessions`, `scopes` (`kind: office | site`), `task_lists`, `tasks`, `events`, `visits`, `defects`, `defect_events`, `waiting_items`, `checklist_templates`, `checklists`, `contacts`, `invoices`, `documents`, `notes`, `files`. All rows are scoped by `owner_id`.

## API

| Method | Path | |
|---|---|---|
| POST | `/api/auth/register\|login\|logout` | cookie session |
| GET, PATCH | `/api/auth/me` | |
| GET | `/api/data` | full dataset of current user |
| POST | `/api/:entity` | create |
| PATCH, DELETE | `/api/:entity/:id` | update / delete |
| POST | `/api/files` | multipart upload; images get preview + thumb |
| GET | `/api/files/:id/thumb\|preview\|original\|download` | |
| PATCH, DELETE | `/api/files/:id` | |
| GET | `/api/calendar/:token.ics` | public ICS feed |
| GET | `/api/health` | |

Entities: `scopes, taskLists, tasks, events, visits, defects, defectEvents, waiting, checklistTemplates, checklists, contacts, invoices, documents, notes`.

## Features

- Scopes: office + construction sites, per-scope color, status (planned / active / completed), archive, trash.
- Tasks: multiple lists per scope, due dates with warn (≤2 days) / overdue highlighting.
- Calendar: aggregated month/list view, scope filters, events, visits, task deadlines.
- Visits: autosaved notes, photos (server-side thumbnails), photo annotation (saved as copy), checklists, printable report.
- Defects: status workflow (to fix → to check → closed), location fields, before/after photos, history linked to visits.
- Next-visit preparation, waiting-for items, reusable checklist templates, contacts, document revisions.
- Invoices: planned → issued → paid, overdue detection, monthly recurrence.
- Global search, quick add, ICS subscription (Google/Apple Calendar).

## Not in scope (POC)

- Production auth (Cognito / OAuth), CSRF, rate limiting, upload validation.
- Two-way Google Calendar sync, push notifications, offline mode.
- AWS IaC, CI/CD, backups.
