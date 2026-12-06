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
