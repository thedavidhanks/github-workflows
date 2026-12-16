---
name: update-architecture
description: Create or update the repository's architecture page (docs/architecture.md by default) — a description of the system, C4 diagrams, and one sequence diagram per process, all in Mermaid — so it matches GitHub and the code on the base branch after a component or process is added, started, finished, removed, or replanned. Runs in branch mode before every pull request (called by open-pull-request, or demanded by the plugin's gh-pr-create hook), where a cheap gate exits early on branches that change no part of the design; on a feature branch it commits the edit there, on the base branch it leaves the edit uncommitted for the next branch. Never opens a pull request of its own. Use from open-pull-request, after an issue is created or closed or a pull request merges, when the repo has no architecture page yet, or when asked to "update the architecture", "update the diagrams", "draw the architecture", or "sync the architecture page".
allowed-tools: Bash(gh *), Bash(git *), Bash(mkdir *), Bash(node *), Bash(npm *), Bash(npx *), Bash(pnpm *), Bash(yarn *), Read, Write, Edit
---

# Update the architecture page

Decide whether the architecture page still matches GitHub and the code
on the base branch and, if it doesn't, change it — or draft it if the
repo has none and the developer wants one. Most runs end with **no
change needed**. The page changes "when a component or a process is
added, removed, or changes state, not as issues close." Hold to that.
An issue closing that finishes nothing, or a branch merging that adds
no part and no interaction, is status, and status lives on GitHub.

**GitHub is current.** Where the page and GitHub disagree, the page
moves, never GitHub. This skill never creates, edits, closes, or
re-phases an issue or a milestone, never moves a board card, never
pushes, and never opens or merges a pull request.

