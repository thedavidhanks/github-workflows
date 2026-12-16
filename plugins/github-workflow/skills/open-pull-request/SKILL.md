---
name: open-pull-request
description: Check a branch before it becomes a pull request against the protected base branch — no secrets, customer data, or stray files in the diff; checks green; human-only changes (schema, deploy, new dependencies) flagged; the roadmap and the architecture diagrams brought in sync by update-roadmap and update-architecture in branch mode; a body with a Closes #N line — then open it after the developer confirms and explain in plain English what it adds, which issue it closes, and how it moves the roadmap and the architecture. Use whenever a pull request is about to be opened, or when asked to "open a PR", "send a PR", "create a pull request", or "ship this branch".
allowed-tools: Bash(gh *), Bash(git *), Bash(npm *), Bash(pnpm *), Bash(yarn *), Bash(mkdir *), Read, Edit
---

# Open a pull request

The base branch is protected: every change reaches it through a pull
request. This skill runs the checks, fixes what it safely can on the
branch, has the roadmap brought in sync, opens the pull request once
the developer says yes, and then explains what it does.

**A human merges.** Open the pull request and stop. Never run
`gh pr merge` or merge into the base branch locally, and don't ask for
a merge deny rule to be lifted.

## 0. Project context

Build the project context described in
`${CLAUDE_PLUGIN_ROOT}/references/project-context.md` — read that file
first. This skill needs: **repo**, **base branch** (`<base>` below),
**visibility**, **phase source**, **checks** and **checks caveats**,
**secret scan pattern**, **sensitive data**, **human-only changes**,
**audience**. Follow its linking conventions: outside the `Closes`
line, never a bare `#N`.

## 1. What the branch delivers

```bash
git branch --show-current
git status --porcelain
git fetch origin <base>
git log --oneline origin/<base>..HEAD
git diff --stat origin/<base>...HEAD
```

**Never open a pull request from `<base>`.** If `HEAD` is the base
branch and it has commits or changes meant for a PR, stop and ask the
developer what to name the branch; then `git switch -c <name>` (the
uncommitted changes come along).

Uncommitted changes are the developer's: ask whether they belong in
this pull request before committing any of them. **Exception:** an
uncommitted edit to the roadmap file left by `update-roadmap`, or to
the architecture page left by `update-architecture` (both leave edits
uncommitted when run on the base branch), belongs in the next PR by
design — commit each on the branch as its own `docs:` commit, and say
so.

Find the issue or issues the branch closes. Start with the branch name
(`code-writer/p11-5-calendar` → the P11.5 issue; `fix/123-…` → Issue
123), then the commits (`Closes #N`), then the conversation:

```bash
gh issue list --repo <repo> --search "<ID or keyword> in:title" --state all
gh issue view <N> --repo <repo> --json number,title,state,body,milestone
```

Each must be an **open** issue of this repository. Note its acceptance
criteria — step 6 maps them to evidence. If you can't tell which issue
it is, ask; a PR with no `Closes` line leaves the issue (and the board)
to be corrected by hand later.

## 2. Nothing in the diff that must not be there

Review the full diff, not just the file list:

```bash
git diff origin/<base>...HEAD --name-only
git diff origin/<base>...HEAD | grep -nEi '<secret scan pattern>'
git diff origin/<base>...HEAD --name-only \
  | grep -E '^\.env|node_modules/|^\.next/|^dist/|^build/|^coverage/|^\.claude/worktrees/|\.log$'
```

