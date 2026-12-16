---
name: create-github-issue
description: Create a GitHub issue in the current repository in the house format — plain-English summary, background with file:line citations, an embedded self-contained agent prompt, testable acceptance criteria, a phase when the project uses phases, and always an assignee. Also keeps secrets, customer data, and unpatched-vulnerability recipes out of public issues. Use whenever the user asks to file, open, or create an issue, or to turn a bug, idea, or finding into one.
allowed-tools: Bash(gh *), Bash(git *), Read, Grep, Glob
---

# Create a GitHub issue

Issues are written to be handed straight to a coding agent. An issue
that only describes a symptom is incomplete — it forces the next person
to re-derive the context. Every issue carries its own briefing.

**Every open task is an issue.** The roadmap holds only each phase's
*intent*; it never lists tasks. Status lives on GitHub.

## 0. Project context

Build the project context described in
`${CLAUDE_PLUGIN_ROOT}/references/project-context.md` — read that file
first.
This skill needs: **repo**, **visibility**, **companion repos**,
**default assignee**, **board** and **phase source**, **spec path**,
**architecture path**, **audience**, **checks**, **sensitive data**, **human-only changes**,
and the existing labels. Read the repo's `CLAUDE.md` in full — its rules
feed the agent prompt in step 5.

## 1. Right repo, not a duplicate

- **Right repo.** If the problem is in a companion repo, file it there
  with `--repo`. If it spans several, file it in the repo that must
  change and cross-link the others.
- **Not a duplicate.** Search before writing:
  ```bash
  gh issue list --repo <repo> --state all --limit 50 --search "<keyword>"
  ```
  If an open issue already covers it, don't file a second one — offer
  to comment on or edit the existing issue instead.

## 2. Phase

If the **phase source** is not `none`, give the issue the phase it
belongs to:

- `milestone` → pass `--milestone "<title>"`.
- `board-field:<name>` → add it to the board and set the field after
  creation (step 7).
- `title-prefix:<regex>` → prefix the title with the next free ID in
  that phase (e.g. `P11.11 — `). Find the highest existing one with
  `gh issue list --state all --search "P11. in:title"`.

Projects often combine two of these; do whatever the existing issues
in that phase already do.

If the work belongs to no existing phase, say so and note whether the
roadmap should gain or rescope a phase. That edit is the
`github-workflow:update-roadmap` skill's, not this skill's — mention it in your reply
rather than editing the roadmap.

If the issue adds, removes, or replaces a part of the system (a
service, job, database, queue, or external system) or a process users
go through, the architecture page should draw it. That edit is the
`github-workflow:update-architecture` skill's. After the issue is
filed, offer to run update-architecture in **direct mode** with the new
issue as its trigger. Skip the offer when the **architecture path** is
`none` or the repo has no architecture page.

When the project has a spec, cite the sections the behaviour comes from
(`§N`).

## 3. Public, permanent — what never goes in an issue

When the repo is **public**, every title, body, comment, and edit is
world-readable and indexed, and edits don't erase history. Treat
anything you type as permanent and published. Three things never go
in.

### Secrets

Never paste a live credential, even to illustrate a bug: connection
strings (the password sits inside the URL, so a "partial" paste leaks
it), service-account JSON, API keys, ID tokens, session cookies, cloud
secret payloads, `.env*` contents, raw `env`/`printenv` output, or raw
CI/cloud logs. Redact and keep the shape:

```
DATABASE_URL=postgresql://<redacted>@host.example.com/db?sslmode=require
Cookie: session=<redacted>
```

