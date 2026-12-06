# Smart ERP: Production Order Dashboard

A small full-stack app for creating, tracking and prioritising production
orders. Vue 3 + Pinia frontend, Node.js + Express 5 backend, SQLite database,
TypeScript throughout.

## Overview (for non-technical readers)

Many small manufacturers still track production orders in spreadsheets. Staff
type in each order by hand, update its status manually, and have to work out for
themselves which orders are most urgent. This is slow and easy to get wrong: an
order can be marked complete by mistake, or a large, urgent order can be missed.

Smart ERP puts every order in one dashboard. Status changes follow fixed rules,
so an order can't be moved into the wrong state (for example, a completed order
can't be reopened). Each order also gets a priority score based on how soon it
is due and how large it is, so staff can see at a glance which orders need
attention first.

## Getting started

**Requirements:** Node.js [version you used, e.g. 22.x] and npm.

First time only, from the project root:

```bash
npm install                  # installs all three workspaces (shared, server, client)
npm run db:seed -w server    # loads 10 demo orders
```

Then run the API and the frontend in **two terminals**, both from the project root:

```bash
# Terminal 1: the API on http://localhost:3000
npm run dev -w server

# Terminal 2: the frontend on http://localhost:5173
npm run dev -w client
```

Open **http://localhost:5173**. Port 3000 is the API only; the frontend
forwards its `/api` calls to it through Vite's dev proxy.

- The server creates the database tables itself on startup.
- `server/.env` is optional; the defaults work. See `server/.env.example`.
- `npm run db:seed -w server` also resets the demo data after testing.
- If the page says "The API server isn't responding. Is it running?", terminal 1
  isn't running.

### Other commands

| Command                    | What it does                              |
| -------------------------- | ----------------------------------------- |
| `npm test`                 | Runs the backend test suite (Jest)        |
| `npm run typecheck`        | Type-checks shared, server and client     |
| `npm run lint`             | ESLint across the repo                    |
| `npm run format:check`     | Prettier check                            |
| `npm run build -w client`  | Type-checks and builds the frontend       |

## Architecture

![Architecture diagram](docs/Architecture.png)

The repo is an npm workspace with three packages:

```
shared/   Zod schemas, types, status rules and the past-due-date helper,
          used by both server and client
server/   Express API: routes → validation → controller → service → repository → SQLite
client/   Vue 3 app: components → Pinia store → API layer → /api
```

**How one request travels:** a component calls a Pinia store action → the
store calls a typed function in `orders.api.ts` → `http.ts` sends the request →
Express validates it with the shared Zod schema → the controller calls the
service → the service applies the business rules and calls the repository →
the repository runs parameterised SQL against SQLite. Errors from any layer are
turned into one JSON error shape by a central error handler.

### API

| Method | Path                | Success           | Errors                                                     |
| ------ | ------------------- | ----------------- | ---------------------------------------------------------- |
| GET    | `/api/orders`       | 200, paginated    | 400 for invalid query values                               |
| POST   | `/api/orders`       | 201, new order    | 400 for invalid fields, unknown fields or a past due date  |
| PATCH  | `/api/orders/:id`   | 200, updated order| 400 malformed id/status, 404 unknown id, 409 illegal transition |
| GET    | `/api/health`       | 200               | 503 if the database is unusable                           |

`GET /api/orders` accepts `page`, `limit`, `status` and `sort` (default: due
date, earliest first) and returns `{ data, meta: { page, limit, total } }`.
Every order includes a computed `priorityScore`.

