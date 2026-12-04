# Architecture Review & Project Structure: Production Order Dashboard

## Context

This is a greenfield repo containing only `docs/`, `README.md` and `.gitignore`. Before any implementation starts, the user wants their planned architecture (`docs/Architecture.png`) reviewed against `docs/BRIEF.md` and `docs/CLAUDE.md`, plus a proposed folder structure for `server/` and `client/`. **No code is written in this step.**

Decisions confirmed with the user:

- Add a **`shared/` workspace package** for the Zod schemas, the status enum and the DTO types.
- **JWT auth = login only** with seeded users stored as bcrypt hashes. All `/api/orders` routes are protected, and there is no registration flow.

---

## 1. What the diagram gets right

- Clean layering: routes → service → dedicated repository → SQLite. This matches CLAUDE.md's "dedicated repo".
- Validation at the edge with Zod.
- A central error handler, with error paths drawn explicitly (dashed lines).
- Pinia sits between the components and the API client, so components never call HTTP directly.
- Priority score is a separate concern instead of being buried in the service.

## 2. Requirements missing from the diagram

| #   | Gap                                                                                                                                                                                                                                                                                     | Source                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| 1   | **JWT auth is absent**: no login endpoint, auth middleware, users table, token storage or route guard on the client.                                                                                                                                                                    | CLAUDE.md stack, Brief §6 |
| 2   | **No pagination, filtering or sorting on `GET /api/orders`.** Returning every row works for a demo but fails the "thousands of orders" scalability criterion.                                                                                                                           | Brief §4                  |
| 3   | **Schema, migrations and seed data** aren't shown. The brief lists them as a deliverable.                                                                                                                                                                                               | Deliverables              |
| 4   | **Testing layer** is missing: no Jest unit or integration tests, and no frontend test.                                                                                                                                                                                                  | Brief §3, CLAUDE.md       |
| 5   | **Status transition rules are undefined.** Which moves are legal? The brief says "toggle Pending ↔ In Progress", but Completed also exists.                                                                                                                                             | Brief §1, §2              |
| 6   | **Loading and success states on the frontend.** Only error states are drawn, and accessibility needs `aria-live` announcements for success too.                                                                                                                                         | Brief §1                  |
| 7   | **AI Usage Log location.** The brief requires a _README section titled "AI Usage Log"_. `docs/AI_USAGE_LOG.md` is empty and separate, so either move its content into the README or link it from a README section with that exact title. Start logging prompts now, including this one. | Deliverables              |
| 8   | **Stakeholder paragraph** (80% automation) and the **microservices extension narrative** have no place in the plan yet.                                                                                                                                                                 | Brief §4, §5              |

## 3. Risks and things to structure differently

