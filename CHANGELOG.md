# Changelog

What each version of team-skills changed, newest first.

## 0.51.1 — 2026-12-18

- **CI on three systems.** The test job runs on ubuntu, macos and windows.
- **macOS and Windows paths.** `check.js` keeps paths relative behind a symlinked root; team-journey stores repo paths with `/`.
- **team-review's cards script is node.** `cards.js` replaces `cards.sh`, so team-review runs without a POSIX shell.
- **Gate page on Windows.** Opening a file in the editor goes through cmd.exe, and a missing editor no longer stops the server.

## 0.51.0 — 2026-12-18

- **Specialists on the roster.** team-debate, team-plan and team-review list the profile's specialists and any plainly-needed lens on one roster line, each `sits` or `out`.
- **team-review.** A seated specialist is its own blind seat.

## 0.50.0 — 2026-12-15

- **team-journey.** One page per subject across repos: its state, the next step with a prompt to copy, and its records by kind.
- **Written once, checked.** A summary, swimlanes, lettered choices, merge order and contracts, checked by a script.
- **Export.** On request, without the prompt, stamped with its date.

## 0.49.1 — 2026-12-15

- **Slide figures follow figures.md.** team-deck draws them by team-view's `figures.md`, with its own slide mapping.
- **Slide outlines.** Diagram outlines follow the text colour.
- **The focus mark.** A filled box with an ink outline.
- **README diagram.** The showing-and-learning diagram adds team-explain, and team-deck's link to team-view's `figures.md`.

## 0.49.0 — 2026-12-15

- **team-explain.** A two-level explanation of one subject, business first then each claim with its source, kept under `.council/explanations/` and stamped.
- **Checked three ways.** `explain.js check`, a second reader, the human; refuted lines stay, marked contested.
- **A swimlane recipe.** In team-view's `figures.md`; `diagram-check.js` in team-protocol.
- **Explanation pages.** team-view renders one on request, with its stamp and the cited files changed since.

## 0.48.0 — 2026-12-14

- **A test names the mistake it catches.** The review's Intent seat asks for a test only when it can name the plausible mistake and the check that misses it, never for an uncovered line, and never for a business rule again at a second layer. Its `tests` card's *Scenario* is that mistake.
- **Tests that prove nothing.** Reviewers and final reviewers flag an expected value or snapshot copied from the code's output, a mock that implements the asserted behavior, a rejection test that fails before its guard, an assertion on authored copy, and an export or hook only a test calls. A plan's test takes its expected value from its *Examples* row.
- **Red for the right reason.** A plan's or a review fix's failing test must fail on its assertion, for the step's or the card's reason; the plan executor quotes that line.
- **Writers write sharper prose.** A writer of a record, a plan, a brief or a gate gets a prose line: one idea per sentence, no negated echo, no closing summary, edits that rewrite rather than append.

## 0.47.0 — 2026-12-13

- **Agents search the web for public facts.** After a yes asked once per project and recorded as the profile's `Web search` line, agents look up a library's behaviour, an API's limits or a standard themselves, at most 3 searches, cite the URL, and never put the project, its code or its data in a query. The debate and plan evidence passes check such facts before the roles start. With no yes, the fact is marked `unverified — web`.

## 0.46.0 — 2026-12-13

- **No seat learns the human's lean.** A debate's seats get a copy of the framing without which option the human proposed or favours, without the answers expected from them, and with the options listed under letters in neutral wording. No agent gets the lean, the synthesizer included.
- **An Outsider seat.** It always sits, gets only the question and the lettered options, and reads nothing. Its first questions test the framing; the Philosopher answers its other points, and those no seat answered go under *Dissenting Views*.
- **The PO weighs the upside.** A new PO test asks what each option's best case buys and what it opens up later.

## 0.45.0 — 2026-12-10

- **Prompt audit.** No leaked ids from this repository's own profile or debates (`KS10`, `K9` with line numbers) in the skills. Incident stories and "the human settled it" become present-tense reasons; aliases (`CEO SHARE`, `.ceo.json`, `council`, `needs`) are stated as accepted, not "still read". "Do NOT" becomes "Don't" in every role, and the "letter and spirit" line after the Iron Laws is gone. The README gives the panel sizes the skills use.
- **Over-cap findings reach the synthesis.** A review seat still writes at most 5 cards; each finding past the cap is one `over cap:` line under *Not raised*, so the synthesis sees it.
- **Delegation by effort, not by grep count.** A human follow-up goes to a sonnet evidence agent when it takes more than a few tool calls.
- **One rule per conflict.** The verifier writes only in the run folder, like every other agent. A red refactor step is reverted, reported and listed under *Reverted or blocked*; nobody shrinks and retries it. Parallel runs create worktrees with `git worktree add`, without naming another plugin's skill.

## 0.44.0 — 2026-12-08

