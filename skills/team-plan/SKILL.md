---
name: team-plan
description: Use when a debate decision is recorded under `.council/decisions/` and the next step is planning how to carry it out, or when the user asks to plan the debate's decision. Also when executing a plan this skill wrote (its top names a `.council/decisions/` file). Also when no debate ran and the human's choices are in chat. Not for work nobody decided.
---

# team-plan

The second half of the debate workflow. `team-debate` decides **what**; `team-plan` produces the **how** — a reviewed implementation plan grounded in that decision.

**REQUIRED BACKGROUND:** follow `team-protocol` for dispatch, writers, the run folder, the agent contract, counting positions, the bridge, structural choices, the handoff, execution and weakened checks. Its run-folder copy (`team-protocol` § *Dispatch*) leaves out the `roles/` glob: this skill has no roles.

## Preconditions

- **A resolved decision**: read the most recent (or user-specified) file in `.council/decisions/YYYY-MM-DD-<topic>.md`. If none exists and the chat holds the human's choices, write one from the run-folder copy of `templates.md` § *Plan without a debate*; else stop and point the user to `team-debate`. A decision carrying `Implemented by:`, picked by recency or named by the user, gets this line: `<decision file> already carries Implemented by: <plan path> (read from its header, not checked against the code).` then one question, AskUserQuestion: `Plan this decision again?` with options `Plan it again`, `Pick another decision` (omitted when no other record exists) and `Stop`; the answer never refuses.
- **Project profile**: read `.council/project-profile.md`. If it is missing, run `team-scan` at once, announced in one line.

## Flow

```
Load decision + profile
        ↓
Settle open questions and human-only inputs
        ↓
Draft plan (the profile's planning skill conventions, if any); keystone first
        ↓
Role review (parallel): CTO (technical soundness, sequencing, risk) + system sketch
                        PO  (scope, value, priority ordering)
                        UX  (when a user sees a change) + screen mockup
                        + the specialists seated by the roster line
        ↓
Reconcile review feedback → revised plan
        ↓
Reachability: every case the plan handles beyond Examples, and every `unverified` premise, checked; unreachable ones leave the plan → Settled
        ↓
Write draft to <Plan location>/YYYY-MM-DD-<topic>.md (profile's Run preferences)
        ↓
Present plan to human → approved: set Status: approved, hand off
```

### 1. Load context
Read the decision file and the profile. The *Debate Summary* and the human's decisions are what the plan needs; the rest of the record is archive. Extract the accepted direction, the record's `## Constraints` and `## Accepted trade-offs` (they, not the PO's prose, say what binds and what was accepted, and by whom), the profile's standing constraints (its `## Constraints`), any dissenting views worth guarding against, and the summary's *Structural choices*: the settled ones go into the plan's *Structure* as "the decision", the ones left to the plan are settled in § 1b. A record without those two sections: the plan's *Constraints* says "none recorded" for the record and still lists the profile's standing ones, and § 1b asks the user whether any binds; its *Accepted Trade-offs* quotes the *PO Recommendation*, marked as such.

### 1b. Settle before drafting
Writers type in a settled design. Before any draft, list:
- **Open design questions**: what the decision leaves open that would change the plan's shape (which path a call takes, where a type lives, whether two entry points share one route). Settle each with the user (AskUserQuestion, a recommendation first), or with a spike agent that writes its numbers into the brief. A spike answers a fact; a choice it opens that the user will see goes to the human (`team-protocol` § *Structural choices*).
- **Structural choices** (`team-protocol` § *Structural choices*) the plan would make and the decision does not: each is settled as above and recorded in the plan's *Structure*. One whose rule later work could break is also a constraint (`bridge.md` § *Structural choices and constraints*): it gets the next `K<n>` id, on its *Structure* line and in the plan's *Constraints*, source `<plan path>, Structure`.
- **Human-only inputs**: captures, probes, credentials, measurements on the user's machine. Human-only inputs include what the profile's `## Environment limits` says the sandbox cannot run. Collect them now. A writer that needs one waits for it, never guesses it.
- **Unobserved facts**: when the plan rests on what the code does today, one evidence-pass agent gathers them first (agent id `evidence`), with the lifecycle map of each entity whose states the plan touches (`reachability.md` § *Lifecycle map*); the debate's map in the decision's sources, when there is one, is its start. Its brief asks first how the code does today what each step will do (read joined rows, list a page, write a slot), layer by layer from the profile's `## Layer practices`, with the files that do it; precedents come after. It never gets the shape a step is assumed to take: asked for examples of "a raw-SQL read model", it finds the minority and never sees the practice. A step resting on a public fact (a dependency's API at the pinned version) has it checked on the web (`web-search.md`).
- **A constraint found while planning** (by a spike, the evidence pass or a reviewer): never folded silently into the plan. It goes on the plan gate as a decision (`templates.md` § *Gate page*), like a `reverses debate D<n>` option.

