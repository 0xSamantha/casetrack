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
- [Typecheck](#typecheck)
- [Lint and format](#lint-and-format)
- [Build](#build)
- [API contract](#api-contract)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Security notes](#security-notes)
- [Known limitations](#known-limitations)
- [Future improvements](#future-improvements)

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

To run the demo locally:

1. Follow [Setup](#setup) and [Development](#development).
2. Optional: `npm run seed:synthetic` inserts 8 rows prefixed `SYNTHETIC` so the list is populated — skip it to see the empty state instead.
3. Open <http://localhost:5173>.
4. Walk through each state:
   - **Loading** — the spinner appears while the first list request is in flight (throttle the network in devtools to see it).
   - **Empty** — with no rows in the database, the list shows "No cases yet".
   - **Create** — fill the "New case" form and submit; the new case appears at the top of the list.
   - **Validation errors** — submit the form with a blank title, or send a 121-character title via the API.
   - **Detail / edit** — click a case card, change fields or status, then "Save changes".
   - **Filter** — choose a status; when nothing matches you get the "No matching cases" state with a "Clear filter" action.
   - **Server error** — stop the API server and click "Try again" in the UI to see the error state with retry.

**Portfolio screenshots:** the images above were captured after seeding the 8 `SYNTHETIC` rows. To reproduce them, seed the data, run the app, and capture the list, filter, and detail/edit views.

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

Inserts 8 demo rows whose titles are prefixed with **`SYNTHETIC`**. No real work data.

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
npm test                  # server unit tests (34) + client tests (18)
npm run test:server       # Vitest + Supertest against an in-memory repository
npm run test:client       # Vitest + React Testing Library (jsdom)
npm run test:integration  # Vitest + Supertest against REAL PostgreSQL
```

Integration tests need a database URL:

```bash
TEST_DATABASE_URL=postgres://casetrack:casetrack@localhost:5432/casetrack npm run test:integration
```

Without `TEST_DATABASE_URL` (or `DATABASE_URL`) they are **skipped with a warning**. The URL must point at a disposable database where the user can run migrations and `TRUNCATE cases` (use the database owner, not the least-privilege app role). CI runs them against a throwaway `postgres:16-alpine` service container.

Unit tests do not require PostgreSQL: they exercise validation, routing, and error handling through an in-memory repository implementation; persistence behavior is covered by the integration suite.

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
| `GET` | `/api/cases?status=open` | `{ "cases": [...] }`; optional `status` must be `open`, `in progress`, or `closed` |
| `POST` | `/api/cases` | Creates a case → `201 { "case": {...} }` |
| `GET` | `/api/cases/:id` | `{ "case": {...} }`; invalid UUID → 400, missing → 404 |
| `PATCH` | `/api/cases/:id` | Partial update → `{ "case": {...} }`; sets `updatedAt` to the current server time |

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
curl -s 'localhost:3000/api/cases?status=open'
curl -s -X PATCH localhost:3000/api/cases/<id> \
  -H 'Content-Type: application/json' \
  -d '{"status":"closed"}'
```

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
├── .github/workflows/ci.yml      # CI: format/lint/typecheck, unit, integration, build
├── README.md
├── .gitignore
└── case-track/
    ├── package.json              # npm workspaces root + shared scripts
    ├── .npmrc                    # legacy-peer-deps workaround (see Setup)
    ├── .env.example
    ├── docker-compose.yml        # local PostgreSQL 16
    ├── docker/postgres/init.sql  # creates least-privilege casetrack_app role
    ├── eslint.config.mjs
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
    │       └── helpers/
    └── client/
        ├── index.html
        ├── vite.config.ts        # dev proxy + Vitest (jsdom) config
        └── src/
            ├── App.tsx           # list/filter/selection orchestration + states
            ├── api.ts            # fetch wrapper, ApiError, field-error mapping
            ├── components/       # CaseList, CaseDetail, CreateCaseForm, States...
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
- **Single resource, no pagination** — the list loads every case; large datasets are not handled.
- **No optimistic locking** — concurrent edits can overwrite each other (last write wins).
- **`description` cannot be cleared to `null`** via PATCH (only to an empty string); the API accepts strings, not nulls, for patchable fields.
- **Filter state is not reflected in the URL** — refreshing resets the filter and selection.
- **npm workaround** — `legacy-peer-deps=true` is required due to an upstream arborist bug (see Setup).
- **This is a demo.** Not production-hardened, not audited, and not compliant with any regulatory framework.

## Future improvements

- AuthN/AuthZ, audit trail, and optimistic concurrency (`updatedAt` as a version token).
- Pagination, sorting, and full-text search on title/description.
- URL-synced filter/selection (query params) and deep links.
- Soft delete + deleted-status filter; bulk status updates.
- Rate limiting, request IDs, and OpenAPI documentation.
- Playwright end-to-end tests (current screenshots were captured manually via headless Chrome).