1. **No controller layer.** Routes call the service directly, so HTTP concerns (req/res, status codes) would leak into either routes or service. Add thin **controllers**: the service stays HTTP-agnostic, is unit-testable with a fake repo, and can be lifted into a separate microservice unchanged (SRP).
2. **Error flow is drawn backwards.** The error handler doesn't "send to the route". It's the _last Express middleware_ and writes the response itself. Services and repositories should **throw typed domain errors** (`NotFoundError`, `ValidationError`, `InvalidStatusTransitionError`) and never know the handler exists. The handler maps them to 400/401/404/409/500. Also add the missing **repository → error path** (SQLite failures) and a **404 handler for unknown routes**.
3. **Zod is drawn as a side call, but it belongs in the request pipeline.** Recommended chain: `helmet → cors → json → authenticate → validate(schema) → controller → service → repository`, with `errorHandler` last.
4. **Priority score must be computed, not stored.** It depends on _days until the due date_, so a stored value goes stale every day. Make it a **pure function** `calculatePriority(order, now)`, with `now` passed as a parameter (no Clock abstraction), so it's deterministic in tests. Trade-off to document: sorting by priority across pages would need the formula in SQL (`julianday`). Decided: compute it in the service per row and don't offer `sort=priority` for now. Call it a rule-based heuristic in the docs rather than overselling it as "AI".
5. **Depend on interfaces.** Define an `OrderRepository` interface with a `SqliteOrderRepository` implementation, and wire everything in one **composition root** (manual DI, no container library). This lets you swap SQLite for Postgres and pass a fake in tests (DIP).
6. **App factory.** `createApp(deps)` builds the Express app without listening, and `server.ts` handles listening and graceful shutdown. Supertest can then hit the app with an in-memory `:memory:` DB.
7. **IDs.** Prefer UUIDs (`crypto.randomUUID()`) over autoincrement integers. The repository generates them (see the README data model); because they need no coordination with the DB, they suit the microservices story. Display a short form in the UI.
8. **Dates.** Store due dates as ISO `YYYY-MM-DD` TEXT and validate them as real calendar dates. Document the assumption that a due date can't be in the past at creation, plus the timezone handling (date-only, no time).
9. **Concurrency.** Two managers can toggle the same order at once. Recommend an `updated_at`/version check that returns 409 on conflict. List it as an improvement; don't implement it yet.
10. **Config and security.** Validate env vars with Zod at startup (`JWT_SECRET`, `PORT`, `DB_PATH`, `CORS_ORIGIN`) and ship a `.env.example`. Add helmet, a CORS allow-list, and rate limiting on `/api/auth/login`. "HTTPS" in the diagram really means TLS at the hosting layer, and local development runs on HTTP.
11. **Driver choice.** Use `better-sqlite3`: it's synchronous, fast and gives simple transactions. Add indexes on `status` and `due_date` for filtering and sorting.
12. **Deployment risk.** Render's free tier has an ephemeral filesystem, so the SQLite data resets on every redeploy. Re-seed on boot, or document it if you deploy.
13. **Frontend testing tool.** Use **Vitest + Vue Test Utils** for the optional client test. Jest stays the backend framework per CLAUDE.md. Running Jest with Vite and SFCs takes awkward extra config, while Vitest shares the Vite config.
14. **Housekeeping.** `.gitignore` is currently a single comma-separated line, which git doesn't parse; it needs one pattern per line. Git isn't initialised yet, and the brief requires a public GitHub repo.
15. **Scope note.** CLAUDE.md says "CRUD", but neither doc requires delete. Assumption: no DELETE endpoint. Record this in the README.

### API contract (to confirm at implementation)

- `POST /api/auth/login` → `{ token }`
- `GET /api/orders?page=&limit=&status=&sort=dueDate|createdAt` → `{ data: Order[], meta: { page, limit, total } }`
- `POST /api/orders` → `201 Order`
- `PATCH /api/orders/:id` with body `{ status }` → `200 Order` (404 if unknown, 409 if the transition is illegal)
- Errors: `{ error: { code, message, details? } }`

---

## 4. Proposed structure (npm workspaces monorepo)

