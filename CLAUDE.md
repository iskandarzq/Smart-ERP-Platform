Scope: The project is a Production Order Dashboard for SuDu AI's ERP platform. It will allow managers to view, create, read and update production orders. It should include a frontend interface, API to connect API, and database integration.

Stack: Vue.js for frontend, Pinia for state management, Backend API using Express.js, Use SQLite as lightweight database option, Create dedicated repo to communicate with database, JWT-based authentication, Jest Framework for backend testing

Implementation plan: docs/ARCHITECTURE_PLAN.md (follow its step numbers).

Layers: Frontend layer, Backend layer, Database Layer

Working Rules: Only implement the step I ask for, TypeScript strict, adhere to clean coding practices (DRY, SOLID, etc), explain non-obvious decisions, recommend  improvements but do not implement them until allowed

    ## Decisions
    - Monorepo with npm workspaces: shared/, server/, client/. Zod schemas, the OrderStatus
    values and DTO types are defined once in shared/ and imported by both client and server.
    shared/ exports its TypeScript source directly (no build step).
    - Auth: JWT, login only. POST /api/auth/login, users stored with bcrypt hashes, one seeded
    manager account. All /api/orders routes require a valid token. No registration, no roles.
    - No DELETE endpoint: the brief only asks for list, create and update status.

    ## Testing
    - Server: Jest + Supertest, against an in-memory SQLite database (never the real DB file).
    - Client (optional): Vitest + Vue Test Utils.