- **Plan step budget, outside-service reds.** Plans draft at most 7 steps unless the request says otherwise; the rest are one line each under `## Optional steps`. A red caused by an outside service is rerun once, then recorded and listed instead of stopping the plan; each batch ends by stopping its background processes and printing one progress line.
- **Acceptance keeps and re-shoots.** A standing `Recette personal data` line in the profile skips the seat for kinds the human kept for good. On a new pushed head, only the cases whose screens depend on a changed file are re-shot.
- **Refactor leaves test files alone; a publication language.** team-refactor never edits an existing test file: a diff guard catches it, and a `### Needs a test change` list holds the cards that would. A `Publication language` profile line sets the language of texts for other people.
- **Accept recommended takes footprint cards.** On the page, the button and `A` also take a footprint card's recommended option, and grey only when a click would fill nothing. `--accept-recommended` is unchanged.
- **Restate before dispatch.** A skill that dispatches agents restates a request that names nothing in one line ending in go?; a no, a stop or a question is not a yes.
- **Plan from choices in chat.** With no decision record, team-plan restates the human's choices in their words, writes a short record after a yes, then plans; a bare ok is not a choice.
- **Case heuristics for acceptance.** The Cases seat reads `heuristics.md`: a row sharpens or replaces a case, never adds one. Cases rules, heuristics.md included: 31 lines, 3584 bytes before; 45 lines, 5414 bytes after. Case count per page not measured here.
- **Two diagrams.** The README's diagram is split in two: deciding and building, then showing and learning. team-plan takes your choices in chat; team-deck sits outside team-protocol.

## 0.43.0 — 2026-12-05

- **A Codex host file.** `host-codex.md` maps the team-* skills onto Codex; unverified, never run. The README gains a Codex (experimental) section.
- **`render.js --host`.** The gate page names its host.
- **Launch text in `launch.md`.** Moved out of the skill body, with a pointer to it.

## 0.42.0 — 2026-12-05

- **Decisions and their plans in one list.** `check.js index` prints each decision with its plans and their status, and flags a header key that disagrees with the plans. Plan approval now writes `Status: approved`, and `Implemented by:` lists every plan that carried a decision out.
- **Debate seats read a shorter profile.** `check.js profile` prints the profile without its standing constraints, behind a one-line pointer; team-debate hands that excerpt to its seats.
- **Code universes and name pairs.** Two profile sections, filled only after the human's yes and kept by team-scan; the Glossary step lists the recorded pairs and asks only about new terms. Lifted constraints move under a `### Lifted` tail.

## 0.41.0 — 2026-12-05

- **Citations checked before a debate's synthesis.** `check.js cites` reads each seat's `file:line` citations; a line that does not exist marks the position `citation missing`, which keeps its count.
- **Links and a cold read at handoff.** Before the run folder is deleted, `check.js links` checks the paths of the files handed off, and a fresh reader checks that the handoff file alone carries every decision and open question (`handoff-checks.md`).

## 0.40.0 — 2026-12-04

- **A "Whole page" note.** The last row of every deciding page; the block carries it as a `page note:` line and the record copies it. On a shared review, the note reaches the branch owner's page and the posted review.
- **team-review says when the branch moved.** After Send, before recording, one line in chat; re-opening the gate serves the page again.

## 0.39.0 — 2026-12-03

- **`←` `→` move between a card's options.** The focus moves without choosing, the evidence pane follows, and `Enter` chooses. On a locked card they step the pane only; on a card without options they still change card. `↑` `↓` always change card.
- **`[` `]` are gone.** `←` `→` do what they did; the pane's ‹ › buttons stay.

## 0.38.2 — 2026-12-03

- **Option rows keep their height in the scrolling list.** A two-line option no longer spills over the next one.

## 0.38.1 — 2026-12-03

- **The options scroll past about four and a half rows.** A card with many options keeps its height; the list scrolls, follows the option a key picks or the pane shows, and a Breaks tooltip is no longer cut off. No cap on a phone or in print.

## 0.38.0 — 2026-12-01

- **A shared review can be published at once.** The Share dialog asks how a review goes out: pending (the default), published as a comment, or published requesting changes. GitHub publishes in the posting call (`--submit=`); GitLab publishes its draft notes with `bulk_publish`. Approve stays a manual click.

## 0.37.1 — 2026-11-27

- **README screenshots show Send to Claude.** They are taken on the served page, as it is used, not opened as a file; retaken on the current layout.

## 0.37.0 — 2026-11-26

- **A final rerun on the squashed tree.** After a squash, the gates run once more; green writes a `Final rerun:` line, red halts the run. With no squash there is no rerun.
- **What code enforces and what a prompt does.** The README gains a table of ten mechanisms, each marked as enforced by code or by prompt.
- **`Implemented by:` on an executed decision.** A plan that reaches `executed` writes its path on its decision record; team-plan's decision pick and team-debate's earlier-decision lookup read it.
- **`Revisit when:` on accepted trade-offs.** Each accepted trade-off ends with the condition that reopens it, or `none named`.
- **`team-lessons`.** A new on-request skill that finds defect kinds recurring across review and refactor records and, after your picks and one confirmation, writes them as `.claude/rules/<topic>.md`.
- **How they fit.** The diagram shows team-lessons, with no gate.

## 0.36.8 — 2026-11-23

- **Recon trusts a green pipeline.** A gate that CI passed on the reviewed commit is not rerun: the brief cites the pipeline, and a failed job's log is read instead of rerun. On a run with execution, those gates run once on the unchanged branch before the first batch.

