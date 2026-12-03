# Things I used AI to do
- Most boilerplate code

# Things I didn't use AI to do
- Architecture diagram (AI pointed improvements and errors)
- Written documents
- Git commands
- 


### 1. Architecture review (Claude Code, plan mode)
- **Asked:** read @docs/CLAUDE.md  and  @docs/BRIEF.md . Review my planned architecture @docs/Architecture.png   against the brief: point out any requirements I have missed, risks, or anything you would structure differently. Propose a professional structure for server/ and client/ to set up for proper implementation. Don't implement any code yet.
- **AI Recommendation** Procured a plan to set up the project in a professional manner.
- **My decisions** Carefully read the given plan, ensured it did not code anything, allowed it only to start with step 1.
- **Verified by** Read each suggestion each brief, checked .gitignore using git status

### 2. Root Tooling (Claude Code, manual mode)
- **Asked:** Implement step 1 only (root tooling, workspaces, tsconfig base, fixed .gitignore, git init). Stop when done."
- **AI Produced** Proceeded to implement step 1 of plan, mostly config files and json (full log can be seen in ai-log/01-architecture-review.txt)
- **What I changed / checked** Checked the files it implemented, checked if bash commands it used was necessary or not