Scrub command output first — database CLIs echo their connection URL
on error, stack traces can carry env values, logs carry headers.
Describe a secret by **name and location** ("the `DATABASE_URL` secret
in the production secret store"), never by value. Run the **secret scan
pattern** over the title and body file before creating.

If you find a real secret already committed or already in an issue,
**stop and tell the user immediately**. Rotation comes first; redacting
the text is not a fix, because the value is already public.

### Customer and staff data

Never paste a production row, query result, log line, or screenshot
holding real names, emails, phone numbers, addresses, notes, or user
IDs. Use synthetic values that keep the shape (`Jane Example`,
`jane@example.com`). Reproducing against a dev database or seeded
fixtures is the right way to get pasteable evidence.

### Unpatched vulnerabilities (public repos)

Don't open a public issue that explains how to exploit an unfixed
weakness in a live deployment — that is a disclosure with a recipe
attached. Typical cases: an endpoint or mutating action missing its
auth guard, a role-escalation path, session forgery or middleware
bypass, an unauthenticated route that should be gated, injection into
a shared table.

Instead, ask the user which they prefer: a private advisory (GitHub
Security tab → **Report a vulnerability**) or handling it directly in
chat. Never default to a public issue. Once fixed and deployed, a
public issue or PR describing the fix is fine.

**Not in this category:** hardening reviews ("audit that every
mutating action checks its role first") and data-integrity bugs (races,
missed locks, DST boundaries, double-booking). File those normally and
be specific. The line is whether the text hands a stranger a working
exploit against production. When in doubt, ask before filing.

## 4. Gather the facts

1. **Reproduce or confirm** if observable — a failing test, the
   **checks** output, a query against a dev database, or a precise UI
   step sequence. Paste real output only: never invented, never
   un-scrubbed.
2. **Find the code** and note `path/file.ext:line` references. Learn
   the layering from CLAUDE.md and the directory tree so the background
   can say how the subsystem is wired.
3. **Related issues and PRs** — cross-link them.
4. **Not-a-commit work** — anything matching **human-only changes**
   (schema/DDL, infrastructure or console settings, deploys, new
   dependencies). Call it out explicitly.

## 5. Title and body

**Title:** short and specific; states the problem or the change, not
the area. Lead with the observable fact.

- Good: `Cancelling one occurrence of a weekly series frees capacity for the whole series`
- Good: `updateItem does not set updated_at, so the cache serves a stale row`
- Bad: `Reservation bugs`

Prefix `[Tier N]` only when the user gave a priority tier.

**Body:** exactly these sections, in this order. Write it to a temp
file and pass `--body-file` so backticks and `$` survive the shell.

```markdown
## Summary

Two to four sentences someone who has never seen the code can follow —
write for the project's **audience**. What is wrong (or what should
exist), the user-visible consequence, and where it shows up. Say
whether it is a regression or long-standing. Unpack any jargon.

## Background

How the relevant code works today, with `file.ext:line` citations. The
real evidence: a failing test, command output, a table of observed vs.
expected values. Cite the spec section and phase/plan ID when they
exist. State what is NOT in the repo if it matters ("the sign-in
provider list lives in the cloud console, so a commit alone cannot fix
it"). Cross-reference related issues as linked "Issue #N".

## Agent prompt

> A fully blockquoted, self-contained brief. Assume the reader has the
> repo and nothing else. Cover, in order:
>
> **Stack and context.** The stack (from package.json / CLAUDE.md), how
> the relevant subsystem is wired, where the files live.
>
> **Problem.** What is broken and the exact command to see it, so the
> agent verifies before changing anything.
>
> **Task.** What to do. Concrete where the approach is decided, open
> where it genuinely isn't. Name an existing precedent in the codebase
> to mirror.
>
> **Constraints / do-nots.** The CLAUDE.md rules (and config
> "agent-prompt constraints") that apply to this change — quote them,
> don't paraphrase them away. Always include the rails: no change
> lands on the base branch except by pull request; an agent never
> merges; anything in **human-only changes** is prepared, not applied.
> Surface any tradeoff rather than accepting it silently.
>
> **How to verify.** The exact commands that prove it works and what
> output counts as passing — normally the **checks**, with the new test
> case(s) green and nothing regressed. Name the test file to add to.
> Include known gotchas from **checks caveats**.

## Acceptance criteria

- [ ] One checkbox per independently testable outcome
- [ ] Each states an observable result, not an activity
- [ ] The test requirement as its own box, naming the file
- [ ] The checks clean, as its own box
- [ ] Any docs update the change implies (CLAUDE.md if a convention
      changes; the roadmap only if a phase's intent changes)
```

### Examples of failure and success

Whenever the problem is observable, show before/after: in
**Background** what fails today, in **How to verify** what success
looks like. Real output, in a code block or table:

```
$ npm test -- tests/booking.test.ts
 × rejects a second block when the window is already full
   expected 'conflict' but booking succeeded      # today — the failure

Must read: 2 passed, 0 failed.                    # after the fix
```

If it isn't observable from outside, give a failing-test sketch or a
worked input → wrong-output table instead.

## 6. Assignee and labels

**Every issue gets an assignee.** If the user names someone, use their
login; otherwise the **default assignee**. `gh` takes logins, not
emails. If `gh` rejects the assignee (not a collaborator), create the
issue anyway and say so in your reply.

**Labels:** only ones that already exist (`gh label list`). Don't
invent labels — if a new one is genuinely warranted, ask first. If the
config defines extra label meanings (e.g. `ops` for live
infrastructure, `verification` for observing a live system), follow
them.

## 7. Create it

Run this checklist first:

- [ ] **Secret scan** over title and body file is clean
- [ ] **No real customer or staff data**; synthetic rows only
- [ ] **No exploit recipe** for an unpatched vulnerability (public repo)
- [ ] Right repo; not a duplicate
- [ ] Assignee set; phase set if the project uses phases
- [ ] Summary readable by the audience
- [ ] Background cites `file:line` (and spec/phase IDs) with real output
- [ ] Agent prompt fully blockquoted, self-contained, carries the
      relevant CLAUDE.md constraints and the PR/no-merge rails
- [ ] Agent prompt says how to verify, with exact commands
- [ ] Acceptance criteria are independently testable checkboxes
- [ ] Not-a-commit work flagged

```bash
body=$(mktemp)            # write the body here
grep -nEi '<secret scan pattern>' "$body" && echo 'STOP: secret in body'

gh issue create --repo <repo> \
  --title "<title>" \
  --body-file "$body" \
  --assignee <login> \
  --label <existing label> \
  [--milestone "<phase>"] \
  [--project "<board title>"]
```

When the phase lives in a board field, set it (and `Status`, usually
`Backlog` or `Ready`, plus `Priority` if the user gave one):

```bash
gh project item-list <number> --owner <owner> --format json --limit 200 \
  --jq '.items[] | select(.content.number==<N>) | .id'
gh project field-list <number> --owner <owner> --format json
gh project item-edit --id <item-id> --project-id <project-node-id> \
  --field-id <field-id> --single-select-option-id <option-id>
```

Report the issue URL back to the user, plus anything that didn't stick
(assignee rejected, board field not set, phase undecided).
