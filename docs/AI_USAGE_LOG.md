# AI Usage Transparency

- Architecture diagram (Drew it manually, AI pointed at improvements and errors)
- Git commands (I manually input git commands, AI helps with errors)
- Written documents (Design choices and reasoning are typed with hand, AI helps with drafting, formatting and wording)
- Planning (Used AI for folder structure and order of implementation)
- Coding (Used AI to generate code, edit code by hand and chose optimal implementation options to best fit requirements)

### 1. Architecture review (Claude Code, plan mode)

**Asked:** read @docs/CLAUDE.md and @docs/BRIEF.md . Review my planned architecture @docs/Architecture.png against the brief: point out any requirements I have missed, risks, or anything you would structure differently. Propose a professional structure for server/ and client/ to set up for proper implementation. Don't implement any code yet.

**AI Recommendation:** Procured a plan to set up the project in a professional manner.

**My decisions:** Decided that Zod Schemas, OrderStatus enum and DTO types live in shared workspace to keep validation consistent. Ensured that JWT auth is only for seeded login, without requiring a dedicated login feature.

**Verified by:** Read each suggestion each brief, checked .gitignore using git status

### 2. Root Tooling (Claude Code, manual mode)

**Asked:** Implement step 1 only (root tooling, workspaces, tsconfig base, fixed .gitignore, git init). Stop when done."

**AI Produced:** Proceeded to implement step 1 of plan, mostly config files and json (full log can be seen in @ai-logs/01-architecture-review.txt)

**What I changed / checked:** Checked the files it implemented, checked if bash commands it used was necessary or not

### 3. Shared Schemas and types (Claude Code, manual mode)

**Asked:** Continue with the second step of the @docs/ARCHITECTURE_PLAN.md for shared schemas and types. Wait for me to approve design decisions."

**AI Output 1:** Asked me different design decision it had to confirm with me before implementation.

**My Response 1:**
- 1. Yes I agree with this rule set
  2. Go ahead with making the codes for each status lowercase.
  3. I believe it is sensible for this rule to be kept out of the schema, however, you do not need to implement the Clock from the plan, as i think passing now as a function parameter gives the same testability.
  4. I will go with Option A for now, Option B may be too messy currently.
  5. Yup, please adhere to TypeScript source as of right now.
  6. Yup, same with No. 8

  The rest is fine thank you

**AI Output 2:** Installed Zod 4.6.7 through terminal, made edits to package.json and many other config files. (full log can be seen @ai-logs/02-shared-schemas.txt)

**What I changed / checked:**
- Determined how status transitions are handled: going from Pending <-> In Progress -> Completed
- Standardized formatting for status codes to lowercase.
- Allowed AI to implement "Valid Due Date" rule outside of schema, but prevented it from adding a Clock feature
- Weighed between Option A and Option B for sorting by priority, went with Option A for safer implementation and better adherence to DRY principles.
- Ensured that the AI refers to TypeScript source.
- Allowed AI to update CLAUDE.md and ARCHITECTURE_PLAN.md to reflect most recent changes.

### 4. Server Setup (Claude Code, plan + manual mode)

**Asked:** Ok you can now begin with step 3 of @docs/ARCHITECTURE_PLAN.md , server config, db, migrations and seeds, and the repo. Create a zod-validated env and env.example, better-sqllite3 connection, migration 001_init.sql (orders, indexes on status and due date), seed script with about 10 orders. Write only the OrderRepository interface and stop, I will manually write the GET route. Refer to the data model in @README.md for the database.

**AI Output 1:** Asked me different design decision it had to confirm with me before implementation.

**My Response 1:**
- 1. I choose Async so the first option, and use Express 5.
  2. Reset and reseed, use due dates relative to the current date for more realistic testing, seeding only happens when running npm run db:seed
  3. Only what's used now, and make sure DB file under server/data
  4. Yes, mirror the rules, and comment pointing to the shared constants.

- **AI Output 2:** AI added infrastructure for SQL database, added seeding, and better-sqlite3 connection (full log @ai-logs/03-server-setup).

