# CaseTrack — Project Portfolio

> Companion document to [README.md](README.md). Everything below is grounded in what this repository actually contains and what was actually verified. Synthetic data only; no regulatory or production-readiness claims.
>
> **Repository:** <https://github.com/0xSamantha/casetrack> · **CI:** [all 4 jobs green on the hosted runner](https://github.com/0xSamantha/casetrack/actions/runs/47924445099)

---

## 1. 60-second project pitch

CaseTrack is a full-stack case-management dashboard I built end to end: a React 19 + TypeScript front end, an Express 5 + TypeScript API, and PostgreSQL persistence — all validated with Zod, tested at three layers, and wired into a GitHub Actions CI pipeline that passes on the hosted runner. You can create a case, list and filter the queue by status, open a detail view, and edit title, description, priority, and status — with inline validation errors plus explicit loading, empty, no-match, and server-error states. The security posture is deliberate for a demo: strict schemas that reject unknown fields, parameterized SQL only, a least-privilege database role, server-managed timestamps, and error responses that never leak stacks or database messages. Unit tests run against an in-memory repository for speed, while integration tests run the same API against real PostgreSQL in CI — 56 automated tests total, plus format/lint/typecheck/build gates. It runs locally from a clean checkout with Docker Compose, and in production mode a single Node process serves both the API and the built SPA.

## 2. Honest resume bullets (verified claims only)

- Built a full-stack case-management dashboard (**React 19 + TypeScript, Express 5, PostgreSQL, Zod**) with create/list/detail/edit/filter workflows and explicit loading, empty, no-match, and error states.
- Wrote **56 automated tests** — 34 server unit (Supertest + in-memory repository), 18 client (Vitest + React Testing Library), 4 integration against **real PostgreSQL** — plus a **GitHub Actions** pipeline (format, lint, typecheck, unit, integration, production build) that passes on the hosted runner.
- Hardened the data path: **strict Zod schemas** (unknown fields rejected), **parameterized SQL with a column whitelist**, **least-privilege DB role** for runtime queries, server-managed timestamps, and **safe error responses** (generic 500s, structured logs with no payloads or DB messages).
- Verified resilience by fault injection: with the database stopped, the process **stays up**, requests return generic `INTERNAL_ERROR`/`503`, and full recovery occurs when the database returns.

## 3. What was built

| Layer       | Details                                                                                                                                                                                                                                            |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Front end   | React 19 + TypeScript, Vite 8, custom CSS; components for list, detail/edit, create form, status filter, and reusable loading/empty/no-match/error states; accessible labels, `aria-invalid`/`aria-describedby` error wiring, skip-ready landmarks |
| API         | Express 5 + TypeScript; `GET/POST /api/cases`, `GET/PATCH /api/cases/:id`, `GET /api/health`; CORS allow-list; 100 kB JSON limit; typed error envelope (`VALIDATION_ERROR`, `INVALID_JSON`, `NOT_FOUND`, `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE`)  |
| Validation  | Zod 4 strict schemas at the edge; PostgreSQL CHECK constraints as the last line of defense                                                                                                                                                         |
| Persistence | PostgreSQL 16 (Docker Compose locally); plain-SQL migrations tracked in `schema_migrations`, applied transactionally and idempotently on boot; `PgCaseRepository` behind a `CaseRepository` interface                                              |
| Security    | Least-privilege `casetrack_app` role (runtime) vs. owner role (migrations); parameterized SQL only; no `dangerouslySetInnerHTML`; `.env` gitignored; config errors print field names, never values                                                 |
| Quality     | ESLint 10 flat config, Prettier, `tsc --noEmit`, Vitest (unit + integration), GitHub Actions CI (4 jobs: format/lint/typecheck, unit, integration, build), production build that serves the SPA from Express                                                                                        |
| DX          | npm workspaces, `concurrently` dev server with Vite `/api` proxy, `db:up/down/reset`, synthetic seed script, `.env.example`                                                                                                                        |

## 4. What was tested

All of the following were run and inspected in this repository (not assumed):