Every error has the same shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [{ "path": "quantity", "message": "..." }] } }
```

## Technical choices

- **TypeScript everywhere:** one language for frontend, backend and shared code.
- **Express 5:** errors thrown in async route handlers go to the error handler
  automatically, unlike Express 4. Because Express 5 makes `req.query`
  read-only, validated data is passed to controllers through
  `res.locals.validated`.
- **SQLite (better-sqlite3):** no database server to install, so reviewers can
  run the project straight away. All database code sits behind a repository
  interface, so it can be replaced by a database such as PostgreSQL without
  changing the business logic.
- **Zod schemas in `shared/`:** one set of validation rules and types used by
  both the frontend and the backend, so they can't drift apart. The status
  transition rules and the "due date not in the past" check live there too.
- **Layered backend (controller → service → repository):** each layer has one
  job. Objects are created and connected in one place (`container.ts`), and
  `createApp(deps)` builds the app without starting a server, which makes it
  easy to test.
- **Time passed in, not read inside:** the controller reads the clock once
  (`now`) and passes it down. Business rules and the priority score take `now`
  as a parameter, so they can be tested with a fixed date.
- **Atomic status changes:** the status check and the update happen in a single
  conditional SQL statement (`UPDATE ... WHERE id = ? AND status IN (...)`), so
  two people changing the same order at the same moment can't both succeed.
- **Vue 3 + Pinia + Vite:** see [Frontend](#frontend) below.
- **Testing:** Jest + Supertest for the backend, as the brief requests.
  Frontend tests are future work.

## Frontend

- **Components never call `fetch` directly.** `http.ts` is the only code that
  does. It turns every failure (server error, server down, unexpected response)
  into one typed `ApiError`, so the UI handles errors in one consistent way.
- **Pinia store (`stores/orders.ts`)** holds the current page of orders, the
  pagination info and the filter. After creating an order or changing a status,
  it **reloads the current page from the server** instead of editing the list
  by hand. The server owns sorting, filtering and the priority score, so
  copying those rules into the client would let them drift. The cost is one
  extra small request per change.
- **Race guard:** if the filter or page changes quickly, only the newest
  response is applied, so a slow older response can't overwrite a newer one.
- **Same validation as the server:** the create form runs the shared Zod schema
  and the shared past-due-date check before sending, so all errors show at once.
  Anything the server still rejects is shown next to the matching field.
- **Status buttons come from the shared transition rules**, so the UI only
  offers moves the API will accept. If an order was changed elsewhere in the
  meantime, the user gets a clear message and the list refreshes.

  ### Accessibility

- Semantic `<table>` with a caption and column and row headers.
- Every form field has a label. Invalid fields are marked with `aria-invalid`,
  and their error message is linked with `aria-describedby`.
- Success and error messages are announced through an always-present live
  region.
- After a status change removes the button that was clicked, keyboard focus is
  moved back into the row instead of being lost.
- Visible focus outline on everything, a "Skip to orders" link, and the whole
  app works with the keyboard alone.
- Button labels include the product name ("Mark Steel Bolt as completed").

### Responsive design

At phone width (375px) the form fields stack, and the table scrolls sideways
inside its own box while the page itself never scrolls sideways. A real table
was kept rather than switching to cards, so screen readers keep the
row/column relationships at every width.

## Assumptions

- No DELETE endpoint is required.
- Order status follows these rules:
  - pending → in_progress
  - in_progress → pending or completed
  - completed is final and can't be changed
- Changing an order to the status it already has (e.g. pending → pending)
  returns 409. The UI only shows legal moves, so this means the user's view is
  out of date.
- The PATCH endpoint only changes an order's status; other fields can't be edited.
- Due dates are dates only (no time), and "today" means the current UTC date.
- An order can't be created with a due date in the past. Today is allowed.
- Request bodies are strict: unknown fields are rejected with a 400 instead of
  being silently ignored. This stops a client from setting fields like `status`
  or `id` itself.
- Authentication is not included; the brief marks it optional.


## Priority score

The priority score is a rule-based heuristic, not AI. It is a number from 0 to
100: 70% comes from how soon the order is due (over a 30-day window) and 30%
from its quantity (on a log scale, so very large orders don't outweigh
everything else).

- Overdue orders get the maximum due-date score.
- Completed orders always score 0, since no work is left.
- The score is calculated each time an order is read rather than stored, because
  it changes as the due date gets closer.

## Data model: orders

| Column       | Type                 | Rule                                        | Why                                                                                     |
| ------------ | -------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------- |
| id           | UUID                 | generated randomly by the repository        | Can't be guessed or counted, and won't clash if orders are later shared with other services |
| product_name | TEXT                 | required, max 120 characters                | 120 characters is a realistic limit for names                                           |
| quantity     | INTEGER              | whole number, > 0, max 1,000,000            | Prevents extremely large values and typos                                               |
| status       | TEXT                 | pending, in_progress, completed             | Standardised codes keep stored data stable if display labels change                     |
| due_date     | TEXT (YYYY-MM-DD)    | valid calendar date; past dates not allowed | Past dates are only rejected when an order is created, so existing orders can go overdue |
| created_at   | TEXT (ISO timestamp) | set by the server                           | Records when the order was created                                                      |
| updated_at   | TEXT (ISO timestamp) | set by the server on every change           | Supports a concurrency check in future improvements                                     |

The same limits are enforced twice: by the Zod schemas in `shared/` and by
`CHECK` constraints in the database, with comments pointing between them. The
database has indexes on `status` and `due_date`, the columns used for filtering
and sorting.

## Testing

```bash
npm test
```

25 tests in 6 files, about 2–6 seconds. Integration tests run against a fresh
in-memory SQLite database for each test, so they never touch `server/data`.

| File                                      | Type        | What it checks                                                                                         |
| ----------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------ |
| `unit/priority-score.test.ts`             | Unit        | Completed → 0, overdue scores like due today, always 0–100, larger quantity scores higher               |
| `unit/order.service.test.ts`              | Unit        | Past due date rejected, unknown id → not found, illegal transition rejected. Uses a fake repository     |
| `integration/orders.test.ts`              | Integration | Real HTTP requests through every layer: 201, 400, 404 and 409 cases, plus pagination metadata           |
| `integration/orders.concurrency.test.ts`  | Integration | Two simultaneous status changes on one order: exactly one 200 and one 409                               |
| `integration/sqlite-order.repository.test.ts` | Integration | A status change based on an out-of-date read is rejected (returns null) and leaves the stored row and `updated_at` untouched |
| `integration/health.test.ts`              | Integration | `GET /api/health` → 200                                                                                 |

**What the concurrency test does and doesn't prove:** it proves the behaviour a
client sees during a race (the loser gets a proper 409, not a 500 or a second
success). It doesn't prove the update is atomic: better-sqlite3 is synchronous,
so each request finishes before the other runs, and a naive read-then-write
version would probably pass too. The real protection is the single conditional
`UPDATE` statement, which also holds when several processes share the database
file.

## Scalability and microservices

- **Large numbers of orders:** the order list is paginated and filterable, and
  the database has indexes on the columns used for filtering and sorting.
- **Database:** SQLite is a single file used by one server process, so it can't
  be shared by several servers. Because all database access goes through the
  repository interface, moving to PostgreSQL would only change the repository
  and the wiring in `container.ts`.
- **More servers:** the API keeps no state between requests, so once the
  database is moved to PostgreSQL, more server instances could run behind a
  load balancer. The atomic status update keeps working there, because the
  check happens inside the database.
- **Caching (not implemented):** frequently read data, such as the first page of
  the order list, could be cached to reduce database load.
- **Microservices:** orders could become their own service, owning their own
  database and API. Other parts of the ERP (inventory, customers, invoicing)
  would talk to it through its API instead of reading its tables directly. The
  current module structure (`modules/orders`) makes that split easier.


### Allowed status changes

pending → in_progress\
in_progress → pending | completed\
completed → (none: terminal)

## Where AI could fit

This prototype has no AI integration (the brief only asks for the optional
priority score, which is a formula). The design leaves clear places to add it:

- **AI agent access:** the REST API could be exposed as tools, or as an MCP
  server, so an agent could list, create and update orders, e.g. "move all
  overdue pending orders to in progress and summarise what changed". The strict
  Zod schemas could double as the tools' input schemas, and the status rules
  would stop an agent from making illegal changes.
- **Natural-language search:** "large orders due this week" could be turned into
  the existing query parameters using a model with structured output.
- **Learned priority:** the heuristic could be replaced by a model trained on
  past orders, e.g. which orders actually ran late.

## Known limitations and trade-offs

- **Bundle size:** the frontend bundle is about 175 kB (59 kB gzipped) because
  the form includes Zod to share validation with the server. Sharing the rules
  was worth the extra size here.
- **Two terminals to run:** a single `npm run dev` for both would need an extra
  dependency (`concurrently`), so it was left out.
- **Table caption on phones:** the caption is as wide as the table, so on narrow
  screens it's cut off until the table is scrolled. Screen readers still read
  all of it.
- **SQLite is single-process:** fine for this prototype; see Scalability above.
- **No frontend tests:** the frontend was checked by hand against a checklist
  (create, validation, every status change, the conflict case, filter and
  pagination, 375px width, keyboard only).

## Future improvements

These were considered during design and deliberately left out to keep the
prototype within the brief's scope.

| Improvement                                              | Why it matters                                                                                   | Why not now                                                                                                                                          |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication with roles (manager / viewer)             | Only signed-in staff can change orders; read-only staff can view                                 | Optional in the brief. The integration tests would need a login helper and a 401 test                                                                 |
| Optimistic concurrency (client sends `updatedAt`)        | A change based on an out-of-date view is rejected even when the transition itself is legal       | The atomic update already blocks illegal moves; the error handler already supports 409, so it's a small addition                                    |
| Sort orders by priority score (`sort=priority`)          | Managers could see the most urgent orders first across all pages                                 | The score is computed per row in TypeScript; sorting across pages would mean repeating the formula in SQL (`julianday`) and testing that both match |
| Frontend tests (Vitest + Vue Test Utils)                 | Would cover the form's error messages and which status buttons appear                            | Backend tests were the brief's requirement; the frontend was checked by hand                                                                         |
| "Overdue" tag in the due-date column                     | Makes late orders stand out without reading dates                                                | The priority score already ranks them highest                                                                                                        |
| Card layout for the order table on mobile                | Easier to read on small screens                                                                  | A horizontally scrollable table meets the responsive requirement and keeps table semantics                                                          |
| Page-size selector (10 / 20 / 50)                        | Lets users see more orders at once                                                               | The default page size is enough for the demo data                                                                                                    |
| One shared Zod-error-to-field mapper                     | Removes a one-line duplicate between the server's `validate.ts` and the form                     | Small duplication; not worth changing `shared/` late                                                                                                 |
| `GET /api/orders/:id` and a `Location` header on create  | Standard REST detail endpoint                                                                    | The dashboard doesn't need a detail view                                                                                                             |
| `VITE_API_BASE_URL` for deployment                       | Lets the frontend call an API on a different address                                             | Not deployed; the dev proxy is enough locally                                                                                                        |
| Structured logging with request IDs (e.g. pino)          | Lets one request be traced through logs in production                                            | Console logging is enough for local development                                                                                                      |
| Build step for `shared/`                                 | Lets the server ship as compiled JavaScript                                                      | `shared/` exports TypeScript source, which tsx, ts-jest and Vite all read directly                                                                   |
| Caching                                                  | Reduces database load for frequently read pages                                                  | Not needed at this scale                                                                                                                             |

## AI usage transparency

AI tools were used throughout this project: **Claude** (chat) for planning and
reviews, and **Claude Code** for implementation. Every prompt, the AI's output
and my decisions are recorded in the log below. Full session transcripts are in
[docs/ai-logs/](docs/ai-logs/).

- **Architecture diagram:** drawn by me; AI pointed out errors and improvements.
- **Git:** I ran the git commands myself; AI helped with errors.
- **Written documents:** design choices and reasoning are my own; AI helped with
  drafting, formatting and wording.
- **Planning:** AI helped with the folder structure, the order of implementation
  and drafting the Claude Code prompts.
- **Coding:** AI generated the code. I made the design decisions, chose between
  the options it proposed, reviewed its plans before approving them, and tested
  the results.

<details>
<summary><strong>Full AI usage log (click to expand)</strong></summary>

### Claude (chat): planning and reviews throughout the project

**Used for:**

- Assessing the brief and making a 5-day plan with a task list.
- Reviewing my architecture diagram. I asked it to point out what was wrong
  without giving the answer, then redrew the diagram myself over several
  versions.
- Talking through design choices before answering Claude Code's questions
  (e.g. the shared/ package, the scope of authentication, Express 5's read-only
  `req.query`).
- Drafting the Claude Code prompts for steps 6–12, which I reviewed before
  sending, and reviewing Claude Code's plans before I approved them.
- Drafting and checking the README, and checking this log for accuracy.

**My decisions:** I made the final call on every design choice, including
dropping authentication to focus on the core features (it's optional in the
brief) and moving extras to the README's future improvements.

**Verified by:** checking its suggestions against the brief and against the code
Claude Code produced.

### 1. Architecture review (Claude Code, plan mode)

**Asked:**

```text
read @docs/CLAUDE.md and @docs/BRIEF.md . Review my planned architecture @docs/Architecture.png against the brief: point out any requirements I have missed, risks, or anything you would structure differently. Propose a professional structure for server/ and client/ to set up for proper implementation. Don't implement any code yet.
```

**AI Output:** Produced a step-by-step plan for the project structure
(`docs/ARCHITECTURE_PLAN.md`).

**My decisions:**

- Zod schemas, the OrderStatus enum and the DTO types live in a shared
  workspace, so the frontend and backend validate the same way.
- Limited JWT auth to a login with seeded users, with no sign-up feature. (I
  later dropped authentication completely to focus on the core features, since
  the brief marks it optional.)

**Verified by:** Read each suggestion against the brief; checked .gitignore
using `git status`.

**Full log:** [01-architecture-review.txt](docs/ai-logs/01-architecture-review.txt)

### 2. Root tooling (Claude Code, manual mode)

**Asked:**

```text
Implement step 1 only (root tooling, workspaces, tsconfig base, fixed .gitignore, git init). Stop when done.
```

**AI Output:** Implemented step 1 of the plan: mostly config files (npm
workspaces, the base tsconfig, ESLint, Prettier and .gitignore).

**What I changed / checked:**

- Checked the files it created.
- Checked whether each shell command it ran was necessary.

**Full log:** [01-architecture-review.txt](docs/ai-logs/01-architecture-review.txt)

### 3. Shared schemas and types (Claude Code, manual mode)

**Asked:**

```text
Continue with the second step of the @docs/ARCHITECTURE_PLAN.md for shared schemas and types. Wait for me to approve design decisions.
```

**AI Output 1:** Asked me to confirm several design decisions before
implementation.

**My Response 1:**

1. Yes I agree with this rule set
2. Go ahead with making the codes for each status lowercase.
3. I believe it is sensible for this rule to be kept out of the schema, however, you do not need to implement the Clock from the plan, as i think passing now as a function parameter gives the same testability.
4. I will go with Option A for now, Option B may be too messy currently.
5. Yup, please adhere to TypeScript source as of right now.
6. Yup, same with No. 8

The rest is fine thank you

**AI Output 2:** Installed Zod 4.6.7 and created the shared schemas, types and
status rules, plus the related package.json and config changes.

**What I changed / checked:**

- Set the status transition rules: pending ↔ in_progress → completed.
- Standardised the status codes as lowercase.
- Kept the "due date not in the past" rule outside the schema, because it
  depends on the current date, and turned down the plan's Clock abstraction:
  passing `now` as a parameter gives the same testability with less code.
- Chose Option A for sorting by priority: no `sort=priority`. The score is
  computed in TypeScript, so sorting across pages would mean repeating the
  formula in SQL (Option B).
- Kept shared/ as TypeScript source with no build step.
- Allowed the AI to update CLAUDE.md and ARCHITECTURE_PLAN.md to reflect these
  decisions.

**Full log:** [02-shared-schemas.txt](docs/ai-logs/02-shared-schemas.txt)

### 4. Server setup (Claude Code, plan + manual mode)

**Asked:**

```text
Ok you can now begin with step 3 of @docs/ARCHITECTURE_PLAN.md , server config, db, migrations and seeds, and the repo. Create a zod-validated env and env.example, better-sqllite3 connection, migration 001_init.sql (orders, indexes on status and due date), seed script with about 10 orders. Write only the OrderRepository interface and stop, I will manually write the GET route. Refer to the data model in @README.md for the database.
```

**AI Output 1:** Asked me to confirm several design decisions before
implementation.

**My Response 1:**

1. I choose Async so the first option, and use Express 5.
2. Reset and reseed, use due dates relative to the current date for more realistic testing, seeding only happens when running npm run db:seed
3. Only what's used now, and make sure DB file under server/data
4. Yes, mirror the rules, and comment pointing to the shared constants.

**AI Output 2:** Added the Zod-validated env config, the better-sqlite3
connection, the first migration and the seed script.

**What I changed / checked:**

- Chose Express 5, because it passes errors from async routes to the error
  handler automatically; Express 4 doesn't.
- Seeding resets the data and uses due dates relative to the current date, for
  a more realistic demo. It only runs with `npm run db:seed`.
- Kept the env scope to what's used now: no `JWT_SECRET`, since there's no auth.
- The database follows the data model in README.md. The limits (120 characters,
  1,000,000) appear in both TypeScript and SQL, so both have comments pointing
  to each other.
- Told the AI to pass `now` into the repository, which it wasn't doing before,
  so time-dependent code stays testable.

**Full log:** [03-server-setup.txt](docs/ai-logs/03-server-setup.txt)

### 5. App skeleton (Claude Code, plan + manual mode)

**Asked:**

```text
Plan the app skeleton in step 5 of @docs/ARCHITECTURE_PLAN.md , without the order routes. Include the following: common/errors.ts (AppError hierarchy: ValidationError, NotFoundError, InvalidStatusTransitionError), middleware/error-handler.ts (maps errors to the ApiErrorBody shape in shared/), middleware/not-found.ts, middleware/validate.ts (Express 5 makes query read-only, so pass parsed data via res.locals), app.ts with createApp(deps), server.ts (loadEnv -> openDatabase -> runMigrations -> listen, with graceful shutdown), containers.ts, helmet, CORS for the Vite dev URL (add CORS_ORIGIN to the env schema and .env.example), and GET /api/health. Add a dev script using tsx watch. Leave a clearly marked place in createApp and container.ts where I will mount my order router. Do not write the SQLite repository, service, controller, or order routes. List the design decisions that need my approval first.
```

**AI Output 1:** Asked me to confirm 4 design decisions before implementation:

1. Express 5 makes `req.query` read-only. Where should `validate()` put the parsed data for the order controllers to read?
2. How should the marked place for mounting the order router look in `createApp` and `container.ts`?
3. What should `GET /api/health` check?
4. `express.json()` raises its own errors for malformed JSON (400) and oversized bodies (413), and the shared ErrorCode union has no exact code for them. How should they map?

**My Response 1:**

1. Chose the recommended option, **All in res.locals**: body, query and params all go to `res.locals.validated`, and `req.*` stays raw. One place to read from, and a `ValidatedHandler<typeof schemas>` type gives the controller the parsed types.
2. Chose the recommended option, **Commented placeholder**: a clearly marked TODO block in both files. Adding a required `orderRouter: Router` to AppDeps later makes the compiler require `container.ts` to supply it.
3. Chose the recommended option, **Process + DB ping**: runs `SELECT 1` through an injected `checkDatabase()` function. Returns 200 `{ status: 'ok' }`, or 503 if the database is unusable.
4. Chose the recommended option, **Reuse VALIDATION_ERROR**: malformed JSON → 400 and too large → 413, both with code VALIDATION_ERROR and a clear message. No change to shared/.

**AI Output 2:** Built the backend app skeleton: the error classes, the error
handler, the not-found and validation middleware, `createApp`, `server.ts` with
graceful shutdown, `container.ts`, helmet, CORS and `GET /api/health`.

**What I changed / checked:**

- Validated data goes in `res.locals.validated`, because assigning to
  `req.query` throws a TypeError in Express 5 under strict TypeScript.
- Fixed an npm internal error (an arborist bug triggered by installing into a
  workspace) by running a plain `npm install`.
- Malformed JSON and oversized bodies return 400/413 with VALIDATION_ERROR
  instead of falling through to a 500.

**Full log:** [04-app-skeleton.txt](docs/ai-logs/04-app-skeleton.txt)

### 6. GET API endpoint (Claude Code, plan + manual mode)

**Asked:**

```text
Implement GET /api/orders only (no POST, PATCH or auth). Plan first and wait for my approval, the same as step 5.

