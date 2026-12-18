---
name: team-debate
description: 'Use before the code exists, to debate a decision point that deserves more than one perspective: choosing between approaches, an architecture, an "are we sure?" before implementing. Also when the user asks for the council, a debate, or a PO, CTO or UX view on a choice. Not for code that exists: team-review (is it right?), team-refactor (is it well-shaped?) or team-doubt (does this one claim hold?).'
---

# team-debate

A project-agnostic dispatcher that runs a structured, evidence-backed debate before the human makes the final call. Complements brainstorming/planning/review — it does not replace them.

**REQUIRED BACKGROUND:** follow `team-protocol` for dispatch, the run folder, the agent contract, counting positions, the bridge, structural choices and the handoff.

## Preconditions

- **Project profile**: read `.council/project-profile.md`. If it is missing, run `team-scan` at once, announced in one line.
- **Decision framing**: every role gets the same framing, so a skewed one skews them all. Write your read of it:
  - the question, the options on the table, what is out of scope, and whether it is reversible;
  - **the facts every role will assume**: who the user is, their platform and locale (OS, language, keyboard layout), and what the work may add: fixes only, or new features too. Back each one with a file or the profile, or mark it *unchecked*;
  - **the constraints**: each limit that removes options and passes the test "what happens if we break it?" (`team-protocol` § *Bridge*), with its lens and its source (a file, a record, or the user's words), or marked *unchecked*. Those of an earlier decision on the same question, and the profile's standing ones (its `## Constraints`, `KS<n>`), come in `confirmed`, with their own source;
  - **Variants.** Each mode, type or state the decided object comes in (an enum, a flag set at creation); each is a fact or a question.
  - **Glossary.** Read the profile's `## Name pairs` first; list the pairs the framing uses once, for correction, and ask only about terms not recorded there. The human's own terms for the objects in play are written into the decision context; roles and writers use them verbatim. An unrecorded term that names another object in the project is a question; a pair the human gives in answer, write into `## Name pairs` as one line in `team-scan`'s shape, source `the human, glossary`, with the date.
  - **What the request already says.** A ticket or MR/PR given or linked (by the user, the branch or its MR): its description, its comments, and the MRs and plans it links (`glab issue view <n> --comments`, `gh issue view <n> --comments`, the MR's discussion). What they settle is a fact with that link as source, never a question.
  - **Neighbouring work.** Open tickets and MRs/PRs that touch the same objects (`glab issue list --search "<object>"`, `glab mr list --search "<object>"`, `gh issue list --search "<object>"`), read like the request. Each one is a fact with its link. A change that would collide with one (two messages for one event, a screen redesigned twice) becomes a coordination card on the gate: which work owns which part.
  - **Precedent.** For a new mode or variant of an existing object, how the existing one does it today (`file:line`); for each layer the work touches, its line of the profile's `## Layer practices`. Each is the default, written as such. Each departure from it is a question.
  - the answer you expect from the user to each open sub-question;
  - your confidence in that read (a percentage).

  Every *unchecked* fact or constraint and every expected answer you can't fill is a question. Below ~70%, or with any such question left, ask the user one question at a time, each with your guess attached, until you could predict their next answers. Then restate the framing and get an explicit yes. "Sounds good" and "whatever you think" are not a yes: ask which line they would change, or offer two framings to pick from.
- **The seats' copy**: a model argues for whichever option it is told is wanted, so the seats never learn which one the human leans to. Their copy of the confirmed framing leaves out which option the human proposed or favours, the answers you expect from them, and wording that sells or belittles an option ("the clean way", "a quick hack"). It lists the options under letters (A, B, C), each as one line saying what it does. The lean stays with you: no agent gets it, the synthesizer included. A Question pause answer still binds as the human's preference.
- **Earlier decisions**: look in `.council/decisions/`, and in the project's decision records the profile lists, for one on the same question. If there is one, every role gets it as context, and the new record supersedes it. A record carrying `Implemented by:` reaches every role with that line, since superseding it then changes code that exists. Run `node <base directory>/../team-protocol/check.js index .council/decisions <plan location>` once; an earlier decision's line and its plans' lines reach every role with it (the plan's top line wins over the key); on exit 1, carry on and pass the lines as written.

## Roles

Templates live in `roles/` next to this file. Each role is a lens with its own `## Tests`, like the panel in `team-refactor`.

| Role | Signature question | Specialists (from the profile) |
|------|--------------------|--------------------------------|
| **PO** (`role-po.md`) | "Which outcome does this move, and what is the cheapest way to learn if it will?" | Process domain, project docs, git history |
| **CTO** (`role-cto.md`) | "What is expensive to undo, and what will this cost to run and change?" | Technical domain, lint/typecheck/test commands |
| **UX** (`role-ux.md`) | "Where does the user get stuck, and how do they know what happened?" | UX domain (e.g. `impeccable`) |
| **Philosopher** (`role-philosopher.md`) | "What would prove this wrong, and has anyone looked?" | Read-only tools only |
| **Wildcard** (`role-wildcard.md`) | "If this failed a year from now, why, and which option would have avoided it?" | Any specialist, read-only |
| **Outsider** (`role-outsider.md`) | "What would someone who knows nothing here ask first?" | None: reads nothing |

**Specialists**: the roster rule is `specialists.md` § *Roster line*. A seated specialist labels every line `business` or `tech` (`bridge.md`).

**Evidence pass**: when the question rests on facts nobody has observed, one agent gathers them (agent id `evidence`). It runs before Round 1, and before the restate when a constraint rests on code behaviour. Every claim carries `file:line`; it writes the lifecycle map of each entity whose states the decision touches (`reachability.md` § *Lifecycle map*); it ends with any two of its own claims that conflict. Its file goes to every role; its open questions join the pause. It leaves the project tree as found (`team-protocol` agent contract). Its brief asks how the code does a job today, never for examples of a shape someone has in mind.

**Data evidence**: when an option's worth rests on how often a case occurs or how much a screen holds, the evidence pass also measures it in the data.
- Read-only queries only, on an environment the profile's `Data evidence envs` line names. With no line, ask once, with a proposal, and record the answer (`team-scan` § *Run preferences*).
- List every command that runs outside the sandbox (a tunnel, a database client) in one chat message, and run them after a yes, each as a single plain command.

**Web evidence**: when an option's worth rests on a public fact (a dependency's behaviour, a service's limits, a standard), the evidence pass checks it on the web, by `web-search.md`; each such claim carries its URL in place of `file:line`. Offline, the fact is `unverified — web` among its open questions.
- Save each query and its result to `<run folder>/data/`: aggregates only, never a row that identifies a customer. Name the period and the row count.
- End with the loaded case (the p90 day, the fullest list) for figures to be drawn on (`figures.md` rule 9).

The gate writer copies `data/` into the gate folder, and each number on the page names its query file as source.

**Scope control**: a role invokes only its allowed specialists, never a tool that modifies state.

### Roster: who sits

PO, CTO, Philosopher and Outsider always sit. The Outsider gets only the question and the lettered options: no profile, no framing facts, no evidence, no code. Its points are not positions (`counting.md`): its first questions test the framing, and the seats who know the project answer the rest. Add:
- **UX** when the decision changes something a user sees or does: a screen, a flow, copy, an error, a public API's ergonomics.
- **Wildcard** when the question is open: the user hasn't named the options, or asks "how should we…". Skip it when the choice is between options already on the table.
- **Specialists** by `specialists.md` § *Roster line*.

Tell the user the roster in one line before dispatching Round 1, with the reason for each role left out ("UX out: no user-facing change"); it carries the specialists as a second clause, in the shape of `specialists.md`, and ends `go?` when it lists one. The human can add one back. The synthesis's *Decision* line names who sat, specialists included.

**Off-model seat**: the Philosopher, whose job is to test what everyone else assumed. When the profile lists a model CLI, follow *Off-model seat* in `team-protocol` and add its offer after the roster line. The seat stays off-model in both rounds.

### Depth: how many rounds

- **One round** when the decision is reversible: undone by reverting one commit, with no public contract, data migration or money involved. Round 1, then the synthesis on sonnet. No Round 2, except for a seat the human's answer contradicts: it alone sits again (sonnet, ~5) before the synthesis.
- **Two rounds** otherwise: the full flow below.

When unsure, it is two rounds.

## Flow

```
Evidence pass       → only when the question rests on unobserved facts
Round 1 (parallel)  → the roster: independent position + specialist evidence
Question pause      → orchestrator groups agents' flagged questions, attributed → human answers
Round 2 (parallel)  → two-round depth only: Philosopher (sees all R1) + conflicting pairs
                      + every seat the human's answer contradicts
Synthesis           → PO synthesis agent → consensus / majority calls / tensions / recommendation
Reachability        → evidence agent checks every `unverified` premise; unreachable cards → Settled
Gate page           → gate writer builds and renders it from the synthesis
Human decides       → record to .council/decisions/YYYY-MM-DD-<topic>.md
```

### Round 1 — independent positions (parallel)
Dispatch the roster simultaneously. Each agent receives: its role template, the project profile, the decision context, and the roster of other members (but not their output). Before dispatching, run `node <base directory>/../team-protocol/check.js profile .council/project-profile.md > <run folder>/profile-excerpt.md` once; you keep the full profile, and the framing keeps the standing `KS<n>` it carries, `confirmed`. In each prompt, resolve the role template's placeholders: `{PROJECT_PROFILE}` → that excerpt's path, `{DECISION_CONTEXT}` → the seats' copy of the framing, inline, plus the path of any earlier decision and of the evidence file. The Outsider's `{QUESTION}` → the question and its lettered options from the seats' copy, inline, nothing else; its agent contract carries a budget of 1 and, above the budget, `- Read nothing: your brief is all you know; your one tool call writes your file.` Agents invoke the specialists their role file lists, when a claim needs evidence, and may flag questions for the human. PO and CTO name the variants their option handles.

### Question pause
Collect flagged questions, present them grouped and attributed by role. Drop each of the Outsider's first questions that the framing answers; one it leaves open is a gap in the framing, settled or asked like any other. Run the `assumed` grep and settle what you can by `team-protocol` § *Settled without the human*; ask the rest, each with its role's guess attached (`bridge.md`). With none left, skip the pause.

Save the answers to `<run folder>/human-answers.md` in this shape, and feed that file into Round 2 (or the synthesis at one-round depth):

```markdown
## Q<n>: <the question, as asked>
Answer: <the user's words, verbatim>
Reading: <your interpretation, if any — a reading, not a fact>
Claims to check: <any fact about the code or the product the answer asserts>
Constraint: <K<n> confirmed | K<n> dropped — only when the question was a constraint>
```

An answer binds as the user's preference. A claim it makes about the code is something for Round 2 to check, not a fact.

### Round 2 — targeted debate (parallel)
Identify tensions from the Round 1 one-line positions:
- **At two-round depth, the Philosopher always participates** — sees all Round 1 output, the Outsider's included, applies Socratic analysis.
- **Conflicting pairs** see each other's positions and respond directly.
- **Every seat the human's answer contradicts** sits again, with the answers file. So does a seat whose agreement you can't confirm from its one-line replies.
- **The other seats skip Round 2.**

Round 2 prompts repeat the role file's *Output Format*. Questions Round 2 raises for the human go on the gate page as decisions or minor items, not into a second pause.

### Synthesis
The synthesizer (a separate call from the Round 1 PO) writes the *Debate Summary* by `templates.md` § *Synthesis*.
Before dispatching it, run `node <base directory>/../team-protocol/check.js cites <run folder>/r[12]-*.md` once. On exit 1, pass its `past EOF` and `not found` lines in the synthesizer's dispatch: on each position that rests on one it writes `citation missing: <cite> — file not found` (or `— line <n>, the file has <k> lines`), and the position keeps its count (`counting.md` § *Counting positions*); `unchecked` and `warning` lines are not passed. The record writer keeps each card's `citation missing` flag in the record. Read the output, relay none of it to the human.

### Reachability
Before the gate writer, check every `unverified` premise in the synthesis by `reachability.md` § *Reachability check* (agent id `reach`). The gate writer reads the synthesis, that agent's file and each seat's last-round *Position* and *Trade-offs*, so it can attach each argument to its option.

### Gate
**REQUIRED SUB-SKILL:** `team-view`. The gate writer builds and renders the page by `templates.md` § *Gate page*, from the synthesis, the reachability file and each seat's last-round *Position* and *Trade-offs*; you serve it and read the decisions block. The Round 1 question pause stays in chat; those answers are free text.

### Decision recording
The record writer records the human's decisions by `templates.md` § *Decision record*, including supersession, corrections and the project's own decision records. `team-plan` reads this record next.

Then hand off (`team-protocol` § *Handoff*) with the prompt `run team-plan on <decision path>`.

## Dispatch mechanics

| Agent | Type | Model | Tool budget |
|-------|------|-------|-------------|
| Evidence pass | analyst | sonnet | ~15; +10 with data evidence, +5 with web evidence |
| Round 1 roles, ad-hoc specialists | analyst | sonnet | ~12 |
| Outsider | analyst | sonnet | 1 (its file) |
| Round 2: Philosopher, conflicting pairs, contradicted seats | analyst | sonnet | ~5 |
| Reachability check | analyst | sonnet | ~10 |
| Synthesis, two-round depth | judge | opus | ~10 |
| Synthesis, one-round depth | analyst | sonnet | ~10 |
| Gate writer (JSON, sketches, render) | maker | sonnet | ~15 |
| Record writer | maker | sonnet | ~8 |

- Keep each agent's context lean: the profile excerpt (seats) + decision + role template + `bridge.md` + (Round 2) the specific counterpart positions. Writers get their `templates.md` section and `bridge.md`, and the gate writer also `team-view`'s `contract.md` and `figures.md`.
- Agent ids for the run folder: `evidence`, `r1-<role>`, `r2-<role>`, `synthesis`, `reach`, `gate`, `record`.

## Rationalizations

The shared ones are in `team-protocol`. These are this skill's own.

| Excuse | Reality |
|--------|---------|
| "The answer is obvious, one round will do" | Depth follows reversibility, not confidence. |
| "No screen changes, so UX sits out" | An API's ergonomics, an error message or a line of copy is something a user meets. UX sits. |
| "The user already knows what they want, running it is a formality" | Then the roles' job is to find what would prove them wrong. That is the Philosopher's question. The seats' copy still leaves the lean out. |
| "Telling the seats which option the user likes saves them time" | It tells them which side to argue. The lean stays with you. |
| "The Outsider has no evidence, so it can sit out" | It is there to see what the informed seats stopped seeing, not to be counted. It costs one tool call. |
| "The framing is clear enough, I'll skip the restate" | Every role inherits the framing. A one-line restate and a yes cost less than a debate on the wrong question. |
| "Everyone uses QWERTY / English / a Mac" | That is an environment fact every role will build on. Check it or ask. |
| "Their answer settles it, I'll record it as fact" | A preference, not a fact: Question pause. |
| "The user said 'just decide'" | Recommend clearly. *Accept recommended* is one click, and the record holds the human's call, not yours (`team-protocol` § *Auto-accept*). |

## Red Flags

- Dispatching before the framing got an explicit yes
- A seat's brief that says which option the human proposed or favours
- An Outsider given the profile, the framing facts or the evidence file
- A framing with an *unchecked* environment fact nobody asked about
- A seat whose Round 1 position the human's answer contradicts, counted without sitting again
- A record without `Status: decided`
- UX left out of a change that users or API callers will meet
- A recommendation with no `Accepts:` line
- A recommended option that violates a constraint
- A constraint a role raised, recorded as confirmed without the human's answer
- A direction that makes a structural choice nobody named: no CTO line, no synthesis entry, no gate decision
- An earlier decision on the same question that no role was given
- A role editing files during the debate
- A decision recorded that the human didn't take
