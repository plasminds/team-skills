# team-skills

**Agent-team skills for [Claude Code](https://claude.com/claude-code).** Instead of one model giving one opinion, these skills dispatch a *team* of agents, each in its own isolated context. The agents debate with evidence, a gate kills speculative work, and **you, the human, make the final call** on a local HTML decision page. A review can be handed on from there: the owner of the branch you reviewed gets a page to decide on alone.

![The gate page on a refactoring backlog, in three panes: the list in story order (the cover and context rows, then the cards: S1 to S4 hang under S0 by dashed elbows, as they come after it, and S5 under S1 by a solid one, as it refines it; settled and rejected items below, the recap last), card S1 in the centre with its before/after code and its option rows, and the evidence pane on Approve: its For and, unfolded under How it gets done, its Step Card](docs/view.png)

## Architecture

The skills you call, in the order a project meets them:

| Skill | Question | When | What it does |
|-------|----------|------|--------------|
| [`team-kickoff`](skills/team-kickoff/SKILL.md) | What are we building, and on what? | A new project or an empty directory, before any code | Vision → scan → debate → brief, profile, `CLAUDE.md`. |
| [`team-debate`](skills/team-debate/SKILL.md) | Which way do we go? | Before the code exists | **PO, CTO, UX, Philosopher, Wildcard** debate, with an **Outsider** told only the question; no seat learns which option you lean to; PO synthesis; decision recorded. |
| [`team-plan`](skills/team-plan/SKILL.md) | How do we carry out the decision? | After a debate decision, or your choices in chat, before the code | Decision → implementation plan of at most 7 steps by default, reviewed by CTO, PO, UX, then executed from a fresh session. With no debate, it writes a short record of your choices first. |
| [`team-refactor`](skills/team-refactor/SKILL.md) | Is this code shaped for the next change? | Code exists; fixes preserve behavior | Structure review by 5 blind lenses (3 on fresh code), **Minimalist** gate. One behavior-preserving step per commit, behind characterization tests. |
| [`team-review`](skills/team-review/SKILL.md) | Can this change merge as is? | Code exists; fixes change behavior | Diff or module review by 3 or 4 blind lenses, one more per seated specialist (Security when the code crosses a trust boundary); a **Verifier** refutes each finding. Output: a forge review or test-first fixes. |
| [`team-doubt`](skills/team-doubt/SKILL.md) | Does this one claim hold? | Code exists; you or the user are about to rely on it | One fresh agent gets the code and the contract, not the reasoning, and tries to break the claim. Answer in chat; no page, no record. |
| [`team-lessons`](skills/team-lessons/SKILL.md) | Which mistakes keep coming back in our reviews and refactors? | Review or refactor records exist; on request | Which mistakes keep coming back in your reviews and refactors, turned into path-scoped rules |
| [`team-acceptance`](skills/team-acceptance/SKILL.md) | What does this branch do, shown case by case? | Branch pushed; the change shows in the app or in what it sends | Acceptance page (recette): each case with its steps, expected result and screenshots taken on a running env, a business view and a technical one. Nothing to decide. A new pushed head re-shoots only the cases it changed. |
| [`team-explain`](skills/team-explain/SKILL.md) | How does this part of the code work, in plain words? | Code exists; on request | A two-level explanation (explication) under `.council/explanations/`: business first, then each claim with its source, swimlanes; checked by a script and a second agent; one HTML page on request |
| [`team-journey`](skills/team-journey/SKILL.md) | Where does this feature stand, across its repos? | A subject has records; on request | One page per subject (suivi): its state with the plan's Status line, the next step and a prompt to copy, its records by kind, and a summary with swimlanes, choices, merge order and contracts written once by an agent. Export on request. |
| [`team-deck`](skills/team-deck/SKILL.md) | Can the business validate this decision in one meeting? | A decision, spec or plan is written; before or after the meeting | One self-contained HTML deck (présentation) in the project's brand: one claim per 16:9 slide, the source's diagrams and tickets reused, open questions and a recap, a what-changed slide after. |
| [`team-video`](skills/team-video/SKILL.md) | What does this branch do, in a short video for the team? | After team-acceptance; ffmpeg installed | A short mp4 (vidéo): its own shoot behind agreed writes, a recorded personal-data pass, chapters, optional CC0 or CC BY music. |

And the three they run on:

| Skill | What it does |
|-------|--------------|
| [`team-scan`](skills/team-scan/SKILL.md) | Project → `.council/project-profile.md` (stack, conventions, tools, expected load, limits), read by every other skill. |
| [`team-view`](skills/team-view/SKILL.md) | Gate → one HTML page in three panes, the same for every skill: the list in story order, the current card with your choice as one row per option, and the evidence pane that follows the option shown. **Send to Claude** returns your answers; **Share** (reviews) hands the gate to the branch owner; `--share` writes any gate as a standalone file. |
| [`team-protocol`](skills/team-protocol/SKILL.md) | Shared rules every skill that dispatches agents loads: dispatch, agent contract, bridge, scope, handoff, execution; `run.js`, the CLI that tracks a plan run. |

Deciding and building, each run ending at a gate where you decide:

![team-scan writes the project profile that team-debate, team-refactor and team-review read. team-kickoff runs team-scan, then team-debate, and team-debate's decision feeds team-plan; team-plan also plans from your choices in chat, with no debate. team-refactor and team-review hand each other work in both directions, and each takes the other's list in from the record: suspected bugs go to a review intake, structure to a refactor intake. A sweep runs them in order: review, refactor where a review asks, then one intake review. team-plan offers team-review after its plan is executed, and runs team-doubt on each one-way step; team-doubt answers in chat, with no gate. All but team-scan run under team-protocol's shared rules, and all but team-doubt end at a gate rendered by team-view, where you decide; only team-review's gate has Share, to the branch owner.](docs/decide-and-build.svg)

Showing and learning, with nothing to decide:

![team-acceptance reads the project profile and renders its page through team-view, with nothing to decide; team-video reads that page and produces an mp4 with its own engine. team-lessons reads past review and refactor records and, after your picks in chat, writes path-scoped rules files. team-explain reads the code and keeps a two-level explanation; on request team-view renders it as a page. team-journey follows one subject's records across its repos and renders one page per subject from its own template, drawing its swimlanes by team-view's figures.md. These five run under team-protocol's shared rules. team-deck, outside them, reads a written decision or plan and produces one HTML deck in its own frame, drawing its figures by team-view's figures.md. None has a gate. team-acceptance, team-video, team-explain and team-deck read the profile; its Brand and Publication language lines are never written by team-scan: the first skill that needs one asks.](docs/show-and-learn.svg)

## What a run leaves

Everything a run produces is plain Markdown in your project, under `.council/` except the plan, so it can be committed and diffed:

```
.council/
├── project-profile.md          # team-scan
├── decisions/YYYY-MM-DD-*.md   # team-debate; team-kickoff's project brief
│   └── *-sources/              # evidence and sketches kept from the run
├── refactors/YYYY-MM-DD-*.md   # team-refactor: the record
│   └── *.exec.md               # the executors' brief, deleted after execution
├── reviews/YYYY-MM-DD-*.md     # team-review: the record
│   └── *.exec.md               # the executors' brief, own branch or audit; deleted after execution
├── author-notes/<branch>.md    # team-review: what the session that wrote the code tells the panel; deleted after the review
├── acceptance/<topic>/         # team-acceptance: its capture script, cases list, screenshots and page
├── explanations/<slug>/        # team-explain: explanation.md, figure-N.svg, and on request the page
├── journeys/<slug>/            # team-journey: subject.json, journey.md, figure-N.svg, the page and its export; beside .bare in a bare layout
├── decks/<topic>.html          # team-deck: the deck, beside its slides and build file
├── video/<topic>/              # team-video: its shoot, slides file, personal-data record and the mp4
├── runs/<run>/                 # agent outputs during a run, deleted at its gate; execution gets a fresh one
├── runs/<brief>-exec/          # a plan run: run.json and run.log, kept until `executed`
├── plans/YYYY-MM-DD-*.md       # team-plan: the plan (or the profile's Plan location)
├── gates/                      # team-view: each gate's JSON, page and what it leaves beside them (list: its SKILL.md, Gate files)
└── role-overrides/role-*.md    # optional: override any role per project
```

## Design principles

- **Separation of context.** Each role is its own agent. One context playing six roles is one opinion in six costumes.
- **Evidence, counted.** Every claim cites code, docs or a skill, credited to its role. The roles share one model, so only positions with checkable evidence count toward a majority. With your yes, the Philosopher can sit on another vendor's model.
- **Tensions surfaced, not smoothed.** A majority goes in the backlog with its dissent; a conflict with no majority goes to you.
- **The human decides.** A request that names nothing is restated in one line before any agent is dispatched. Agents recommend; the gate decides, structure included (a new package, layer or dependency rule is never a writer's call); Markdown stays the source of truth.
- **Business and tech on one decision.** Every argument says which lens it belongs to. Each weighty card shows the constraints that bind it and what each option costs on each side, and the recommendation says what it accepts. Constraints and accepted trade-offs travel from the framing to the record, the plan and the profile; only you lift a constraint.
- **Refuted before raised.** A finding reaches you only after an agent other than its author tried to prove it wrong (table below).
- **KISS/YAGNI has teeth.** An abstraction needs a second use case that exists today. The Minimalist's KILL is a gate, not a vote.
- **Token economy.** Cost is context size × turns. Agents run on Sonnet by default, and each skill's table names the few on Opus (e.g. the synthesis of a two-round debate, the verifier, final reviews). Each agent has a tool budget and writes to files; writer agents build pages, records and plans; each gate hands off to a fresh session through a short file.

### Enforced by code or by prompt

What the repo enforces with a test or script, and what only a prompt asks for. Find a test with grep -rn "<title>" test/.

| Mechanism | Enforced by | File | Test title |
|---|---|---|---|
| SKILL.md stays under 20,000 bytes | code | `test/skills/skill-size.test.js` | `every SKILL.md stays under the size Claude Code re-attaches whole after a compaction` |
| team-protocol stays under 16,000 bytes | code | `test/agents/agents.test.js` | `team-protocol: the seat agent rule, under 16,000 bytes` |
| Every skill that dispatches agents loads team-protocol (the restate rule) | code | `test/skills/restate.test.js` | `K19: every skill that dispatches agents carries a REQUIRED BACKGROUND line citing team-protocol` |
| Every `§ *Section*` reference in skills resolves | code | `test/skills/refs.test.js` | ``every `file` § *Section* reference in skills/ names an existing heading`` |
| Each skill description routes its own cases | code | `test/skills/routing.test.js` | `routing: every case ranks its skill first, against ours and the companions` |
| A review card with no Fix is reported, a low card dropped | code | `skills/team-review/cards.sh` | `reports a card with no Fix`; `drops low cards` |
| Diff guard before each commit | prompt | `skills/team-protocol/execution.md` | |
| A refactoring never modifies an existing test file | prompt | `skills/team-refactor/templates.md` | |
| Fences on an exec brief's files | prompt | `skills/team-protocol/scope.md` | |
| Fixup loop bound of two, then halt (the test pins the wording, not the behavior) | prompt | `skills/team-protocol/execution.md` | |
| Final rerun on the squashed tree | code | `skills/team-protocol/run.js` | `S6: done final-rerun red → a rerun-red waiting item, exit 3; green → phase push` |
| A gate is a recorded stop; the CLI never pushes | code | `skills/team-protocol/run.js` | `E4: an unattended run with a green final rerun -> gate push wait, exit 3; run.log has no push line and the branch has no upstream` |
| A run's state survives the session; cleanup kills only the run's own guarded processes | code | `skills/team-protocol/run.js` | `E15: after E1's stop, resume kills the guarded child and next prints dispatch 5 d23`; `E3: four spawned processes and one process started outside the CLI → green verify kills the four, the fifth is alive, run.log has one cleanup line` |
| A finding is refuted before it is raised | prompt | `skills/team-review/SKILL.md` | |

## Install

### As a Claude Code plugin

```
/plugin marketplace add plasminds/team-skills
/plugin install team-skills@team-skills
```

### Manually

```bash
git clone https://github.com/plasminds/team-skills.git
mkdir -p ~/.claude/agents
cp -r team-skills/skills/team-* ~/.claude/skills/
cp team-skills/agents/team-*.md ~/.claude/agents/
# or symlink them, so a git pull updates them:
for d in team-skills/skills/team-*; do ln -s "$PWD/$d" ~/.claude/skills/; done
for f in team-skills/agents/team-*.md; do ln -s "$PWD/$f" ~/.claude/agents/; done
```

Use one method or the other, not both, or every skill will show up twice.

**Requirements:** Claude Code with subagent support. The three agents in `agents/` (`team-analyst`, `team-judge`, `team-maker`) fix each seat's default model and keep read-only seats from editing; without them, the skills dispatch `general-purpose` agents and say so. The skills copy their files into the run folder before anyone reads them. If a run still asks to read a skill file, allow reads of the install folder in your settings' `permissions.allow`: `Read(~/.claude/skills/**)` after a manual install (plus the clone's own path when you symlinked it, e.g. `Read(//home/you/team-skills/skills/**)`), or `Read(~/.claude/plugins/cache/**)` after a plugin install. `team-view` needs Node.js to render and serve its page. `team-deck` and `team-video` need Node.js too, and the project's own Playwright (`team-deck` measures and shoots every slide with it; without it the deck builds unchecked); `team-video` also needs ffmpeg (checked at its start). Both are tested on Linux; macOS and Windows unverified. `team-scan` maps whatever skills, agents and MCP servers you have to the roles, so the debate works without companions, and uses them when they're installed: for example [superpowers](https://github.com/obra/superpowers) (TDD, planning, plan execution) and [impeccable](https://impeccable.style) (UX audits).

**Sandbox and `.bare/` worktrees:** add the whole git directory to the sandbox's write paths. With only `worktrees/`, `objects/`, `refs/` and `logs/`, executors can commit, but rebase and cherry-pick fail on `packed-refs.lock`.

**Launching the next phase:** with `Next step: launch` in the profile's *Run preferences*, a handoff starts the next session itself, detached (`setsid -f claude -p …` on Linux, `nohup claude -p … &` elsewhere). `claude` writes under `~/.claude`, so the command runs outside the sandbox and asks for permission each time unless your settings allow it. The new session runs until it needs you, then waits in the session history (VS Code) or `/resume`. A gate it reaches opens in your browser. Each time it waits for you, and when it ends, it sends one line to the session you launched the chain from (Claude Code's cross-session messages): what waits, and in which session. A launch that is refused or fails is not retried: the session ends with the prompt to paste.

### Codex (experimental)

Built from the Codex docs, never run on Codex; no support promised. Every Codex claim here is unverified.

Symlink the skills, so a `git pull` updates them:

```bash
git clone https://github.com/plasminds/team-skills.git
mkdir -p ~/.agents/skills
for d in team-skills/skills/team-*; do ln -s "$PWD/$d" ~/.agents/skills/; done
```

Windows route (unverified): copy them instead with `cp -r team-skills/skills/team-* ~/.agents/skills/`. Use one method, not both.

- Do not copy `agents/` on Codex. The seats are read-only by instruction plus the clean-tree check after the run, nothing stronger; this corrects the Requirements line above for Codex.
- Two kinds of failure to expect: the seatless skills (`team-view`, `team-scan`, `team-lessons`) rest on file reading and paths; the seat-based ones also rest on parallel seats and the wake rule.
- There is no `/plugins` install.
- The page's sent message says the command returned, not that Codex acted. Report failures at https://github.com/plasminds/team-skills/issues.
- The experimental label is reviewed when the first Codex user reports.

## Usage

Ask in plain language; the skills trigger on intent:

> *"Scan this project for the debate."*
> *"Run the debate: should we move from REST to tRPC?"*
> *"Plan the debate's decision."*
> *"Refactor src/billing — it's a god function nobody wants to touch."*
> *"Review !142 before I approve it."*
> *"Review my branch before I open the MR."*
> *"Audit src/auth for security."*
> *"Sweep the phase-12 branch: review every zone, refactor only where it's needed."*

Or invoke one directly: `/team-refactor src/billing/invoice.js` after a manual install, or `/team-skills:team-refactor …` after a plugin install.

Add `auto-accept` to skip the page at every gate of that run: each recommendation is taken, and Claude asks in chat only about what has none, what relies on a declined item, and what corrects something you said. The record says it was auto-accepted. It lasts one run, and never applies to a review you share with a branch owner. On team-review and team-refactor no page is built at all: the record writer takes the recommendations straight from the synthesis.

What goes to other people (a review shared with a branch owner, an acceptance page, a deck, a video) is written in the profile's `Publication language`, asked once per project; without it, in the conversation's language.

## Try the gate page

[`examples/refactor-gate/`](examples/refactor-gate) holds a sample gate JSON and the page rendered from it. Download `invoice.html` and open it in a browser, or re-render it:

```bash
node skills/team-view/render.js examples/refactor-gate/invoice.gate.json
# or serve it, as the skills do: Send to Claude prints the decisions, exits and closes the tab
node skills/team-view/render.js examples/refactor-gate/invoice.gate.json --serve
# or auto-accept it: no page, the block of recommended choices is printed and saved to invoice.decisions.txt
node skills/team-view/render.js examples/refactor-gate/invoice.gate.json --accept-recommended
```

[`examples/debate-gate/`](examples/debate-gate) holds a debate gate told as a story (`story` puts D3 before D1): two context rows (the cover with its key numbers, and the invoices page before and after), then the questions. Each option carries its own for and against; each question has a No option worded for it; constraints sit on cards, and an option that breaks one shows a Breaks badge. The evidence pane follows the option you pick, else the recommended one; `←` `→` show another without picking it, and `e` folds the pane.

![A debate gate: card D1 current with its key number and three option rows (Build in-house recommended, Third-party service with a Breaks K2 badge, Neither: keep the manual export), and in the evidence pane, naming Build in-house with previous and next arrows, its For and Against by role, constraint K2 holding, and the whole question's comparison table](docs/debate-gate.png)

![A review gate of the refund route: the cover row and the findings in the list, the security blocker SE-1 current with Fix and Leave as option rows, and in the evidence pane, on Fix, the instructions for the coding agent and its file linked to GitHub](docs/review-gate.png)

[`examples/review-gate/`](examples/review-gate) holds a review gate: `refund.gate.json`, its page, and what Share makes from it. Share renders it as a standalone file with **Copy prompt** in place of Send. Any other kind goes as a file with `render.js <gate.json> --share`: no record path, no key legend, and a cover line saying what the reader is asked.

![The Share dialog with "A review on the merge/pull request" selected](docs/review-share.png)

```bash
node skills/team-view/render.js examples/review-gate/refund.gate.json --share --preset=examples/review-gate/refund.share.txt
```

Or hand it over as a pending review on the pull request, which you submit yourself (`--diff` checks that every comment lands on a line of the diff; `--submit=comment` or `--submit=request-changes` publishes it at once, as the Share dialog's *How it goes out* does):

```bash
node skills/team-view/render.js examples/review-gate/refund.gate.json --share --preset=examples/review-gate/refund.share.txt --review=github --head=<sha> --diff=examples/review-gate/refund.diff
```

Keyboard: `↑`/`↓` (or `j`/`k`) move between cards, `←`/`→` move between the card's options without choosing one (the evidence pane follows; between cards on a card without options), `1`–`9` choose an option, `Tab` cycles the options, `Enter` chooses, `u` jumps to the next card to decide, `r` takes the recommended option, `n` writes a note, `e` folds the evidence pane, `/` searches, `a` accepts every recommendation, `s` sends (served) and `c` copies, and `?` lists every shortcut. The list folds to a rail of ids with the arrow in its header. On an acceptance page `l` switches the evidence between both lenses, Business and Technical.

[`examples/acceptance/`](examples/acceptance) holds an acceptance page: `export.acceptance.json` and the page it renders, with nothing to decide: a cover row, then the cases in their rule sections (`node skills/team-view/render.js examples/acceptance/export.acceptance.json`).

## Changelog

Personal skills, shared as-is. What each version changed: [CHANGELOG.md](CHANGELOG.md). Issues and PRs are welcome.

## License

[MIT](LICENSE)
