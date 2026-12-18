# team-plan templates

What each agent produces. The orchestrator copies this file into the run folder and points each agent to its section.

A pointer to a `team-protocol` section means that section of `team-protocol.md`, copied beside this file.

## Plan (writers)

Whatever the format, add `Status: draft`, the decision file's path and the final-review bullet of *Verification* below. A format's line that names its own execution skill (superpowers' "REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development …") becomes `Execute with: team-plan § Execution`. Traces cite decision ids only; a reviewer defect becomes a plain sentence; no run-folder paths. About 40 lines per task, 800 per plan; beyond, offer the human sub-plans. At most 7 steps, or the number the dispatch gives: the human's request may change it, the writer never. A step past it is not drafted: it goes one line each in `## Optional steps`, the plan's last section. A step that changes a screen gives its states, exact copy and accessibility. Each step does its layer's job the way the profile's `## Layer practices` says, unless *Structure* names the departure. A step adds no CI job, dependency, removal or threshold the decision does not ask for and no step needs (`footprint.md` § *Fewer, not folded*). A claim about how a value is stored quotes its declaration (`reachability.md` § *Today's rules are in the code*). A step handles only states today's code produces: each guard, branch or test row for a case names an *Examples* id or the use case or screen that produces the case (`file:line`); a case the plan finds no path reaches is not written, not even as a defensive guard. Use the project's plan format if one exists; otherwise:

```markdown
# Plan — {topic}
Status: draft
_From debate decision: .council/decisions/YYYY-MM-DD-<topic>.md_

## Goal
[The decided direction, in one or two sentences]

## Outcome
[Links to the approved sketches (committed copies if .council/gates/ is gitignored), one line each on what changes. The executor builds towards these]

## Accepted Trade-offs
[Copied from the decision record's `## Accepted trade-offs`: each cost, who accepted it, and its revisit condition when one was named]

## Structure
[Each structural choice the plan makes (`team-protocol` § *Structural choices*), one line each, with who settled it: "the decision" or "the human, before drafting". A line whose rule is a constraint carries its id (`K3`). "None" when the plan makes none. A departure from a layer practice is one: the practice, what the step does instead, what the practice cannot do here (`file:line`), who settled it]

## Constraints
[Those that bind the plan (`bridge.md`): id, lens, text, source, from the decision record's `## Constraints` and the profile's standing ones (`KS<n>`). One a *Structure* line states is listed by id only]

## Examples
[Copied from the decision record's `## Examples`, each row with its record id `E<n>` as its row id (a record with no ids: its decision id and a running number). Each row is the failing test of the step that implements it, which names the row by that id. The test's expected value is the row's *then*, never a value read from the code's output. "None" when the record has none]

## Review Focus
[Up to five inputs or states today's code produces, that no *Examples* row names and that are most likely to break what the plan builds (an empty list, a missing field, a second call, a value at the limit), from the CTO's review: each with the use case or screen that produces it (`file:line`) and the step whose failing test pins it. A state no path produces is no line; fewer than five is fine. "None" when no such state exists]

## Steps
1. [Concrete, verifiable step] — Size: S|M|L[, design-heavy: <reason>][, one-way: <what a revert would not undo> (`execution.md` § *One-way changes*)][, needs-human: <what only the human can run: gh, a tunnel, the keyring>]
2. ...

## Execution economy
- Executors: sonnet; opus only for a step marked design-heavy, with the reason
- Batches: [1, 2], [3] — the groups `run.js init` reads; the batch rule of `team-protocol` § *Execution*, written out in full, or the project's own; one commit per step
- Reviews: the *Verification* commands after each batch, opus for the final whole-branch review; a red batch or a `fix` finding goes to a fresh executor, never a resumed one; fixups re-checked by `team-protocol` § *Execution*
- Diff guard: [the commands of `team-protocol` § *Code scope*, filled in for this project; each executor runs them on its staged change before each commit]
- One-way steps: [their numbers, or "none"]; each gets `team-doubt` once its batch is green, before the next batch (team-plan § *Execution*)

## Risks & Mitigations
[From CTO/PO review]