## 0.36.7 — 2026-11-20

- **`--channels` takes a file.** Claude writes `<gate>.channels.json` with its file tool and passes its path; inline JSON in single quotes kept `\"` literal and failed.

## 0.36.6 — 2026-11-20

- **A launched session reports to the chat you are in.** Each time it waits for you, and when it ends, it sends one line to the session that started the chain (`SendMessage`): what waits, in which session. The gate page closes after **Send to Claude** again; `TEAM_SESSION` is gone.

## 0.36.5 — 2026-11-20

- **Launch on macOS.** The handoff launches with `setsid -f` on Linux, `nohup … & disown` elsewhere. A denied or failed launch is not retried in another spelling: the handoff block ends the message.
- **The gate names its background session.** A page served from a launched session (`TEAM_SESSION`) stays open after **Send to Claude** and names the session to open for the next step.

## 0.36.4 — 2026-11-20

- **One architecture section in the README.** Each skill's question, when to call it and what it does sit in one table, the three support skills in a second, the diagram under them. The lane paragraph is gone.

## 0.36.3 — 2026-11-20

- **Docs caught up.** Skill descriptions, the plugin manifests, the README, `PRODUCT.md` and `DESIGN.md` name the acceptance, doubt, deck and video skills and describe the page as it is: every kind on the story layout, a 52px list rail, no summary. The profile template lists the two recette lines; stale line references and migration notes are gone.
- **The lane rule in team-protocol.** "The fix decides the lane" moves from team-review to `lane-handoffs.md`, which team-review and team-refactor both load; team-review's copy of the skills table is gone. The README's *Which skill?* table gains team-kickoff.

## 0.36.2 — 2026-11-19

- **A balanced recap.** The recap of a deck's open questions takes the fewest slides of at most five questions, spread evenly, the first slides taking one more: seven questions make two slides of four and three, eleven make three of four, four and three.

## 0.36.1 — 2026-11-19

- **Slides that fit.** A deck slide is a fixed 16:9 frame. The build measures every slide in the project's Playwright, writes a shot of each, and fails on a slide that overflows or whose image or diagram text is too small to read. The recap is split across slides of four questions.
- **The brand on every slide.** The primary colour fills a top bar and the cover, with the logo on it; the secondary draws the stripe under the bar; the surface is the slide.
- **The source's own material.** The deck reuses the source's diagrams, with their branches, and names tickets with their number. Local images are inlined.

## 0.36.0 — 2026-11-18

- **Decks.** `team-deck` turns a decision, spec or plan into one self-contained HTML deck for a business meeting.
- **Videos.** `team-video` turns a branch's acceptance page into a short mp4 for the team, with a recorded personal-data pass.
- **Brand line.** The profile's run preferences gain a `Brand` line, asked once.

## 0.35.2 — 2026-11-18

- **Centred arrows.** The ‹ › arrows of the evidence pane's option picker sit in the middle of their buttons instead of against the left edge.

## 0.35.1 — 2026-11-18

- **What the app sends.** An acceptance case can show an email, a text message or a file the app sends, or that it sends none, shot in the environment's outbox (a mail catcher, the provider's sandbox). The outbox is asked once and kept in the profile as `Recette outbox`. Without one, the case stays on the page as `unshown` instead of being dropped as not visible.

## 0.35.0 — 2026-11-18

- **Footprint.** What a run changes outside the code (CI jobs and schedules, dependencies, removals, behavior users meet, your own work, invented thresholds) is never a minor item or a default. Each one is a card in its own *Outside the code* section, and *Accept recommended* leaves it open.
- **Footprint sweep.** team-plan sweeps the revised plan for these before the gate, and again before each sub-plan's first batch. An executor's settled-alone choice in one of these classes goes to you after its batch.
- **Labels name what they add.** An option that adds a job, a dependency or a removal says so in its label.
- **Fewer, not folded.** Writers add no CI job, dependency or removal a step does not need. A plan with sub-plans asks each sub-plan's items before it starts, not all at the gate. Over ~10 items, or a plan over ~800 lines, the run offers to split the decision first; the renderer warns over 10 footprint cards.

## 0.34.0 — 2026-11-17

- **Screenshots are the case.** On an acceptance page, a case's screenshots fill its card, one under the other; its steps, expected result and cited example move to the evidence pane under Business.
- **Only what the branch shows.** Each case names what its screenshots frame (`Shows:`). The maker shoots only that, in the state after the last step, cropped on it at double resolution, and looks at each shot before reporting. Menus, forms, dialogs and pages the steps only pass through are not shot.
- **Data plan with the cases.** The cases seat also writes the test sets, the shooting order and every write with what it sends outside the app, so step 2 lists them without another agent.
- **Short Not shown.** The cover's *Not shown* names the cases; each reason stays on its card, a case shown in part included.
- **Fewer questions, fewer surprises.** The cases seat answers from the code what the code can tell. A personal-data keep holds for the rest of the run.

## 0.33.0 — 2026-11-16

