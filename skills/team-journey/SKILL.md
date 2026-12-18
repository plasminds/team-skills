---
name: team-journey
description: 'Use when the human wants to follow one feature (a subject: suivi, parcours, où en est-on) across its repos, branches and records on one page: decision, plan, gates, reviews, acceptance, where it stands with the plan''s Status line, the next step with a prompt to copy, and a summary with swimlanes, lettered choices, merge order and contracts written once by an agent. Also to attach a record made after the merge. Exported on request. Not for explaining code: team-explain. Not for deciding: team-debate. Not for a gate: team-view.'
---


# team-journey

Keeps one subject per slug under `.council/journeys/<slug>/`: the repos, branches and records of one feature, shown on one page with where it stands and what comes next.

**REQUIRED BACKGROUND:** follow `team-protocol` for dispatch, the run folder and the agent contract.

## Iron Laws

1. **Monitor, never launch.** The page shows the next step and a prompt; nothing on it runs anything.
2. **Only confirmed records.** A record reaches the subject through `add --confirm` or `attach`; the page never scans.
3. **Nothing leaves without the human's act.** `export` runs on ask only; the run sends and publishes nothing, and offers nothing at its end.

## Seats

| Agent | Type | Model | Tool budget | Receives | Writes |
|-------|------|-------|-------------|----------|--------|
| Writer | maker | sonnet | ~25 (records first, then the code they cite) | the subject folder path, `subject.json`'s stored record paths, the run-folder copies of `team-journey.md` and `figures.md`; on a fix, its source and the check's lines | `journey.md` and `figure-N.svg` in the subject folder |

## Flow

0. **Start.** The restate of `team-protocol` § *Dispatch* names the subject. Run `node <base directory>/journey.js list` from the current repo; a named slug that exists → step 3, so every run checks `journey.md` before the page. When none matches, ask (AskUserQuestion) which member repo holds the subject, then pass `--root <that worktree>` to every `journey.js` call of the run, `list` first.
1. **Slug.** `journey.js slug <worktree>` gives the default; one AskUserQuestion confirms it, the default first, a typed slug allowed. Then `journey.js new <slug> "<title>"`, the title from the plan's H1 unless the human gives one.
2. **Members.** For each worktree the human names: `journey.js add <slug> <worktree> [<record>…] [--ticket <t>]`; show the candidate lines (`kind<TAB>path<TAB>title`, kinds including `spec` and `document`; `add` also proposes every `.md` under `docs/` and the `.md` the branch changed); the human confirms all, some, or adds paths; then the same command with `--confirm <paths>`. Re-adding a worktree later is the same two calls. A record confirmed by mistake: `journey.js detach <slug> <path or member name>`.
3. **Write.** Run `journey.js page <slug>` once to refresh the shas; it exits non-zero while `journey.md` is missing or failing. Then `journey.js check <slug>`. Exit 2, exit 1, or `stale:` above 0 → dispatch the Writer with no question asked: it writes on the first run and rewrites whenever `check` reports stale. Run folder `.council/runs/YYYY-MM-DD-journey-<slug>/`; first action, one Bash call: `cp <base directory>/SKILL.md <run folder>/team-journey.md && cp <base directory>/../team-view/figures.md <run folder>/ && cp <base directory>/../team-protocol/SKILL.md <run folder>/team-protocol.md`. Dispatch the Writer: one swimlane per scenario by `figures.md` § *Swimlane* and `figures.md` § *Figure files*, diamonds lettered A-G and each letter explained under `## Choices`; under `## Technical choices`, the choices the architecture shows: one `figure-N.svg` by `figures.md` § *Architecture*, numbered after the scenarios, each choice a marker `T1`…; a choice a decision record states cites its D-id, one the records don't state (a spec's design choice, a review's) cites its spec heading or review record; the page lists every D-line itself, so do not copy them; marker ids carry the figure number; the stamp copies `subject.json`'s member names and `lastSha`. After the Writer, `journey.js check <slug>` again; exit 1 → a fresh Writer with its source and the printed lines; a second exit 1 → show the lines to the human and stop. That is two attempts in all, for unasked rewrites too. Exit 0 and `stale: 0` → step 4.
4. **Page.** `journey.js page <slug>`; give its path and size and open it with the platform's opener: `xdg-open` on Linux, `open` on macOS, `start ""` on Windows. Delete the run folder. The run ends there.

## Attach

`journey.js attach <slug> <path>` stores a record made after the merge: a team-lessons rules file, a hand-written post-mortem. The path sits inside a member's worktree.

## Export

On the human's ask only: `journey.js export <slug>`. Give the path. At most one line offers a claude.ai artifact. The run sends nothing.

## Authored format

`journey.md` in the subject folder, written by the Writer, with one `figure-N.svg` per scenario.

```markdown
# <subject title>
Written on <YYYY-MM-DD> at <member> <sha>, <member> <sha>

## Summary
<plain-words paragraphs: what the subject delivers>

## Expectations
- <one expectation per line>

## Scenarios
### <scenario name>
<one caption paragraph>
![<alt naming the scenario>](figure-1.svg)

## Choices
- **A** <what is chosen> — instead of <the rejected option>

## Technical choices
<at most one caption paragraph>
![<alt naming the architecture>](figure-5.svg)
- **T1** <what is chosen> — instead of <the rejected option> — from `<stored record path>` D2
- **T2** <what is chosen> — instead of <the rejected option> — from `<stored spec path>` § <heading>
- **T3** <what is chosen> — instead of <the rejected option> — from `<stored review path>`

## Merge order
1. **<member name>** `<MR or branch>` — <what it adds>
<one caption paragraph: the interim state>

## Contracts
| Link | Contract | Checked |
|---|---|---|
| <name> (<from> → <to>) | `<signature or message>` | yes |

## Notes
- <an open gap>
```