- **Format** (`prettier --check`), **lint** (ESLint), **typecheck** (`tsc --noEmit` ×2 workspaces) — all pass.
- **34 server unit tests** — create/list/get/patch happy paths, every validation rule (missing/blank/121-char title, 2000-char description, bad priority, invalid status filter, invalid UUID), unknown-field and `id`/`createdAt`/`updatedAt` injection rejection, invalid JSON, 404s, partial patch semantics, `updatedAt` advancement, CORS header, health, JSON 404 for unknown API routes, generic 500s without stacks/DB text, 503 when the DB is unreachable.
- **18 client tests** — loading state, render from server, empty state, server-error state with retry recovery, network-failure error state, status-filter query, no-match state with clear-filter, accessible labels/landmarks; create form (happy path, client-side invalid without API call, server field errors, duplicate-submit guard); detail view (load, PATCH status, PATCH all fields, back navigation).
- **4 integration tests against real PostgreSQL** — full create → list → get → update → filter round trip, quotes/special characters through parameterized SQL, database-level constraint enforcement, 404 after real delete/miss.
- **GitHub Actions CI** — [run 47924445099](https://github.com/0xSamantha/casetrack/actions/runs/47924445099) passed all 4 jobs on `ubuntu-latest` for commit `501e4c6`: format/lint/typecheck, unit tests, integration tests against a real `postgres:16-alpine` service, and the production build.
- **Live production smoke** (compiled server + real DB): health, create (201), list, get, PATCH of all four fields with `updatedAt` advance, status filter, all validation failures returning correct codes/messages, invalid JSON → `INVALID_JSON`, unknown route → 404, missing case → 404, static serving + SPA fallback in `NODE_ENV=production`.
- **Development proxy flow** (API on 3100, Vite on 5180 proxying `/api`): health, list, create, get, PATCH of all four fields, status filter, validation `400`, and missing-case `404` all through the Vite proxy; the SPA loaded in headless Chrome with no JS console errors (only a benign `/favicon.ico` 404) and no secret-like strings in the rendered DOM; screenshots captured from the 8 `SYNTHETIC` rows.
- **Fault-injection run**: database stopped mid-flight → process survives, `POST` returns generic 500, health returns 503, log line is structured (`db_pool_error` with name/code only), full recovery after the database restarts.
- **Clean-setup run**: `.env` copied from `.env.example` alone drives `migrate` and server boot (`{"status":"ok","db":"up"}`); synthetic seed inserts exactly 8 `SYNTHETIC` rows.

## 5. What was not tested / not built

- **No browser end-to-end tests** — Playwright/Cypress are not configured; UI behavior is covered by jsdom tests only. Screenshots of the list, filter, and detail/edit views (synthetic data only) are checked in under `docs/screenshots/`, captured manually with headless Chrome.
- **No load/performance testing, no security audit or penetration test.**
- **Not built (out of scope for v0.1):** authentication/authorization, pagination, optimistic locking, audit trail, soft delete, rate limiting, request IDs, OpenAPI docs, URL-synced filters, any AI/ML, any cloud deployment.
- **Full `npm run dev` proxy flow** was verified end-to-end on alternate ports (API 3100, Vite 5180) because host port 3000 is occupied by an unrelated local application — environment issue, not a repo defect. The default 3000/5173 combination was not exercised on this machine. `db:reset` was not run (destructive by design).

## 6. San Diego employer fit

San Diego's largest engineering employers — **Qualcomm, Illumina, Viasat, General Atomics, SAIC, Intuit, ResMed, ASML/Cymer, and Navy/Marine Corps commands (NIWC Pacific/NAVWAR)** — share two traits this project speaks to directly: heavy TypeScript/JavaScript full-stack work, and environments where **data handling discipline matters** (defense, life-science tools, fintech). CaseTrack demonstrates exactly that combination without overclaiming: parameterized SQL and least-privilege database roles for the defense/fintech mindset, a tested validation boundary for regulated-data habits, and a clean React/TypeScript surface for product teams. It is honest about being a demo — no compliance claims — which is itself the right answer in an interview at a defense or biotech employer.

## 7. Interview questions + strong answers (grounded in this repo)

**Q: Why is `id`, `createdAt`, and `updatedAt` rejected when clients send them on create?**
A: `createCaseBodySchema` is a Zod `.strict()` object with only `title`, `description`, `priority` — unit test _"rejects id, createdAt, and updatedAt on create"_ proves it. Strict schemas prevent mass-assignment: clients can't forge server-generated identity or timestamps. PATCH is equally strict but allows the four legitimate editable fields.

**Q: How do you prevent SQL injection?**
A: Every query in `pg-case-repo.ts` uses positional parameters (`$1`, `$2`…). The only interpolated fragments in `UPDATE` are column names drawn from a fixed `UPDATABLE_COLUMNS` whitelist, never user input. The integration test _"stores quotes and special characters via parameterized SQL"_ round-trips adversarial strings through the real database.

**Q: Why do you have both unit and integration tests? Doesn't that duplicate effort?**
A: They answer different questions. The `CaseRepository` interface lets 34 unit tests run in milliseconds with no database, covering routing, validation, and error semantics. The 4 integration tests prove the SQL and constraints behave against real PostgreSQL — the layer mocks can't validate (CHECK constraints, `TIMESTAMPTZ`, `gen_random_uuid()`). CI runs them as separate jobs so a broken database doesn't hide application failures.

**Q: What happens when the database goes down?**
A: Verified by fault injection, not just theory: I stop PostgreSQL mid-run, and the process stays alive because the runtime pool has an `error` listener (an unhandled pg `error` event is fatal in Node — I found and fixed exactly that crash). In-flight requests get a generic `INTERNAL_ERROR` 500, `/api/health` returns 503, logs emit a structured `db_pool_error` with only name and code, and the service fully recovers when the database returns.

**Q: How do you handle validation errors on the client versus the server?**
A: Server is the authority: Zod returns a typed envelope with per-field `details`, and the client maps `details[].path` onto the matching input via `aria-invalid`/`aria-describedby` — tested both for client-side rejection (no API call) and server-side field errors on create and patch. Client validation is UX only; it can be bypassed and the server still rejects.

**Q: Why raw SQL instead of an ORM?**
A: For one resource with seven columns, an ORM buys little and hides the two things this project wants to show: exact parameterization and database-level CHECK constraints. Migrations are plain SQL, applied transactionally and tracked in `schema_migrations`.

**Q: Why is `legacy-peer-deps=true` in `.npmrc` — is the dependency tree broken?**
A: It works around a known npm arborist peer-resolution bug triggered by the vitest 5 + vite 8 + plugin-react 6 graph (crash or hang on npm 10/11). All peers are declared explicitly, `npm ci` completes with zero vulnerabilities, and `npm ls --all` reports no missing peers. The comment in the README documents it so nobody mistakes it for neglect.

**Q: There's no auth. Why ship it?**
A: Scope discipline. v0.1 was defined as a single-resource dashboard; inventing half-baked auth would have diluted testing and documentation. It's the first item under known limitations and future improvements, and the README explicitly says not to expose the app to untrusted networks as-is.

**Q: What would you improve next?**
A: Optimistic concurrency using `updatedAt` as a version token (last-write-wins is documented today), pagination before the list outgrows memory, URL-synced filters for deep links, then auth with an audit trail — in that order, because each is a small, testable increment on the existing `CaseRepository` and schema boundaries.

## 8. Tradeoffs

| Decision            | Chosen                                                               | Cost accepted                                                                   |
| ------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Test strategy       | In-memory repository for units, real PG for a thin integration layer | Unit tests don't exercise SQL; mitigated by 4 focused integration tests         |
| Data access         | Raw parameterized SQL, no ORM                                        | More boilerplate; full control over queries and constraints                     |
| Schema types        | `TEXT` + CHECK constraints instead of PostgreSQL ENUM types          | Slightly weaker DB-side typing; simpler, idempotent migrations                  |
| Validation          | Zod `.strict()` everywhere                                           | Rejects unknown keys — less forgiving to clients, safer against mass-assignment |
| Production topology | Express serves `client/dist` in one process                          | No CDN/static-server separation; appropriate for a demo                         |
| npm peers           | `legacy-peer-deps=true` workaround                                   | Masks nothing (peers all declared) but adds a nonstandard `.npmrc`              |

## 9. Known limitations

- No authentication/authorization — local demo only.
- Single resource, no pagination — the list loads every row.
- No optimistic locking — concurrent edits are last-write-wins.
- `description` cannot be cleared to `null` via PATCH (empty string only).
- Filter/selection state is not reflected in the URL.
- No browser E2E tests (screenshots were captured manually, not by a committed suite).
- Demo application: not audited, not production-hardened, not compliant with any regulatory framework.

## 10. Next improvements

1. Optimistic concurrency (`updatedAt` as a version token + 409 conflict handling).
2. Pagination/sorting and URL-synced filter state.
3. Committed Playwright E2E suite (current screenshots were captured manually via headless Chrome + CDP).
4. AuthN/AuthZ, request IDs, rate limiting, and an OpenAPI document — only if the scope ever grows beyond a demo.
