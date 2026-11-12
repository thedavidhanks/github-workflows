---
name: next-issue
description: Review the current repository's open issues, phases (milestones, board field, or title prefixes), board status, and work already in flight, then recommend the single next issue to work on and why. This is the canonical "what's next" rule; project-status uses it too. Use when asked "what should I work on next", "what's next", "next issue", or to pick the next issue.
allowed-tools: Bash(gh *), Bash(git ls-remote *), Bash(git branch *), Read
---

# Choose the next issue

Recommend one issue to work on next, with its reasoning. **This skill
only reads**: it never assigns, labels, comments on, or moves an issue
or board card. Starting the work is the developer's call.

GitHub holds status; the roadmap holds each phase's intent and why the
phases come in their order. Where they disagree, GitHub is current —
note it, and suggest `github-workflow:update-roadmap`.

## 0. Project context

Build the project context described in
`${CLAUDE_PLUGIN_ROOT}/references/project-context.md` — read that file
first. This skill needs: **repo**, **board** and its fields, **phase
source**, **roadmap path**, **human-only changes**, and any **critical
path** the config names. Follow its linking conventions (never a bare
`#N`).

## 1. Gather

Run these (independent ones in parallel):

```bash
# Open issues with phase signals, labels, assignees
gh issue list --repo <repo> --state open --limit 300 \
  --json number,title,milestone,labels,assignees \
  --jq '.[] | "\(.number)\t[\(.milestone.title // "none")]\t\(.title)\tlabels=\([.labels[].name]|join(","))\tassignees=\([.assignees[].login]|join(","))"'

# Milestones in order (when they are the phase source)
gh api repos/<owner>/<repo>/milestones \
  --jq 'sort_by(.number)[] | "\(.number)\t\(.title)\topen=\(.open_issues)\tclosed=\(.closed_issues)\tdue=\(.due_on)"'

# Board status, phase, priority (when there is a board)
gh project item-list <number> --owner <owner> --format json --limit 300 \
  --jq '.items[] | "\(.content.number)\t\(.status // "no status")\t\(.phase // "")\t\(.priority // "")\t\(.title)"'

# Work in flight
gh pr list --repo <repo> --state open --json number,title,headRefName,isDraft,body,closingIssuesReferences
git ls-remote --heads origin
```

If the board query fails for missing scope, say so, tell the developer
to run `gh auth refresh -s project` in their own terminal, and carry on
without board fields.

Then read the roadmap and, for each candidate issue (step 2), its body
and comments:

```bash
gh issue view <N> --repo <repo> --json title,body,comments
```

## 2. Decide

Work through these in order; the first rule that settles it wins.

1. **Incidents first.** An open issue labelled `incident`, `critical`,
   or `P0`, or a board card in a "needs attention" column, means
   something deployed is broken. Recommend it before any phase work.
2. **The critical path**, if the config names one (e.g. a deploy chain
   that gates real use). Its next ready issue outranks the rest.
3. **Take the lowest open phase** — the earliest phase with open
   issues. Its open issues are the candidates. Don't reach into a later
   phase while this one has an available issue, except under rule 7.
   With no phase source, all open issues are candidates.
4. **Drop issues already in flight**: an assignee actively on it (an
   assignee alone doesn't count if the project assigns every issue by
   default — then use board status and PRs), a board status of
   **In progress** or **In review**, an open PR that closes it
   (`closingIssuesReferences`, or a `Closes`/`Fixes`/`Part of` line for
   it), or an open PR or remote branch whose name plainly refers to it
   (`123-…`, `p11-5-…`). List them as in flight; don't recommend them.
5. **Drop blocked issues.** A board status of `Blocked`, or any
   dependency named in the body ("Blocked by …", "needs Issue #4",
   "depends on P8.1") that is still open — check it yourself. If a
   blocked issue is marked `Ready`, report it in Notes: that mismatch
   wastes sessions.
6. **Order what's left.** By Priority (field or label: High > Medium >
   Low), then by dependency — prefer an issue others build on (a data
   model before the views that read it; a capability before the test
   that proves it end to end), and one whose acceptance criteria can be
   met now. If they're truly independent, take the smallest, or the
   lowest number.
7. **Flag long lead times.** If a later phase has an issue that waits
   on people outside the team (a policy exemption, a DNS change,
   another team's approval), or the roadmap names it as a gate,
   recommend starting it **in parallel** now as a second item, so it
   doesn't hold its phase up later.

If every issue in the lowest phase is in flight or blocked, say so and
apply rules 5–7 to the next phase.

Note when the winner is **human-only work** — a deploy, DDL against
shared data, a check of a live system (per an Owner field, an `ops` or
`verification` label, or the human-only list). That is the developer's
to do, not something to hand an agent.

## 3. Report

Keep it short:

- **Next:** one issue as a link ([Issue #N](<repo url>/issues/N)), with
  its title and phase, and two or three sentences on why it comes next
  (which rule settled it, what it unblocks).
- **Also start now** (only if rule 7 applies): the long-lead issue and
  why.
- **In flight:** issues already being worked, each with who or which
  PR, as links.
- **Then:** the remaining candidates in recommended order, one line each.
- **Notes:** anything odd — a milestone past its due date, an issue
  with no phase, a closed issue whose board card isn't Done, a `Ready`
  issue that is blocked, GitHub disagreeing with the roadmap.

End by offering the way to start: hand the issue to the `code-writer`
agent (or work it directly) on a branch named for the issue, then
`github-workflow:open-pull-request` when it's done. Do neither yourself
unless asked.