### 2. Draft the plan
Writers produce a step-by-step implementation plan in the project's plan format, or the conventions of the planning skill the profile's Process domain lists, or else `templates.md` § *Plan*. The plan implements the debate's chosen direction; it does not relitigate it.

The plan has at most 7 steps, or the number the human's request names; give the writer that number.

Writers and fixers write the plan files in the profile's *Run preferences* `Plan location` folder (`.council/plans/` when the line is missing), as `YYYY-MM-DD-<topic>.md`, sub-plans beside it, not in the run folder: that path replaces the run-folder line of `team-protocol` § *Agent contract*. Agent ids: `evidence`, `spike-<n>`, `index`, `plan-<part>`, `fix-<part>`, `review-<role>`, `reach`, `footprint`, `gate`, `record`.

A plan that fits one file is drafted by one writer. A plan large enough to split into sub-plans splits along interfaces, in this order:
1. **The index** (one writer): the sub-plans, their order, and the **cross-plan contract**: every name, signature, id and type one sub-plan exports and another uses.
2. **The keystone sub-plan** (the one the others build on), written against that contract. Its *Interfaces* block is then frozen.
3. **The consumers**, in parallel, each given the frozen contract, never a guess at it.

A writer that needs to change the contract stops and reports. A fresh `fix-index` writer amends the contract and the keystone before any consumer adapts.

### 3. Role review (parallel)
Dispatch the reviewers by `templates.md` § *Review*: CTO and PO always, UX whenever the plan changes something a user sees, and the specialists seated by the roster line. Each gets the copy of `bridge.md`, and the CTO and UX also the copies of `contract.md` and `figures.md` for their sketches.

