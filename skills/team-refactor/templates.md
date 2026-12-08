# team-refactor templates

What each agent writes. The orchestrator copies this file into the run folder and points each agent to its section.

A pointer to a `team-protocol` section means that section of `team-protocol.md`, and one to a `counting.md` section that section of `counting.md`: both are copied beside this file.

## Code Brief (Recon)

The *only* shared context for the panel, so panelists don't each re-read the same files. Its length and its gate-command rule: `team-protocol` § *Code scope*. It holds:
- Files in scope with line counts; public API and its callers (outside-in)
- **Coverage map**: which branches/behaviors tests pin, which are unpinned
- Hotspots: for an intake (the scope is review records), their *For team-refactor* lines first, as written; then `git log` churn for these files
- **Fresh**: on a branch, whatever the scope (a diff or a path), `<lines the branch added in scope>/<lines in scope>` (`git -C <repo> diff --numstat <base>...HEAD -- <scope>` against `wc -l`, `<base>` the merge-base with the default branch); on the default branch, `no`. Over half is fresh. Put this line in your reply too: the orchestrator sizes the panel from it.
- **Intent**: the plan or decision record behind the scope, by path, when one exists (`.council/decisions/`, the project's plans). Panelists drop any hand-off line the Intent already answers.
- Quality-gate commands, each with its result (`team-protocol` § *Code scope*).
- *Settled*, *Ungated*, *Unformatted*, *Known flakes* and the *Diff guard*, by `team-protocol` § *Code scope*
- The *Diff guard* gets one more line, the project's test-file pattern, read from the project's test layout: `git diff --cached --name-status HEAD | grep -v '^A' | grep -E '<the project's test-file pattern>' && echo 'GUARD: existing test file modified'`. The `A` test files Step 0 adds pass; any other status (`M`, `R`, `D`) on a test file is a hit. When Recon finds no test layout, the step runs without this guard line and the Code Brief says so
- **Layer practices**: the profile's lines for the layers in scope, and each file in scope that departs from its line, with the way it takes instead
- Upcoming change, if the user named one (Sequencing orders toward it)
- For a diff scope: the changed line ranges per file (`git diff --unified=0`), so panelists can tell new code from old.
- Static-analysis leads: if the profile lists dead-code or import-cycle tools, run them on the scope and list their hits as leads. A lead is not a finding: static analysis misses dynamic imports, config references and codegen, so a panelist verifies each by hand before citing it. The profile's `(machine)` tools (crapper, dryer, ast-grep) run by `machine-tools.md` § *Run recipes*, each lead list opening with the mode line of `machine-tools.md` § *Mode line*; their hits are leads too (`machine-tools.md` § *Leads, not findings*).
- **Excerpts**: the hotspot code itself, with `file:line` headers

## Finding Card (panelists)

At most 5 cards: the cap forces prioritization. Then a *Leave alone* list and a *For team-review* list (`team-protocol` § *Lane hand-offs*). Safety Net also writes the **Step 0 safety-net spec**.

```markdown
### <ROLE>-<n>: <Smell name> in <file:lines>
- Principle: <SRP | OCP | DIP | reveals intent | no duplication | fewest elements | Depth | KISS | YAGNI | ...>
- Evidence: <cited lines, at least one opened in source, not only quoted from the Code Brief; what in the code shows it>
- Refutation: <what you checked that could have proved this wrong — the guard, the caller, the test — and what you found>
- Refactoring: <exactly one, named: Extract Function, Replace Conditional with Polymorphism, Guard Clause, Inline Class, Remove Dead Code, Sprout Method...>
- Payoff: <a concrete, present gain — "adding a customer type touches 1 place instead of 3". Not "cleaner", not "more extensible">
- Cost/risk: <S|M|L> — <what could break>
- Safety net: <pinned by <tests> | needs characterization of <behavior>>
- Confidence: <high|med|low> (by `counting.md` § *Confidence*; a low card goes to *Leave alone*, never a step)
```

## Synthesis (synthesizer)

Its length and its readers: `team-protocol` § *Writers*. It holds everything the gate page and the exec brief need.

```markdown
## Refactoring Backlog — <scope>

### Steps (in order)
Step 0 is always the safety net. Then Sequencing's order: tidyings that make
the next change easy → structural moves → deletions.
Each step names exactly one refactoring. A card that needs two
("Parameterize + Move Function") becomes two steps.
| # | Named refactoring | Target | From cards | Size | Needs |
Needs: Step 0 when its characterization tests are that step's safety net, or the earlier step it builds on; `-` when none.

### Step 0 — safety net
[Safety Net's spec, copied in full]

### Step Cards
[One per step, in the Step Card format below, followed by its gate
material: before/after code (≤ ~15 lines each), and `for`/`against`
points from the cards and the Minimalist's verdict, each credited]

### For team-review — suspected bugs, not fixed here
[The panelists' lines merged, by `team-protocol` § *Lane hand-offs*, each
*pinned by* the Step 0 test that pins it as-is, plus every card the gate
killed as a behavior change. No decision, no fix: team-review owns behavior.]

### Considered and rejected
[Card id — gate reason. Kept so the next refactor doesn't relitigate it]

### Leave alone
[The panelists' Leave alone lines and low cards, merged, one line each with why. Kept so the next Recon lists them as Settled]

### Tensions for the human — at most 3
[Only conflicts with no majority that change what gets executed. Strongest
version of each side, each side's step as a Step Card, and a suggested default]

### Next run
[Kept steps beyond the cap of 8, ranked, one line each]

### Needs a test change
[Cards whose refactoring would modify an existing test file, one line each: card id, file, what the test would need. Not in the backlog, never a step]
```

- **Gate verdicts.** `SHRINK` replaces the card with its smaller version. `KILL — behavior change` sends it to *For team-review*, as a lane hand-off line, whoever found it. Any other `KILL` sends it to *Considered and rejected*, unless the gate listed it as found by two or more independent panelists: then it is a tension, Minimalist against its authors.
- **Low cards.** A `low` card never becomes a step; it goes to *Leave alone*.
- **Needs a test change.** A card whose *Do* or *Safety net* needs an existing test file edited never becomes a step; it goes to *Needs a test change*.
- **Conflicts.** A card the gate kept but two panelists conflict on is settled by `counting.md`; a card's `Evidence` line is the evidence `counting.md` counts. A majority's move is a step, with the dissent in the `against` of its Approve option. With no majority, it is a tension, neither side's step is in *Steps*, and the tension names the slot where the winning side's step goes. The record writer puts the chosen side's step in that slot once the human picks a side.
- **Caps are yours, not the human's.** At most 8 steps after Step 0; the rest go in *Next run*. A long backlog gets rubber-stamped.
- **Structural choices** (`team-protocol` § *Structural choices*). A step that makes one (a new package or module, a dependency rule, a folder convention, a departure from a layer practice) is a major decision, its options including leaving the structure as it is. A new layer or a changed public contract is beyond a refactor: recommend `team-debate` instead of deciding here.
- **Options**, for the gate writer and, on an auto-accept run, the record writer (`team-protocol` § *Auto-accept*). Each step is `approve`, recommended, unless you recommend `decline` (say why). An optional step, or one that makes a structural choice, lists its options with one recommended, or none and why. Each tension lists its sides with your suggested one; each rejected card is `keep-rejected` by default. A step that contradicts something the human stated also gets `Tags: corrects <premise>`.

## Gate page (gate writer)

Build the page by `team-view`'s `contract.md`, from the synthesis:
- **Context**: no `summary`. The cover context row, first, has a one-line `title` (≤ 70 characters), the verdict as its `why`, and a *Recommendation* fact; when a *For team-review* line touches money, data or a public contract, *Recommendation* says to run team-review on the scope before executing. *Weak spots* and *For team-review* each become their own context row, one fact per point labelled by its topic in 1-3 words, one or two sentences each (at most 4 per row, never a `; `-joined list). `outcome` entries are drawn by a context row's `outcome: n`. `story` is optional: absent, context rows then cards. `source` is the refactor record.
- **Steps**: routine decisions. Each takes its before/after `code` from its Step Card's gate material. Its options are written out: `approve` labelled "Approve" (recommended unless you recommend declining) and `decline` labelled "Decline" with `"negative": true`; the credited points for doing the step are Approve's `for`, those against it Approve's `against`, and Decline gets an argument only when a panelist argued for declining. Its Step Card goes in `brief`, as written, without its `## Step` heading: the human reads how the step gets done before approving it. Step 0's brief is Safety Net's spec. A step with several options that lead to work gives each its own brief.
- `after` from the *Steps* table's *Needs* column (Step 0 when its characterization tests are that step's safety net, or the earlier step it builds on).
- Optional steps, steps that make a structural choice, and tensions are major decisions.
- `settled`: what the run decided without the human (`contract.md` § *Field rules*). Unanimous zero-cost structural choices: one *Confirm the structure* card.
- `tensions` and `rejected`: the synthesis's tensions and gate-rejected cards, so the human can side or revive. A tension's steps have no card of their own: put their `code` on the tension, and each side's Step Card on that side as `brief`. A side that leaves the code as it is is `"negative": true`, with no brief.
- `outcome` when module boundaries move: the `system` view, the module map today and after the approved steps.
- Each metric on the step it measures, each screenshot on the finding it shows.

