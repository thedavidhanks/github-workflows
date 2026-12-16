---
name: update-roadmap
description: Create or update the repository's roadmap page (docs/roadmap.md by default) so it matches GitHub — merged pull requests, closed and open issues, and phases (milestones, a board field, or title prefixes). Runs in branch mode before every pull request (called by open-pull-request, or demanded by the plugin's gh-pr-create hook), where a cheap gate exits early on branches that don't move the plan; on a feature branch it commits the edit there, on the base branch it leaves the edit uncommitted for the next branch. Never opens a pull request of its own. Use from open-pull-request, when project-status finds the roadmap disagreeing with GitHub, when the repo has no roadmap yet, or when asked to "update", "sync", or "create the roadmap".
allowed-tools: Bash(gh *), Bash(git *), Bash(mkdir *), Read, Write, Edit
---

# Update the roadmap

Decide whether the roadmap still matches GitHub and, if it doesn't,
change it — or create it if the repo has none. Most runs end with **no
change needed**. The page changes "when the plan changes (a phase is
added, removed, reordered, or rescoped) or when a phase ships, not as
issues close." Hold to that. An issue opening or closing inside a phase,
or a branch merging, is status, and status lives on GitHub.

**GitHub is current.** Where the page and GitHub disagree, the page
moves, never GitHub. This skill never creates, edits, closes, or
re-phases an issue, never moves a board card, never pushes, and never
opens or merges a pull request.

**This skill owns the roadmap file and only that file.** It reads the
spec (if the project has one) for what a phase was meant to deliver,
but never edits it — changing requirements is a decision, not a sync.
It does not report status; that is `github-workflow:project-status`.

## 0. Project context

Build the project context described in
`${CLAUDE_PLUGIN_ROOT}/references/project-context.md` — read that file
first. This skill needs: **repo**, **base branch**, **board**, **phase
source**, **roadmap path**, **spec path**, **audience**, **visibility**.
Below, `<roadmap>` is the roadmap path and `<base>` the base branch.

## 1. Mode and trigger

Work out which mode this run is in:

| Mode | When | Gate? | Where the edit goes |
|---|---|---|---|
| **Branch** | Called by `open-pull-request`, or the `gh pr create` hook asked for it | Yes (step 2) | Committed on the current branch |
| **Direct** | Called by `project-status` with disagreements, or the developer asked | No | Feature branch: committed there. Base branch: left uncommitted |
| **Create** | `<roadmap>` doesn't exist on `<base>` or the current branch | No | As direct, after the developer approves the draft |

Note the trigger — the branch about to become a PR, the issues it
closes, the disagreements project-status reported, or the developer's
ask. In branch mode read the branch:

```bash
git fetch origin <base> --quiet
git diff --stat origin/<base>...HEAD
git log --format='%h %s%n%b' origin/<base>..HEAD | grep -iE '^(close[sd]?|fix(e[sd])?|resolve[sd]?) #[0-9]+'
```

The trigger says where to look first; the full comparison in step 3
still runs, because drift from earlier events counts too.

## 2. Branch-mode gate — check this before gathering anything

Branch mode runs on **every** pull request, and the plan moves only a
handful of times per phase. In branch mode, run these cheap checks
first:

```bash
# a. Does the roadmap exist? Does the branch touch it?
git cat-file -e origin/<base>:<roadmap> 2>/dev/null || echo "NO ROADMAP → create mode"
git diff --name-only origin/<base>...HEAD -- <roadmap>

# b. Does a phase need its (complete) mark? Any phase whose issues are
#    ALL closed on GitHub but whose heading lacks "(complete)" — and, for
#    the issues this branch closes, whether they are the phase's last
#    (that only changes the hand-back note, not the page; see step 4).
gh issue view <N> --repo <repo> --json title,milestone
gh issue list --repo <repo> --state open --milestone "<phase>" --json number   # milestone source
gh issue list --repo <repo> --state open --search "<phase ID> in:title" --json number,title  # title-prefix source

# c. Does it change something "Where the system is today" describes —
#    a screen/route added or removed, auth or roles, deployment setup?
git diff --name-only --diff-filter=AD origin/<base>...HEAD \
  | grep -E '(^|/)(app|pages|routes|views|screens)/.*(page|index|route)\.[a-z]+$'
git diff --name-only origin/<base>...HEAD \
  | grep -E '(^|/)middleware\.|(^|/)auth/|^Dockerfile$|^\.github/workflows/|next\.config\.|vercel\.json$|firebase\.json$'
```

