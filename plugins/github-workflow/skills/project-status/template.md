# {Project name} status — {YYYY-MM-DD}

## Where it runs

| Environment | Target | URL | Revision / deployment | Deployed commit | Deployed at (UTC) |
|---|---|---|---|---|---|
| {Staging} | {cloud project / platform} | {URL or "not deployed"} | {revision or —} | {[{sha7}]({commit URL}) or `unknown`} | {YYYY-MM-DD HH:MM or —} |
| {Production} | {cloud project / platform} | {URL or "not deployed"} | {revision or —} | {[{sha7}]({commit URL}) or `unknown`} | {YYYY-MM-DD HH:MM or —} |

{One line on access: who can reach each URL and what gates it.}
{One line if nothing is deployed: which issue changes that.}

## Phases

| | Phase | Progress | Issues open |
|---|---|---|---|
| Last complete | {ID — title} | {closed}/{total} | 0 |
| **Current** | {ID — title} | {closed}/{total} | {n} |
| Next | {ID — title} | {closed}/{total} | {n} |

<!-- If the project has no phases, replace the table with one line saying so. -->

### Current: {ID — title}

{Intent, one or two sentences, from the roadmap.}

When it ships, {audience} will be able to:
- {user-facing capability}

Issues:
- {✅ or ⬜} [Issue #{N}]({URL}) {title} <!-- Status: {board status} -->

### Next: {ID — title}

{Intent, one or two sentences, from the roadmap.}

New capabilities:
- {user-facing capability}

Issues:
- ⬜ [Issue #{N}]({URL}) {title}

## What {audience} can do today

### Production
- {what a user can do today, or "Nothing — the app is not deployed."}

### Local (a developer's machine)
{"Same as production." or the capabilities beyond production, as bullets}

{One line if it applies: local runs against shared/production data, so local edits are already real for users.}

## Latest closed issue

[Issue #{N}]({URL}) {title} ({phase}). Closed {YYYY-MM-DD HH:MM} UTC as {completed / not planned}.
Landed by: {[PR#N](URL), merged as [{sha7}]({commit URL}) | commit [{sha7}]({commit URL}) | "no code change: {how it was resolved}"}

| {Staging} | {Production} |
|---|---|
| {✅ Deployed in [{sha7}]({commit URL}) / ⏳ Not yet deployed / `unknown` / — No code change} | {same} |

## Next issue

**[Issue #{N}]({URL}) {title}** ({phase}, Owner: {owner}, Priority: {priority})
{Two or three sentences: which rule settled it, what it unblocks, and — if it is human-only work — that it is the developer's to do, not an agent's.}

In flight:
- {[PR#N or Issue #N]({URL}) {title}: {status, branch}} <!-- or "Nothing in flight." -->

## Notes

- {Anything odd: a CLI signed out, missing `project` scope, a ready issue whose dependency is still open, an issue closed but not deployed, a deploy with no commit stamp, the roadmap missing or disagreeing with GitHub (and what update-roadmap did about it), the architecture page missing or disagreeing with GitHub (and what update-architecture did about it). "None." if nothing.}