## Footprint
[Sub-plans only: the footprint items asked before each sub-plan's first batch, not at the gate (`footprint.md` § *Fewer, not folded*), under the sub-plan's name, one line each: class, what changes, step. "None" when the gate asked them all]

## Verification
[How we confirm each step and the whole works]
- After the final review, offer `team-review` on the executed diff (own branch); its intent is this plan and the decision record
- Final whole-branch review (opus): nothing smuggled in or dropped, the *Outcome* reached, each *Review Focus* line pinned by a test, no test that fabricates its state (`team-protocol` § *Execution*), no expected value or snapshot copied from the code's output, no assertion on authored copy (a label, a message), no export, flag or hook whose only caller is a test, no check weakened: [every item of `team-protocol` § *Weakened checks*, written out: the executing session may not load team-protocol]

## Optional steps
[Steps past the step budget, one line each: the move and its size, not drafted. "None" when the plan fits]
```

## Review (reviewers)

- **CTO** — technical soundness, correct sequencing, testability, risk, adherence to quality gates; every structural choice a step makes is in *Structure*, a departure from the profile's `## Layer practices` included: a step whose data access, entry point, presenter or tests depart from their layer's line without one is a defect, and so is a departure whose stated limit holds only for the shape picked; no step breaks a `tech` constraint of *Constraints*; proposes the *Review Focus* lines: the inputs and states today's code produces, each with the use case or screen that produces it (`file:line`), that no *Examples* row names and that would most likely break the result, each given to the step whose failing test pins it.
- **PO** — scope fidelity to the decision, value ordering, nothing smuggled in or dropped; no step breaks a `business` constraint or exceeds an accepted trade-off (e.g. a second duplicated pipeline where one was accepted); the plan has at most the step budget and each step past it is one line of `## Optional steps`, not drafted.
- **UX** — dispatched whenever the plan changes something a user sees: flow, states, accessibility, copy; no step breaks a `business` constraint or exceeds an accepted trade-off on what the user meets.
- **Specialists** — the orchestrator tells the user the roster line (`specialists.md` § *Roster line*) after the draft and before § 3 *Role review*. A seated specialist reviews the plan through its lens (`specialists.md` § *A seated specialist*), and its concerns are plan defects as the other reviewers'.

Cite evidence and flag concrete plan defects, not vibes. The CTO greps the existing tests before raising a test risk. A defect that depends on a case first names the path that reaches it in today's code (`team-protocol` § *Agent contract*): the use case or screen that produces the case, never the line where the case would break; a case the code excludes is no defect. A defect that depends on a case in the data carries evidence the case occurs; without it the card reads "occurrence unknown" and offers no rework.

**Outcome sketches.** The CTO draws the `system` view: the architecture or workflow the plan delivers, and the same diagram for today. UX draws the `ui` view: a wireframe of the target screen, and a screenshot of today's screen when the app runs (a sketch of it otherwise). Each writes SVG files to `.council/gates/YYYY-MM-DD-<topic>/` (`system-before.svg`, `system-after.svg`, `ui-before.png|svg`, `ui-after.svg`), following *Outcome* in `team-view`'s `contract.md` and `figures.md` (copies in the run folder). A reviewer who cannot draw the result reports that as a plan defect: the plan doesn't say what it builds.

## Gate page (gate writer)

