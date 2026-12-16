# github-workflows

A Claude Code plugin marketplace with one plugin, **github-workflow**:
an issue → pull request → roadmap workflow for any GitHub repository
whose base branch is protected, plus the agents that do the work.

## The workflow

```
/create-github-issue ──► issue (agent-ready: summary, background, agent prompt, acceptance criteria)
        │
        ▼
code-writer agent ──► feature branch, verified by test-engineer
        │
        ▼
/open-pull-request ──► secret/PII/stray-file scan → checks → human-only changes flagged
        │                → update-roadmap (branch mode) commits any roadmap edit on the branch
        │                → update-architecture (branch mode) commits any diagram edit on the branch
        │                → developer confirms → push + gh pr create
        ▼
human merges the PR ──► "Closes #N" closes the issue; the board follows

/project-status ──► reads roadmap + architecture page + GitHub (issues, PRs, board, deployments)
                    → picks the next issue with next-issue's rules
                    → on disagreement, runs update-roadmap and/or update-architecture (direct mode)

/next-issue ──► just the "what should I work on next" recommendation
```

- **The base branch (`main`/`master`) is protected.** Every change
  arrives by pull request, and a human merges. No skill or agent runs
  `gh pr merge` or merges into the base branch.
- **The roadmap holds intent, GitHub holds status.** `docs/roadmap.md`
  has one paragraph per phase plus "Where the system is today". It never
  lists issues or counts.
- **The architecture page draws the design, GitHub holds status.**
  `docs/architecture.md` holds a description, C4 context, container,
  and component diagrams, and one sequence diagram per process, all in
  Mermaid. Each part carries a state (complete, in progress, planned,
  external) derived from GitHub. It changes only when a part or a
  process is added, removed, or changes state.
- **Roadmap and architecture edits ride on the active branch.** They're
  committed on the current feature branch, or left uncommitted when
  made on the base branch, so the next PR carries them. That means both
  pages lag GitHub by up to one PR, by design.

## What's in the plugin

| Kind | Name | Purpose |
|---|---|---|
| Skill | `create-github-issue` | File an issue in the house format, with phase, assignee, and labels, and keep secrets, PII, and exploit recipes out. Offers `update-architecture` when the issue adds or drops a part of the system |
| Skill | `open-pull-request` | Pre-PR checks, roadmap and architecture sync, body with `Closes #N`, open after confirmation, plain-English report |
| Skill | `update-roadmap` | Create or sync the roadmap from merged PRs, closed/open issues, and phases. Branch, direct, and create modes |
| Skill | `update-architecture` | Create or sync the architecture page's C4 and sequence diagrams from the code, merged PRs, and open issues. Branch, direct, and create modes. Parses every Mermaid block before handing back when a parser is available, and says so when none could run |
| Skill | `project-status` | Fixed-format status report: phases, what users can do, deployments, latest closed issue, next issue. Hands roadmap and architecture-page disagreements to the skills that own those pages |
| Skill | `next-issue` | Recommends the single next issue and explains why. This is the canonical "what's next" rule, and project-status uses it |
| Hook | `PreToolUse` on `gh pr create` | Denies the call until `update-roadmap` and `update-architecture` have checked their pages at the branch's current `HEAD` |
| Agent | `code-writer` | Implements on its own branch and gets test-engineer sign-off. Merges back only into feature branches. Work started from the base branch waits for a PR |
| Agent | `test-engineer` | Writes, runs, and diagnoses tests |
| Agent | `code-improvement-advisor` | Readability, performance, and best-practice review |
| Agent | `ui-ux-front-end-test-engineer` | UI/UX, WCAG 2.2 AA, keyboard, responsive, and SEO review plus real tests |
| Agent | `general-worker` | Default single-task worker |
| Agent | `work-distributor` | Fans a large task out to parallel subagents |

Skills are namespaced once installed: `/github-workflow:open-pull-request`
and so on.

## Install

From inside Claude Code:

```
/plugin marketplace add thedavidhanks/github-workflows
/plugin install github-workflow@github-workflows
```

Or from a shell: `claude plugin marketplace add thedavidhanks/github-workflows`,
then `claude plugin install github-workflow@github-workflows`. For local
development on the plugin itself, pass the path to a clone instead of
`owner/repo`.

To have a repository offer the plugin to everyone who opens it, add
this to its `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "github-workflows": {
      "source": { "source": "github", "repo": "thedavidhanks/github-workflows" }
    }
  },
  "enabledPlugins": {
    "github-workflow@github-workflows": true
  }
}
```

The hook needs `node` on `PATH` (Claude Code already requires it). The
skills need `gh` signed in. Reading board fields also needs
`gh auth refresh -s project`.

`update-architecture` checks its diagrams with the repo's own
**Diagram check** command when `.claude/github-workflow.md` names one.
Without one, it runs the Mermaid CLI through
`npx -p @mermaid-js/mermaid-cli mmdc`. The first run needs network
access, because it downloads the CLI and a headless Chromium. When the
CLI can't run (offline, sandboxed, or no Node), the skill re-reads the
diagrams by eye and says in its hand-back that no parser ran. No MCP
server or extra agent is needed.

## Upgrading from 1.0

Version 1.1 adds `update-architecture`, and the `gh pr create` hook now
waits for two checks instead of one. This changes three things for
existing repos:

1. `open-pull-request` runs `update-architecture` after
   `update-roadmap` on every PR. Most PRs get a one-line "needed no
   change".
2. A repo with no architecture page sees "No architecture page yet" in
   every PR. To stop that, either ask `update-architecture` to draft
   the page, or set `Architecture page: none` in
   `.claude/github-workflow.md`.
3. A developer who ran `update-roadmap` by hand before `gh pr create`
   now also has to run `update-architecture`. Running
   `open-pull-request` handles both.

## Per-repo configuration (optional)

The skills never name a repository. They build a *project context* from
three sources, in order of precedence:

1. `.claude/github-workflow.md` in the repo, if present. Copy
   [plugins/github-workflow/templates/github-workflow.md](plugins/github-workflow/templates/github-workflow.md)
   and fill in what applies: board, phase source, check commands and
   their caveats, secret names, PII tables, human-only paths, deploy
   targets, audience, and the architecture page's path (or `none` to
   opt out), sources, container grouping, diagram check, and pages
   owned elsewhere.
2. The repo's `CLAUDE.md`.
3. Auto-detection with `gh repo view`, `package.json` scripts,
   `gh project list`, milestones, and GitHub deployments.

The full list of keys and fallbacks is in
[references/project-context.md](plugins/github-workflow/references/project-context.md).

### Phases

A phase can come from a **milestone**, a **board single-select field**
(e.g. `Phase`), or a **title prefix** (e.g. `P11.5 — `). With none of
these, the skills still work. `update-roadmap` proposes phases from
merged and open work when it creates the roadmap, and asks before
writing it.

## Layout

```
.claude-plugin/marketplace.json
plugins/github-workflow/
  .claude-plugin/plugin.json
  skills/{create-github-issue,open-pull-request,update-roadmap,update-architecture,project-status,next-issue}/
  agents/*.md
  hooks/hooks.json, hooks/check-pr-docs.js
  references/project-context.md
  templates/github-workflow.md
```