**This skill owns the architecture file and only that file.** It reads
the roadmap and the spec for what is planned, but never edits them —
the roadmap is `github-workflow:update-roadmap`'s, and changing
requirements is a decision, not a sync. If the project's config names
pages that belong to someone else (a platform's reference docs, a
vendor's diagram), read them and never edit them.

## 0. Project context

Build the project context described in
`${CLAUDE_PLUGIN_ROOT}/references/project-context.md` — read that file
first. This skill needs: **repo**, **base branch**, **phase source**,
**roadmap path**, **spec path**, **architecture path**, **architecture
sources**, **container grouping**, **diagram check**, **owned-elsewhere
pages**, **audience**, **visibility**. Below, `<architecture>` is the
architecture path and `<base>` the base branch. Follow its linking
conventions: never a bare `#N`.

**The repo can opt out.** When the architecture path is `none`, this
skill does no work in any mode. In branch mode it still records the
check (step 7) with `none` as the page, so the `gh pr create` hook lets
the PR through. It then hands back exactly one line:
`Architecture page: opted out`. In direct or create mode it says the
repo has opted out and stops. It never offers to draft a page for an
opted-out repo.

## What the page holds

- **What it is:** a description for someone who has never seen the
  system, in the **audience**'s words where the system faces them.
- **System context, Containers, Components:** diagrams at the first
  three levels of the [C4 model](https://c4model.com/), drawn as
  Mermaid flowcharts. They always show every part the plan names,
  built or not, and grow as the plan does. Group the container diagram
  the way the project's config's **container grouping** says, or else
  by where things run (a laptop, a cloud account, a vendor's service),
  using Mermaid `subgraph`s. Draw a component diagram only for a
  container with internal parts worth naming (a web service's route
  groups, a worker's jobs); skip it for a single-purpose container.
- **Processes:** one UML sequence diagram (Mermaid `sequenceDiagram`)
  per process whose work has begun. A process whose work has not begun
  is a placeholder: one sentence and a link to its milestone, phase, or
  issue, never a guessed design.

Each node carries one state class, defined identically in every
flowchart:

| Class | State | Rule |
|---|---|---|
| `complete` | solid green outline | On `<base>`, and no open issue changes it |
| `inprogress` | dashed amber outline | An open issue changes it, and part of it is on `<base>` or on an open branch |
| `planned` | dotted grey outline | Only a milestone, phase, or issue names it; nothing on `<base>` |
| `external` | plain outline | Not the team's: users, other teams' services, vendors, GitHub |

The four `classDef` lines are in
[architecture-template.md](architecture-template.md); copy them
exactly. Arrows follow the same idea: a solid arrow is an interaction
that runs today, a dotted arrow one that is planned. A process heading
ends `(complete)`, `(in progress)`, or `(planned)` by the same rules,
applied to the issues that build the process.

Work on a process *has begun* when an issue that builds it is closed,
or has an open pull request or branch. Planning issues (decisions,
rescopes, roadmap edits) don't count.

## 1. Mode and trigger

Work out which mode this run is in:

| Mode | When | Gate? | Where the edit goes |
|---|---|---|---|
| **Branch** | Called by `open-pull-request`, or the `gh pr create` hook asked for it | Yes (step 2) | Committed on the current branch |
| **Direct** | Called by `project-status` with disagreements, after `create-github-issue` files an issue that adds or drops a part or a process, or the developer asked | No | Feature branch: committed there. Base branch: left uncommitted |
| **Create** | `<architecture>` doesn't exist on `<base>` or the current branch, and the developer asked for one | No | As direct, after the developer approves the draft |

Note the trigger — the branch about to become a PR and the issues it
closes, the disagreements project-status reported, the issue that was
just filed, or the developer's ask:

```bash
gh issue view <N> --repo <repo> --json number,title,state,milestone,body
gh pr view <N> --repo <repo> --json number,title,state,mergedAt,body,files
```

In branch mode read the branch, and count it as merged:

```bash
git fetch origin <base> --quiet
git diff --stat origin/<base>...HEAD
git log --format='%h %s%n%b' origin/<base>..HEAD | grep -iE '^(close[sd]?|fix(e[sd])?|resolve[sd]?) #[0-9]+'
```

The trigger says where to look first; the full comparison in step 4
still runs, because drift from earlier events counts too.

## 2. Branch-mode gate — check this before gathering anything

Branch mode runs on **every** pull request, and the design moves only
a few times per phase. In branch mode, run these cheap checks first:

```bash
# a. Does the page exist? Does the branch touch it?
git cat-file -e origin/<base>:<architecture> 2>/dev/null || echo "NO ARCHITECTURE PAGE"
git diff --name-only origin/<base>...HEAD -- <architecture>

# b. Does the branch add, remove, or rename a deployed or callable part?
#    Use the project's architecture sources; these are the defaults.
git diff --name-only --diff-filter=ADR origin/<base>...HEAD \
  | grep -E '(^|/)Dockerfile[^/]*$|(^|/)(docker-)?compose[^/]*\.ya?ml$|\.tf$|^\.github/workflows/|(^|/)(migrations|db)/|(^|/)(routes|api|pages|app|handlers|jobs|workers|functions|lambdas)/'

# c. Does the branch change how parts talk to each other — infrastructure,
#    a schedule, a queue, an external client, a new dependency?
git diff --name-only origin/<base>...HEAD \
  | grep -E '\.tf$|(^|/)(docker-)?compose[^/]*\.ya?ml$|(^|/)serverless\.|(^|/)cdk\.|(^|/)k8s/|(^|/)helm/|(^|/)middleware\.|(^|/)auth/|(^|/)(clients?|integrations?)/'
git diff origin/<base>...HEAD -- package.json pyproject.toml requirements*.txt go.mod Cargo.toml 2>/dev/null \
  | grep -E '^\+\s*"?[A-Za-z@]' | grep -vE '^\+\+\+'

# d. Does the branch close the last open issue of a part or a process,
#    or the first issue of one that was only planned?
gh issue view <N> --repo <repo> --json title,milestone,labels
```

Adapt (b) and (c) to the project's **architecture sources**; keep the
intent — a part that runs on its own, an interaction between parts, a
process starting or finishing.

**The page doesn't exist → stop.** Record the check (step 7) and hand
back exactly one line: `No architecture page yet`. Offer two choices.
The first is to draft a page, which is a create-mode run and happens
only when the developer asks. The second is to set
`Architecture page: none` in `.claude/github-workflow.md`, which stops
this line from appearing on every PR.

**The page exists and all four come back empty → stop.** Record the
check (step 7) and hand back exactly one line:
`No change needed (gate: the branch doesn't touch the architecture
page, adds or removes no part, changes no interaction, and finishes or
starts no process)`. Don't run the full comparison.

Any hit → carry on.

## 3. Gather

Run these in parallel:

```bash
git fetch origin <base> --quiet

# Every issue, open and closed, with phase signals
gh issue list --repo <repo> --state all --limit 300 \
  --json number,title,state,milestone,labels

# Open pull requests and their branches: work that has begun
gh pr list --repo <repo> --state open --json number,title,headRefName,body

# Milestones, when they are the phase source
gh api 'repos/<owner>/<repo>/milestones?state=all&per_page=100' \
  --jq 'sort_by(.number)[] | "\(.number)\t\(.state)\t\(.title)"'

# When the page last changed on the base branch, and what merged since
git log -1 --format='%h %cs' origin/<base> -- <architecture>
gh pr list --repo <repo> --state merged --limit 50 \
  --search "merged:>=<that date>" --json number,title,mergedAt,body,files
```

Read, as they are on `origin/<base>` (or on this branch, in branch
mode):

- `<architecture>`, the roadmap, and the spec if there is one;
- the **architecture sources** — by default: infrastructure as code
  (`*.tf`, compose files, serverless/CDK/k8s/helm manifests), each
  Dockerfile (each is usually a container), CI and deploy workflows,
  the entry points and route or page directories, job and worker
  definitions, migrations or schema files (the data model), and the
  clients that call an external system;
- the bodies of open issues in each phase, for the parts they plan.

Leave out incident and support issues (labels like `incident`, `bug`
reports about one user): they report the system's health, not its
design.

## 4. Compare

Check each of these. Write down every mismatch with the fact that shows
it: a file and line on `<base>`, an issue, a PR, a milestone.

1. **Every part is drawn.** Each separately deployed or run part —
   service, job, function, database, scheduler, queue, bucket, network
   boundary — and each external system the code calls has a node in
   the container diagram. Each route group, page group, or job in a
   container that has a component diagram has a node there. Each part
   a phase paragraph or an open issue plans has a node too, as
   `planned`. No node names a part that neither `<base>` nor the plan
   has.
2. **Every state is right.** Apply the state rules to each node and
   each process heading. The usual moves: a planned part gets its first
   issue in progress (to `inprogress`), its last open issue closes (to
   `complete`), or the plan drops it (remove the node). In branch mode,
   judge from GitHub as it is now plus this branch's code: an issue
   this branch closes is still open until the merge, so a part whose
   last open issue it is stays `inprogress`. Hand back "<part>
   completes when this merges"; the next run marks it.
3. **Every arrow is right.** A dotted arrow whose interaction now runs
   on `<base>` becomes solid; an arrow to a part that is gone goes too.
4. **Every process has its diagram or its placeholder.** A process
   whose work has begun has a sequence diagram that matches the code,
   naming the real routes, jobs, and tables. Guess only the steps no
   issue has settled, and say they are guesses. A process whose work
   has not begun is a placeholder linking its milestone, phase, or
   issue. A new phase gets a placeholder for each process it adds.
5. **The description still holds.** **What it is** matches the
   roadmap's opening and what `<base>` builds.

If nothing mismatches, report **No change needed**, one line per check,
record the check (step 7) in branch mode, and stop.

## 5. Write

### Editing an existing page

Change only what step 4 found. Keep:

- the opening paragraphs, the "Change this page when…" rule, and the
  **How to read the diagrams** legend, word for word, unless the legend
  itself has to change;
- the four `classDef` lines, identical in every flowchart;
- the page's voice: present tense, plain sentences, prose lines wrapped
  near 72 characters;
- Mermaid that GitHub renders: no `;` inside a sequence message (it
  ends the statement), node labels containing `<br/>`, `(`, `)`, `·`,
  `:`, or `#` in double quotes, and no reserved word (`end`, `graph`,
  `subgraph`) as a bare node ID.

Never add issue lists, counts, progress, due dates, assignees, board
status, or commit SHAs. Those are GitHub's. A link to the issue that
explains a node's state is fine.

When anything changed, set the date in "Drawn as of YYYY-MM-DD" to
today.

### Creating the page (create mode)

Start from [architecture-template.md](architecture-template.md).

1. **What it is** from the README, the roadmap's opening, and the spec.
2. **System context and containers** from the architecture sources,
   plus every part an open phase or issue plans, as `planned`.
3. **Components** for each container with internal parts worth naming.
4. **Processes:** a sequence diagram for each process whose work has
   begun, read from the code; a placeholder for each one that hasn't.
5. **Show the whole draft to the developer and ask** before writing it.
   What counts as a part, and what each process is called, are theirs
   to decide.

**No secrets, no customer data.** The file is committed and may be
public — no connection strings, hostnames of private systems the
project's config marks sensitive, keys, or real customer or staff
identities. Name a secret by what it is ("the database password, in
Secret Manager"), never by value.

## 6. Check the diagrams

Never hand back an edit whose Mermaid fails to parse: GitHub shows a
broken diagram as an error box.

- If the project defines a **diagram check**, run it. Fix the diagram
  until it passes.
- Otherwise, try the Mermaid CLI on each block. Write each block to a
  scratch file outside the repo first:
  ```bash
  npx --yes -p @mermaid-js/mermaid-cli mmdc -i <block>.mmd -o <scratch>.svg
  ```
  It downloads a headless browser the first time. If it can't run
  (offline, no Node, sandboxed), re-read every block against the
  Mermaid rules in step 5, and say in the hand-back that no parser ran.
  Suggest adding a **diagram check** to `.claude/github-workflow.md`.

## 7. Where the edit goes, record the check, and hand back

Never open a pull request for the architecture page alone, and never
merge one. The edit rides with the change it describes.

```bash
git branch --show-current
```

- **On a feature branch** (branch mode, or direct/create mode on a
  non-base branch): commit the page on its own:
  ```bash
  git add <architecture>
  git commit -F- <<'EOF'
  docs: <imperative summary, e.g. "draw the uptime checker in progress">

  <What GitHub or the code showed and what the page now draws, a few
  wrapped lines.>

  Co-Authored-By: <the model you are running as> <noreply@anthropic.com>
  EOF
  ```
  Don't push.
- **On the base branch** (direct/create mode only): the base branch is
  protected — don't commit there, and don't create a branch or worktree
  either. Leave the edit **uncommitted** in the working tree and say
  so: the next feature branch carries it, and `open-pull-request` will
  include it in that PR. Show the diff (`git diff -- <architecture>`).

In **branch mode**, after any commit — whether or not anything changed,
and also when the answer was `No architecture page yet` or
`Architecture page: opted out` — record that the page was checked at
this exact commit. The plugin's `gh pr create` hook reads this marker
and refuses to open a PR from a commit the page hasn't been checked
against. The second line names the page as a path relative to the repo
root (for example `docs/architecture.md`), or `none` for an opted-out
repo. A later commit that touches only this page or the roadmap
doesn't invalidate the record:

```bash
marker="$(git rev-parse --git-path github-workflow/architecture-checked)"
mkdir -p "$(dirname "$marker")" && printf '%s\n%s\n' "$(git rev-parse HEAD)" "<architecture>" > "$marker"
```

Then hand back:

- **Branch mode** → to `open-pull-request`: the one-line gate result,
  or each change as a node, arrow, or process with the linked Issue,
  PR, or milestone behind it, the SHA of the architecture commit, and
  which diagram check ran.
- **Direct / create mode** → to the developer (or to project-status or
  create-github-issue, whichever called it): each
  mismatch, the diff, where the edit now sits — committed on
  `<branch>`, or uncommitted on `<base>` waiting for the next branch —
  and which diagram check ran.