Build the page (`kind: "plan"`, `source` = the draft plan) by `team-view`'s `contract.md`, with the reachability file (`reach.md`): a case it found unreachable goes to `settled` as `moot`, with its guard; a case only the data can tell is a decision, *leave it unhandled* (`recommended`) or *handle it*, with the query in its `detail`.
- **Context**: no `summary`. A cover context row, first, holds a one-line `title` (≤ 70 characters), the *Goal* as its `why`, and a *Shape of the plan* fact; *Accepted trade-offs* becomes its own context row, one fact per trade-off labelled by its topic in 1-3 words. Facts are one or two sentences each, at most 4 per row, never a `; `-joined list. `story` is optional: absent, the page shows the context rows, then the cards.
- `outcome`: the reviewers' sketches in `.council/gates/YYYY-MM-DD-<topic>/`, `system` and/or `ui`, each with `before` and `after`. Each entry is drawn by a context row's `outcome: n`; a sketch no row names warns.
- No page `constraints`: the plan's *Constraints* go onto each card they bind (`contract.md` § *Bridge fields*).
- **Each plan step** without a decision id: `minor`, `default: "approve"` — the steps fold into one block, approved at once, each declinable. A step that carries a decision or an accepted risk stays a card. A step's `title` is the move; its `detail` gives only what the title lacks (impact, risk), or is omitted. The size goes in `tags` (`"S"`, `"M"`, `"L"`). Add `code` when a step changes an existing interface.
- **Each `gate` item of `footprint-sweep.md`**: one footprint card (`contract.md` § *Field rules*, `footprint`), never folded into a step's minor card. Its `title` says what changes, its `source` the step and plan line, its `detail` who decided it and what undoing it takes. A step that holds one stays a minor card; an option or step title that adds one names it. The cover row's *Shape of the plan* fact says how many items wait in the plan's `## Footprint`.
- **Each risk the reviewers raised that needs acceptance, with a majority** (`counting.md`): a weighty decision with options such as *accept / mitigate as proposed / rework*, each reviewer's point in the `for` or `against` of the option it directly backs or opposes (never on the item: the renderer refuses it). When the risk reopens a question already decided in the debate, add the debate's minority option too, labelled `reverses debate D<n>` with the debate record's id. Its arguments keep their reviewer's default lens (`bridge.md`); options with a cost carry `tradeoff`, and the item its `accepts`.
- **Each constraint found while planning**: a weighty decision carrying that constraint (`"status": "assumed"`), with the options *honor it* (the steps reworked to keep it, `recommended`) and *proceed without it* (`violates` its id). Choosing the second lifts it; the approval record writer records a lift in the record and the profile, and adds a kept constraint with the next free `K<n>` id (`SKILL.md` § *Approve & write*).
- **Each reviewer concern kept against the debate's accepted trade-off** (your dispatch lists them): in the `against` of the option it opposes on the step or risk it concerns (a step with default options writes `approve` and `decline` out: *Approve*, and *Decline* with `"negative": true`, the concern is Approve's `against`), or a minor item when it concerns none.
- `tensions`: only risks the reviewers split on with no majority, by `counting.md`.
- No step dependency graph: the order is the executor's concern, and the human approves the destination.

If `.council/gates/` is gitignored and the plan location is not, also copy the approved sketches next to the plan (`<plan location>/YYYY-MM-DD-<topic>/`) and link those copies from its `## Outcome`: executors in a worktree see only committed files. Otherwise link the sketches where they are.

## Plan without a debate

No record in `.council/decisions/`, and the chat holds the human's own choices. The precondition has passed on them; the run folder is created and this file copied before the steps below. team-plan writes the record itself; no seat sits.

1. **Restate.** In the user's language (the record keeps its English headings): one line per choice, `D1`, `D2`…, quoting the human's words; one line per constraint the human stated, `Constraint: "<their words>"`, or `Constraints: none stated`; then `Not decided here: <what the chat left open, or nothing>`. Ask `Write this record and plan it?`. A correction is applied and the list restated. This restate replaces the one-line restate of `team-protocol` § *Dispatch*: one list, one yes.
2. **Only the human's choices.** A choice is a line the human typed or an option they picked. A bare "ok" or "yes" after Claude's or a role's recommendation is not one: ask for the choice in their words, or point to `team-debate`.
3. **No open structural choice.** When a choice the plan's *Structure* needs is still open (`team-protocol` § *Structural choices*), offer no record: name the open choice and point to `team-debate`.
4. **Write, then plan.** After a yes, write `.council/decisions/YYYY-MM-DD-<topic>.md` by the block below, then plan it from § 1 like any record. The record's *Constraints* copy only the constraints the restate listed. The plan's *Examples* and *Accepted Trade-offs* read `None recorded (decided in chat)`; its *Structure* lines say "the decision".

```markdown
# Decision record: <topic>
Status: decided YYYY-MM-DD
No debate seated. The human chose in chat.

## Decisions
- D1: "<the human's words>"

## Constraints
[each one the restate listed: `K<n> — <lens> — <text> — the human, <date>`; "None recorded" otherwise]

## Not decided here
[what the chat left open, or "Nothing"]

Examples: none recorded (decided in chat)
```
