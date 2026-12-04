# Smart-ERP-Platform

Dashboard for managers to efficiently supervise company production orders.

## Data model: orders

| Column       | Type                 | Rule                                        | Why                                                                                                     |
| ------------ | -------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| id           | UUID                 | generated randomly by repo                  | UI will show short form for user convenience, UUID prevents clashing with different tables and services |
| product_name | TEXT                 | required, max 120 characters                | 120 characters is a realistic limit for names                                                           |
| quantity     | INTEGER              | whole number, > 0, max 1000000              | Prevents extremely large values and typos                                                               |
| status       | TEXT                 | pending, in_progress, completed             | Standardized codes keep stored data stable if label changes                                             |
| due_date     | TEXT (YYYY-MM-DD)    | valid calendar date; past dates not allowed | Prevents user making an order with a past date; rule only applies during order creation                 |
| created_at   | TEXT (ISO timestamp) | set by the server                           | Gives sort option for time of creation                                                                  |
| updated_at   | TEXT (ISO timestamp) | set by the server on every change           | Supports concurrency check in future improvements                                                       |

### Allowed status changes

pending → in_progress\
in_progress → pending | completed\
completed → (none: terminal)

## Future improvements

These were considered during design and deliberately left out to keep the prototype
within the brief's 4–6 hour scope.

| Improvement                                                | Why it matters                                                                             | Why not now                                                                                                                                         |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Optimistic concurrency (`version` column, 409 on conflict) | Two managers updating the same order at once would no longer overwrite each other silently | Single-user demo; the error handler already supports 409, so it's a small addition                                                                  |
| Roles (manager / viewer)                                   | Lets read-only staff see orders without changing them                                      | Auth is optional in the brief; the users table could gain a `role` column without other changes                                                     |
| Rate limiting on `POST /api/auth/login`                    | Slows down password-guessing attacks                                                       | Only matters once the API is publicly deployed                                                                                                      |
| Structured logging with request IDs (e.g. pino)            | Lets one request be traced through logs in production                                      | Console logging is enough for local development                                                                                                     |
| Build step for `shared/`                                   | Lets the server ship as compiled JavaScript                                                | `shared/` exports TypeScript source, which tsx, ts-jest and Vite all read directly                                                                  |
| Sort orders by priority score (`sort=priority`)            | Managers could see the most urgent orders first across all pages                           | The score is computed per row in TypeScript; sorting across pages would mean repeating the formula in SQL (`julianday`) and testing that both match |
| Card layout for the order table on mobile                  | Easier to read on small screens                                                            | A horizontally scrollable table meets the responsive requirement                                                                                    |