Any secret hit stops the PR — report it and take it off the branch
(rewrite the branch's own unpushed commits if needed). If a real
credential was **already pushed**, say so immediately: rotation comes
first, because removing the line doesn't un-publish it.

Also look for **real customer or staff data** in fixtures, seeds,
snapshots, and tests — real names, emails, phone numbers, user IDs.
Tests use synthetic values; a real row is a stop.

## 3. Changes a merge alone cannot deliver

```bash
git diff origin/<base>...HEAD --name-only | grep -E '<human-only paths>'
git diff origin/<base>...HEAD -- package.json   # or the language's manifest
```

- **Schema / DDL:** an agent may write it; a human applies it (dev
  database first, if the project has one). Nothing on the branch may
  have run DDL. Name the apply command in the body.
- **Deploy / infrastructure** (container, framework config, CI
  workflows, env vars, cloud console settings): merging changes nothing
  until someone deploys — call it out as a follow-up.
- **New dependencies:** surface each with the reason, and let the
  developer decide before the PR goes up.

## 4. Checks

Run every **check** (lint, typecheck, tests — whatever the project
defines). All must pass. Keep the test summary line for the body, and
compare its counts with the base branch's so the body can say the
branch **added** coverage rather than rewrote it. A failure stops the
PR: report the output and fix the cause, or ask.

Respect **checks caveats** — an environment artifact the project
documents (e.g. a build that can't run in a worktree without secrets)
is not a defect, and never copy secret files into a worktree to get
around it.

If the branch changed anything only a browser or a live system can
confirm — layout, a form, a component the test runner doesn't collect
— say so explicitly. A green suite is not evidence that a screen
renders.

## 5. The roadmap and the architecture page

Run two skills in **branch mode**, one after the other, each with this
branch and the issues from step 1 as its trigger:

1. `github-workflow:update-roadmap` judges the roadmap against GitHub
   plus this branch. If the page needs an edit — or the repo has no
   roadmap yet — it commits it on this branch.
2. `github-workflow:update-architecture` judges the architecture page
   (C4 and sequence diagrams) the same way. If a part, an interaction,
   or a process changed, it commits the edit on this branch. If the
   repo has no architecture page, it says `No architecture page yet`
   and changes nothing; it drafts one only when the developer asks.
   If the repo opted out (architecture path `none`), it says
   `Architecture page: opted out` and changes nothing.

Each edit merges with the change it describes. Each skill hands back
what it changed and records that its page was checked at the branch's
`HEAD`. The plugin's `gh pr create` hook refuses to open the PR
without both records. A commit that touches only the two pages keeps
the records valid. Any other commit voids them, so **don't commit
anything else after this step** — if you must, run both skills again.

**Most branches come back `No change needed (gate: …)` from both after
a few commands.** That one line is the step completing, not being
skipped: put it in the body's report as "needed no change" and move
on. Don't re-run it or second-guess the gate.

Both pages lag GitHub by one PR by design. If this PR closes a phase's
last open issue, the `(complete)` mark lands in the next PR. If it
closes a part's last open issue, the part turns `complete` in the next
PR. Say "<phase or part> completes when this merges" in step 7.

## 6. The body

Write it to a temp file, in this order:

~~~markdown
## Summary

<One plain sentence on what the change does for the audience, linking
the issue as [Issue #N](<repo url>/issues/N).>

- **`path/to/file`**: <what changed in it and why>

## Acceptance criteria

- **<criterion from the issue>**: <the test or manual check that shows it>

## Verification

```text
<test summary; lint and typecheck results>
```

<What only a browser or live system can confirm, and anything checked by hand.>

## Roadmap

<"Needed no change." or what update-roadmap changed on the page, with
links. Note "<phase> completes when this merges" when it does.>

## Architecture

<"Needed no change.", "No architecture page yet.", "Opted out.", or what
update-architecture now draws differently, e.g. "the worker is drawn
in progress", with links and the diagram check that ran.>

## Needs a human after merge

<Schema apply, deploy, new dependency — or "Nothing: merging is all
this needs.">

---
Closes #N

🤖 Generated with [Claude Code](https://claude.com/claude-code)
~~~

### The Closes line

`Closes #N`, on a line of its own, is **wanted** — GitHub closes the
issue on merge and the board's status follows automatically, which is
the whole point of deriving status rather than hand-maintaining it. Two
issues take two lines. Keep the number bare on that line only.

If the branch delivers only part of an issue, write `Part of Issue #N`
instead and say what remains — don't close an issue the branch doesn't
finish.

Check the file before using it:

```bash
body=<path>
grep -nE '^Closes #[0-9]+$' "$body" || echo 'MISSING: no bare Closes #N line'
for n in $(grep -oE '^Closes #[0-9]+$' "$body" | grep -oE '[0-9]+'); do
  gh issue view "$n" --repo <repo> --json state,url --jq '"\(.url) \(.state)"'
done
grep -nEi '<secret scan pattern>' "$body" && echo 'STOP: secret in body'
```

Each issue must print `OPEN` and an `/issues/` URL.

## 7. Confirm, open, and explain

Pushing and opening a PR publish the change (to the world, if the repo
is public). Show the developer the branch's commits, the title, and the
body, and say what steps 2–5 found and fixed. Then ask. On a yes:

```bash
git push -u origin HEAD
gh pr create --repo <repo> --base <base> \
  --title "<imperative summary>" --body-file <path>
```

Then report, in plain English, for someone who hasn't read the code:

```markdown
**Opened [PR#N](<repo url>/pull/N): <title>**

**Closes:** [Issue #N](<repo url>/issues/N), <issue title>.

**What it adds:**
- <A capability as the audience sees it.>
- <Another, if any. Name refactors, docs, or test-only work as such, in one line.>

**Roadmap:** <Phase>, whose intent is <the roadmap paragraph in a
clause>. This PR covers <which part>. Still open in the phase after it:
<each remaining issue, linked, with its title in a few words>, or
"nothing: the phase completes when this merges". The roadmap page
itself <was updated in this PR to say …> / <needed no change>.

**Architecture:** <what the architecture page now draws differently,
e.g. "the uptime checker is drawn in progress">, or "needed no change",
or "no architecture page yet", or "opted out".

**Checks:** <secret scan, stray files, each check with counts, roadmap,
architecture: one line each, with any fix this skill made.>

**Before merging:** <read the diff; plus any schema apply, deploy, or
browser check from steps 3–4.>

You merge it — agents don't.
```

Get "still open in the phase" from GitHub, not from the roadmap
(milestone, board field, or title prefix — whatever the phase source
is). The issue this PR closes is closed by the merge itself; leave it
out. If the project has no phases, drop the phase clauses and keep the
roadmap-page sentence.
