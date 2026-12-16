# GitHub workflow config

<!--
Copy this file to `.claude/github-workflow.md` in a repository that uses
the github-workflow plugin, then fill in what applies. Every field is
optional: delete what you don't need, and the skills auto-detect the
rest (see the plugin's references/project-context.md). Commit it — it
contains no secrets, only names and locations of secrets.
-->

## Repository

- **Base branch:** main            <!-- protected; changes arrive by PR -->
- **Companion repos:** owner/other-repo — what it is and when an issue belongs there
- **Default assignee:** github-login
- **Audience:** who the end users are, e.g. "office staff", "customers"

## Planning

- **Board:** user:github-login / 4        <!-- or org:name / N; "none" if unused -->
- **Phase source:** board-field:Phase     <!-- milestone | board-field:<name> | title-prefix:<regex> | none -->
- **Phase ID in titles:** `P<n>.<m> — ` prefix on every issue title
- **Board fields:** Status (Backlog, Ready, In progress, In review, Done, Blocked), Priority (High, Medium, Low), Owner (agent, human)
- **Roadmap:** docs/roadmap.md
- **Spec:** docs/SPEC.md — cite sections as `§N`
- **Critical path:** issues or phases that outrank Priority when choosing the next issue (e.g. the deploy chain)

## Architecture

- **Architecture page:** docs/architecture.md   <!-- C4 + sequence diagrams in Mermaid. Write "none" to opt out: every PR then reports "Architecture page: opted out" and nothing else runs. -->
- **Architecture sources:** `infra/*.tf`, `Dockerfile`, `src/routes/`, `db/migrations/` — where update-architecture finds the deployed parts, routes, jobs, and data model
- **Container grouping:** how to split the container diagram, e.g. "outside AWS / inside AWS, and inside it the shared account vs. this app's account"
- **Diagram check:** `node scripts/check-diagrams/check.mjs docs/*.md`   <!-- An example of a script the repo would provide; the plugin ships none. It must parse every Mermaid block and exit non-zero on a broken one. Omit this line to use the Mermaid CLI via npx, which downloads a headless Chromium on first run. -->
- **Owned elsewhere:** pages to read but never edit, e.g. a platform team's reference docs

## Checks

```bash
npm run lint
npm run typecheck
npm test
```

- **Caveats:** e.g. "`npm run build` fails in a worktree without .env.local — environment artifact, not a defect"; "the test runner only collects `tests/**/*.test.ts`, so no `.tsx` is exercised — UI changes need a browser check"

## Sensitive data

- **Secrets (by name and location, never value):** `.env.local` (`DATABASE_URL`, …), Secret Manager in `<project>`
- **Extra secret scan pattern:** `my-company-token-[0-9a-f]{32}`
- **Customer / staff data:** tables or files holding PII, e.g. `reservations` (names, emails, phones), `users`
- **Synthetic example row:** `Jane Example | jane@example.com`
- **Unpatched-vulnerability examples for this app:** e.g. a mutating action missing its auth guard, a role-escalation path

## Human-only changes

| Path / action | What a human must do |
|---|---|
| `db/schema.sql` | run `npm run db:apply`, dev database first |
| `Dockerfile`, `next.config.ts`, env vars | deploy |
| new dependency in `package.json` | approve before it is added |

## Deploy targets

| Environment | Read-only command that shows what is running | Commit stamp |
|---|---|---|
| Staging | `gcloud run services list --project <staging> --region <region> --format …` | `commit-sha` revision label |
| Production | `gcloud run services list --project <prod> --region <region> --format …` | `commit-sha` revision label |

- **Access:** who can reach each URL and what gates them

## Labels

- **ops** — needs a change to live infrastructure; used alongside a kind label
- **verification** — a manual check of a live system that changes nothing

## Agent-prompt constraints

Point at the CLAUDE.md sections an issue's agent prompt should carry,
or list the rules directly:

- e.g. "No DDL against the shared database and no deploys without human approval"
