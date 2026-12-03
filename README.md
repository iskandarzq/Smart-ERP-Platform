# Smart-ERP-Platform
Dashboard for managers to efficiently supervise company production orders.



## Future improvements

These were considered during design and deliberately left out to keep the prototype
within the brief's 4–6 hour scope.

| Improvement | Why it matters | Why not now |
| --- | --- | --- |
| Optimistic concurrency (`version` column, 409 on conflict) | Two managers updating the same order at once would no longer overwrite each other silently | Single-user demo; the error handler already supports 409, so it's a small addition |
| Roles (manager / viewer) | Lets read-only staff see orders without changing them | Auth is optional in the brief; the users table could gain a `role` column without other changes |
| Rate limiting on `POST /api/auth/login` | Slows down password-guessing attacks | Only matters once the API is publicly deployed |
| Structured logging with request IDs (e.g. pino) | Lets one request be traced through logs in production | Console logging is enough for local development |
| Build step for `shared/` | Lets the server ship as compiled JavaScript | `shared/` exports TypeScript source, which tsx, ts-jest and Vite all read directly |
| Sort orders by priority score (`sort=priority`) | Managers could see the most urgent orders first across all pages | The score is computed per row in TypeScript; sorting across pages would mean repeating the formula in SQL (`julianday`) and testing that both match |
| Card layout for the order table on mobile | Easier to read on small screens | A horizontally scrollable table meets the responsive requirement |