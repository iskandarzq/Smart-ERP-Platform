# AI Usage Transparency
- Architecture diagram (Drew it manually, AI pointed at improvements and errors)
- Git commands (I manually input git commands, AI helps with errors)
- Written documents (Design choices and reasoning are typed with hand, AI   helps with drafting, formatting and wording)
- Planning (Used AI for folder structure and order of implementation)
- Coding (Used AI to generate code, edit code by hand and chose optimal implementation options to best fit requirements)


### 1. Architecture review (Claude Code, plan mode)
- **Asked:** read @docs/CLAUDE.md  and  @docs/BRIEF.md . Review my planned architecture @docs/Architecture.png   against the brief: point out any requirements I have missed, risks, or anything you would structure differently. Propose a professional structure for server/ and client/ to set up for proper implementation. Don't implement any code yet.
- **AI Recommendation** Procured a plan to set up the project in a professional manner.
- **My decisions** Decided that Zod Schemas, OrderStatus enum and DTO types live in shared workspace to keep validation consistent. Ensured that JWT auth is only for seeded login, without requiring a dedicated login feature.
- **Verified by** Read each suggestion each brief, checked .gitignore using git status

### 2. Root Tooling (Claude Code, manual mode)
- **Asked:** Implement step 1 only (root tooling, workspaces, tsconfig base, fixed .gitignore, git init). Stop when done."
- **AI Produced** Proceeded to implement step 1 of plan, mostly config files and json (full log can be seen in ai-logs/01-architecture-review.txt)
- **What I changed / checked** Checked the files it implemented, checked if bash commands it used was necessary or not

### 3. Shared Schemas and types (Claude Code, manual mode)
- **Asked:** Continue with the second step of the @docs/ARCHITECTURE_PLAN.md  for shared schemas and types. Wait for me to approve design decisions."
- **AI Output 1** Asked me different design decision it had to confirm with me before implementation.
- **My Response 1**
- 1. Yes I agree with this rule set
  2. Go ahead with making the codes for each status lowercase.
  3. I believe it is sensible for this rule to be kept out of the schema, however, you do not need to implement the Clock from the plan, as i think passing now as a function parameter gives the same testability.
  4. I will go with Option A for now, Option B may be too messy currently.
  8. Yup, please adhere to TypeScript source as of right now.
  9. Yup, same with No. 8

  The rest is fine thank you
- **AI Output 2** Installed Zod 4.6.7 through terminal, made edits to package.json and many other config files
- **What I changed / checked**
- Determined how status transitions are handled: going from Pending -> In Progress -> Completed
- Standardized formatting for status codes to lowercase.
- Allowed AI to implement "Valid Due Date" rule outside of schema, but prevented it from adding a Clock feature
- Weighed between Option A and Option B for sorting by priority, went with Option A for safer implementation and better adherence to DRY principles.
- Ensured that the AI refers to TypeScript source.
- Allowed AI to update CLAUDE.md and ARCHITECTURE_PLAN.md to reflect most recent changes.
