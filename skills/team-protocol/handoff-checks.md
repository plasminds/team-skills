# Handoff checks

Two checks run before a gate-ending handoff deletes the run folder: C2 (links) and C3 (cold read). Both are silent for the human when they pass.

## Order at handoff
Rewrite run-only ids as plain sentences (`## Run-only ids`). Then C2, then C3 on the final text, then C2 again if C3 edited, then the delete of the run folder, only after an exit 0. The delete stays a prose step. Every check passing tells the human nothing.

## Links (C2)
Run `node <base directory>/../team-protocol/check.js links <files>` from the project root (a worktree's own root in a worktree). Files: the record or plan the handoff names, its `.exec.md` brief, the decision's `-sources/` folder when the run wrote one, and every record the run amended or appended to.

Exit 0: the human is told nothing, warnings and unchecked lines included; read them, relay none. A warning on a plan's `skills/`-relative path stays unfixed. Exit 1: the failure rule (`## Failure`). A plan or brief only warns; a run-folder path fails everywhere. `checked` counts every cite read.

## Cold read (C3)
Runs at a handoff that ends a gate. Not for the author's note, not for a handoff after Execute.

One fresh reader: agent id `cold-read`, type `analyst`, model sonnet, budget 2 tool calls (one Read, one Write), output `<run folder>/cold-read.md`, reply the path only. "Read only that file" is a prompt rule, not a tool limit. The prompt, verbatim:

```
You are opening a project cold, in a new session, with only one file to go on: <handoff file>. Its next step is <next phase>.

Read only that file: no other file, no search, no command. Then write five blocks:

## What to do
The next step this file asks for, in one or two lines.

## Files to read
Every path the file says the next step must read, one per line.

## Decided
Every decision the file records as taken: its id (D1, K2, S-a…; a card title when it has no id) and the pick, one line each.

## Open
Every question the file leaves open: its id when it has one, one line each.

## Could not answer
Only what this file should say and does not: a decision named without its pick, an open question with no way to settle it, a file the next step must read that the file does not name, a contradiction between two of its lines. Not what the code or the files it names will tell the next step. One line each; write "nothing" when there is nothing.
```

## Judge
The orchestrator compares, by reading, the reader's *Decided* and *Open* with the gate's decisions block: each decided id (D, K, S ids, card titles) under *Decided*, each open id under *Open*. Ids decide: a decided id missing under *Decided* fails the check, and so does an open id missing under *Open*. In short, ids complete, *Could not answer* non-empty: pass. *Could not answer* lines never fail the check and go to the fixer as hints. A pass is silent.

## Failure
One fix per check by a fresh writer (given the defect lines, or the missing ids and the *Could not answer* lines), one rerun of that check. The C2 run after a C3 fix is C2's rerun when C2 had not failed before, and a second failure when it had.

A second failure stops: it keeps the run folder and asks the human through a question with choices, with the message below; on "hand off as it is" the run folder stays and the human deletes it. Message for C2:

```
Handoff stopped: the links check still fails after one fix.
Still failing:
- <file>:<line>  <path> — <reason>
The run folder is kept at <run folder> (nothing was deleted).
Options: fix the line yourself and I rerun the check / hand off as it is.
```

For C3, line 1 reads `Handoff stopped: the cold read still misses D2 (its pick is not under Decided) and D5 (not under Open).`, the next lines list the reader's *Could not answer* lines as hints, and the options read `fix the record yourself and I rerun the check / hand off as it is`.

On an accepted C3 failure, the line `Cold read: the record does not say <X>; handed off anyway.` goes above the fenced prompt of the handoff message, never inside it; `<X>` is the missing items as noun phrases joined by ` and `, e.g. `the pick of D2 and that D5 is open`. An accepted C2 failure adds no line.

## Run-only ids
Before deleting the run folder, grep the deliverables for `runs/` and for ids that exist only in the run (reviewer defects); rewrite those as plain sentences.
