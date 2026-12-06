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

### 10. Frontend Setup (Claude Code, plan + manual mode)

- **Asked:** Build the Vue frontend in client/. Plan first and wait for my approval, the same as before. Do it in two parts and stop after Part 1 so I can review and commit.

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

**AI Output 1:** AI did not have any design decisions to ask, presented plan to set up frontend.

**My Response 1:**

- Approved the plan created by Claude, and added two specifications:
  "setPage should clamp to 1…totalPages."
  "Make sure loading resets in a finally, so it can't get stuck on true if something unexpected throws."

- **AI Output 2:** Proceeded with its plan along with the two specified changes (full log in docs/ai-logs/10-frontend-setup.txt)

**What I changed / checked:**

- Ensured that the AI added two more requirements into its plan (clamping setPage, make sure loading uses a finally)
- Asked the AI to clarify these three things it added:
  What are ref and computed used for here?
  How does the request counter stop an old response from overwriting a newer one?
  Why does createOrder rethrow its error instead of storing it in error?

### 11. Frontend Development (Claude Code, plan + manual mode)

- **Asked:** Part 1 is committed. Keep the last-page fallback and UNEXPECTED_ERROR. Go ahead with Part 2 as written in my original prompt: plan first and wait for my approval.

One small addition: when the proxy returns 502, 503 or 504, show "The API server isn't responding. Is it running?" instead of the generic HTTP message. Reviewers who forget to start the server will see a helpful message.

Skip concurrently. I'll document the two-terminal setup in the README.

**AI Output 1:** Asked me 1 design decision it had to confirm with me before implementation.

- 1. The "due date not in the past" rule currently lives only in the server's OrderService, not in shared/'s createOrderSchema. In your manual test (quantity -5 and a past date), client-side validation stops at the quantity error and never sends the request, so the past-date error only appears after quantity is fixed. How should the client handle the past-date rule?

**My Response 1:**

- 1. Chose recommended option: Shared helper (Recommended)
     Add a small exported check + message to shared/ (e.g. isPastDueDate(dueDate, now) and DUE_DATE_PAST_MESSAGE) and switch OrderService.create to use it. One rule, both sides, both errors shown at once. Touches shared/ and server/ (one small edit each).

- **AI Output 2:** Ai proceeded with its plan to develop the rest of the frontend. Verified checks, bundle size and curl through the localhost after reseeding. It gave the list of items that it changed after its own plan, giving a reason for each one, and thoroughly explained each layer. It also gave a checklist of things that I must confirm before commiting to github (full log in docs/ai-logs/10-front-end-development.txt) .

**My Response 2:**

- "wait how do i actually run the app". I wanted to ask how to actually run the app, due to being unfamiliar with this frontend environment.

- **AI Output 3:** Ai gave me instructions on how to run it, first by running "npm install"
  and the by reseeding with "npm run db:seed -w server". Then , two terminals must be opened, one using "npm run dev -w server" and the other with "npm run dev -w client".

**My Response 3:**

- 1. "thank you, most of them work, but how do i do number 6 on the checklist actually? do i need to make orders until i can press next? and how do i do number 8?". I went through the whole checklist, and ran into problems with performing 6 and 8.

- **AI Output 4:** Ai gave me instructions on how to perform these checks.
  Number 6 involves opening console on browser and typing"
  "const orders = document.querySelector('#app').**vue_app**.config.globalProperties.$pinia._s.get('orders');
  orders.limit = 3;
  orders.fetchOrders();"
  Number 8 involves setting browser width to iPhone SE (375 x 667) through device toolbar.

**My Response 4:**
"alright thanks i can confirm step 6, but step 8 im still quite confused. when setting dimensions to iphone, i only see a portion of ui, and must scroll and use arrow keys to move around and see it, is it meant to look like this?". I was able to confirm check 6, but ran into a problem with check 8, as the UI was not properly fitted into the low resolution for iPhone SE.

- **AI Output 5:** AI proceeded to fix the bug that I checked. The page laid itself out at 756px on a 375px screen, causing the UI to be zoomed out.(This was caused both by a css-grid bug that forced the page to grow to 704px and a hidden text box that also widened the page to 591px). The AI assumed it was correct without checking it, so it admitted fault and fixed it promptly.

**My Response 5:**
"alright thanks, i can use it normally now". Finalized the work.

**Verified by:** the 9-point browser checklist, including the two-tab 409 test.

**What I changed / checked:**

- Following the given checklist:
  1.  Valid order is able to be created, success message appears and row shows due date.
  2.  Entering negative number and past due date both return specified errors.
  3.  Changing status gives correct UI feedback to user; user cannot set status to the same status.
  4.  Orders that are completed have no buttons.
  5.  When opening two tabs, updating status in one tab will update it in the other tab.
  6.  Going to page 2 and then selecting a filter will correctly land on page 1.
  7.  Stopping server will show getaway message for retry button.
  8.  Website is able to fit low resolution mobile interface
  9.  Website is able to be navigated using tab key without a mouse.

### 11. Frontend Development (Claude Code, plan + manual mode)

- **Asked:** Set up backend tests with Jest + Supertest (the brief requires Jest or Mocha and at least two tests). Plan first and wait for my approval, the same as before.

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

**AI Output 1:** Plan was quite short, so AI did not have design decision to ask.

**My Response 1:**

- 1. Approved the given plan by Claude, and set it to manually approve and edit changes.

- **AI Output 2:** Ai proceeded with its plan to develop the the testing for the backend of the app using Jest (full log found in docs/ai-logs/11-app-testing.txt)

**What I changed / checked:**

- Checked that the test passed, and all of them succeeded. No bugs found, Typecheck and lint are clean.