Build it bottom-up, following docs/ARCHITECTURE_PLAN.md and the existing patterns:

SqliteOrderRepository implementing the existing OrderRepository interface's list method. Parameterized queries only. Pagination via LIMIT/OFFSET plus a separate COUNT(*) that uses the same WHERE clause. Whatever filters listOrdersQuerySchema defines become optional WHERE fragments. Sorting goes through a whitelist map from sort key to column name, never interpolating user input. Map snake_case rows to the shared camelCase Order type in one function.
OrderService that depends on the OrderRepository interface, not the SQLite class.
Controller typed with ValidatedHandler<typeof schemas> that reads res.locals.validated.query.
createOrderRouter(controller) following the pattern of createHealthRouter, using validate({ query: listOrdersQuerySchema }).
Fill in both ORDERS MODULE blocks: make orderRouter required in AppDeps and wire it in container.ts.

Use only what's already in shared/. If something's missing (e.g. a paginated response type), ask before adding it.

Verify with typecheck, lint and format, then curl (use curl.exe, I'm on Windows): the default list, page 2, each filter, an invalid sort key, and ?page=abc → 400.

When finished, give me a short explanation of each file: what it does and why it's in that layer. I need to explain this in an interview.
```

**AI Output 1:** Asked me to confirm 2 design decisions before implementation:

1. shared/ has `PaginatedResponse<T>` and `OrderDto`, but `OrderDto` requires `priorityScore`, and no `calculatePriority` exists yet. What should `GET /api/orders` return for each row?
2. `class SqliteOrderRepository implements OrderRepository` won't compile unless all 4 methods exist (findMany, findById, create, updateStatus). This step only needs findMany. How should the other three be handled?

**My Response 1:**

1. Chose the recommended option, **Order, no score**: return `PaginatedResponse<Order>` for now. Adding the score later only adds a field, so nothing breaks, and the formula gets its own step and tests.
2. Chose the recommended option, **Stub, throw**: findMany gets a real implementation, and the other three throw `Error('Not implemented')` until POST and PATCH. No route can reach them, so no untested SQL ships.

**AI Output 2:** Implemented every layer from the repository to the router
(repository → service → controller → router).

**What I changed / checked:**

- I had originally planned to write the GET route by hand (step 4). I had Claude
  Code implement it instead, and reviewed each layer.
- Required parameterised SQL only, with sorting through a whitelist, so user
  input is never put into the SQL string.
- Kept the score out of this step, so the priority formula got its own decision
  and tests.

**Verified by:** typecheck, lint, format, and the curl checks in the prompt
(default list, page 2, each filter, invalid sort key, `?page=abc` → 400).

**Full log:** [05-get-api-endpoint.txt](docs/ai-logs/05-get-api-endpoint.txt)

### 7. POST API endpoint (Claude Code, plan + manual mode)

**Asked:**

```text
Implement POST /api/orders only (no PATCH, auth or priority score). Plan first and wait for my approval, the same as before.

Extend the existing order module files from the GET step rather than creating parallel ones, following docs/ARCHITECTURE_PLAN.md and the existing patterns, bottom-up:

Repository: replace the create stub in SqliteOrderRepository with a real implementation. Use a parameterized INSERT and return the saved order (via RETURNING or a re-read, your choice, but explain why). Reuse toOrder for the mapping. Leave the findById and updateStatus stubs alone unless create needs one of them.
Service: add create. The server sets id, createdAt and the initial status (pending). The client can't choose them, even if the body includes them.
Controller: add a handler typed with ValidatedHandler, reading res.locals.validated.body, responding 201 with the saved order.
Router: router.post('/', validate({ body: <shared create schema> }), ...).

Use only what's already in shared/. If something's missing, ask before adding it. If you'd add a Location header, list it as a decision for me.

Verify with typecheck, lint and format, then curl.exe (I'm on Windows, so put the JSON bodies in temp files to avoid PowerShell quoting issues): a valid order → 201 with the saved order; then GET shows total +1; quantity: -5 → 400 with path: "quantity"; a missing required field → 400; malformed JSON → 400; a body with status: "completed" still saves as pending. Tell me if testing adds rows to my dev DB and how to reseed.

When finished, give me a short explanation of each changed file: what it does and why it's in that layer. I need to explain this in an interview.
```

**AI Output 1:** Asked me to confirm 2 design decisions before implementation:

1. `createOrderSchema` is a strict object, so unknown keys like `status` are rejected, not dropped. The check "a body with status: completed still saves as pending" would actually return 400. Which behaviour do you want?
2. CLAUDE.md says the service enforces "due date not in the past" using a `now` parameter, but the request doesn't mention it. Include it in this step?

**My Response 1:**

1. Chose the recommended option, **Keep strict**: `status`, `id` or `createdAt` in the body → 400 VALIDATION_ERROR, and the curl check changes to expect 400. The client finds out about its mistake instead of having fields silently ignored, and the service still copies only the allowed fields as a second safeguard.
2. Chose the recommended option, **Include it**: `OrderService.create(input, now)` throws a ValidationError (400, path `dueDate`) when the due date is before today (UTC). Today is allowed.

**AI Output 2:** Implemented order creation through every layer, returning 201
with the saved order.

**What I changed / checked:**

- Kept strict request bodies, and corrected my own curl check, which had
  expected the extra `status` field to be ignored.
- Included the past-due-date rule in this step, with `now` passed in from the
  controller.

**Verified by:** typecheck, lint, format, and the curl checks in the prompt
(201, total +1, quantity -5 → 400, missing field → 400, malformed JSON → 400,
extra field → 400, past due date → 400).

**Full log:** [06-post-api-endpoint.txt](docs/ai-logs/06-post-api-endpoint.txt)

### 8. PATCH API endpoint (Claude Code, plan + manual mode)

**Asked:**

```text
Implement PATCH for order status only (no auth or priority score). Plan first and wait for my approval, the same as before.

Follow the contract in docs/ARCHITECTURE_PLAN.md §3 for the exact path and body, and the transition rules in CLAUDE.md or the architecture plan. If the allowed transitions aren't written down anywhere, list them as a decision for me rather than inventing them.

Extend the existing order module files bottom-up:

Repository: replace the findById and updateStatus stubs. Parameterized SQL, reuse toOrder, set updated_at from the now passed in, and return null when the id doesn't exist.
Service: add the status change. Unknown id → NotFoundError (404). Transition not allowed → InvalidStatusTransitionError (409). Otherwise update and return the order. Take now as a parameter, like create.
Controller: a handler typed with ValidatedHandler that reads params and body from res.locals.validated, responding 200 with the updated order. new Date() is created here.
Router: validate({ params, body }) using the shared schemas.

Two things to address in the plan:

Race condition: two requests could read the same status and both pass the check. Make the check-and-update atomic, for example a conditional UPDATE ... WHERE id = @id AND status = @expectedStatus or a transaction, and explain the choice.
Same-status changes (pending → pending): 409 or a no-op 200? List it as a decision for me.

Use only what's already in shared/. If something's missing, ask before adding it.

Verify with typecheck, lint and format, then curl.exe with JSON in temp files: an allowed transition → 200 with the new status and a changed updatedAt; then GET shows the change; a disallowed transition → 409 INVALID_STATUS_TRANSITION; an unknown but well-formed id → 404; a malformed id → 400; an invalid status value → 400; an extra body key → 400. Tell me which seed rows you changed, and remind me to reseed.

When finished, give me a short explanation of each changed file: what it does and why it's in that layer. I need to explain this in an interview.
```

**AI Output 1:** Asked me to confirm 1 design decision before implementation:

1. `PATCH /api/orders/:id` with the status the order already has (e.g. pending → pending): what should it return?

**My Response 1:**

1. Chose the recommended option, **409**: pending → pending isn't an allowed transition, so it's rejected with 409 INVALID_STATUS_TRANSITION like any other illegal move. The UI only shows legal moves, so a same-status request means the user's view is out of date, e.g. another manager already moved the order. That user is told instead of getting a silent success.

**AI Output 2:** Implemented status changes through every layer, with the check
and the update in one conditional SQL statement.

**What I changed / checked:**

- Required the status check and the update to be atomic (a single conditional
  `UPDATE ... WHERE status IN (...)`), so two simultaneous requests can't both
  succeed.
- Chose 409 for same-status changes, so a user with an out-of-date view is told.
- Turned down a separate CONFLICT error code (it would change shared/ for little
  gain) and detection of out-of-date views (moved to the README's future
  improvements).
- Accepted its recommendation to add a concurrent PATCH test, done in step 12.
- Reseeded the database after testing.

**Verified by:** typecheck, lint, and all 8 curl checks in the prompt (200 with
a changed `updatedAt`, GET shows the change, 409, 404, malformed id → 400,
invalid status → 400, extra key → 400).

**Full log:** [07-patch-api-endpoint.txt](docs/ai-logs/07-patch-api-endpoint.txt)

### 9. Priority score (Claude Code, plan + manual mode)

**Asked:**

```text
Add the priority score to orders (no auth, no tests yet). Plan first and wait for my approval, the same as before.

Follow the formula and rules in the brief, docs/ARCHITECTURE_PLAN.md and CLAUDE.md. If the formula isn't fully written down, list the gaps as decisions for me rather than inventing them.

Points to cover in the plan:

Computed vs stored: if the score depends on the current date (e.g. days until due), I expect it to be computed when read, using now passed in from the controller, not stored in the database where it would go stale. Confirm or explain otherwise.
Where it lives: the calculation is business logic, so it belongs in the service layer or the order.mapper.ts the architecture plan mentions, as a pure function that takes now, not in SQL or the controller.
shared/ changes: adding priorityScore to the shared Order DTO is fine, but list exactly what changes in shared/.
Sorting by priority: if the brief or plan expects ?sort=priority, explain how that works with a computed score and list it as a decision for me.

GET, POST and PATCH responses should all include the score.

Verify with typecheck, lint and format, then curl.exe: GET shows a score on every order, POST and PATCH responses include it, and work out two orders' scores by hand to confirm they match the formula. Remind me to reseed if anything changes data.

When finished, give me a short explanation of each changed file for the interview, including why the score is computed rather than stored.
```

**AI Output 1:** Asked me to confirm 3 design decisions before implementation:

1. The brief gives no priority formula, only "higher quantity and closer due date = higher priority". Which formula should `calculatePriority(order, now)` use?
2. What score should completed orders get?
3. How should overdue orders score in the due-date part of the formula?

**My Response 1:**

1. Chose the recommended option, **Weighted 0–100**: 70% due-date urgency (linear over a 30-day window) and 30% quantity (log10 scale up to the maximum quantity, so 10 and 10,000 still differ). Bounded, explainable and easy to work out by hand.
2. Chose the recommended option, **Always 0**: nothing is left to do, and the score stays a plain number (no null).
3. Chose the recommended option, **Cap at max**: overdue counts the same as due today, so the score stays within 0–100.

**AI Output 2:** Added the priority score as a rule-based formula (not a machine
learning model), computed each time an order is read and included in the GET,
POST and PATCH responses.

**What I changed / checked:**

- Chose the formula and its weights.
- Completed orders always score 0.
- Overdue orders score the same as orders due today.
- Confirmed the score is computed on read rather than stored, because it changes
  as the due date gets closer.

**Verified by:** typecheck, lint, and the curl checks in the prompt (a score on
every GET row and in POST and PATCH responses, and two scores worked out by hand
against the formula).

**Full log:** [08-priority-score.txt](docs/ai-logs/08-priority-score.txt)

### 10. Frontend setup (Claude Code, plan + manual mode)

**Asked:**

```text
Build the Vue frontend in client/. Plan first and wait for my approval, the same as before. Do it in two parts and stop after Part 1 so I can review and commit.

Context: the backend is finished (GET /api/orders with pagination, status filter and sorting; POST /api/orders; PATCH /api/orders/:id for status; priority score on every order). Follow docs/ARCHITECTURE_PLAN.md and CLAUDE.md. Read the shared/ schemas and the server's error handler first so the client matches the real request, response and error shapes. Don't guess them. There is no auth, so no login page.

PART 1: setup and data layer
1. Scaffold client/ with Vite (vue-ts) and Pinia as an npm workspace, importing from shared/ the same way the server does. If client/ already exists from the skeleton, extend it instead of re-scaffolding.
2. Vite dev proxy: /api → the Express port, so development needs no CORS. Tell me whether the server already has CORS set up and whether we still need it.
3. src/api/http.ts: one small fetch wrapper. JSON in and out, and any non-2xx response becomes a typed ApiError with the status, the error code and any field-level validation details from the server.
4. src/api/orders.api.ts: listOrders(params), createOrder(input), updateOrderStatus(id, status), typed with the shared types. Components never call fetch directly.
5. src/stores/orders.ts (Pinia, setup-store style): state for orders, meta (pagination), loading, error and the current page/limit/status filter; actions fetchOrders, createOrder, updateStatus. After a create or a status change, refetch the current page instead of editing the array by hand, unless you think otherwise. Explain the trade-off.
Verify: typecheck, lint and format pass; client and server both run with npm run dev; the app loads the seeded orders through the store (a temporary bare list in App.vue is fine).

PART 2: components (only after I approve Part 1)
- OrderTable: a semantic <table> with a <caption> and <th scope="col"> for product name, quantity, due date, status, priority score and actions. Priority is displayed only, not sortable (decided earlier). Clear loading and empty states.
- OrderStatusButton: shows only the allowed transitions (pending → in_progress; in_progress → pending or completed; completed has none). If the transition rules aren't exported from shared/, ask me before adding them there. Don't duplicate them in the client. The aria-label includes the product name, e.g. "Mark Steel Bolt as completed". The button is disabled while its request is pending. On a 409, show the message and refetch.
- OrderForm: a label on every field; client-side validation with the shared create schema before sending; server validation errors shown next to the matching field, with aria-invalid and aria-describedby. Quantity is a number input. Due date is type="date" with min set to today (note that the server treats "today" as UTC). Submit is disabled while sending, and the form resets on success.
- StatusMessage: an aria-live="polite" region for success and error messages.
- PaginationControls and a status filter: previous/next buttons with "page X of Y", and a labelled status <select>. Changing the filter returns to page 1.
- Layout: responsive at 375px wide (the table either scrolls horizontally inside a wrapper or switches to stacked rows; pick one and tell me why), visible focus styles, and the whole app usable with the keyboard alone. Plain CSS, no UI library.

Don't add vue-router or any dependency beyond Vite, Vue and Pinia without asking. Don't change server/ or shared/ without asking.

Verify: typecheck, lint, format and a production build (npm run build -w client). Then test by hand: a valid order appears in the table; quantity -5 and a past date show field errors; every allowed status change works; completed orders show no buttons; the filter and pagination work together. Tell me which seed rows changed so I can reseed.

When finished, give me a short explanation of each file: what it does and why it belongs in that layer. Also trace how one click on "Mark as completed" travels from the button to SQLite and back to the table. I need to explain this in an interview.
```

**AI Output 1:** Presented the Part 1 plan with no open design decisions. It
confirmed the server already has CORS, and recommended keeping it for a future
deployment even though the dev proxy makes it unnecessary locally.

**My Response 1:** Approved the plan and added two requirements:

- "setPage should clamp to 1…totalPages."
- "Make sure loading resets in a finally, so it can't get stuck on true if something unexpected throws."

**AI Output 2:** Built Part 1: the Vite + Vue + Pinia workspace, `http.ts`,
`orders.api.ts`, the orders store and a temporary list in App.vue. It also
listed four places where it went beyond the plan.

**What I changed / checked:**

- Added the two requirements above to its plan.
- Accepted two of its additions: going back to the last page when a page
  becomes empty, and a separate UNEXPECTED_ERROR code for client-side bugs
  (rather than labelling them as invalid server responses).
- Asked it to explain parts of the store I wasn't sure about:
  - What are `ref` and `computed` used for here?
  - How does the request counter stop an old response from overwriting a newer one?
  - Why does `createOrder` rethrow its error instead of storing it in `error`?
- Forgot to commit Part 1 before starting Part 2. Claude Code noticed by
  checking `git log` in step 11.

**Verified by:** typecheck, lint, the production build, curl through the Vite
proxy, and opening the app in the browser to see the seeded orders.

**Full log:** [09-frontend-setup.txt](docs/ai-logs/09-frontend-setup.txt)

### 11. Frontend components (Claude Code, plan + manual mode)

**Asked:**

```text
Part 1 is committed. Keep the last-page fallback and UNEXPECTED_ERROR. Go ahead with Part 2 as written in my original prompt: plan first and wait for my approval.

One small addition: when the proxy returns 502, 503 or 504, show "The API server isn't responding. Is it running?" instead of the generic HTTP message. Reviewers who forget to start the server will see a helpful message.

Skip concurrently. I'll document the two-terminal setup in the README.
```

**AI Output 1:** Asked me to confirm 1 design decision before planning:

1. The "due date not in the past" rule lives only in the server's OrderService, not in the shared schema. With quantity -5 and a past date, client-side validation stops at the quantity error and never sends the request, so the past-date error only appears after quantity is fixed. How should the client handle the past-date rule?

**My Response 1:**

1. Chose the recommended option, **Shared helper**: a small exported check and message in shared/ (`isDueDateInPast(dueDate, now)` and `DUE_DATE_PAST_MESSAGE`), used by both the form and `OrderService.create`. One rule on both sides, and both errors show at once.

**AI Output 2:** Presented the Part 2 plan.

**My Response 2:** Approved it with three changes:

```text
1. Fix verification step 3: the server can't return both errors in one 400. validate() rejects quantity -5 before the service runs, so expect only path "quantity". Add a separate check: a valid quantity with a past date → 400 with path "dueDate". Don't change server behaviour to make the check pass. The client showing both errors at once is the point of the shared helper.
2. An empty quantity field: v-model.number gives "" for an empty number input. Make sure the user sees a readable message like "Quantity is required", not Zod's default type error. Tell me how you handled it.
3. Confirm the caption "sorted by due date, earliest first" matches the server's default sort for GET /api/orders.

Skip all four recommendations for now. I'll add them to the README as future work.
```

**AI Output 3:** Built the dashboard: the order table, status buttons, create
form, status messages, pagination, status filter and styles. It reported the
checks it ran, the places it differed from its plan with a reason for each, an
explanation of each file, and a 9-point checklist for me to test in the
browser. It also noticed that Part 1 had never been committed.

**My Response 3:** "wait how do i actually run the app". I wasn't familiar with
running a frontend and backend side by side.

**AI Output 4:** Explained how to run it: `npm install` and
`npm run db:seed -w server` the first time, then two terminals with
`npm run dev -w server` and `npm run dev -w client`.

**My Response 4:** "thank you, most of them work, but how do i do number 6 on
the checklist actually? do i need to make orders until i can press next? and how
do i do number 8?"

**AI Output 5:** For check 6, showed how to make the pages smaller from the
browser console, so pagination could be tested with the 10 seed orders:

```js
const orders = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('orders');
orders.limit = 3;
orders.fetchOrders();
```

For check 8, showed how to set the browser to iPhone SE size (375 × 667) with
the device toolbar.

**My Response 5:** "alright thanks i can confirm step 6, but step 8 im still
quite confused. when setting dimensions to iphone, i only see a portion of ui,
and must scroll and use arrow keys to move around and see it, is it meant to
look like this?"

**AI Output 6:** Confirmed this was a bug. It had reported the 375px layout as
working without ever looking at it. It then checked the page in headless Edge,
which showed the page laying itself out about 756px wide on a 375px screen,
and found two causes:

- The page's CSS grid column couldn't shrink below the table's 704px minimum
  width. Fixed with `minmax(0, 1fr)`.
- Screen-reader-only text in completed rows escaped the table's scroll box and
  still widened the page to 591px. Fixed with `position: relative` on the box.

After the fix, the page was exactly 375px wide, with only the table scrolling
sideways.

**My Response 6:** "alright thanks, i can use it normally now"

**What I changed / checked:**

- Chose the shared helper so the past-date rule exists in one place.
- Corrected the AI's plan, which expected the server to return both errors in
  one response, and told it not to change server behaviour to make the check
  pass.
- Asked for a readable message for an empty quantity field.
- Found the 375px layout bug while testing, which the AI had reported as
  working.

**Verified by:** the 9-point browser checklist:

1. A valid order can be created: a success message appears and the row shows up on its due-date page.
2. Quantity -5 and a past date show both field errors at once.
3. Every allowed status change works, and only legal moves are offered.
4. Completed orders show no buttons.
5. With two tabs open, completing an order in one and then clicking "Pending" on the out-of-date row in the other shows a conflict message and refreshes the list.
6. Picking a filter on page 2 returns to page 1, and Previous/Next work with the filter applied.
7. Stopping the server shows "The API server isn't responding. Is it running?" with a Retry button.
8. At 375px wide, the page fits the screen and only the table scrolls sideways.
9. The whole app can be used with the keyboard alone.

**Full log:** [10-front-end-development.txt](docs/ai-logs/10-front-end-development.txt)

### 12. Backend tests (Claude Code, plan + manual mode)

**Asked:**

```text
Set up backend tests with Jest + Supertest (the brief requires Jest or Mocha and at least two tests). Plan first and wait for my approval, the same as before.

Setup:
- Check server/package.json's module system and pick the Jest setup that matches it (ts-jest, or the ESM route). Explain the choice, and keep the config as simple as possible.
- Get one trivial test passing first (GET /api/health → 200) before writing anything else.
- Integration tests use createApp with an in-memory SQLite database (":memory:") through the existing container/buildContainer, so they never touch server/data. Each test file gets a fresh database.
- Add "test" scripts to server/package.json and the root package.json.

Tests:
1. Unit, priority score: completed → 0; overdue scores the same as due today; the score stays within 0–100; a larger quantity scores higher. Use a fixed `now`.
2. Unit, OrderService with a fake repository (no SQLite): create with a past due date → ValidationError on "dueDate"; updateStatus on an unknown id → NotFoundError; an illegal transition → InvalidStatusTransitionError.
3. Integration (Supertest): POST valid → 201 with status "pending" and a priorityScore; quantity -5 → 400 with path "quantity"; an extra body key → 400; GET returns the created order with correct meta; PATCH an allowed transition → 200; unknown id → 404; malformed id → 400; illegal transition → 409.
4. Concurrency: two simultaneous PATCHes moving the same pending order to in_progress → exactly one 200 and one 409. Explain honestly what this proves, given that better-sqlite3 is synchronous.

Don't change any behaviour in src/ to make a test pass. If a test reveals a bug, stop and tell me. Use only existing dependencies plus jest, supertest, their @types and whatever the chosen TS setup needs, and list them for approval.

Verify: npm test passes from the root, plus typecheck, lint and format. Tell me how long the suite takes to run.

When finished, give me a short explanation of each test file: what it checks and why it's a unit or an integration test. I need to explain this in an interview.
```

**AI Output 1:** Presented the plan with no open design decisions: ts-jest in
CommonJS mode (the server has no `"type": "module"` and uses `__dirname`), a
fresh in-memory database for every test, a hand-written fake repository instead
of mocks, and five dependencies for approval.

**My Response 1:** Approved the plan and the dependencies, with each file change
set to need my manual approval.

**AI Output 2:** Got the health check test passing first, then wrote the unit
and integration tests. No changes to `src/` were needed and no test found a bug.

**What I changed / checked:**

- Required that no code in `src/` change to make a test pass.
- Asked for an honest explanation of the concurrency test. It proves a client
  gets a proper 409 during a race, but not that the update is atomic, because
  better-sqlite3 is synchronous. This is explained in the test file and the
  README.
- It recommended a test that proves the atomic update directly. I added it in
  step 13.

**Verified by:** 24 tests in 5 files pass with `npm test` from the root (about
2–6 seconds); typecheck and lint are clean; the database files in `server/data`
kept their original timestamps, so the tests never touched them.

**Full log:** [11-app-testing.txt](docs/ai-logs/11-app-testing.txt)

### 13. Atomic status update test (Claude Code, manual mode)

**Asked:**

```text
Add one test that proves the status update is atomic, as you recommended in the testing step. No plan needed, but don't change anything in src/.

Test SqliteOrderRepository.updateStatus directly on a fresh in-memory database (reuse the test helper's setup):
1. Create a pending order.
2. Call updateStatus to move it to in_progress, expecting the current status to be pending → returns the updated order.
3. Call updateStatus again with the same expectation (pending), as a second request that read the status before the first one wrote it → returns null.
4. The stored row is still in_progress, and updated_at is unchanged from step 2.

Read the real updateStatus signature first; don't guess it. Explain in the file's header comment why this test would fail if the repository did a separate read and then a write, unlike the concurrency test.

Then update README.md: the test count and file count in the Testing section, add a row for the new file to the testing table, and remove the "A test that proves the atomic update" row from Future improvements.

Verify: npm test, typecheck, lint and format.
```

**AI Output:** Added a repository-level test that makes the same status change
twice, with the second attempt still expecting the old status. The second
attempt changes nothing and returns `null`, and the stored row keeps the first
change. It also updated the README's test counts and tables.

**What I changed / checked:**

- Decided to add this test after all. The concurrency test from step 12 shows
  what a client sees during a race, but can't prove the update is atomic,
  because better-sqlite3 is synchronous. This test checks the guarantee itself:
  a write based on an out-of-date status is rejected by the database.
- Required no changes to `src/`, so the test checks the code as it already was.
- Asked for a header comment explaining why a read-then-write version would
  fail this test.

**Verified by:** 25 tests in 6 files pass with `npm test`; typecheck, lint and
format are clean.

**Full log:** [12-atomic-update-test.txt](docs/ai-logs/12-atomic-update-test.txt)

### 14. Fresh-clone check (by hand)

**What I did:** Pushed everything to GitHub, cloned the repository into a new
folder, and followed the README's setup steps word for word, without using
anything that isn't written there. This checks that the project runs for a
reviewer, not just on my PC.

**Checked:**

- `npm install` and `npm run db:seed -w server` work in a fresh clone.
- The app runs with the two terminals, the 10 demo orders load, and creating an
  order and changing a status work.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build -w client`
  all pass.
- On GitHub, the README's diagram shows, the AI usage log expands, and the links
  to `docs/ai-logs/` work.

**Result:** Dashboard is visible, and all functions are working (changing order status, creating new order, and viewing current orders), .env file remains optional and is not required.

</details>