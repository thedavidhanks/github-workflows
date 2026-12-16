# Project context — how every skill learns about the repo

The skills in this plugin are project-agnostic. They never hard-code a
repository, board, deploy target, or command. Before doing anything
else, each skill builds a **project context** from three sources, in
this order of precedence:

1. **The per-repo config file** `.claude/github-workflow.md`, if it
   exists. It is optional; a template ships with this plugin at
   `templates/github-workflow.md`. Values in it win.
2. **The repo's `CLAUDE.md`** (and any file it points to). Project
   rules — what is secret, what is customer data, what only a human
   may do, coding constraints — come from here when the config file is
   silent.
3. **Auto-detection**, below. Use it for anything still unknown.

If a value matters for the task and none of the three yields it, ask
the developer once, then suggest adding it to `.claude/github-workflow.md`
so the next run doesn't have to.

Gather only what the current skill needs. Don't print the context back
to the developer unless something in it is surprising.

## Auto-detection

```bash
# Repository, owner, visibility, default branch
gh repo view --json nameWithOwner,owner,visibility,defaultBranchRef,url \
  --jq '{repo:.nameWithOwner, owner:.owner.login, visibility, base:.defaultBranchRef.name, url}'

# Current branch
git branch --show-current

# Check commands — read package.json scripts (or Makefile, pyproject, etc.)
node -e 'const s=require("./package.json").scripts||{};console.log(Object.keys(s).join("\n"))' 2>/dev/null

# GitHub Project boards owned by the repo owner, and which ones hold this repo's issues
gh project list --owner <owner> --format json --jq '.projects[] | "\(.number)\t\(.title)"'

# Milestones (one possible phase source)
gh api repos/<owner>/<repo>/milestones?state=all --jq '.[] | "\(.number)\t\(.state)\t\(.title)"'

# Labels that already exist
gh label list --limit 100

# Deployment environments GitHub knows about (may be empty)
gh api repos/<owner>/<repo>/environments --jq '.environments[].name' 2>/dev/null
gh api repos/<owner>/<repo>/deployments --jq '.[0:5][] | "\(.environment)\t\(.sha[0:7])\t\(.created_at)"' 2>/dev/null
```

`gh project` and board field queries need the `project` token scope. A
`missing required scopes` error means `gh auth refresh -s project`, not
a different query. If `gh` is signed out (`gh auth status`), tell the
developer to run `gh auth login` in their own terminal — it is
interactive, don't drive it.

## The values the skills use

| Key | Meaning | Auto-detect fallback |
|---|---|---|
| **repo** | `owner/name` | `gh repo view` |
| **base branch** | Protected trunk every change reaches by PR | `defaultBranchRef` (`main` or `master`) |
| **visibility** | `PUBLIC` / `PRIVATE` / `INTERNAL` | `gh repo view` |
| **companion repos** | Other repos that share data or ship together | none |
| **default assignee** | Login used when the developer names no one | repo owner's login |
| **board** | GitHub Project (owner + number) tracking the issues | the single project containing this repo's issues; none if zero or ambiguous |
| **phase source** | Where an issue's phase comes from: `milestone`, `board-field:<name>`, `title-prefix:<regex>`, or `none` | first that yields values: milestones → a board single-select field named `Phase` → a `^P\d+(\.\d+)*` title prefix → `none` |
| **roadmap path** | The roadmap page | `docs/roadmap.md` |
| **spec path** | The requirements document, if any | none (look for `docs/*SPEC*.md`) |
| **architecture path** | The architecture page: description, C4 diagrams, sequence diagrams. `none` opts the repo out: update-architecture records its check and does nothing else, and project-status skips the page | `docs/architecture.md` (also look for `docs/ARCHITECTURE.md`, `ARCHITECTURE.md`) |
| **architecture sources** | Where the deployed and callable parts are defined, for update-architecture to read | infrastructure as code (`*.tf`, compose, serverless/CDK/k8s/helm), Dockerfiles, CI/deploy workflows, entry points and route/page/job directories, migrations or schema, external API clients |
| **container grouping** | How to split the container diagram into `subgraph`s | by where things run: a laptop, a cloud account, a vendor's service |
| **diagram check** | Command that parses every Mermaid block under `docs/` and fails on a broken one | none; update-architecture falls back to the Mermaid CLI via `npx` |
| **owned-elsewhere pages** | Docs the skills may read but never edit (a platform's or vendor's reference) | none |
| **audience** | Who the end users are, for plain-English writing | "users"; take a better noun from README/CLAUDE.md |
| **checks** | Commands that must pass before a PR | `lint`, `typecheck`, `test` scripts that exist in package.json, run with the repo's package manager |
| **checks caveats** | Known environment artifacts (e.g. build fails in a worktree) and what the test runner does **not** cover | none |
| **secret scan pattern** | Extended regex that must not appear in a diff or issue | the default below |
| **sensitive data** | Named secrets, and tables/files holding customer or staff PII | from CLAUDE.md |
| **human-only changes** | Path patterns and actions an agent may prepare but a human must apply (schema/DDL, deploy, infra, new dependencies) | the default below |
| **deploy targets** | Environments and the read-only command that shows what each runs | GitHub deployments/environments; else `unknown` |
| **merge policy** | Who merges | a human; agents never run `gh pr merge` |

### Default secret scan pattern

```
postgres(ql)?://[^ ]*:[^ ]*@|mysql://[^ ]*:[^ ]*@|mongodb(\+srv)?://[^ ]*:[^ ]*@|BEGIN [A-Z ]*PRIVATE KEY|AIza[0-9A-Za-z_-]{20,}|"private_key"|ghp_[0-9A-Za-z]{30,}|github_pat_|sk-[A-Za-z0-9]{20,}|xox[baprs]-|AKIA[0-9A-Z]{16}|__session=|service_account
```

Add the project's own patterns from the config file.

### Default human-only paths

```
^\.env|(^|/)schema\.sql$|^db/|^migrations/|^scripts/db/|^Dockerfile$|^\.github/workflows/|^infra/|^terraform/|next\.config\.|vercel\.json$|firebase\.json$
```

plus any new dependency in `package.json` (or the language's manifest).
Treat these as "a merge alone does not deliver this" — they go in the
PR body, they are never silently applied.

## Linking conventions (all skills)

- Outside a `Closes #N` line, never write a bare `#N`. Write
  "Issue #N" or "PR#N", linked to `<repo url>/issues/N` or
  `<repo url>/pull/N`. Bare numbers are ambiguous once a project has
  companion repos.
- Commits are seven characters, linked to `<repo url>/commit/<sha>`.
- Dates are `YYYY-MM-DD`; times are UTC.

## Public repositories

When **visibility** is `PUBLIC`, every issue, PR, comment, edit, and
committed file is world-readable, indexed, and permanent (edit history
and notification emails keep the original). Secrets, real customer or
staff data, and exploit recipes for unpatched vulnerabilities never go
into any of them. A private repo still gets the secret and PII rules —
only the vulnerability rule relaxes.
