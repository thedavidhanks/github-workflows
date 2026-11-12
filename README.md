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
        │                → developer confirms → push + gh pr create
        ▼
human merges the PR ──► "Closes #N" closes the issue; the board follows

/project-status ──► reads roadmap + GitHub (issues, PRs, board, deployments)
                    → picks the next issue with next-issue's rules
                    → on disagreement, runs update-roadmap (direct mode)

/next-issue ──► just the "what should I work on next" recommendation
```

- **The base branch (`main`/`master`) is protected.** Every change
  arrives by pull request, and a human merges. No skill or agent runs
  `gh pr merge` or merges into the base branch.
- **The roadmap holds intent, GitHub holds status.** `docs/roadmap.md`
  has one paragraph per phase plus "Where the system is today". It never
  lists issues or counts.
- **Roadmap edits ride on the active branch.** They're committed on the
  current feature branch, or left uncommitted when made on the base
  branch, so the next PR carries them. That means the roadmap lags
  GitHub by up to one PR, by design.

## What's in the plugin

| Kind | Name | Purpose |
|---|---|---|
| Skill | `create-github-issue` | File an issue in the house format, with phase, assignee, and labels, and keep secrets, PII, and exploit recipes out |
| Skill | `open-pull-request` | Pre-PR checks, roadmap sync, body with `Closes #N`, open after confirmation, plain-English report |
| Skill | `update-roadmap` | Create or sync the roadmap from merged PRs, closed/open issues, and phases. Branch, direct, and create modes |
| Skill | `project-status` | Fixed-format status report: phases, what users can do, deployments, latest closed issue, next issue |
| Skill | `next-issue` | Recommends the single next issue and explains why. This is the canonical "what's next" rule, and project-status uses it |
| Hook | `PreToolUse` on `gh pr create` | Denies the call until `update-roadmap` has checked the roadmap at the branch's current `HEAD` |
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

## Per-repo configuration (optional)

The skills never name a repository. They build a *project context* from
three sources, in order of precedence:

1. `.claude/github-workflow.md` in the repo, if present. Copy
   [plugins/github-workflow/templates/github-workflow.md](plugins/github-workflow/templates/github-workflow.md)
   and fill in what applies: board, phase source, check commands and
   their caveats, secret names, PII tables, human-only paths, deploy
   targets, audience.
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
  skills/{create-github-issue,open-pull-request,update-roadmap,project-status,next-issue}/
  agents/*.md
  hooks/hooks.json, hooks/check-roadmap.js
  references/project-context.md
  templates/github-workflow.md
```