## Record and exec brief (record writer)

From the synthesis, the Code Brief and the decisions block (on an auto-accept run with no page: the human's chat answer where one was given, else each item's default, else its recommended option, from the synthesis's *Options*), write two files:
- **The record**, `.council/refactors/YYYY-MM-DD-<topic>.md`, for humans and future refactors: `Status: approved, not executed`, the synthesis, the Code Brief's quality-gate commands with their results (*Quality gates*), the human's decisions with their notes and the `page note:` line, rejected cards, tensions, the *Next run* list and the *Needs a test change* list. A step reverted at execution for this reason is written by the orchestrator's append under *Reverted or blocked* as `needs a test change: <file>`. An auto-accept run adds *"Auto-accepted: every recommendation taken without opening the page"*.
- **New known flakes**: append each test the Code Brief lists under *Known flakes* that the profile's `## Known flakes` lacks, one line each in that section's format.
- **The exec brief**, `.council/refactors/YYYY-MM-DD-<topic>.exec.md`, by `team-protocol` § *Writers*: the header takes its quality-gate commands, known flakes and *Diff guard* from the Code Brief; then Safety Net's Step 0 spec, then the approved Step Cards in order.

After execution, the record is completed by `team-protocol` § *Writers*; its *Notes* that suspect a bug are *For team-review* lines, for the next intake.

## Step Card (synthesizer, executors)

```markdown
## Step <n>: <Named refactoring> — <target>
Why: <card ids + principle>
Do: <1–5 bullets of mechanics>
Fence: <files and behaviors not to touch>. Format only the lines you change.
Verify: <exact test/lint/typecheck commands>, then the header's *Diff guard* on the staged change: a `GUARD: existing test file modified` hit → unstage, revert, reply `reverted — needs a test change: <file>`; a `GUARD:` line, a staged file the card does not name or its *Fence* rules out, or a failed format check → unstage, revert, reply `stopped — <the hit>`
Commit: refactor(<scope>): <Named refactoring> in <target>
On red: revert the step, report why, stop.
```

Executors run the steps in order, run *Verify* and commit after each one. Reply with one line per step: commit hash, `reverted — <reason>`, `reverted — needs a test change: <file>`, or `stopped — <the diff guard's hit>`. A red that passes on a rerun: `team-protocol` § *Execution*, *Known flakes*.

## Final review (reviewer)

Rerun the *Verify* commands, then read the full diff against the exec brief:
- nothing smuggled in, nothing behavioral, no step skipped;
- one named refactoring per commit: a subject naming two refactorings, or joined by "and", fails;
- no formatting outside the changed lines, and the *Diff guard* clean on every commit;
- no check weakened (`team-protocol` § *Weakened checks*); here also no existing test's expected value changed at all, and no `TODO` where moved code used to be.

Tag each finding `fix` or `note`, with the step it belongs to.