Adapt (c)'s patterns to the project's layout (the config file may name
its "surface paths"); keep the intent — user-visible surface, access
boundary, deployment.

**Roadmap exists and all three come back empty → stop.** Record the
check (step 6) and hand back exactly one line:
`No change needed (gate: the branch doesn't touch the roadmap, no
shipped phase is unmarked, and it doesn't change what "Where the system
is today" describes)` — plus "phase X completes when this merges" if
(b) found that. Don't run the full comparison.

Any hit → carry on. No roadmap → create mode (step 5).

The gate deliberately ignores two things that churn on almost every
branch: the test count and which issues inside an unfinished phase are
closed. Neither belongs on the page.

## 3. Gather

```bash
# Every issue, open and closed, with phase signals
gh issue list --repo <repo> --state all --limit 300 \
  --json number,title,state,stateReason,milestone,closedAt,labels

# Merged pull requests — what actually landed
gh pr list --repo <repo> --state merged --limit 100 \
  --json number,title,mergedAt,closingIssuesReferences,files

# Milestones, when they are the phase source
gh api repos/<owner>/<repo>/milestones?state=all \
  --jq '.[] | "\(.title)\t\(.state)\t\(.open_issues) open\t\(.closed_issues) closed\t\(.due_on)"'

# When the roadmap last changed on the base branch, and what landed since
git log -1 --format='%h %cs' origin/<base> -- <roadmap>
git log --oneline origin/<base> --since='<that date>'
```

When the phase source is a board field, read it (needs the `project`
scope; `gh auth refresh -s project` if missing):

```bash
gh project item-list <number> --owner <owner> --format json --limit 300 \
  --jq '.items[] | {n: .content.number, title: .content.title, state: .content.state, phase: .phase, status: .status}'
```

