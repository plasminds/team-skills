# team-debate templates

What each writing agent produces. The orchestrator copies this file into the run folder and points each agent to its section.

A pointer to a `team-protocol` section means that section of `team-protocol.md`, copied beside this file.

## Synthesis (synthesizer)

Read every role's file and the human's answers. Each open question goes in exactly one section, settled by `counting.md`. Every item carries a recommendation or `none — ask`; the gate writer never invents one. An item built on a premise a role marked `unverified` keeps the marker on that premise, however many roles repeated it (`reachability.md` § *Reachability check*). Ids are stable from here to the record. Lenses, constraints and trade-offs follow `bridge.md`. Length and readers: `team-protocol` § *Writers*.

```markdown
## Debate Summary

### Decision: [what was being decided; who sat, and at which depth]

### Consensus Points
[Where every role that spoke agrees]

### Majority Calls
[One per question with a majority: the question, the majority's option and
who backs it, then the minority's option, who holds it and its strongest case]

### Key Tensions
[Only questions with no majority: each side's strongest version and who
holds it, then the PO's suggested side and why]

### Structural choices
[Every one the roles named (`team-protocol` § *Structural choices*): a settled
one points to the Majority Call or consensus point that settles it; the others
say "left to the plan" and why they can wait. "None" when the direction makes none.
A line that says what a part avoids ("without loading the aggregates") also says
how it does its job: the layer's practice, or the departure and who picked it]

### Settled
[Question → answer — source — who, for each item settled without the human]

### Constraints
[Only K by `bridge.md`; each names the items it binds. One line each: id, lens, text, source, status, with the profile's standing ones (`KS<n>`) and the human's answer where the pause settled one. "None" when nothing binds]

### Proposed profile lines
[Each `proposed profile line:` of the seats, deduplicated, with the seat and its `file:line`. "None" when there are none]

### Trade-offs
[One line per option and lens, consolidated from the roles' *Trade-offs*:
option, lens, gains, costs. A cost with no evidence ends "(estimate)"]

### Examples
[For each question whose rule acts on a state (a copy, a recalculation, a
notification): rows of `given / when / then` from the roles' and the evidence
pass's cases, the human's own case first, by option where they differ.
"None" when no rule does]

### Scope
[Unchanged: what the direction keeps as it is that a reader might fear moves.
Out of scope: the framing's, each with the question it waits on, if any.
Known limits: what the pick leaves imperfect, and who named it]

### PO Recommendation
[The overall direction. Refer to Majority Calls and Key Tensions by id;
don't restate them. It violates no constraint above. End with one line of
at most 160 characters: `Accepts: <what the pick costs>`]

### Dissenting Views Worth Noting
[Concerns not tied to a question above, and positions left uncounted for
lack of evidence. A minority on a Majority Call belongs in that call]
```

## Gate page (gate writer)