- Line 2 copies each member's `name` and `lastSha` from `subject.json` as of the run, regex `^Written on (\d{4}-\d{2}-\d{2}) at ([a-z0-9-]+ [0-9a-f]{7,40}(?:, [a-z0-9-]+ [0-9a-f]{7,40})*)$`.
- `## ` sections, in this order, none other: `Summary` (required, at least one paragraph), `Expectations`, `Scenarios`, `Choices`, `Technical choices`, `Merge order`, `Contracts`, `Notes` (each optional).
- A scenario: a `### ` name, one caption paragraph, exactly one figure line `^!\[(.+)\]\((figure-\d+\.svg)\)$`.
- A choice: `^- \*\*([A-G])\*\* (.+) — instead of (.+)$`; letters run A, B, C… in order.
- A technical choice: ``^- \*\*T([1-9])\*\* (.+?) — instead of (.+) — from `([^`]+)`(?: (D\d+(?:, D\d+)*)| § (.+))?$``; markers run T1, T2… in order.
- Its source is a stored record path; a D-id only on a decision record and under its `## Decisions`; `§ <heading>` copied exactly from the file; a gone file is not read.
- Its figure is optional: an architecture whose markers are `<text>T<n></text>` in a rounded rect (rx 4, `var(--surface, Canvas)` fill) beside what it shapes; every marker has its line, every line its marker, and no figure file is cited twice.
- A merge card: `^(\d+)\. \*\*(.+?)\*\* \`(.+?)\` — (.+)$`; numbers run 1..N; the name is a member's `name`; at most one caption paragraph after the list.
- Contracts: the header row exactly `| Link | Contract | Checked |`, then at least one row whose third cell is `yes` or `no`.
- Inline text: `` `code` `` and `**bold**` only; everything else is escaped text, links included.
- A figure holds no `<script`, `<foreignObject`, ` on…=` attribute or `href` with a scheme; its marker ids carry the figure number (`ah-1`).

## Page language

The page's and the export's labels follow the `Publication language` line of `.council/project-profile.md` in the `--root` worktree, else in a member worktree of the repo holding the subject. `fr` gives French, any other value or no line English. `journey.md` keeps its English `## ` headings and its prose. Prompts stay English. The reader switches the page's language and theme on the page itself.

## Next step

`page.js` derives it and writes each line in the page language (§ Page language). A member's latest plan is its oldest stored plan not complete by the date in its file name (`.council/` first on a tie), else its newest; a plan is complete when it reads `executed`, or has no `Status:` line and every checkbox checked, and a gone plan uses its stored `status`. A status word is the first run of letters after `Status: `. The State headline reads a fourth source beside the plan, its `## Execution` and git: the `state` in `.council/runs/<plan name>-exec/run.json`, which shows `waiting-on-you`, `blocked` or `stopped` unless the plan reads `stopped` or `executed`. The rows are tried in order; a row matches when any member does, members in `subject.json` order; the first match is shown, marked "derived". `{plan}`, `{decision}`, `{review}` are paths relative to the member's worktree. Under every prompt with a member the page adds `Paste it in a session opened in {worktree path}`.

| Row | When | Next step line | Prompt |
|---|---|---|---|
| N1 | a member's latest plan reads `stopped` | A human is needed here, in {member}: {plan title} stopped. Read its Execution section, then choose retry, keep or drop. | label `If you choose retry, paste:`, then `execute {plan} with team-plan` |
| N2 | a stored decision with no stored plan naming it | Plan the decision, in {member}. | `run team-plan on {decision}` |
| N3 | a member's latest plan reads `draft`, or has no `Status:` line and no checkbox | for `draft`: Approve {plan title} at its gate, in {member}, then execute it. With no Status line: No next step derived: {plan title} has no Status line. | none |
| N4 | a member's latest plan reads `approved` | Execute the plan, in {member}. | `execute {plan} with team-plan` |
| N5 | a stored review reads `Status: approved, not executed` (`team-review/templates.md:153`) | Execute the review fixes, in {member}. | `execute the review fixes in {review without .md}.exec.md` |
| N6 | a member's latest plan reads `executed`, its branch is present and it has no stored review | Review {branch} before merge, in {member}. | `team-review {branch}` |
| N7 | the same member has reviews and no stored acceptance | If {branch} shows in the app or in what it sends, make its acceptance page, in {member}. | `run team-acceptance on {branch}` |
| N8 | every member has its branch gone, and there is one | Every branch is gone. Attach what came after it: replace `<path>` with its file. | `run team-journey attach {slug} <path>` |
| N8b | a member's latest plan has no `Status:` line and a checkbox list with a box left | Work is in progress in {member}: {plan title} is at {x} of {N} checked. | none |
| N9 | otherwise | A human is needed here: no team skill step is left before the merge, which is yours. | none |

## Red Flags

- A record added without the human's confirm.
- A page that claims "merged".
- A new `Status:` value written anywhere.
- A file under `skills/team-view/` or `skills/team-protocol/` edited for this skill.
- An export sent or published without the human's act.
- An export offered at the end of a run.
- A page that asks the human to write or rewrite it.