```
Smart-ERP/
├─ package.json              # workspaces: shared, server, client; root scripts dev/test/lint/build
├─ tsconfig.base.json        # strict: true, noUncheckedIndexedAccess, etc.
├─ eslint.config.js  .prettierrc  .editorconfig  .gitignore (fixed)
├─ README.md                 # setup, choices, architecture, scalability, assumptions,
│                            # testing strategy, stakeholder paragraph, "AI Usage Log"
├─ docs/
│  ├─ Architecture.png       # updated with the changes above
│  └─ decisions.md           # short ADR-style log of the choices in §3
│
├─ shared/                   # one place for each contract
│  ├─ package.json  tsconfig.json
│  └─ src/
│     ├─ order-status.ts     # ORDER_STATUSES (as const) + transitions map + canTransitionStatus
│     ├─ order.schemas.ts    # createOrderSchema, updateStatusSchema, listOrdersQuerySchema
│     ├─ auth.schemas.ts     # loginSchema
│     ├─ dto.ts              # OrderDto, PaginatedResponse<T>, ApiError (z.infer types)
│     └─ index.ts
│
├─ server/
│  ├─ package.json  tsconfig.json  jest.config.ts  .env.example
│  ├─ src/
│  │  ├─ server.ts           # entry: load config → build container → listen → graceful shutdown
│  │  ├─ app.ts              # createApp(deps): middleware pipeline + routes, no listen()
│  │  ├─ container.ts        # composition root: db → repositories → services → controllers
│  │  ├─ config/env.ts       # Zod-validated env
│  │  ├─ db/
│  │  │  ├─ connection.ts             # openDatabase(): pragmas, WAL for file DBs
│  │  │  ├─ migrate.ts                # runMigrations(db): applies pending .sql files
│  │  │  ├─ migrations/001_init.sql   # orders + indexes (users table arrives in 002 with auth)
│  │  │  └─ seed.ts                   # buildSeedOrders(now), seedOrders(db, now)
│  │  ├─ scripts/                     # CLI entry points (npm run db:migrate / db:seed)
│  │  │  ├─ migrate.ts
│  │  │  └─ seed.ts
│  │  ├─ modules/
│  │  │  ├─ orders/
│  │  │  │  ├─ order.ts                     # domain type: OrderDto minus priorityScore
│  │  │  │  ├─ order.routes.ts
│  │  │  │  ├─ order.controller.ts
│  │  │  │  ├─ order.service.ts
│  │  │  │  ├─ order.repository.ts          # interface
│  │  │  │  ├─ sqlite-order.repository.ts
│  │  │  │  ├─ order.mapper.ts              # row ↔ domain ↔ DTO
│  │  │  │  ├─ status-transition.ts         # domain rule using shared transitions map
│  │  │  │  └─ priority-score.ts            # pure function, `now` passed as a parameter
│  │  │  └─ auth/
│  │  │     ├─ auth.routes.ts  auth.controller.ts  auth.service.ts
│  │  │     ├─ user.repository.ts  sqlite-user.repository.ts
│  │  │     └─ token.ts                     # sign/verify JWT
│  │  ├─ middleware/
│  │  │  ├─ authenticate.ts
│  │  │  ├─ validate.ts      # validate({ body?, query?, params? }) → typed req
│  │  │  ├─ error-handler.ts # AppError → HTTP status mapping
│  │  │  └─ not-found.ts
│  │  └─ common/
│  │     └─ errors.ts        # AppError hierarchy
│  └─ tests/
│     ├─ unit/               # priority-score, status-transition, order.service (fake repo), schemas
│     ├─ integration/        # orders.api.test.ts, auth.api.test.ts (supertest + :memory:)
│     └─ helpers/            # order factory, buildTestApp()
│
└─ client/                   # Vue 3 + Vite + TS + Pinia + vue-router
   ├─ package.json  vite.config.ts  vitest.config.ts  tsconfig.json  index.html  .env.example
   └─ src/
      ├─ main.ts  App.vue
      ├─ router/index.ts     # /login, / (guarded by auth store)
      ├─ api/
      │  ├─ http.ts          # typed fetch wrapper: base URL, Bearer token, ApiError normalisation, 401 → logout
      │  ├─ orders.api.ts
      │  └─ auth.api.ts
      ├─ stores/
      │  ├─ orders.store.ts  # items, meta, filters, loading, error; fetch/create/updateStatus
      │  └─ auth.store.ts
      ├─ views/
      │  ├─ DashboardView.vue
      │  └─ LoginView.vue
      ├─ components/
      │  ├─ orders/
      │  │  ├─ OrderTable.vue          # semantic <table>, <caption>, scope=col; becomes cards on mobile
      │  │  ├─ OrderForm.vue           # <label for>, aria-invalid, aria-describedby, shared schema
      │  │  ├─ OrderStatusButton.vue   # aria-label "Change status of order X to …"
      │  │  ├─ OrderStatusBadge.vue
      │  │  ├─ OrderFilters.vue
      │  │  └─ PaginationControls.vue
      │  └─ ui/
      │     ├─ BaseButton.vue  BaseInput.vue
      │     └─ StatusMessage.vue       # aria-live region for success and errors
      ├─ utils/date.ts
      ├─ styles/
      └─ __tests__/OrderTable.spec.ts  # Vitest + Vue Test Utils
```

