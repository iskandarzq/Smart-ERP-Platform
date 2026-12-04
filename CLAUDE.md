Scope: The project is a Production Order Dashboard for SuDu AI's ERP platform. It will allow managers to view, create, read and update production orders. It should include a frontend interface, API to connect API, and database integration.

Implementation plan: docs/ARCHITECTURE_PLAN.md (follow its step numbers).

Stack: Vue.js for frontend, Pinia for state management, Backend API using Express.js, Use SQLite as lightweight database option, Create dedicated repo to communicate with database, JWT-based authentication, Jest Framework for backend testing

Layers: Frontend layer, Backend layer, Database Layer

Working Rules: Only implement the step I ask for, TypeScript strict, adhere to clean coding practices (DRY, SOLID, etc), explain non-obvious decisions, recommend improvements but do not implement them until allowed

## Decisions

- Monorepo with npm workspaces: shared/, server/, client/. Zod schemas, the OrderStatus
  values and DTO types are defined once in shared/ and imported by both client and server.
  shared/ exports its TypeScript source directly (no build step).
- Auth: JWT, login only. POST /api/auth/login, users stored with bcrypt hashes, one seeded
  manager account. All /api/orders routes require a valid token. No registration, no roles.
- No DELETE endpoint: the brief only asks for list, create and update status.
- Order status codes are lowercase: pending, in_progress, completed. Display labels live in
  the client. Statuses are `as const` arrays, not TS enums.
- Status transitions: pending → in_progress; in_progress → pending | completed; completed is
  terminal. Defined once in shared/ (`canTransitionStatus`); illegal moves return 409.
- Time: no Clock abstraction. Time-dependent functions take `now` as a parameter (e.g.
  `calculatePriority(order, now)`, the "due date not in the past" check in the service).
- Priority score is computed per row, never stored. No `sort=priority` for now: list sorting
  is `dueDate` (asc, default) or `createdAt` (desc). Priority sorting is a future improvement.

## Testing

- Server: Jest + Supertest, against an in-memory SQLite database (never the real DB file).
- Client (optional): Vitest + Vue Test Utils.