Build the page (`kind: "debate"`; `council` is still accepted) by `team-view`'s `contract.md`, from the synthesis and the reachability file (`reach.md`): an item it found unreachable goes to `settled` as `moot`, with its guard, and a reachable one carries its path in `detail`.
- **Context**: no `summary` on a debate gate. A cover context row, first in `story`, holds the *Consensus*, up to 3 `key` metrics and the *Recommendation* (the PO's pick, in plain words; its `Accepts:` line stays on `D1`). *Decision* (what is being decided, and who sat), *Unchanged*, *Out of scope* (each point naming the card it waits on: `waits on D2`) and *Known limits*, from the synthesis's *Scope*, become their own context rows when they are worth showing.
- `outcome` (when the PO's pick changes a screen or the system's shape): sketch where the pick lands, `ui` and/or `system`, today beside the target, into `.council/gates/YYYY-MM-DD-<topic>/`, drawn by `figures.md` on the evidence pass's loaded case. A `ui` outcome gets one `states` entry per variant of the framing that looks different on that screen. Each entry is drawn by a context row's `outcome: n`; never put `outcome` on a card. A sketch of another option's destination goes in that option's `figures`, only where the options land visibly differently.
- **Examples**: each question's rows from the synthesis's *Examples* go in its card's `examples`; rows that differ by answer go on each option.
- **Story**: write `story` as an id list (`contract.md` § *Story*), the cover first. Each card comes after the context row it arises from; a refining card right after its parent (or its parent's earlier refinements); a needed card earlier than the card that needs it; minor items never in it. No prose of its own; the page adds the recap. For a technical debate the context rows are the finding and the idea or system view, then the cards.
- **Illustration**: each business idea carries an example, a mockup or states. The card's drawing is the first of its `figures`, shown above its option rows. A figure is drawn once: one that several cards share (a flow two questions come from) goes in a context row just before them, and each card draws only what is its own, else says in `unillustrated` that the row before draws it; the renderer warns on a figure shown by two cards or context rows. A mockup counts only when the question it illustrates is stated in its caption or by the card it sits on. A card that cannot be drawn says why in `unillustrated`, in one line; the renderer warns the gate writer, never the page, on a debate card with neither.
- **Context row fields**: prefer `facts` and `cases` to bullet lists in `detail`. A fact is one or two sentences under a label (`{ "label", "text" }`: Recommendation, What does not change, Out of scope), at most 4 per row, never a `; `-joined list: points that share an old label become their own row, one fact each, labelled by its topic in 1-3 words; cases are the parallel situations a rule covers (`{ "title", "tag"?, "figure"?, "text" }`), each with a small drawing; `note` is a muted last line (a source, a period).
- **Title length**: a card or context-row `title` stays under 70 characters; it is the list row and the card's headline, and the renderer warns over 70.
- **Plain business wording**: a business card's `title`, `detail` and option labels (60 characters at most: the renderer warns over that) use the reader's words. No code names, file paths or internal ids there; those go in the evidence.
- **`detail`**: what the reader needs to understand the question (on a context row, what answers its title), in few lines; it shows on the page, so evidence goes in its own fields (sides, examples, code, metrics, figures, option arguments). A ticket or MR reference always carries its title, never the number alone (e.g. « Ajouter des précisions sur les mails de restitution/livraison » (#1889)).
- **Coordination**: each collision with neighbouring work (the framing's) is a decision on who owns which part, the other ticket linked in its `detail`.
- **Numbers** from data evidence: copy `<run folder>/data/` into the gate folder; each `metrics` entry or figure caption that gives one names its query file. Put `key: true` on up to 3 metrics of a card or context row: the page shows them as the big numbers (`before → after`, or the value alone); the other metrics go in the card's evidence block, which `e` opens.
- **`D1`**: the decision itself. Its `options` are the approaches on the table, with `recommended` on the PO's pick. Its `title` is the question, and its `detail` the facts every option shares (≤ 3 bullets); the consensus points go there too when they fit. Each role's argument goes on the option its *Position* backs (`options[].for` for the pick's gains, `options[].against` for its costs and dissent), credited to the role. No item-level `for`/`against` on a decision (the renderer refuses them); each argument is the direct for or against of the option it backs or opposes, written on both when it fits two; the minority's case is its option's `for`. Every decision with `options` gets exactly one option marked `negative: true`, listed last (the page shows it last), worded for that question ("Don't build it", "Not yet: ask the customers first"; on a refinement it says no to that refinement only). That option carries only arguments about not doing it: nothing is flipped onto it. A decision with default Approve/Decline options is written out (`approve` labelled "Approve", `decline` labelled "Decline" with `"negative": true`), the arguments for approving as Approve's `for`, those against as Approve's `against`. A role whose Position is "none: drop the question" backs it.
- **More decisions**: one per Majority Call. The majority's option is `recommended`, and the minority's option stays in `options` with its case in its `for`; arguments go on the options as for `D1`.
- **Bars and thresholds**: a card that approves several pass bars keeps the uncontested ones together; each constant the seats set without measuring gets its own card or option, so the human can change it. The rule for a missed bar is part of that card, not a card of its own.
- **`settled`**: the synthesis's *Settled* list. A Round 2 refutation goes into the card it refutes: an `against` on the option it refutes, or a premise correction (`corrects <premise>`) that rewrites its options. A card that only makes sense within another's choice carries `on`, with `when` when it concerns only some of that card's options.
- **The bridge** (`contract.md` § *Bridge fields*): no page `constraints`; each constraint goes onto the cards it binds, the profile's standing ones (`KS<n>`) included. Each decision's options carry their `tradeoff` from the synthesis's *Trade-offs* and `violates` for each constraint they break. `D1`'s `accepts` is the `Accepts:` line; any other decision or tension whose options carry `tradeoff` takes the recommended option's costs, in one line. Flatten each role's *Trade-offs* row (Option / Gains / Costs) per option: its gains become that option's `for` and its costs its `against`, credited to the role; `tradeoff` stays the one-line summary per lens.
- **Lenses**: an entry takes the debate's default lens (business). Set `lens` only on a line or an item that differs.
- **Structural choices**: unanimous zero-cost ones become one *Confirm the structure* card; the others are cards with `"lens": "tech"` (their Majority Call's, or built from the consensus with the pick `recommended`), never folded into `D1`'s `detail` or the cover row. The ones left to the plan: one minor item naming them, so the human can ask for one to be settled now.
- **Proposed profile lines**: one minor item each, `lens: "tech"`, `default: "decline"`, so *Accept recommended* and an auto-accept run write none (K9; evidence `skills/team-view/lib/gate.js:579-580`, `skills/team-view/template.html:1489,1785,2225`). The title says in plain words what would be recorded; the line itself goes in `detail`.
- `tensions`: one per Key Tension (by `counting.md`), each side attributed by role, with the PO's suggested side `recommended`, and the PO's reason as the card's last `detail` bullet: `Suggested: <side>, because <reason>`. If D1 itself has no majority, it becomes `T1` and the page has no `D1`.
- Dissenting views worth noting go in the `against` of the option they oppose, or become a minor item if they concern none.
- **Figure** (only when there are 3+ options or the roles split): a position map, roles × options, showing who backs what, in `D1`'s `figures`.
- `rejected`: approaches the roles dropped, with the reason, so the human can revive one.

## Decision record (record writer)

Write the human's decisions (notes included, and the block's `page note:` line, quoted, as their note on the whole page) under the synthesis in `.council/decisions/YYYY-MM-DD-<topic>.md` (create `.council/decisions/` if absent), and set the header to `Status: decided YYYY-MM-DD`. The header may later hold an optional `Implemented by: <plan path>` line, a list of one or more plans separated by commas, each new plan appended, written by team-plan only, never a `Status:` value, never renamed.
- **`## Constraints`**, by `bridge.md`: the synthesis's constraints with their final status; each one the human lifted (a `(lifts K<n>)` after a choice in the decisions block) as "`K<n>` lifted by the human, `<their words>`"; and the `tech` constraints born of the structural choices the human settled, source `<this record's path>, D<n>`. A lifted standing one (`KS<n>`): also mark its line `lifted by <this record's path>` in the profile's `## Constraints` and move it, text otherwise verbatim, under the `### Lifted` tail that ends the section (adding it when absent); never delete it.
- **Profile lines**: append each proposed line the human approved at the gate to the full profile `.council/project-profile.md`, never the per-run excerpt, under its `## Code universes` or `## Name pairs`, in `team-scan`'s shape, source `<this record's path>`, with the gate's date; a declined one is written nowhere.
- **`## Examples`**: the rows of each chosen option, and of its item, as an `Id | Given | When | Then` table under the decision's id. Ids `E1…En` run across the whole record in order of appearance and are assigned here, once; an amendment appends the next free id; a dropped row's id is retired, never reused; nothing is renumbered. The gate's `examples` rows carry no id (they are numbered when the record is written). team-plan turns each into a test, team-acceptance into a case.
- **`## Accepted trade-offs`**: the costs of each chosen option that carries a trade-off, one line each, with who accepted them (`the human`, or `auto-accept` on a `mode: auto-accept` block). Each accepted trade-off ends with `Revisit when: <condition>`, or `Revisit when: none named` when the roles named none; only trade-offs the human accepted, never a one-way door without one.
- **Supersession**: when it replaces an earlier decision, put `Supersedes: <path>` at the top and add `Superseded by: <path>` to the old record. Never delete or rewrite the old one: it says why the project once chose otherwise.
- **Correction**: when it corrects a fact in an earlier record without replacing its decision, add `Corrected by: <path> — <the line it corrects>` to the old record.
- **Within this record**: it opens with *Decisions in 10 lines*. A correction folds into the decision it corrects, with one *History* line (`gate pick X, changed in chat to Y — "<their words>"`); no stacked amendment sections.
- **The project's decision records**: when the profile lists them, also add one there in their format (location, numbering, headings), holding the context, the decision, its consequences and a link to the debate record. `.council/decisions/` stays the record `team-plan` reads.
