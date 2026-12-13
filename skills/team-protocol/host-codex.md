checked against Codex docs on 2026-12-05, not run

Every Codex claim below is `unverified`. Report problems to https://github.com/plasminds/team-skills/issues

Read this file first, in place, before the skill files are copied into the run folder. It applies only when the orchestrator is a Codex session. Where a row below does not apply, the skill's own text stands.

## Probe

Run these three checks once, at the start of the run, before any other step.

1. Role files. Try to read the skill files from the run-folder copy. If the copy resolves nothing but the files can be read where the skill lives, read them in place and record `role files: read in place`. If they cannot be read at all, stop and say: `Cannot read the skill files from <path>. Report this at https://github.com/plasminds/team-skills/issues`
2. Ask tool. Look for a tool that asks the human a question with options. If there is none, use the numbered-choices row below and record `ask tool: numbered choices used`.
3. Seats. Try to spawn one seat. If a seat cannot take a role file or a seat type, use the `general-purpose` row below and record `seats: general-purpose used`. If no seat can be spawned at all, stop with the same message as in check 1.

Write each outcome into `<run folder>/host-report.md` (see Host report).

## Rows

| capability | Codex action | fallback if that fails |
|---|---|---|
| `AskUserQuestion` | unverified: no such tool; ask in chat, one question per turn, in the shape given under the table | The same chat shape; a question with many options goes to the `team-view` gate instead |
| `SendMessage` | unverified: not named by Codex; answer a seat by spawning a new seat with the earlier reply pasted in | Collect the answer in chat and pass it in the next seat prompt |
| `ListAgents` | unverified: no listing; keep your own list of the seats you spawned and their state | Treat a seat as finished once its reply is back |
| `claude -p` launch | unverified: never launched on Codex; treat `Next step: launch` as `paste` | The handoff block alone; `launch.md` is not read |
| `/clear` | unverified: say "start a new session" | Paste only: the human pastes the handoff block into a new session |
| `Skill tool` | unverified: open the skill's `SKILL.md` and follow it | Read the file by path from the run folder, else in place |
| `Agent tool` | unverified: spawn a seat with the role file and the seat type in the spawn prompt | The `general-purpose` row below |
| `WebSearch` / `WebFetch` | unverified: Codex's web search, when the user's Codex config enables it; the profile's `Web search` line governs it as on Claude | Treat the line as `no`: each public fact is `unverified — web` |
| `run_in_background` | unverified: run the command in the foreground and wait for it | Run it with a timeout and read its output once it ends |
| `.claude/` | unverified: team-lessons still writes `.claude/rules/<topic>.md`, then prints "paste into AGENTS.md, or list the file in project_doc_fallback_filenames (unverified)" | Print the rule text and the target path, and let the human place it |
| `CLAUDE.md` | unverified: Codex reads `AGENTS.md`, so read a project's `AGENTS.md` for its conventions | `CLAUDE.md` is still read where a skill names it |
| `<base directory>` | unverified: copy from the base directory into the run folder | If the copy resolves nothing, read the files in place and record `role files: read in place` |
| `--serve` | unverified: may not bind under Codex's sandbox; try it once | Write the page file, say in chat that no page opened and where the file is, point to Copy decisions, and record `serve: paste used` |
| numbered choices (no ask tool) | unverified: the shape under the table, one question per turn | Ask the question plainly in chat |
| wake rule (`team-protocol/SKILL.md`, the line on waking per completion) | unverified: Codex waits for all seats and returns one response | Read the replies once, when they all return |
| model tiers: `sonnet` / `opus` / `haiku` (strong = `opus`, standard = `sonnet`, light = `haiku`) | unverified: use the user's Codex config or the session default; for strong, raise `model_reasoning_effort` where the spawn allows it | The session default for every seat; never write a `gpt-*` name |
| seats | unverified: put the role file and the seat type in the spawn prompt | The `general-purpose` line of `team-protocol/SKILL.md`; analyst and judge are read-only by instruction plus the clean-tree check after the run, which is weaker than Claude's `disallowedTools` |
| `general-purpose` seat | unverified: one seat type for every role, the role file read first | Stop with the message from Probe check 1 if no seat spawns |
| handoff | unverified: print the handoff block, then the host report table | Print the block alone and say the report could not be written |
| gate render | unverified: always render with `--host=Codex` on this host | Render without the flag and say the button still reads "Send to Claude" |

### Numbered choices

One question per turn, in this shape:

```
Q1/3. <question>
1. <option> (Recommended): <one line>
2. <option>: <one line>
Reply with a number, or type your own answer.
```

The recommended option comes first and is marked. A multi-select question: the human replies `1,3`. A question with no options: ask it plainly. Many options to choose between: use the `team-view` gate, not chat.

### Read-only seats

An analyst or judge seat cannot be held read-only by a tool list here. Say "read-only: do not write any file" in its prompt, then after the run check that the working tree is as it was. A changed tree is reported to the human, and the write is not prevented.

### Example

A skill asks three questions about an invoice export. On Codex they come one per turn as `Q1/3`, `Q2/3`, `Q3/3`, each with numbered options, the first one the recommended one.

## Host report

On this host only, write `<run folder>/host-report.md` with these columns:

| capability | what ran | fallback taken |
|---|---|---|
| role files | ran, or did not run | read in place |
| ask tool | did not run | numbered choices used |
| seats | refused: <message> | general-purpose used |
| serve | returned nothing | paste used |
| launch | not tried | treated as paste |

"What ran" takes one of `ran`, `did not run`, `returned nothing`, `refused: <message>`, `not tried`. The fallback cell is empty only when no fallback was taken.

Rows include, verbatim, the ones that apply:

- `role files: read in place`
- `serve: paste used`
- `ask tool: numbered choices used`
- `seats: general-purpose used`
- `launch: treated as paste`

The report states what ran and what did not, and nothing more. It never claims that a capability held up; an unrun capability stays `not tried`.

At the handoff, print the whole table, then this one line:

`Report problems to this repo's GitHub issues: https://github.com/plasminds/team-skills/issues`