| Agent | Type | Model | Tool budget |
|-------|------|-------|-------------|
| Evidence pass, spike | analyst | sonnet (opus for a design spike) | ~20 |
| Reachability check | analyst | sonnet | ~20 |
| Footprint sweep | analyst | sonnet | ~12 |
| Keystone writer | maker | opus | ~30 |
| Other writers | maker | sonnet | ~25 |
| Fixers (review defects, the human's rulings) | maker | sonnet | ~20 |
| Reviewers: CTO, PO, UX, specialists | analyst | sonnet | ~10 |
| Gate writer | maker | sonnet | ~12 |
| Record writer (amendments, approval) | maker | sonnet | ~8 |

### 4. Reconcile
Fold review feedback into a revised plan. One fixer per round takes every defect at once and writes the amendment's line under `## Plan gate` in the decision record. Its brief adds: "Add nothing unasked; list your own additions first." Before the approval pass, one consolidation pass deletes superseded rules and their references. Where a reviewer's concern conflicts with the debate's accepted trade-off, keep the decision and pass the concern to the gate writer: it goes in the `against` of the step or risk it concerns, or becomes a minor item (`templates.md` § *Gate page*).

Before the gate writer, the `reach` agent (`reachability.md` § *Reachability check*) checks every `unverified` premise in the review files and, whether marked or not, every case the revised plan handles that no *Examples* row names: each *Review Focus* line, each risk, each guard, branch or test row a step adds for a case. A reviewer who cites where a case would break has not shown it occurs, and leaves no marker; so the check reads the plan, not the markers. A case it finds unreachable or only the data can tell: one fixer takes them all out of the steps, the code and its test, before the gate writer. The gate writer gets `reach.md`.

Then the `footprint` agent sweeps the revised plan, sub-plans included (`footprint.md` § *Footprint sweep*): every CI job, dependency, removal, change a user meets, piece of your own work or invented threshold that neither the record nor you decided. Over ~10 items for the gate, or a plan over ~800 lines: ask whether to split the decision first (`footprint.md` § *Fewer, not folded*). One fixer takes out the extras no step needs and writes the deferred items in the plan's `## Footprint`. The gate writer gets `footprint-sweep.md` too.

### 5. Approve & write
The revised plan sits at the plan location of step 2, with `Status: draft` and the source decision's path at the top.

**REQUIRED SUB-SKILL:** `team-view`. The gate writer builds and renders the page by `templates.md` § *Gate page*; you serve it and read the decisions block.

Declines or notes → revise by § 4 and re-render.

**The human amends the decision at the gate** (picks a `reverses debate D<n>` option, or says so in a note):
1. No fixer ran, so a record writer (sonnet, ~8) writes that `## Plan gate` line: the item, the new direction, the human's words, a `page note:` line included.
2. Revise only the sub-plans or steps it changes.
3. One CTO reviewer (sonnet, ~10) checks the changed steps.
4. Re-gate only those steps. An amendment merges into the gate while it is unanswered; `-r<N>` only for a gate already answered (`<topic>-plan-r<N>.gate.json`; the earlier `.decisions.txt` stays on record).

On full approval, a record writer copies the block's `page note:` line, quoted, under the decision record's `## Plan gate`; adds the constraints born in § 1b to the decision record's `## Constraints` (source `<plan path>, Structure`); records each `(lifts K<n>)` of the plan gate's decisions as `K<n> lifted by the human, <their words>` and marks a lifted `KS<n>` line of the profile `lifted by <record path>` and moves it, text otherwise verbatim, under the `### Lifted` tail that ends `## Constraints` (adding the tail when absent); adds each constraint found while planning that the human kept (`confirmed`, source `<plan path>`, the next free `K<n>` id); and appends every new `tech` constraint, from the debate gate or § 1b or kept at the plan gate, to the profile's `## Constraints` with the next free `KS<n>` id (`team-scan`), unless the rule is already listed there, `lifted by` ones included. With no `Push:` line, ask once (AskUserQuestion, `Push this branch when the run is green? On main I always ask first.`: `Yes, push work branches (plan-approval)` | `Ask me each time (ask)`) and record `- Push: plan-approval | ask — the user, <date>` under `## Run preferences`. Then replace `Status: draft` with `Status: approved` (execution later overwrites it with `executed` or `stopped — <reason>`) and hand off (`team-protocol` § *Handoff*) with the prompt `execute <plan path> with team-plan`, or `with <the project's own workflow>` when *Execution* says so. Execution starts from the plan file, not from a context holding the planning.

## Execution

Planning sessions never implement. The executing session, opened by the handoff, executes from the plan file by `team-protocol` § *Execution*. A plan-execution skill from a plugin (e.g. `superpowers:subagent-driven-development`) runs only when the human asks for it by name, even if the profile's Process domain lists it: it sends review findings back to the same implementer and reviews every task twice, so each round re-reads a growing context. The project's own execution workflow (its CLAUDE.md, or a skill in its `.claude/skills/`) takes precedence over both; it follows the plan's *Execution economy*.

Rules of this skill's own, on top of `team-protocol` § *Execution*:
1. Batch as its *Execution economy*'s Batches: line says, through run.js; a plan without one batches by `team-protocol` § *Execution*. Executors run on sonnet, opus for a design-heavy step. Each gets its batch's steps and the plan's *Goal* and *Outcome*, never the decision record.
2. The executor writes a failing test first when a step changes behavior, and sees it fail on its assertion, for the step's reason; an earlier error (an import, a missing fixture) is no red. It commits each step on its own and replies with one line per step: commit hash and the test's red assertion line, `blocked — <reason>`, or `stopped — <the diff guard's hit>`.
3. After each batch, run the *Verification* commands yourself. Red → one fresh executor gets the failure output, the batch's steps and their commits, and fixes it as a `fixup!` of the step at fault. Still red → stop and ask the human. Never resume the batch's executor. A red whose cause is an outside service (the failure output shows an HTTP 4xx/5xx from a host the project does not own, or that host's sandbox down) is rerun once; still red, it does not stop the plan: write its request, status and body under the plan's `## Execution` section and list it in the closing message. When the batch's diff touches the code that builds or sends that request, the red is ours (rule 3). The final rerun follows the same rule, overriding the **Final rerun** rule of `execution.md` by name (`team-protocol/SKILL.md:8`: the caller wins for its own flow): such a red is written `Final rerun: <command(s)> red (outside service) <squashed sha>`, with no halt, no `stopped` status and no `Executed, final rerun red (kept)` opening. A cause that is unclear is ours: the rule above applies.
3b. At the end of each batch, stop the background processes you started (started through `run.js spawn`; `done verify` stops them), then print one line in chat: `Batch <n> — steps <a–b> — <green | red, fixup sent | outside-service red>`.
4. A step marked `one-way`, once its batch is green: run `team-doubt` on it before the next batch. The step's sentence is the claim, its commit's diff the artifact, the plan's *Outcome* and *Constraints* the contract. A confirmed break goes to a fresh executor as a `fixup!` of that step, and team-doubt checks the fix; a break still confirmed after its third round → stop and ask the human.
5. A plan split into sub-plans: before each sub-plan's first batch, sweep it again and ask (`footprint.md` § *During execution*).
6. Last, the final reviewer (opus) reads the full diff against the plan, by the checks of its *Verification* final-review line. Its `fix` findings go to fresh executors as `fixup!` commits (`team-protocol` § *Execution*).

Whichever path ran, offer, never impose, `team-review` on the executed diff, as a review of your own branch: the final reviewer checks conformance to the plan, not correctness or security. Its Recon takes this plan and the decision record as the intent.

Set `Status: executed` on the plan when done, and whenever it becomes `executed` (a final rerun kept red included), put `Implemented by: <plan path>` under the `Status:` line of the decision record named at the plan's top; when the header already holds the key, append this plan to its value unless it is already listed, plans separated by commas (a single value is a list of one), never add a second line; a plan that stopped, a drop after a red final rerun included, gets none. Then run `node <base directory>/../team-protocol/check.js index .council/decisions <plan location>` once; on exit 1, put its `key disagrees` lines in the closing message as written; never edit a record to clear one. List each outside-service red there too, with its evidence.
## Rationalizations

The shared ones are in `team-protocol`. These are the planner's own.

| Excuse | Reality |
|--------|---------|
| "The CI job (the dependency, the retired test) is part of the step: its approve covers it" | A step's approve covers its code. What it changes outside the code is a footprint card of its own (`footprint.md`); folded, a nightly scheduled job rides through on a minor default. |
| "The debate's pick has a flaw; the plan can quietly route around it" | The plan implements the decision. Record the concern in the `against` of the option it opposes on the step it concerns, or put the minority option on the gate as `reverses debate D<n>`. Only the human amends the decision; a wholly different direction is a new debate. |
| "The writers can start now and align on names later" | Consumers that guess the keystone's API get rewritten. Freeze the contract first. |
| "The decision says 'without loading the aggregates', so raw SQL" | That rules out the domain aggregates, not the ORM's entities. Unless the decision names a technique, each step follows its layer's practice; a departure is settled in § 1b. |
| "I'll leave that design question to the writer" | A writer who meets an open question guesses, and the gate undoes the guess. Settle it before drafting. |
| "This extra step is small and useful" | Nothing smuggled in, nothing dropped: that is what the PO reviewer checks. Raise it at the gate instead. |
| "It's approved, I'll start executing here" | Execution starts from the plan file, in a fresh session. |
| "The profile lists superpowers' execution skill, I'll use it" | Only when the human names it. Otherwise `team-protocol` § *Execution*: a fresh agent per batch and per fix, never a resumed one. |
| "The plan's header says REQUIRED SUB-SKILL: subagent-driven-development" | That line comes from the planning skill's format, not from the human. Execute by *Execution*. |
| "No path reaches this guard, but keep it, just in case" | A guard no path reaches is dead code, tested only by a state the test fabricates. Don't write it; handle the case when a path appears. |
| "Parity with the domain's guard: copy its predicate" | Each term stays only if some reachable state makes it alone false (`reachability.md`). |

## Red Flags

- A step that traces to nothing in the decision
- A step that makes a structural choice neither the decision nor the plan's *Structure* settled
- A consumer writer dispatched before the contract it codes against is frozen
- A writer guessing a human-only input (a capture, a probe result)
- An amended step re-gated without a review
- A reviewer concern that is in neither the revised plan nor the gate (an `against`, a minor item or a tension)
- An accepted trade-off overridden without a note
- A step that exceeds an accepted trade-off (a second copy where one was accepted)
- A step that breaks a constraint of the plan's *Constraints* with no gate decision
- A step, *Review Focus* line or risk that handles a case with no *Examples* id and no path that produces it, or one the plan says is never reached
- A `reach` check that read only the `unverified` markers
- Code written during planning