(`gh project item-list` exposes single-select fields as lower-cased
keys; check one item's raw JSON if the name differs.) If the board
query fails, carry on from milestones or title prefixes and say in the
report where phase assignments came from.

Read the roadmap as it is on the base branch
(`git show origin/<base>:<roadmap>`) and, in branch mode, as it is on
the branch — the branch may already carry an edit.

## 4. Compare

Check each item. Write down every mismatch with the GitHub fact that
shows it.

1. **Added, removed, renamed, reordered.** Every phase that issues,
   milestones, or the board refer to has a `###` heading under
   **Phases**, in phase order, and no heading names a phase nothing
   refers to — unless the page says it is planned and not yet broken
   into issues.
2. **Shipped.** A phase has shipped when **every** issue carrying it is
   closed (a closed milestone counts too). Its heading ends
   `(complete)`; its intent paragraph stays as written. Judge this from
   GitHub as it is now: if this branch closes a phase's last open
   issue, **don't** mark it `(complete)` yet — the issue is still open
   until the merge. Hand back "the phase completes when this merges";
   the next run marks it. (This is the expected one-PR lag.) A phase
   with no issues at all is evidence of nothing.
3. **Rescoped.** A phase's issues are its scope. If an issue sits in a
   phase whose paragraph doesn't cover it, or the paragraph promises
   something no issue in the phase carries, the phase has been
   rescoped. Draft a reworded paragraph, but **the wording of the plan
   is the developer's**: show it and ask before using it.
4. **Where the system is today.** Describes what the base branch builds
   — what a user could do if they ran it — as of its dated heading. In
   branch mode, count the branch as merged. Base it on merged PRs and
   closed issues, read against the code. It says whether a deployment
   exists at all; *what* is deployed is project-status's to report.
   It changes when a phase ships or a merged change alters something it
   describes (a screen added or removed, the role boundary, the
   deployment state). It carries **no counts**. A merge that changes
   nothing it says is not a reason to touch it.
5. **Gates and dependencies.** Paragraphs naming a gate still hold. If
   a gate has been met or dropped, the text says so.

If nothing mismatches, report **No change needed**, one line per check,
record the check (step 6) in branch mode, and stop.

## 5. Write

### Editing an existing page

Change only what step 4 found. Keep:

- the opening paragraphs, the **Backlog** paragraph, and the "Change
  this page when…" rule, word for word;
- the page's voice: present tense, plain sentences the **audience**
  could follow, lines wrapped near 72 characters, one `###` heading per
  phase with an optional parenthetical and one intent paragraph;
- user-facing language — "Staff can retire a product without losing
  its booking history", not "`active=false` on `items`".

Never add issue lists, counts of any kind, progress, assignees, board
status, commit SHAs, or archive tables. A number that changes on an
ordinary merge turns the page into a status page and defeats the gate.

When item 4 applied, set the date in "Where the system is today
(YYYY-MM-DD)" to today; otherwise leave it.

### Creating the page (create mode)

Start from [roadmap-template.md](roadmap-template.md).

1. **Phases.** If the phase source yields phases, one `###` per phase in
   order: its ID and title, `(complete)` when shipped, and an intent
   paragraph distilled from the milestone description, the issues'
   titles and summaries, and the spec.
   If the phase source is `none`, propose phases: cluster the merged PRs
   and closed issues into what has shipped (each a `(complete)` phase)
   and the open issues into what's coming. Name them plainly.
2. **Where the system is today** from merged PRs, closed issues, the
   README, and the code's routes/screens.
3. **Show the whole draft to the developer and ask** before writing it
   — phase names and intent wording are theirs. If phases were
   proposed rather than found, say so, and suggest how to record them
   on GitHub (milestones or a board field) so future runs can compare.

**No secrets, no customer data.** The file is committed and may be
public — no connection strings, no real customer or staff identities.

### Where the edit goes

Never open a pull request for the roadmap alone, and never merge one.
The edit rides with the change it describes.

```bash
git branch --show-current
```

- **On a feature branch** (branch mode, or direct/create mode on a
  non-base branch): commit the roadmap on its own:
  ```bash
  git add <roadmap>
  git commit -F- <<'EOF'
  docs: <imperative summary, e.g. "mark P6 complete in the roadmap">

  <What GitHub showed and what the page now says, a few wrapped lines.>

  Co-Authored-By: <the model you are running as> <noreply@anthropic.com>
  EOF
  ```
  Don't push.
- **On the base branch** (direct/create mode only): the base branch is
  protected — don't commit there, and don't create a branch or worktree
  either. Leave the edit **uncommitted** in the working tree and say
  so: the next feature branch carries it, and `open-pull-request` will
  include it in that PR. Show the diff (`git diff -- <roadmap>`).

## 6. Record the check and hand back

In **branch mode**, after any commit — whether or not anything changed
— record that the roadmap was checked at this exact commit. The
plugin's `gh pr create` hook reads this marker and refuses to open a PR
from a commit the roadmap hasn't been checked against. The second line
names the page, so a later commit that touches only the roadmap or the
architecture page (update-architecture commits its own edit) doesn't
invalidate the record:

```bash
marker="$(git rev-parse --git-path github-workflow/roadmap-checked)"
mkdir -p "$(dirname "$marker")" && printf '%s\n%s\n' "$(git rev-parse HEAD)" "<roadmap>" > "$marker"
```

Any later commit that touches other files invalidates the marker, so
run this as the very last step.

Then hand back:

- **Branch mode** → to `open-pull-request`: the one-line gate result, or
  each mismatch as a linked Issue, PR, or phase with what changed on
  the page, and the SHA of the roadmap commit.
- **Direct / create mode** → to the developer (or project-status): each
  mismatch, the diff, and where the edit now sits — committed on
  `<branch>`, or uncommitted on `<base>` waiting for the next branch.