Why this shape:

- **Feature modules on the server** (`modules/orders`, `modules/auth`). Each module is self-contained, so extracting `orders` into its own service later is mostly moving one folder.
- **`shared/` as the contract.** Client and server validate against the same Zod schemas (DRY). Workspace setup detail: Vite consumes TS source directly, and shared/ exports its TypeScript source directly; no build step (see Deferred in the README).
- **Tests live outside `src/`** on the server, so the production build stays clean. Unit and integration tests are separate folders, so each part of the testing strategy maps to a folder.

## 5. Recommended implementation order (each step only when asked)

1. Root tooling: workspaces, tsconfig base, lint, fixed `.gitignore`, `git init`
2. `shared/` schemas and types
3. Server: config, DB, migrations and seed, repository
4. Server: service, priority score, status transitions, plus unit tests
5. Server: middleware, controllers, routes, auth, plus integration tests
6. Client: http and API layer, stores, router and login
7. Client: dashboard components, accessibility and responsive pass, plus Vitest test
8. Docs: README sections, updated diagram, AI Usage Log, stakeholder paragraph
9. Optional: deployment

## 5a. STEP 1: scope approved for implementation now (stop after this step)

Root tooling only. No application code, and no `src/` files in any package.

Environment: Node v24.16.0, npm 11.13.0, git 2.47.

Files to create or modify at the repo root:

- `.gitignore`: fix it to one pattern per line: `node_modules/`, `dist/`, `coverage/`, `.env`, `.env.*` (keeping `!.env.example`), `*.db`, `*.db-journal`, `*.log`, `.DS_Store`, `.vscode/*` (keeping `!.vscode/extensions.json`).
- `package.json`: `"private": true`, `"workspaces": ["shared", "server", "client"]`, `"engines": { "node": ">=22" }`. Scripts: `lint`, `lint:fix`, `format`, `format:check`, and `test`/`typecheck` that delegate via `--workspaces --if-present`. DevDeps: `typescript`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-vue`, `eslint-config-prettier`, `globals`, `prettier`.
- `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `forceConsistentCasingInFileNames`, `isolatedModules`, `esModuleInterop`, `skipLibCheck`, `target: ES2022`. It sets no `module` or `lib`, because each package picks its own (the server targets Node and Jest, the client targets Vite and the DOM).
- `eslint.config.mjs`: flat config with JS recommended, typescript-eslint recommended, the Vue flat recommended config for `client/**/*.vue`, and prettier last. Ignores `dist`, `coverage` and `node_modules`.
- `.prettierrc.json` (single quotes, semicolons, printWidth 100, trailingComma all) and `.prettierignore`.
- `.editorconfig` (LF, 2 spaces, UTF-8) and `.gitattributes` (`* text=auto eol=lf`). These matter on Windows so Prettier and git agree on line endings.
- `.nvmrc` → `24`.
- **Workspace stubs** so `npm install` can resolve the workspaces: `shared/package.json`, `server/package.json` and `client/package.json` (name, private, version only), plus a `tsconfig.json` in each that extends the base. No source files and no package dependencies yet. Those arrive in later steps.
- Run `git init -b main`. **Don't commit** until the user asks.

Step 1 verification: `npm install` succeeds, `npm run lint` and `npm run format:check` exit 0, and `git status` shows the new files untracked and `.gitignore` working (`node_modules/` doesn't show up).

## 6. Verification (once implemented)

- `npm run test -w server`: Jest unit tests plus supertest integration tests (create, validation 400, unknown id 404, illegal transition 409, missing token 401).
- `npm run test -w client`: Vitest renders OrderTable from a seeded store.
- `npm run dev`: log in with the seeded manager, create an order, toggle its status, try filtering and pagination, and run a keyboard-only and narrow-viewport check.
