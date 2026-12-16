---
name: project-status
description: Report the current repository's status in a fixed format — current and next phase, what users can actually do today, where the app is running, the next issue to work on, and whether the latest closed issue has reached production — by reading the roadmap, the architecture page, and GitHub issues, pull requests, board, and deployments. Hands roadmap disagreements to update-roadmap and architecture-page disagreements to update-architecture. Use when asked for "status", "where are we", "project status", "what's next", or "what's deployed".
allowed-tools: Bash(gh *), Bash(git *), Bash(gcloud *), Bash(vercel *), Bash(fly *), Read
---

# Project status

Produce one status report, filled into [template.md](template.md)
exactly: same headings, same order, same tables. Don't add sections or
drop any (a section that doesn't apply says so in one line). When a
value can't be found, write `unknown` and say why in **Notes**.

**This skill only reads.** It never closes, comments on, labels, or
moves an issue or board card, never edits a file, and never deploys.
Correcting the roadmap is `github-workflow:update-roadmap`'s job
(step 7). Correcting the architecture page is
`github-workflow:update-architecture`'s job (step 8).

GitHub holds status; the roadmap holds each phase's intent; the spec
(if any) holds requirements. Where GitHub and the roadmap disagree,
GitHub is current, and the disagreement goes in **Notes**. Expect the
roadmap to lag by up to one PR — roadmap edits ride on the active
branch — so a phase whose last issue closed in the most recent merge
and isn't yet marked `(complete)` is normal lag; still note it and
still hand it to update-roadmap.

## 0. Project context

Build the project context described in
`${CLAUDE_PLUGIN_ROOT}/references/project-context.md` — read that file
first. This skill needs nearly all of it: **repo**, **base branch**,
**board** and its fields, **phase source**, **roadmap path**, **spec
path**, **architecture path**, **audience**, **deploy targets**, and
any **critical path** the config names. Follow its linking conventions.

### `gh` (and deploy CLIs) may not be signed in

Check first. If one is signed out, fill its sections with `unknown`,
say so in **Notes**, and give the developer the command to run **in
their own terminal** — these are interactive, don't drive them:

```bash
gh auth status          # else: gh auth login, then gh auth refresh -s project
gcloud auth list        # only if a deploy target uses gcloud
```

## 1. Phases

```bash
gh issue list --repo <repo> --state all --limit 300 \
  --json number,title,state,stateReason,milestone,labels,assignees,closedAt
```

Plus, by phase source: milestones
(`gh api repos/<owner>/<repo>/milestones?state=all`), the board
(`gh project item-list <number> --owner <owner> --format json --limit 300`),
or the title prefix.

- **Current phase**: the lowest-ordered phase with open issues; give
  progress as closed/total issues.
- **Next phase**: the phase after it that still has open issues.
- **Last complete**: the last phase whose issues are all closed.

Take each phase's intent from its roadmap paragraph. Describe what the
current phase adds once it ships, and the next phase's new
capabilities, in **user-facing terms** — what the audience will be able
to do — one bullet each, drawn from the roadmap and issue titles. Not
"wire up the repository layer".

If the phase source is `none`, say so in the Phases section, list open
issues by priority instead, and suggest milestones or a board field in
**Notes**.

If there is no roadmap file, say so in **Notes** and hand that to
update-roadmap in step 7 (it creates one).

## 2. Where it runs

Read each **deploy target** with its read-only command from the
config. Without config, try GitHub's own records:

```bash
gh api repos/<owner>/<repo>/environments --jq '.environments[].name'
gh api repos/<owner>/<repo>/deployments --jq '.[0:10][] | "\(.environment)\t\(.sha[0:7])\t\(.created_at)"'
```

and the repo's docs/CLAUDE.md for how it deploys. If nothing says, the
whole section is `unknown`, with a Notes line suggesting deploy
targets for `.claude/github-workflow.md`.

- No service/deployment found where one is expected → **not deployed**
  — say exactly that, not `unknown`.
- The **deployed commit** is only knowable if the deploy stamped it (a
  commit label, an image tag, a GitHub deployment SHA). If not, write
  `unknown` and suggest in **Notes** stamping it (e.g. a `commit-sha`
  label). Never infer it from the base branch's tip — a local deploy
  can ship uncommitted work.
- Say who can reach each URL, and what gates it (platform auth, or the
  app's own sign-in).

## 3. What users can do today

From the roadmap's "Where the system is today", the merged PRs, and
the closed issues — in user-facing terms. Split production from local
only where they differ. While nothing is deployed, production is
"nothing — the app runs on a developer's machine only" and the feature
list goes under local. If local runs against shared or production data
(CLAUDE.md will say), state plainly that local edits are already real
for users.

Don't list a feature as available in production that has merged but
not deployed.

## 4. Latest closed issue, and where it has reached

```bash
gh issue list --repo <repo> --state closed --limit 50 \
  --json number,title,closedAt,stateReason \
  --jq 'sort_by(.closedAt) | reverse | .[0:3][] | "\(.number)\t\(.closedAt)\t\(.stateReason)\t\(.title)"'
```

Sort by `closedAt`; `gh issue list` orders by creation.

Find the change that closed it, in order:

1. The merged PR: `gh issue view <N> --repo <repo> --json closedByPullRequestsReferences`.
2. A commit on the base branch: `git log --oneline --grep "#<N>" -i origin/<base>`
   (older work may have landed without a PR).
3. Neither, or `not_planned` → **No code change, nothing to deploy**;
   say how it was resolved, from its last comment.

Then, for each deploy target with a known deployed SHA:

```bash
git merge-base --is-ancestor <landed_sha> <deployed_sha> && echo deployed || echo "not yet"
```

With no deployment or no stamped commit, the answer is **Not deployed**
or `unknown` respectively.

## 5. Next issue

The rule for what is next lives in **one place**: the
`github-workflow:next-issue` skill (`${CLAUDE_PLUGIN_ROOT}/skills/next-issue/SKILL.md`).
Read it, run only the parts of its **Gather** step this skill hasn't
already covered (open PRs, remote branches, candidate issue bodies),
and apply its **Decide** rules — don't restate or vary them.

Put its single recommendation in **Next issue** with phase, owner,
priority, and two or three sentences on which rule settled it. If it is
human-only work, say it is the developer's to do, not an agent prompt.
List what is in flight — open PRs and In-progress/In-review issues —
one line each. A `Ready` issue that turns out to be blocked goes in
**Notes**.

## 6. Report

Fill in [template.md](template.md). Replace each `{placeholder}`, add
or remove table rows to match the real environments and phases, and
remove the HTML comments. Keep headings and columns exactly as given.

## 7. Roadmap disagreements

After the report, if **Notes** records the roadmap disagreeing with
GitHub — no roadmap at all; a phase missing, renamed, or out of order;
a phase whose issues are all closed but whose heading lacks
`(complete)`; "Where the system is today" describing something other
than what the base branch builds — run the
`github-workflow:update-roadmap` skill in **direct mode**, passing
those disagreements as its trigger. It edits the roadmap: committed on
the current branch if that is a feature branch, left uncommitted if on
the base branch, so the next PR carries it either way. Tell the
developer which happened. If nothing disagrees, don't run it.

## 8. Architecture-page disagreements

Skip this step when the **architecture path** is `none`. When the page
doesn't exist, say so in one **Notes** line and don't run anything:
drafting a page is the developer's call, not a status finding.

Otherwise, read the page (`git show origin/<base>:<architecture path>`)
and compare it with the issues from step 1. This is a cheap read, not
update-architecture's full comparison. Look only for these
disagreements:

1. A node or process heading is drawn `inprogress`, `planned`,
   `(in progress)`, or `(planned)`, but every issue that builds it is
   closed.
2. A node or process heading is drawn `planned` or `(planned)`, but an
   issue that builds it is closed or has an open pull request.
3. A phase the roadmap or GitHub names adds a part or a process that
   the page neither draws nor gives a placeholder.
4. The page draws a part that no issue, phase, or file on the base
   branch mentions any more.

Expect the page to lag by up to one PR, as the roadmap does. Still
note each disagreement in **Notes**. If any exist, run the
`github-workflow:update-architecture` skill in **direct mode** and pass
those disagreements as its trigger. It commits the edit on a feature
branch and leaves it uncommitted on the base branch. Tell the developer
which happened. If nothing disagrees, don't run it.
