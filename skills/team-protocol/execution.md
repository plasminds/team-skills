# Execution

For a caller whose approved work is carried out by executor agents, in the fresh session the handoff opened. The caller keeps its step format, the brief its executors start from, and what a red batch does.

- **Start from the exec brief** (a plan, for team-plan) the handoff named. Don't read the record or an earlier run folder. You read this file from the run folder `team-protocol` § *Execution* had you copy it to, with the caller's `templates.md`, `scope.md` and `team-protocol.md`; you and every agent read sections from those copies.
- **Run CLI.** `run.js` in `team-protocol` computes the run's transitions from `run.json` and `run.log` in the exec run folder (`.council/runs/<exec brief base name>-exec/`); the session dispatches and reports.
  - `node <team-protocol base directory>/run.js init <brief>`, after the copy above. When the run folder already exists, run `resume`: a prompt like `execute <plan> with team-plan` can meet a run in flight. A brief with no `Batches:` line takes `init --batches 1,2/3/4,5`. Every verb but `init` takes `--run "<run folder>"` when the checkout holds more than one run.
  - The batch rule, for a brief's `Batches:` line or `--batches`: consecutive steps, in the brief's order, that touch overlapping files share a batch, at most 4. When the caller sizes its steps, only S steps share a batch; an M or L step is a batch of one.
  - The loop: `next`, do what its line says, report with `done …`, until `done`. `next` prints `blocked <step>: <reason>`, `stopped after <step>. Next: <id>`, `gate <kind> <id> wait: <ref>`, `dispatch <n> <ids> <model> brief=<file> result=<file>`, `verify <n>`, `fixup <n> result=<file>`, `final-review`, `squash`, `final-rerun <sha>`, `gate push <id> go: git push origin <branch>` or `done`.
  - Exit 3: run `status`, ask each waiting item through AskUserQuestion with its question and options, then `answer <id> <option>`. `stopped` (exit 1) is the human's own request or answer: report it as a stop with its Next. `blocked` (exit 1): report the reason.
  - Write each `brief-<n>.md` (the batch's steps, *Goal*, *Outcome*, the Diff guard, and the instruction to end each commit message with `Plan-step: <id>`; fixup briefs too). The executor writes `result-<n>.md`, one line per step: `<id>: <sha> <red assertion line>`, `<id>: blocked — <reason>` or `<id>: stopped — <the hit>`.
  - `spawn` starts a background process under a guard; the environment variable `TEAM_NOTIFY` names the per-user ping.
  - `stop`, `stop --now` (then stop the in-flight executor), `status` for "progress ?", `resume` in a new session; `park` and `gate` for the judgment cases.
  - `close`, then the record append of `team-protocol` § *Execution*, then the deletion of the exec run folder once `Status:` reads `executed`.
- **A fresh executor per batch** (`maker`), given its batch and the header its caller names, never the record. It commits each step on its own.
- **Diff guard.** Before each commit, the executor runs its exec brief's *Diff guard* (`scope.md`) on the staged change, as one Bash call pasted from the brief, never saved to a script file. A suppression comment added, a staged file the card's *Fence* rules out or one its card does not name, or the format check failing on a file not listed *Unformatted* → unstage, then revert the step or fix the hit, and reply `stopped — <the hit>`. Never work around it: the guard exists because a fence's words alone get ignored.
- **Only states the app produces.** A test arranges its state through the use cases or screens that produce it. When none does (the state needs a raw SQL write, a Mock preset to a value the domain cannot return, a fixture the UI forbids), the executor writes neither the test nor the branch it would cover, and replies `blocked — unreachable: <state>, <guard file:line>`. Never send it to another executor, and never let a fabricated state stand as a test detail: the CLI parks each such reply from the result file; list them at the next gate, dropping the branch recommended, and don't ask after the batch. An injected infrastructure failure (the database down) is not a state; it stays allowed when the step names it.
- **Footprint settled alone.** An executor's `settled alone` choice in a `footprint.md` class is settled by `footprint.md` § *During execution*: a reversible one is `park … footprint --undo`, a structural one `gate footprint`.
- **Gates CI ran.** A header gate whose result reads `green in <pipeline URL>` has never run in this checkout. Run each one once before the first batch, on the unchanged branch. A red there comes from the environment, not from a step: show the human its output and ask, before any batch, whether to go on without that gate.
- **Known flakes.** A red that passes on an isolated rerun counts as green only when the exec brief's header lists that test as a known flake. Any other red follows the caller's rule for a red step.
- **Parallel runs.** Two exec briefs whose fences share no file may execute at once, each in its own worktree branched from the same commit. Create each worktree yourself (`git -C <repo> worktree add <path> -b <branch> <commit>`) and give its path to every executor of that run: the batch rule holds inside it, a fresh `maker` per batch. Never the Agent tool's `isolation: "worktree"`: it gives one agent its own worktree, so that one agent runs the whole brief and its context grows with every step. When both are done, rebase each onto the target branch in the order their records were approved, rerun the header's gates after each rebase, then autosquash. A rebase conflict stops the later run: report it, don't resolve it.
- **A final reviewer on opus** (`judge`) reads the whole diff against the brief after the last batch, and tags each finding `fix` or `note`. A test that fabricates its state (above) is a `fix`, its branch with it.
- **Fixes as `fixup!` commits.** Every `fix` finding goes to a fresh executor with the reviewer's report and the step it names. It commits the fix as a `fixup!` of that step's commit, so `git rebase --autosquash` folds it in before the push. A fixup that touches only formatting, comments or test names gets no re-check; its *Execution* line says so. Any other fixup gets a fresh opus re-check (`judge`) of that fixup's diff alone, against its finding.
- **A failing re-check.** A fixup and its re-check are one attempt. A failed re-check sends its finding to one more fresh executor, on opus, for a second fixup, re-checked the same way. A second failed re-check of the same finding ends the attempts. Flip the record's `Status:` line to `stopped — fixup re-check failed twice` at once, with no *Execution* section yet. Print the message below, with the finding in one line, and halt the whole execution, every parallel run included: no further fixup, no autosquash, no squash, no record completion, until the human answers. Retry goes back to a fixup with the human's guidance. Keep leaves the step's commits as they stand and lists the finding under *Reverted or blocked* as `kept — fixup re-check failed twice`. Drop reverts the step and its fixups and lists the finding there too. Either then resumes what the halt held: the remaining fixups, then the autosquash, the squash and the record.

  ```
  stopped — fixup re-check failed twice: <the finding, one line>
  Branch: step commits kept, fixups not squashed, nothing squashed or pushed.
  Answer with one of:
  - retry: one more fixup, with your guidance.
  - keep: keep the commits as they stand; go on to autosquash, squash and record.
  - drop: revert the item's step and its fixups; record it under *Reverted or blocked*.
  ```
- **Squash** after the autosquash, before the record is completed, as the profile's *Run preferences* `Squash after execution` line says (`team-scan`): `branch` folds every commit since the merge-base with the target branch into one, `run` folds this run's commits into one, `none` leaves them. With no line, ask once (AskUserQuestion, those three options) and record the answer as that line. Report it with `done squash <sha>|none`. A commit already pushed is rewritten only on a yes asked then, whatever the line says. The message follows the project's commit convention and lists the run's items; the record's *Commits* lines then name the squash commit. With branch or run, rerun the header's gates once on the squashed tree before the record is completed (**Final rerun**); with none, no rerun. The push gate follows: `Push: plan-approval` lets a work branch go on the plan-approval yes; a missing line, `Push: ask` and the main branch ask a fresh yes (`team-scan`).
- **Final rerun.** After the squash, run the header's gates on the squashed tree.
  - The line `Final rerun: <command(s)> green|red <squashed sha>` is written in the record's `## Execution` section; a team-plan run keeps no such section, so the orchestrator appends an `## Execution` section holding that line to the plan file.
  - Every header gate is rerun; when the header names a gate that read `green in <pipeline URL>`, it is rerun too (*Gates CI ran*, above); when the brief's header lists known flakes, a red that passes on an isolated rerun counts as green only under *Known flakes* above, the same rule as a batch gate.
  - On red: flip `Status:` to `stopped — final rerun red` at once, with no *Execution* section yet, print the block below and halt every parallel run, until the human answers.
  - Retry, keep, drop as in the block; after `keep` the closing message opens `Executed, final rerun red (kept): <gate and first failing line>.`, never a plain success; after `drop` the `Status:` line stays `stopped — final rerun red`, and the `## Execution` section holds the `red` line and `dropped — final rerun red, branch left unmerged` under *Reverted or blocked*; no `Implemented by:` follows a drop.

  ```
  stopped — final rerun red: <the gate and its first failing line, one line>
  Branch: squashed (<branch|run>), record not completed, nothing pushed.
  Answer with one of:
  - retry: one more fixup, with your guidance; then autosquash, squash and rerun again.
  - keep: keep the squashed commit as it stands; complete the record, its line reading red.
  - drop: nothing is reverted (the step commits are squashed); the branch is left unmerged and the record says so.
  ```
- **Never patch code yourself.** Don't fix or dismiss a finding, and don't edit a file between batches: your context is the most expensive one in the run.

## Sweep

When the human asks to review and refactor a whole branch or several zones at once (a phase end, a release), or picks the *all of them* option when a scope is narrowed:

1. **Review each zone** with team-review. Two zones may go through to their gates together, one run folder and one record each.
2. **Execute each zone's review fixes** before that zone is refactored. A refactor's Step 0 pins behavior as it is; it should pin the fixed one.
3. **Refactor only where a review asks:** `team-refactor <review record>` for each review record whose *For team-refactor* list is not empty. A zone with none is not refactored; say so in one line.
4. **One intake review**, once the refactors are executed, of every refactor record's *For team-review* list: `team-review <refactor record>…`.

Each step is its own run, with its own gate and handoff (`team-protocol` § *Handoff*); the records carry the sweep from one run to the next. Exec briefs whose fences share no file may execute in parallel (§ *Execution*). At the end of each step, the last message names the sweep's next command (e.g. `team-refactor <review record>`, or "zone X has no For team-refactor lines: next zone").

## Weakened checks

A change weakens a check when it brings any of these:
- a lowered threshold;
- a skipped or deleted test;
- a removed assertion;
- an existing test's expected value changed without the finding or step saying so;
- a new `@ts-ignore`, `eslint-disable` or coverage-ignore comment;
- a stub or an empty `catch` where the work should be.

A caller writes "no check weakened (`team-protocol` § *Weakened checks*)" and adds its own items. A final reviewer fails a diff that holds one.

## One-way changes

A change is one-way when reverting its commit does not undo it: it changes a contract others rely on (a public API, an event, a file format, a URL), migrates or deletes data, moves money or sends messages. It is team-debate's depth test, applied to a commit. team-plan doubts a one-way step before going on (`team-doubt`); team-review asks how each one is undone.
