# CaseTrack v0.1

[![CI](https://github.com/0xSamantha/casetrack/actions/workflows/ci.yml/badge.svg)](https://github.com/0xSamantha/casetrack/actions/workflows/ci.yml)

A polished, single-resource **case-management dashboard**: create, list, inspect, edit, and filter cases with validated input and explicit loading / empty / no-match / error states.

> Demo application with **synthetic data only**. It makes no regulatory-compliance or production-readiness claims, and it is not intended for real customer, patient, or proprietary data.

## Table of contents

- [Purpose](#purpose)
- [Demo instructions](#demo-instructions)
- [Requirements](#requirements)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Database migration](#database-migration)
- [Optional synthetic seeding](#optional-synthetic-seeding)
- [Development](#development)
- [Tests](#tests)
- [Browser tests](#browser-tests)
- [Typecheck](#typecheck)
- [Lint and format](#lint-and-format)
- [Build](#build)
- [API contract](#api-contract)
- [OpenAPI specification](#openapi-specification)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Security notes](#security-notes)
- [Known limitations](#known-limitations)
- [Future improvements](#future-improvements)
- [License](#license)

## Purpose

CaseTrack gives a single user a clean workflow for managing a queue of cases:

- Create a case (title required, optional description, priority).
- List cases and open a detail/edit view.
- Edit title, description, priority, and status.
- Filter the list by status.
- See validation errors inline, plus loading, empty, no-match, and server-error states.

## Screenshots

All screenshots use the 8 invented `SYNTHETIC` seed rows — no real, customer, or patient data.

![Case list with synthetic data](docs/screenshots/case-track-list.png)

![Filtered to in-progress cases](docs/screenshots/case-track-filter.png)

![Detail edit view for a synthetic case](docs/screenshots/case-track-edit.png)

## Demo instructions

This is a **local portfolio/demo application**. It has no authentication, uses
synthetic data only, is not production-ready, and makes no regulatory or
compliance claim. Do not use real customer, patient, or proprietary data.

### Prerequisites

- Node.js >= 20 and npm >= 10 (CI uses Node 22)
- Docker with Compose (for the local PostgreSQL container)
- A free port for PostgreSQL (default `5432`) and for the app (`3000` API,
  `5173` UI)

### From a clean checkout

Start at the repository root:

```bash
cd case-track
cp .env.example .env       # local defaults; adjust only if a port is taken
npm install

npm run db:up              # start PostgreSQL 16 in Docker
npm run migrate            # create the `cases` table (idempotent)
npm run seed:synthetic     # optional: insert 8 SYNTHETIC rows

npm run dev                # API on :3000 + Vite UI on :5173
```

Run the remaining commands in this README from `case-track/`.

Open <http://localhost:5173>.

If port `5432` is already in use, start Compose on another port and update the
two database URLs in `.env` to match:

```bash
POSTGRES_PORT=5433 npm run db:up
# DATABASE_URL=postgres://casetrack:casetrack@localhost:5433/casetrack
# APP_DATABASE_URL=postgres://casetrack_app:casetrack_app@localhost:5433/casetrack
```

### Seed data

`npm run seed:synthetic` inserts **8** fictional rows whose titles are prefixed
with `SYNTHETIC`. It is optional and **not idempotent** — run it once against a
fresh database. Skip it to see the empty state. It never includes real records.

### Click-through path

1. **List and pagination** — the list shows the newest cases first. The default
   page size is 10, so with the 8 seed rows the range reads
   “Showing 1–8 of 8” and both pagination buttons are disabled. Create at least
   three more cases to enable **Next** and move between pages.
2. **Status filter** — choose **Open**, **In progress**, or **Closed**. The
   filter resets to page one and the range reflects the filtered total. Choose a
   status with no matches to see **No matching cases** and **Clear filter**.
3. **Detail / edit** — click a case card, change the title, description,
   priority, or status, then **Save changes** and **← Back to cases**. The list
   reloads the current server page.
4. **Create** — fill the **New case** form and submit. The app returns to the
   first page and re-fetches, so the new case appears without local list
   surgery. Submit a blank title to see inline validation.
5. **Empty** — run the app against a fresh database without seeding to see
   “No cases yet”.
6. **Error / retry** — while the app is running, stop the database with
   `npm run db:down`, then change the status filter (or reload) to provoke a
   request error and the retry state. Run `npm run db:up` and click **Try again**
   to recover. `/api/health` returns `503` while the database is down.

### Stop the app and database

```bash
# In the terminal running the app: Ctrl+C
npm run db:down            # stop PostgreSQL, keep the data volume
npm run db:reset           # DESTRUCTIVE: stop and delete the data volume
```

**Portfolio screenshots:** the images above were captured from the 8
`SYNTHETIC` seed rows before pagination controls were added. The current UI also
shows the pagination range and buttons; use the click-through path above to
reproduce the current layout.

See [Browser tests](#browser-tests) for a fully scripted, database-free walk
through of these flows, and [`docs/openapi.yaml`](docs/openapi.yaml) for the API
contract.

## Requirements

- Node.js >= 20 (developed on Node 23; CI uses Node 22)
- npm >= 10
- Docker with Compose (for local PostgreSQL)
- PostgreSQL 14+ (16 is used by Docker Compose and CI)

## Setup

```bash
# from the repository root
cd case-track
cp .env.example .env         # then adjust values if needed
npm install                  # see the npm note below
npm run db:up                # start local PostgreSQL (Docker)
npm run migrate              # create schema
npm run seed:synthetic       # optional: insert clearly-marked SYNTHETIC demo rows
npm run dev                  # API on :3000, UI on :5173
```

Open <http://localhost:5173>.

> **npm note:** `case-track/.npmrc` sets `legacy-peer-deps=true` to work around an npm arborist peer-resolution bug triggered by the vitest 5 + vite 8 + plugin-react 6 peer graph (it crashes or hangs on npm 10/11). All required peers are declared explicitly in the workspace `package.json` files, and `npm ls --all` reports no missing peers.

> **Port note:** if host port 5432 is already in use, start Compose on another port, e.g. `POSTGRES_PORT=5433 npm run db:up`, and point `DATABASE_URL` at that port.

## Environment variables

Copy `.env.example` to `.env` (never commit `.env`):

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | yes | API listen port (e.g. `3000`) |
| `NODE_ENV` | yes | `development`, `test`, or `production` |
| `CORS_ORIGIN` | yes | Comma-separated allowed browser origins (e.g. `http://localhost:5173`) |
| `DATABASE_URL` | yes | Owner connection string used by migrations and seed scripts |
| `APP_DATABASE_URL` | no | Least-privilege runtime connection string; falls back to `DATABASE_URL` |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` / `POSTGRES_PORT` | no | Docker Compose local PostgreSQL settings (local dev only) |

Startup fails fast with a message that lists only invalid field **names** — never values — so connection strings are not leaked to logs.

## Database migration

```bash
npm run db:up       # start PostgreSQL
npm run migrate     # apply server/migrations/*.sql (idempotent)
```

- Migrations run in filename order, each inside a transaction, and are recorded in `schema_migrations`.
- The server also applies pending migrations automatically on boot (idempotent).
- `001_create_cases.sql` creates the `cases` table with CHECK constraints for title length/blankness, description length, status/priority enums, and `updated_at >= created_at`, plus indexes on `status` and `created_at`.

## Optional synthetic seeding

```bash
npm run seed:synthetic
```

Inserts 8 demo rows whose titles are prefixed with **`SYNTHETIC`**. No real work
data. Run it once against a fresh database; it is not idempotent.

## Development

```bash
npm run dev        # concurrently: API (tsx watch) + Vite dev server with /api proxy
npm run db:up      # start PostgreSQL
npm run db:down    # stop PostgreSQL
npm run db:reset   # stop and wipe the database volume, then restart
```

- API: <http://localhost:3000>
- UI: <http://localhost:5173> (proxies `/api` to the API)

## Tests

```bash
npm test                  # 53 server unit tests + 21 client tests
npm run test:server       # Vitest + Supertest against an in-memory repository
npm run test:client       # Vitest + React Testing Library (jsdom)
npm run test:integration  # Vitest + Supertest against REAL PostgreSQL
npm run test:e2e          # Playwright browser tests (controlled fixture, no DB)
```

Integration tests need a database URL:

```bash
TEST_DATABASE_URL=postgres://casetrack:casetrack@localhost:5432/casetrack npm run test:integration
```

Without `TEST_DATABASE_URL` (or `DATABASE_URL`) they are **skipped with a warning**. The URL must point at a disposable database where the user can run migrations and `TRUNCATE cases` (use the database owner, not the least-privilege app role). CI runs them against a throwaway `postgres:16-alpine` service container.

Unit tests do not require PostgreSQL: they exercise validation, routing, and error handling through an in-memory repository implementation; persistence behavior and SQL pagination are covered by the integration suite.

## Browser tests

Playwright drives the built React app against the real Express routes, backed by
a **controlled in-memory fixture server**. It does **not** connect to
PostgreSQL, so it never reads, truncates, or resets a developer’s normal
database. The fixture seeds 27 deterministic `SYNTHETIC` records (three pages at
the default page size) and exposes a test-only reset endpoint used between
tests.

```bash
npx playwright install chromium   # once per machine
npm run test:e2e                  # build the client, start the fixture, run Chromium
npm run test:e2e:ui               # interactive Playwright UI
```

The config in `case-track/playwright.config.ts` starts a single fixture server
on port `3100`, forces a production client build, and resets the in-memory store
through the test-only reset endpoint before each test. Playwright starts the
fixture server before the suite and stops it afterward. Covered flows:

- initial page rendering, range text, and boundary disabled states;
- Next/Previous navigation and correct records on each page;
- keyboard operation of pagination controls and accessible names;
- status filtering resetting to page one with the filtered total;
- empty-list and no-match states;
- create → automatic refresh → persist across a page reload;
- open → edit → save → verify changed values in the list;
- loading state and API error with retry recovery.

CI runs the same suite in a dedicated `browser-tests` job with a pinned Node 22,
`npx playwright install --with-deps chromium`, and no database service.

## Typecheck

```bash
npm run typecheck    # tsc --noEmit for server and client
```

## Lint and format

```bash
npm run lint          # ESLint 10 (flat config) over both workspaces
npm run lint:fix
npm run format        # Prettier write
npm run format:check  # Prettier check (used in CI)
```

## Build

```bash
npm run build         # server: tsc -> server/dist; client: Vite -> client/dist
npm run start --workspace server   # run the compiled server (after build)
```

In `NODE_ENV=production` the API serves `client/dist` as static files (SPA fallback for non-`/api` routes), so a single process can host the whole app.

## API contract

Base URL: `/api`. All request and response bodies are JSON.

### Error shape

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "title", "message": "Title is required" }]
  }
}
```

| Code | Status | When |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | Schema/param/query validation failed (includes invalid UUIDs, invalid status filters, unknown fields) |
| `INVALID_JSON` | 400 | Body is not parseable JSON |
| `NOT_FOUND` | 404 | Case id (valid UUID) not found, or unknown `/api` route |
| `INTERNAL_ERROR` | 500 | Unexpected failure — generic message only, never raw DB errors or stacks |
| `SERVICE_UNAVAILABLE` | 503 | `/api/health` when the database is unreachable |

### Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | `{ "status": "ok", "db": "up" }`, or 503 when the DB is unreachable |
| `GET` | `/api/cases` | Server-side pagination → `{ "cases": [...], "pagination": {...} }` |
| `POST` | `/api/cases` | Creates a case → `201 { "case": {...} }` |
| `GET` | `/api/cases/:id` | `{ "case": {...} }`; invalid UUID → 400, missing → 404 |
| `PATCH` | `/api/cases/:id` | Partial update → `{ "case": {...} }`; sets `updatedAt` to the current server time |

**List query parameters** (`GET /api/cases`):

| Parameter | Required | Rules |
| --- | --- | --- |
| `status` | no | `open`, `in progress`, or `closed` |
| `limit` | no | Positive integer, default `10`, maximum `50` |
| `offset` | no | Non-negative integer, default `0` |

Invalid values (negative, decimal, non-numeric, repeated/array, empty, or
`limit > 50`) return `400 VALIDATION_ERROR`; values are never silently clamped.
`total` counts only records matching the active `status` filter, and `hasMore`
is true exactly when `offset + cases.length < total`. Ordering is deterministic:
`created_at DESC, id ASC`. Both the count and page queries use parameterized SQL
with the same status predicate.

```json
{
  "cases": [{ "id": "uuid", "title": "SYNTHETIC — example", "status": "open", "priority": "high", "description": null, "createdAt": "2026-01-12T09:30:00.000Z", "updatedAt": "2026-01-12T09:30:00.000Z" }],
  "pagination": { "limit": 10, "offset": 20, "total": 21, "hasMore": false }
}
```

**POST body** — unknown fields (including `id`, `status`, `createdAt`, `updatedAt`) are rejected:

```json
{ "title": "string (required, trimmed, max 120)", "description": "string (optional, max 2000)", "priority": "low | medium | high (optional, default medium)" }
```

**PATCH body** — any subset of `title`, `description`, `priority`, `status`; `id`/`createdAt`/`updatedAt` and unknown fields are rejected.

**Case object:**

```json
{
  "id": "uuid (server-generated)",
  "title": "string",
  "description": "string | null",
  "status": "open | in progress | closed",
  "priority": "low | medium | high",
  "createdAt": "ISO-8601 timestamp",
  "updatedAt": "ISO-8601 timestamp"
}
```

Example:

```bash
curl -s localhost:3000/api/health
curl -s -X POST localhost:3000/api/cases \
  -H 'Content-Type: application/json' \
  -d '{"title":"SYNTHETIC: example","priority":"high"}'
curl -s 'localhost:3000/api/cases?status=open&limit=10&offset=0'
curl -s -X PATCH localhost:3000/api/cases/<id> \
  -H 'Content-Type: application/json' \
  -d '{"status":"closed"}'
```

## OpenAPI specification

[`docs/openapi.yaml`](docs/openapi.yaml) is a maintained OpenAPI 3.1 document
covering every implemented route (`GET /api/health`, `GET`/`POST /api/cases`,
`GET`/`PATCH /api/cases/{id}`), the request/response schemas, enums, UUID and
length constraints, pagination defaults and maximum, and the shared error shape
(`VALIDATION_ERROR`, `INVALID_JSON`, `NOT_FOUND`, `INTERNAL_ERROR`,
`SERVICE_UNAVAILABLE`). It also documents the synthetic-demo and no-auth
limitations. Examples use fictional `SYNTHETIC` data only.

The YAML is intentionally hand-maintained and readable; the app does not add a
runtime dependency to serve Swagger UI. Open it in any OpenAPI 3.1 viewer.

## Architecture

```
Browser (React 19 + TypeScript, Vite)
   │  fetch /api/*  (dev: Vite proxy; prod: same origin)
   ▼
Express 5 (TypeScript)
   ├─ CORS restricted to CORS_ORIGIN
   ├─ JSON body parsing (100 kB limit; invalid JSON → 400)
   ├─ Zod validation (strict objects; unknown keys rejected)
   ├─ Route handlers → CaseRepository interface
   │        └─ PgCaseRepository: parameterized SQL only
   ├─ Central error handler (safe 4xx/5xx JSON, no stacks/DB text)
   └─ Static serving of client/dist in production
   ▼
PostgreSQL (CHECK constraints as the last line of defense)
```

- **Validation** happens twice: Zod at the edge, CHECK constraints in the database.
- **Persistence** is behind a `CaseRepository` interface so unit tests run in memory while integration tests exercise the real PostgreSQL implementation.
- **Timestamps** are server-managed (`createdAt` from DB default, `updatedAt` set on every PATCH); clients cannot supply them.
- **Migrations** are plain SQL files applied transactionally and tracked in `schema_migrations`.

## Project structure

```
.
├── .github/workflows/ci.yml      # CI: format/lint/typecheck, unit, integration, browser, build
├── README.md
├── PROJECT_PORTFOLIO.md
├── LICENSE                       # GNU General Public License v3.0
├── .gitignore
├── docs/
│   ├── openapi.yaml              # OpenAPI 3.1 contract for the implemented API
│   └── screenshots/              # list, filter, detail/edit (synthetic data)
└── case-track/
    ├── package.json              # npm workspaces root + shared scripts
    ├── playwright.config.ts      # browser-test fixture server + Chromium project
    ├── .npmrc                    # legacy-peer-deps workaround (see Setup)
    ├── .env.example
    ├── docker-compose.yml        # local PostgreSQL 16
    ├── docker/postgres/init.sql  # creates least-privilege casetrack_app role
    ├── eslint.config.mjs
    ├── e2e/
    │   └── cases.spec.ts         # Playwright browser tests (synthetic fixtures)
    ├── server/
    │   ├── migrations/001_create_cases.sql
    │   ├── src/
    │   │   ├── index.ts          # config check, migrations, listen, shutdown
    │   │   ├── load-env.ts       # loads .env from the case-track root (documented location)
    │   │   ├── app.ts            # Express app factory (injectable repository)
    │   │   ├── config.ts         # Zod-validated env (values never logged)
    │   │   ├── errors.ts         # HttpError + safe response bodies
    │   │   ├── logger.ts         # structured logs, no payloads/secrets
    │   │   ├── repo/pg-case-repo.ts
    │   │   ├── db/{migrate,migrate-cli,seed-synthetic}.ts
    │   │   └── validation/schemas.ts
    │   └── tests/
    │       ├── unit/             # Supertest + in-memory repository
    │       ├── integration/      # Supertest + real PostgreSQL (skippable)
    │       ├── e2e/              # fixture server + deterministic SYNTHETIC data
    │       └── helpers/
    └── client/
        ├── index.html
        ├── vite.config.ts        # dev proxy + Vitest (jsdom) config
        └── src/
            ├── App.tsx           # list/filter/pagination orchestration + states
            ├── api.ts            # fetch wrapper, ApiError, field-error mapping
            ├── components/       # CaseList, PaginationControls, CaseDetail...
            ├── styles.css
            └── test/             # setup + fetch-mock helpers
```

## Security notes

- **Server-side validation is mandatory**; client validation is UX only. Unknown fields are rejected (`strict` schemas), so clients cannot inject `id`, `createdAt`, or `updatedAt`.
- **Parameterized SQL only** — no string-built queries; column names in `PATCH` come from a fixed whitelist.
- **Least-privilege DB role:** Compose init creates `casetrack_app` with only `CONNECT`, `USAGE`, and (via the migration, when the role exists) `SELECT/INSERT/UPDATE` on `cases`. The server runs on `APP_DATABASE_URL`; migrations/seeds run as the owner via `DATABASE_URL`.
- **Safe error responses:** unexpected errors return a generic `INTERNAL_ERROR` body; logs record only error names/codes, never request bodies, query strings, or DB messages. Config errors print field names only, never values.
- **CORS** is restricted to `CORS_ORIGIN` (comma-separated list supported).
- **No secrets in the repo:** `.env` is gitignored; `.env.example` contains only local-dev placeholders.
- **No `dangerouslySetInnerHTML`** anywhere; all output is rendered as React text.
- **No auth is invented** (see limitations); do not expose this app to untrusted networks as-is.
- No PHI, customer data, or real work data is used in code, tests, seeds, or docs.

## Known limitations

- **No authentication/authorization** — anyone who can reach the API can read and modify cases. Fine for local demo only.
- **Offset pagination** — `limit` is capped at `50`. Concurrent inserts/updates can shift pages between requests, and large offsets are less efficient than cursor pagination.
- **No optimistic locking** — concurrent edits can overwrite each other (last write wins).
- **`description` cannot be cleared to `null`** via PATCH (only to an empty string); the API accepts strings, not nulls, for patchable fields.
- **Filter and page state are not reflected in the URL** — refreshing resets the filter, page, and selection.
- **Browser tests use a fixture repository** — Playwright covers the built UI and Express routes without PostgreSQL; SQL behavior is covered separately by the integration suite.
- **Screenshots predate the pagination UI** — they still use only synthetic seed data.
- **npm workaround** — `legacy-peer-deps=true` is required due to an upstream arborist bug (see Setup).
- **This is a demo.** Not production-hardened, not audited, and not compliant with any regulatory framework.

## Future improvements

- AuthN/AuthZ, audit trail, and optimistic concurrency (`updatedAt` as a version token).
- Sorting, full-text search, and cursor-based pagination.
- URL-synced filter/page/selection (query params) and deep links.
- Soft delete + deleted-status filter; bulk status updates.
- Rate limiting and request IDs.
- Refresh the checked-in screenshots to show the pagination controls.

## License

CaseTrack is distributed under the GNU General Public License v3.0. See
[`LICENSE`](LICENSE) for the full text.