- **Only states the app produces.** A plan handles a case only when a use case or screen produces it today. team-plan's reachability check reads every case the plan handles, not only the reviewers' `unverified` markers, and takes the unreachable ones out of the steps. A case only the data can tell is left unhandled unless the human picks otherwise.
- **No fabricated states.** An executor whose test would need a raw SQL write or an impossible Mock stops and asks; the final review fails such a test.

## 0.32.0 — 2026-11-16

- **Layer practices.** team-scan writes how most files of each layer do its job, counted, with an example file. Departing from one is a structural choice the human makes, seeing what the practice cannot do; team-plan's CTO review and team-review's Craft seat check it.
- **Ask how, not for examples.** The evidence passes of team-plan and team-debate first ask how the code does a job today, never for examples of an assumed shape.
- **Stored types quoted.** A claim about a column's type or a stored format quotes the declaration the store reads.

## 0.31.2 — 2026-11-13

- **Comparison table columns.** The options table no longer squeezes its number columns to one letter wide: words break only between words, numbers stay on one line, and a wide table scrolls.

## 0.31.1 — 2026-11-13

- **Drawings at full size.** A card's drawing is no longer capped at 30% of the view height, which shrank tall drawings and before/after blocks; the option rows stay in view in the decide bar.

## 0.31.0 — 2026-11-13

- **Review Focus.** A plan lists up to five inputs or states no example names that are most likely to break it, each pinned by its step's failing test; the CTO reviewer proposes them and the final review checks them.
- **Second fixup on opus.** After a failed re-check, the second fixup runs on opus.
- **Skill size.** A test keeps every SKILL.md under 20,000 bytes, the size Claude Code re-attaches whole after a compaction. team-review's execution moved to its `templates.md`, test-first by its Fix card alone, no TDD skill named.

## 0.30.1 — 2026-11-13

- **How they fit.** The diagram shows team-doubt, run by team-plan on a one-way step, with no gate.

## 0.30.0 — 2026-11-13

- **team-doubt.** One claim about existing code goes to one fresh agent that gets the code, the contract and the facts the code does not show, never the author's reasoning, and tries to break it. A fix is doubted again by a new agent, up to three rounds. Answer in chat; no run folder, page or record.
- **One-way changes.** A change that reverting its commit does not undo (a public contract, data, money, messages) is defined once in `execution.md`. team-plan marks such a step and runs team-doubt on it before the next batch. team-review's brief lists each with its way back; the Correctness seat cards one with none, and the record keeps a *One-way* line.
- **Descriptions.** team-debate's sends a claim about existing code to team-doubt; team-review's names the sweep.

## 0.29.2 — 2026-11-13

- **Routing check.** A test ranks every skill's description against sample prompts, superpowers' skills included; each prompt must reach its own skill first. CI runs the whole suite on push and pull request.
- **Descriptions.** team-debate's says "to debate a decision point"; team-review's says "before it is approved or merged".

## 0.29.1 — 2026-11-12

- **Sides on a decision refused.** A decision carrying `sides` is refused: its choices fell back to Approve and Decline. Write each side as an option, or make it a tension.
- **A shorter decide bar.** *Your choice* and the note share one line; the key hint moves to the heading's tooltip; option rows are tighter.

## 0.29.0 — 2026-11-12

- **Plain words.** The renderer warns on a code the page never defines (an approach, a bar, an answer written as `O1`, `P3`, `Q2`) and on a debate page with more than 7 weighty cards. The contract adds the rules: arguments give reasons, a tie says why, nothing is said twice, invented numbers are never key.
- **One home per fact.** The evidence pane names the option it shows, with previous and next, instead of listing the options again. The comparison table appears only when two options or more carry a trade-off and is then the only place for them; *The two sides* is gone from cards with option rows, a side's position sits atop its option's evidence when the row does not already read it.
- **Constraints once.** The cover's evidence pane lists every constraint in full, with the cards it binds; a card keeps a full row only for a constraint one of its options breaks, and folds the rest into one line of ids.
- **Counter.** "Decided n of m" counts only the questions asked: settled, rejected and minor items carry a default.
- **Display.** Numbers of five digits or more are grouped; a before/after pair stacks in a block narrower than 1536 px.

## 0.28.1 — 2026-11-12

- **The card's drawing.** A card with no figure shows its diff, its suggested change or its examples in the story block, when they hold for the whole card; a diff or examples that differ by option stay in the evidence pane under each option.
- **One figure, one place.** A figure shown by two cards or context rows warns the gate writer; a figure several cards share goes in a context row before them.

## 0.28.0 — 2026-11-10