**What I changed / checked:**
- Server uses Express 5 because it automatically passes errors form async routes to error handler, previous versions of Express dont.
- Reset and reseed: Uses due dates relative to current date, more realistic demo when using it. Seeding only happens with npm run db:seed
- Env scope: No need for JWT_SECRET due to no auth
- The database follows the table model in README.md, constants 120 and 1000000 appear both in TS and SQL, so must be commented
- Specified the AI to pass 'now' into repository, it wasnt doing it before, to better reflect "time-dependant" functions

### 5. App Skeleton (Claude Code, plan + manual mode)

**Asked:** Plan the app skeleton in step 5 of @docs/ARCHITECTURE_PLAN.md , without the order routes. Include the following: common/errors.ts (AppError hierarchy: ValidationError, NotFoundError, InvalidStatusTransitionError), middleware/error-handler.ts (maps errors to the ApiErrorBody shape in shared/), middleware/not-found.ts, middleware/validate.ts (Express 5 makes query read-only, so pass parsed data via res.locals), app.ts with createApp(deps), server.ts (loadEnv -> openDatabase -> runMigrations -> listen, with graceful shutdown), containers.ts, helmet, CORS for the Vite dev URL (add CORS_ORIGIN to the env schema and .env.example), and GET /api/health. Add a dev script using tsx watch. Leave a clearly marked place in createApp and container.ts where I will mount my order router. Do not write the SQLite repository, service, controller, or order routes. List the design decisions that need my approval first.

**AI Output 1:** Asked me 4 different design decision it had to confirm with me before implementation.
- 1. Express 5 makes req.query read-only. Where should validate() put the parsed data for your order controllers to read?
- 2. How should the marked place for mounting your order router look in createApp and container.ts?
- 3. What should GET /api/health check?
- 4. express.json() raises its own errors for malformed JSON (400) and oversized bodies (413), and the shared ErrorCode union has no exact code for them. How should they map?