- **Story.** Every debate card opens as a story: the question, key numbers, one drawing, then one row per option. `story` is an id list; context rows open the page, the recap closes it; a context row can carry labelled facts, cases with a small drawing each, and a source note. The list is open or a 52px rail. Saved choices on a debate page start fresh.
- **Evidence pane.** A debate card keeps the three panes and the always-visible evidence pane: it follows the picked option (else the recommended), with its for and against, trade-off, own evidence and constraint status; *Evidence for* (`[` `]`) shows another option; the whole question sits below. The pane folds to a rail (`e`) and is absent when empty; the card's `accepts` sits in the recommended option's trade-off.
- **Every kind.** Plan, refactor, review, kickoff and acceptance pages take the debate page's shape: the list in story order with a recap, option rows, the evidence pane. No `summary`: a cover context row opens every page and gives the posted review its verdict. Arguments sit on options only, as the direct for and against of that choice.
- **No option.** Every debate question shows a negative option worded for it; arguments on the question itself are gone: they back or oppose that option.
- **Illustration warning.** The renderer warns the gate writer on a debate card with nothing drawn; nothing on the page.
- **Lenses.** No lens filter, tabs or keys outside acceptance; a line reads "for the business" or "for the build" only where it differs from its card's default; on debate pages arguments carry no lens label.
- **Copy decisions.** One plain sentence per question, then the block.
- **The business decider** in PRODUCT.md.
- **File share.** `--share` works on every kind: no record path, no keycap legend, a cover line with what is asked and how many, and on a phone a folded line on how to send it back; a review keeps its work order.
- **Example ids.** `E<n>` in the record's examples, cited by plan tests and by acceptance cases; an acceptance page shows "Example E3 from the specification" (folded) and lists the examples no case covers.
- **Kickoff.** A scope item with nothing drawn warns the gate writer.

## 0.27.0 — 2026-11-10

- **Examples.** An item or an option can carry `examples`, given / when / then rows shown as a table in the evidence pane. The decision record keeps the chosen rows; team-plan makes each a test, team-acceptance a case.
- **States.** An outcome can show its target in each state (`states`), one wireframe per state.
- **The product's colours.** A figure may use a colour the product's screens give a meaning to, written on the mark too. A screen mockup is drawn on the measured loaded case.
- **HTML mockups.** A figure can be an HTML fragment (`html`), for a screen mockup: rendered in its own shadow root, static, no external resource.
- **Data evidence.** team-debate's evidence pass can measure a case's frequency with read-only queries on the environments the profile's `Data evidence envs` line names.
- **Neighbouring work.** The debate framing reads the open tickets and MRs/PRs on the same objects; a collision becomes a coordination card.
- **Scope on the debate page.** The summary says what stays unchanged, what is out of scope and the known limits.

## 0.26.0 — 2026-11-09

- **team-acceptance.** An acceptance page (recette) of a pushed branch: cases with their steps, expected result and screenshots taken on a running environment, a Business view and a Technical one. Nothing to decide.
- **Acceptance pages in team-view.** `kind: "acceptance"` renders cases with no decision controls and opens on the Business lens.

## 0.25.2 — 2026-11-09

- **Removed.** team-view § *Next round* (reading the branch owner's answers from the merge/pull request's threads and drafting replies).

## 0.25.1 — 2026-11-07

- **Fewer permission prompts.** An execution session copies its skill files into a fresh run folder before reading any; a skill file not copied is copied, never read in place. Agents keep working files in the run folder, pass commit messages inline, run `gh` and `glab` alone, and run the diff guard without saving it to a script.

## 0.25.0 — 2026-11-06

- **French gates.** Every text of a gate is written in its `lang`, summary labels included, and a review's tags (lenses, severities) show translated; the review summary uses the French colon.
- **The review links the page.** `--page-url` puts the uploaded share page in the review's body, right after the summary.
- **The shared page shows only the reviewer's picks.** The agents' recommendation no longer shows to the reader: options carry a "Suggested" tag where the reviewer picked one, and Accept takes those picks only.
- **Next round.** Where the branch owner stands is read from the merge/pull request's threads and the new commits; replies are drafted for the human to post.
- **Removed.** Sharing as a claude.ai link (`--artifact`): a review is shared as a file or as a review on the merge/pull request.

## 0.24.0 — 2026-11-05

- **Renamed.** `team-ceo-view` is `team-view`, `team-council` is `team-debate`, `team-council-plan` is `team-plan`; "CEO" is now "the human". Old gate files, blocks and env still read: `.ceo.json`, `CEO DECISIONS`, `CEO SHARE`, `kind: "council"`, `CEO_VIEW_EDITOR`.
- **Light theme.** The gate page has a light theme and a dark one, with a toggle and the key `d`; print is always light. Colors live in `tokens.css`.
- **French chrome.** The page's chrome and the prompt text follow `lang`: a local gate with `lang: "fr"` shows French.

## 0.23.0 — 2026-11-04

- **Plans run on team-protocol.** An approved plan executes by `team-protocol` § *Execution*, as reviews and refactors do. A plugin's execution skill (superpowers' subagent-driven-development) runs only when the human names it; the project's own workflow still comes first. The handoff prompt names team-council-plan, and a plan format's own execution line is replaced.
- **Fresh executor on a red batch.** A red *Verification* goes to a new executor as a `fixup!`, never back to the batch's executor.

## 0.22.0 — 2026-11-04

- **Questions for the author.** A review on someone else's branch asks the author's questions as questions: their own page section (ask or drop), right after the verdict in the shared prompt and in the posted review. They no longer sit under *Settled*.
- **Settled lines checked.** Seats type the questions they answered (`answered:`) beside `author choice:`; the verifier checks both. A refuted line is corrected, an unsure one marked unverified.
- **Left as is, still shown.** A finding the reviewer leaves as is gets no thread, but the review body lists it with its stakes and the note. Share and `--preset` refuse one left without a note.
- **Not verified, not checked.** A settled item can carry `unverified`; the shared prompt and review list it under *Not verified*, not with the lines the agent must not reopen.

## 0.21.1 — 2026-11-04

- **A fuller shared prompt.** A finding left as is carries its stakes and the reviewer's note as its reason. Settled items are listed under *Already checked*. `--share` no longer asks settled items for a brief.
- **Review first.** The Share dialog picks a review on the merge/pull request when one can be posted.
- **Commands run before sharing.** Every command in the preamble and the briefs is run once in the review worktree; lint and type-check commands come from the CI config.

## 0.21.0 — 2026-11-03

- **Reachability.** A card whose scenario today's code cannot reach no longer reaches the CEO. Every scenario names the path that reaches it, else it is `unverified`; before the gate, one agent checks every `unverified` premise and sends the unreachable ones to *Settled* as `moot`. A position on a scenario counts only if its premise has its own evidence.
- **Lifecycle map.** The evidence pass of team-council and team-council-plan maps each stateful entity the decision touches: states, transitions, guards across modules, and the invariants they hold. Questions about today's behaviour are answered from it, not asked of the CEO.
- **Whole classes.** A rule about what code allows reads the whole class that decides it, never a line window, and greps guards by their effect.

## 0.20.1 — 2026-11-03