**My Response 1:**
- 1. Chose recommended option: (
     All in res.locals (Recommended)
     body, query and params all go to res.locals.validated. req.* stays raw. One place to read from, and a ValidatedHandler<typeof schemas> type gives the controller the parsed types.)
  2. Chose recommended option: (Commented placeholder (Recommended)
     A clearly marked TODO block in both files. When you're ready you add a required `orderRouter: Router` to AppDeps, and the compiler then makes container.ts supply it. No dead code paths.)
  3. Chose recommended option: (Process + DB ping (Recommended)
     Runs `SELECT 1` through an injected checkDatabase() function. Returns 200 { status: 'ok' }, or 503 if the database is unusable. It's public (no token), and the app still doesn't import SQLite directly.)
  4. Chose recommended option: Reuse VALIDATION_ERROR (Recommended)
     Malformed JSON → 400 and too large → 413, both with code VALIDATION_ERROR and a clear message. No change to shared/.

**AI Output 2:** AI created plan to add frontend skeleton, includes: error handling middleware, validation middleware, containers, CORS

**What I changed / checked:**
- Handled issue with Express 5 regarding req.query and TypeScript strict handling, ensures all req.* commands are valid and do not return TypeError
- Checked npm internal error, due to arborist bug triggered by workspace install, fixed by running plain npm install
- Accepted AI's recommendation to handle 4xx status errors, making them a dedicated VALIDATION_ERROR instead of 500 (Internal Server Error)

### 6. Implement GET api endpoint (Claude Code, plan + manual mode)

**Asked:** Implement GET /api/orders only (no POST, PATCH or auth). Plan first and wait for my approval, the same as step 5.

Build it bottom-up, following docs/ARCHITECTURE_PLAN.md and the existing patterns:

SqliteOrderRepository implementing the existing OrderRepository interface's list method. Parameterized queries only. Pagination via LIMIT/OFFSET plus a separate COUNT(*) that uses the same WHERE clause. Whatever filters listOrdersQuerySchema defines become optional WHERE fragments. Sorting goes through a whitelist map from sort key to column name, never interpolating user input. Map snake_case rows to the shared camelCase Order type in one function.
OrderService that depends on the OrderRepository interface, not the SQLite class.
Controller typed with ValidatedHandler<typeof schemas> that reads res.locals.validated.query.
createOrderRouter(controller) following the pattern of createHealthRouter, using validate({ query: listOrdersQuerySchema }).
Fill in both ORDERS MODULE blocks: make orderRouter required in AppDeps and wire it in container.ts.

Use only what's already in shared/. If something's missing (e.g. a paginated response type), ask before adding it.

Verify with typecheck, lint and format, then curl (use curl.exe, I'm on Windows): the default list, page 2, each filter, an invalid sort key, and ?page=abc → 400.

When finished, give me a short explanation of each file: what it does and why it's in that layer. I need to explain this in an interview.

**AI Output 1:** Asked me 2 different design decision it had to confirm with me before implementation.
- 1. shared/ has PaginatedResponse<T> and OrderDto, but OrderDto requires `priorityScore`, and no calculatePriority exists yet. What should GET /api/orders return for each row?
- 2. `class SqliteOrderRepository implements OrderRepository` won't compile unless all 4 methods exist (findMany, findById, create, updateStatus). This step only needs findMany. How should I handle the other three?

- **My Response 1:**
- 1. Chose recommended option: Order, no score (Recommended)
     Return PaginatedResponse<Order> (OrderDto minus priorityScore) for now. Uses only existing shared types. Adding the score later only adds a field, so nothing breaks. The formula is its own decision with its own unit tests.
  2. Chose recommended option: Stub, throw (Recommended)
     findMany gets a real implementation. findById, create and updateStatus throw Error('Not implemented') until POST/PATCH arrive. No routes call them, so nothing can reach the stubs, and no untested SQL ships.

**AI Output 2:** AI implemented files for each layer of the system from the repository -> service -> controller -> router (full log in docs/ai-logs/05-get-api-endpoint.txt)

**What I changed / checked:**
- Prevented AI from adding unnecessary improvements

### 7. Implement POST api endpoint (Claude Code, plan + manual mode)

**Asked:** Implement POST /api/orders only (no PATCH, auth or priority score). Plan first and wait for my approval, the same as before.

Extend the existing order module files from the GET step rather than creating parallel ones, following docs/ARCHITECTURE_PLAN.md and the existing patterns, bottom-up:

Repository: replace the create stub in SqliteOrderRepository with a real implementation. Use a parameterized INSERT and return the saved order (via RETURNING or a re-read, your choice, but explain why). Reuse toOrder for the mapping. Leave the findById and updateStatus stubs alone unless create needs one of them.
Service: add create. The server sets id, createdAt and the initial status (pending). The client can't choose them, even if the body includes them.
Controller: add a handler typed with ValidatedHandler, reading res.locals.validated.body, responding 201 with the saved order.
Router: router.post('/', validate({ body: <shared create schema> }), ...).

Use only what's already in shared/. If something's missing, ask before adding it. If you'd add a Location header, list it as a decision for me.

Verify with typecheck, lint and format, then curl.exe (I'm on Windows, so put the JSON bodies in temp files to avoid PowerShell quoting issues): a valid order → 201 with the saved order; then GET shows total +1; quantity: -5 → 400 with path: "quantity"; a missing required field → 400; malformed JSON → 400; a body with status: "completed" still saves as pending. Tell me if testing adds rows to my dev DB and how to reseed.

When finished, give me a short explanation of each changed file: what it does and why it's in that layer. I need to explain this in an interview.

**AI Output 1:** Asked me 2 different design decision it had to confirm with me before implementation.
- 1. shared/src/order.schemas.ts defines createOrderSchema as z.strictObject, with a comment saying unknown keys like `status` are rejected, not dropped. So your test 'body with status: "completed" still saves as pending' would actually return 400 (Unrecognized key: "status"). Which behaviour do you want?
- 2. CLAUDE.md says the service enforces 'due date not in the past' using a `now` parameter. Your request doesn't mention it. Include it in this POST step?

**My Response 1:**
- 1. Chose recommended option: Keep strict (Recommended)
     No change to shared/. status/id/createdAt in the body → 400 VALIDATION_ERROR. I adjust that curl check to expect 400. The client finds out about its mistake instead of having fields silently ignored, and the service still picks only the allowed fields as a second safeguard.
  2. Chose recommended option: Include it (Recommended)
     OrderService.create(input, now) throws ValidationError (400, path "dueDate") when dueDate < today (UTC). Today is allowed. Controller passes new Date(). Adds one extra curl check.

- **AI Output 2:** AI added layer that connects repo with frontend to allow for order creation (full log in docs/ai-logs/06-post-api-endpoint.txt)

- **What I changed / checked:**
- Prevented AI from adding unnecessary improvements
- Ensured AI to keep strict typing
- Included the now parameter during implementation of POST api endpoint.

### 8. Implement PATCH api endpoint (Claude Code, plan + manual mode)

- **Asked:** Implement PATCH for order status only (no auth or priority score). Plan first and wait for my approval, the same as before.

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

**AI Output 1:** Asked me a design decision it had to confirm with me before implementation.
- 1. PATCH /api/orders/:id with the status the order already has (e.g. pending → pending): what should it return?

**My Response 1:**
- 1. Chose recommended option: 409 (Recommended)
     No special case: pending → pending isn't in ORDER_STATUS_TRANSITIONS, so canTransitionStatus already rejects it and the response is 409 INVALID_STATUS_TRANSITION. The client only shows legal moves, so a same-status request means the UI is stale, e.g. another manager already moved the order. That manager gets told instead of a silent success.

- **AI Output 2:** AI implemented functional data flow to allow user to update order status (full log in docs/ai-logs/07-patch-api-endpoint.txt)

**What I changed / checked:**
- Prevented AI from adding unnecessary improvements
- Finalized what should happen when a status is updated to the same status


### 9. Priority Score integration (Claude Code, plan + manual mode)

- **Asked:** Add the priority score to orders (no auth, no tests yet). Plan first and wait for my approval, the same as before.

Follow the formula and rules in the brief, docs/ARCHITECTURE_PLAN.md and CLAUDE.md. If the formula isn't fully written down, list the gaps as decisions for me rather than inventing them.

Points to cover in the plan:

Computed vs stored: if the score depends on the current date (e.g. days until due), I expect it to be computed when read, using now passed in from the controller, not stored in the database where it would go stale. Confirm or explain otherwise.
Where it lives: the calculation is business logic, so it belongs in the service layer or the order.mapper.ts the architecture plan mentions, as a pure function that takes now, not in SQL or the controller.
shared/ changes: adding priorityScore to the shared Order DTO is fine, but list exactly what changes in shared/.
Sorting by priority: if the brief or plan expects ?sort=priority, explain how that works with a computed score and list it as a decision for me.

GET, POST and PATCH responses should all include the score.

Verify with typecheck, lint and format, then curl.exe: GET shows a score on every order, POST and PATCH responses include it, and work out two orders' scores by hand to confirm they match the formula. Remind me to reseed if anything changes data.

When finished, give me a short explanation of each changed file for the interview, including why the score is computed rather than stored.

**AI Output 1:** Asked me 3 different design decisions it had to confirm with me before implementation.
- 1. The brief gives no priority formula, only 'higher quantity and closer due date = higher priority'. Which formula should calculatePriority(order, now) use?
- 2. What priority score should completed orders get? (Completed is terminal, so no work is left.)
- 3. How should overdue orders score in the due-date part of the formula?

**My Response 1:**
- 1. Chose recommended option: Weighted 0–100 (Recommended)
Integer 0–100. 70% due-date urgency (linear over a 30-day horizon; due today or overdue = full urgency) + 30% quantity (log10 scale up to QUANTITY_MAX, so 10 vs 10,000 still differ). Bounded, explainable, easy to work out by hand.
- 2. Chose recommended option: Always 0 (Recommended)
Nothing left to do, so they drop to the bottom of any priority view. Keeps priorityScore a plain number (no null in the DTO).
- 3. Chose recommended option: 
Cap at max (Recommended)
Overdue counts the same as due today (full urgency). Keeps the score within 0–100, and overdue status can be shown separately in the UI.

- **AI Output 2:** AI added the priority score feature, not a fully fledged ML model in this version, using a dedicted formula to calculate features and prioritize orders (full log in docs/ai-logs/08-priority-score.txt)

**What I changed / checked:**
- Standardize what formula it should use for priority score
- Ensure that completed priority score is always 0
- Ensure that overdue order is counted as due today.