- **Machine tool sources.** Each machine tool names where it comes from (crapper and dryer: Uncle Bob's repos). team-scan cites the source of every tool it did not find or that fails, and a seat's not-found line carries it too.

## 0.20.0 — 2026-11-02

- **Machine tools.** team-scan detects crapper, dryer, ast-grep, gitleaks and osv-scanner and names the ones it did not find and, apart, the ones that fail. The recon seats run them read-only, by the recipes in `machine-tools.md`, and treat every hit as a lead to verify.
- **Dependency scan preference.** osv-scanner runs only where the project's Run preferences say yes.

## 0.19.0 — 2026-11-02

- **Tests instead of sources.** Each role's `## Sources` is now `## Tests`: the questions stay, the author and title go. Card lines, council Positions and plan verdicts no longer name a source.
- **Role overrides.** An override that copies a role file whole keeps its old `## Sources`, the intro asking to name a source and `— via <sources>` on the Position line. Rename the section `## Tests`, drop the names, delete those two lines.

## 0.18.2 — 2026-10-29

- **A bound on the fix loop.** `team-protocol` § *Execution* counts a fixup and its re-check as one attempt per finding, and allows two. After a second failed re-check, the record's `Status:` becomes `stopped — fixup re-check failed twice`, every run halts, and the human answers retry, keep or drop.
- **A launch line in the profile.** team-scan writes how the project starts its app under `## Conventions`, as `- Launch: <command> — <file:line>` or `- Launch: none found`, re-detected on every rescan. Nothing runs it.

## 0.18.1 — 2026-10-29

- **Plans go where the project keeps them.** The profile's *Run preferences* gain `Plan location`: team-scan records the folder that already holds plans, else `.council/plans/`. Gate sketches are copied next to the plan only when its folder is tracked; otherwise the plan links them.
- **References are checked.** `test/skills/refs.test.js` fails on a `§` reference to a missing heading, a broken README link, or a skill missing from the README table.

## 0.18.0 — 2026-10-28

- **Run preferences.** The profile gains `## Run preferences` (`Commit records`, `Oversized scope`, `Squash after execution`, `Next step`). A run follows the line instead of asking, and the first answer to a question with no line becomes the line.
- **Squash after execution.** Execution squashes after the autosquash, as `Squash after execution` says (`branch`, `run` or `none`). Pushed commits are rewritten only on an explicit yes.
- **A handoff to paste, or to launch.** The handoff ends with the next prompt alone in a code block, ready to paste. With `Next step: launch`, it also starts that prompt in a new detached session, which stops when it needs the human.
- **The next step after execution.** After review fixes, team-review hands off to team-refactor when its *For team-refactor* list is not empty; team-refactor does the same toward team-review.
- **Fewer questions the ticket could answer.** The council's framing reads the ticket or MR it was given, and a new variant starts from how the existing one works. Agents look there before asking.
- **Parallel executions stay batched.** The orchestrator creates each worktree itself and dispatches a fresh `maker` per batch inside it.
- **A profile for every worktree.** team-scan and its callers copy the newest profile from a sibling worktree when theirs is missing.
- **The author's note is not the MR note.** team-review's description says the author's note is a file under `.council/`, not the merge request's description.
- **team-protocol** stays under 16,000 bytes: rationalizations and a red flag that restated rules written elsewhere are gone.

## 0.17.0 — 2026-10-23

- **Dedicated agents.** Three agents ship in `agents/`: `team-analyst` (Sonnet, no Edit) for Recon, roles, seats and plan reviewers; `team-judge` (Opus, no Edit) for verifiers, syntheses and final reviews; `team-maker` (Sonnet) for writers and executors. Each dispatch table gains a `Type` column, and a call that forgets its `model` falls back to the agent's own instead of the session's.
- **team-protocol trimmed** back under 16,000 bytes, wording only.

## 0.16.3 — 2026-10-23

- **How it gets done.** The evidence pane shows the option's brief (files touched, steps, verify command, commit) under *How it gets done*, so the CEO sees the mechanics before choosing. team-refactor writes briefs for its steps too.
- **The stakes reach the prompt.** Copied prompts on a share page carry each finding's `why`.
- **One choice, one fix.** `--share` rejects a card whose options lead to work without a brief each.

## 0.16.2 — 2026-10-23

- **Biz, not Business.** The page labels the business lens *Biz*. The JSON key stays `business`, so existing gates render unchanged.

## 0.16.1 — 2026-10-23

- **List marks on the first line.** A row's status mark is centred on the first line of its title, whatever the font.

## 0.16.0 — 2026-10-22

- **The author's note (team-review).** The session that wrote a change leaves a short note in `.council/author-notes/<branch>.md` (intent, deliberate choices, known gaps) and hands the review to a fresh session. Its claims reach the brief but never the verifier; a choice the note accepts goes to *Settled without you*, where the CEO can reopen it.

## 0.15.0 — 2026-10-22

- **Evidence per option.** An option or a tension side can carry its own code, metrics, figures and `accepts`. The evidence pane shows the chosen option's, and an *Evidence for* picker shows another's without choosing it.
- **Accepts follows the choice.** It shows the chosen option's cost, not always the recommended one's.
- **An outcome can follow a card.** `outcome[].on` shows an entry only for some answers of a card.
- **First click on an option no longer lost** when the key legend wrapped.
- **Three sides stack** one under the other.

## 0.14.2 — 2026-10-22

- **Figures readable again.** The colours `figures.md` gives figure authors are defined again, and a test checks them.
- **Web links in text.** Markdown links and bare `http(s)` URLs render as links.

## 0.14.1 — 2026-10-22

- **The gate page opens on the summary**, the first row of the list. A card named in the address (`#d-ID`) still opens first.

## 0.14.0 — 2026-10-21

- **File links on gate pages.** A repo file the page names becomes a link that opens it in your editor at that line; a GitHub or GitLab logo beside it opens it on the remote. The shared page links the remote only.

## 0.13.1 — 2026-10-21

- Agents read run-folder files with the Read tool instead of `cat`, which avoids permission prompts.

## 0.13.0 — 2026-10-21

The gate page is redesigned as a decision console.

- **Three panes:** the list of cards, the current card with its arguments and your choice, and its evidence.
- **Rails** in the list show which card refines or needs another; search and a filter sit above it.
- **Lenses:** a *Both | Business | Tech* switch narrows the evidence.
- **One meaning per colour:** amber for the recommendation, green for your choice, red for blockers.
- **Keyboard first:** every action has a key, and `?` lists them.
- Dark only; tabs on phones.

## 0.12.0 — 2026-10-21

- **team-review: breakage outside the diff.** Recon lists every caller of what the diff changes; a caller broken in an untouched file becomes a card.
- **team-review: an expected load.** Races and cost are judged against the project's expected load.
- **team-scan:** the profile gains `## Expected load`.

## 0.11.0 — 2026-10-20

Clearer gates and leaner runs.

**Gate page**
- **Linked cards.** A card that only matters under another's choice renders under it (`on`) and goes moot when that choice rules it out.
- **Order you can trust.** `after` (formerly `needs`) orders the page so nothing shows before what it relies on.
- **Settled without you.** Answers taken from the code, assumptions and defaults gather in a last section, pre-applied, each one reopenable.
- **Constraints sit on the cards they bind.**
- Fewer, plainer cards: minor steps are approved at once, and a gate holds about seven weighty cards at most.
- Some old gates fail the new renderer (a page-level `constraints`, a decision `after` a tension, cards relied on across groups) and need a small edit.

**All skills**
- **Lean runs.** Agents return asynchronously, and small follow-ups go to cheap agents. `team-protocol` is split into files read only when needed.
- **Only real questions reach you.** A question the code answers is answered with `file:line`; visible choices (placement, wording, flow) are yours.
- **Open answers** get one check, then one question in chat.
- **Handoff checks** keep what the next phase needs before the run folder is deleted.

**Per skill**
- team-council: the framing lists variants and a glossary; the evidence pass runs first.
- team-council-plan: size limits per task and per plan, and a consolidation pass before approval.
- team-review: the forge head is resolved first; one verifier for all zones.
- team-scan: the profile gains `## Environment limits`; a missing profile is offered or run.
- Records: a correction folds into its decision with a one-line *History*.

## 0.10.1 — 2026-10-19

- A review shared on GitHub or GitLab gives every card whose line is in the diff its own thread, minor ones included; the body keeps only the cards it cannot anchor.

## 0.10.0 — 2026-10-16

team-review and team-refactor work as one loop.

- **Hand-offs are taken in.** Each skill takes the other's hand-off list directly: `/team-review <refactor record>`, `/team-refactor <review record>`.
- **Sweep.** Review every zone, execute its fixes, refactor only where a review asks.
- **Records first.** Recon reads earlier records on its scope and does not raise again what was settled.
- **Diff guard.** Before committing, each executor checks its staged change for added suppressions, files outside the fence and formatting.
- **Gates cover the scope.** Files that lint and typecheck never reach are flagged.
- **Known flakes** live in the profile.
- **Auto-accept builds no page** for team-review and team-refactor.
- team-review: Security sits only when there is a trust boundary; a finding may carry two candidate fixes.
- team-refactor: a lighter panel on fresh code.
- A fixup gets an opus re-check unless it is cosmetic.

## 0.9.0 — 2026-10-15

The bridge: business and tech on one decision.

- Every argument, metric and figure carries a `business` or `tech` lens, and cards can be filtered by lens.
- Each weighty card shows the constraints that bind it and what each option gains and costs per lens.
- An option that breaks a constraint stays choosable and visibly lifts it; a recommendation never does.
- `team-protocol/bridge.md` defines lenses, constraints and trade-offs once.

## 0.8.2 — 2026-10-15

Structural choices are the CEO's.

- A new package or module, layer, dependency rule, public contract or folder convention is a choice the CEO makes between options, never a writer's call or an "approve" on a routine step. Defined once in `team-protocol`.
- team-council's CTO names each one; team-council-plan settles the rest before drafting and records them in the plan's *Structure*; team-refactor and team-kickoff put them on their gates.

## 0.8.1 — 2026-10-15

One rule, one place.

- After an audit, every rule several skills share lives once in `team-protocol` (writers, code scope, execution, weakened checks); each skill keeps only its own additions.
- team-review always hands its fixes to a fresh session.
- team-ceo-view fields are defined once in `contract.md`. Markdown only; no renderer change.

## 0.8.0 — 2026-10-14

- Per-run `auto-accept`: every gate of that run skips the page and takes each card's default or recommendation (`render.js --accept-recommended`). Claude asks in chat only about cards with no recommendation, items relying on a declined one, and premise corrections.

## 0.7.0 — 2026-10-14

- **team-review**: four blind seats (Correctness, Security, Intent, Craft) and a verifier that tries to refute each finding before it reaches the human. On your own branch, fixes go test-first, one finding per commit. Recorded under `.council/reviews/`.
- **Share a review gate** with the branch owner: as a file, a claude.ai link, or a pending review on the MR/PR (`--share`, `--review=github|gitlab`), with the sharer's choices pre-filled (`--preset`).
- One lane per skill: the fix decides the lane, and each skill hands off what it finds outside its own.
- `render.js` becomes a thin CLI over `lib/`, with tests (`node --test test/ceo-view/*.test.js`).

## 0.6.0 — 2026-10-10

Lessons from live council, plan and refactor runs.

- Skill files are copied into the run folder before dispatch, so agents read them without permission prompts.
- team-refactor: one refactoring per step; gate commands verbatim; known flakes.
- team-council: the framing lists environment facts; CEO answers kept verbatim; an evidence pass.
- team-council-plan: open questions and human-only inputs settled before drafting; the contract and keystone sub-plan before consumers; amending a decision at the gate re-gates only what changed.
- Each skill split by reader (`templates.md`, `contract.md`, `counting.md`), so the orchestrator loads less.

## 0.5.1 — 2026-10-09

- Final-review findings in team-refactor go to a fresh executor as `fixup!` commits, never to the orchestrator.

## 0.5.0 — 2026-10-09

Hardened against shortcuts.

- Descriptions say when to use a skill, never its workflow.
- Shared rationalizations and red flags in `team-protocol`; an off-model seat (Codex or Gemini CLI) with the user's yes.
- team-council: a framing interview, earlier decisions given to every role, supersession links, records in the project's ADR format.
- team-kickoff: the vision step is an interview. team-refactor: weakened checks are red flags.

## 0.4.0 — 2026-10-09

- Roles are lenses, named after what they look at, each with 5–8 declared sources; agents pick and name the 2–3 that fit.
- team-refactor seats renamed: Responsibilities, Mechanics, Sequencing, Safety Net, Depth, Minimalist.

## 0.3.0 — 2026-10-08

- A drawing guide for figures (`figures.md`): when to draw, which diagram fits, drawing rules for the page.

## 0.2.1 — 2026-09-30

- Companion skills (planning, execution, exploration, TDD) come from the project profile, not by name.

## 0.2.0 — 2026-09-30

- `team-protocol`: one shared skill for dispatch, the run folder, the agent contract, counting positions and the fresh-session handoff.
- team-council fits its roster to the decision; only a position with checkable evidence counts toward a majority.
- The CEO page shows the outcome under the summary and keeps cards short; `render.js --serve` posts the decisions back to Claude.
- One card per question: a majority makes a decision, no majority a tension.
- Token economy: model tiers, tool budgets, an agent contract and fresh-session handoffs.

## 0.1.0 — 2026-09-27

- First release: team-scan, team-council, team-council-plan, team-kickoff, team-refactor and team-ceo-view, packaged as a Claude Code plugin marketplace.
