---
name: team-explain
description: 'Use when the human wants one subject of existing code explained (an explanation, explication, explique-moi: how a flow or a business rule works today), for themselves or for the business: reads the code first, then tickets and docs, then asks the human only what no source answers, and keeps a two-level explanation under .council/explanations/ (business first, then each claim with its source, swimlane diagrams, schéma), checked by a script and a second agent, rendered as one HTML page on request. Not for deciding anything: team-debate. Not for what a branch changes: team-acceptance.'
---

# team-explain

Explains one subject of an existing codebase in two levels: business first, in plain words, then the code, every claim with its source. The explanation is kept under `.council/explanations/<slug>/`, stamped with the commit it read, checked by a script and by a second agent, and shown to the human with what could not be established.

**REQUIRED BACKGROUND:** follow `team-protocol` for dispatch, the run folder and the agent contract.

## Iron Laws

1. **Code first.** Today's rule is what the code enforces; tickets and docs come next; the human answers only what no source answers, as the intent (T1, `skills/team-protocol/reachability.md:7`).
2. **Every claim names its source.** One of the tags of § *Source format*, or `unverified`.
3. **Nothing leaves without the human's act.** The run writes under `.council/explanations/` only; nothing is sent, attached or published unasked.

## Seats

| Agent | Type | Model | Tool budget | Receives | Writes |
|-------|------|-------|-------------|----------|--------|
| Explainer | maker | sonnet | ~20 on the first pass (15 reads, 5 web), ~10 on the second (data); ~30 in all | the subject, the stamp sha, the profile, the run-folder copies of `team-explain.md`, `figures.md`, `reachability.md`, `web-search.md`; second pass: its draft, the human's answers, the approved commands | `.council/explanations/<slug>/explanation.md` and its `figure-N.svg` |
| Second reader | analyst | sonnet | ~10 | the path of `explanation.md`, the stamp sha, the repo, the id the Explainer names as weakest; nothing else | `<run folder>/second-reader.md`: one line per claim tried, `T<n> — holds` or `T<n> — refuted: <why> — <file:line>` |

## Flow

0. **Start.** The restate of `team-protocol` § *Dispatch* names the subject and the slug (English, kebab-case). A folder already at `.council/explanations/<slug>/`: run `explain.js check` on it, show its `stale:` line, and ask whether to reread it as it is or write it again (replaces the folder). Run folder `.council/runs/YYYY-MM-DD-explain-<slug>/`; first action, one Bash call: `cp <base directory>/SKILL.md <run folder>/team-explain.md && cp <base directory>/../team-protocol/{reachability.md,web-search.md} <run folder>/ && cp <base directory>/../team-view/figures.md <run folder>/ && cp <base directory>/../team-protocol/SKILL.md <run folder>/team-protocol.md`. The stamp sha is `git rev-parse HEAD`; tracked changes in `git status --porcelain --untracked-files=no` → say in one line that the explanation reads HEAD `<sha7>`, and the Explainer reads a changed file with `git show HEAD:<path>`. Web search follows the profile's `Web search` line by `web-search.md`.
1. **Read (Explainer, first pass).** Code first, then tickets and docs it links, then the web for public facts. It writes the full draft by § *Source format* in the request's language, its figures by `figures.md` § *Swimlane* and `figures.md` § *Figure files*, a claim it cannot source tagged `unverified`, and replies with its weakest claim's id, its questions for the human (only what no source answers) and the read-only data queries it wants, each as one command.
2. **Ask once.** One chat message: the questions, then the data commands, each with what it reads, each to be run as a single plain command. Wait for a yes. The yes covers these commands only, never a permission prompt. No to the commands → the claims they would source stay `unverified`. Neither questions nor commands → go to step 4.
3. **Write (Explainer, second pass, fresh).** It runs the approved commands, tags each reading `data, <date>` and each answer `the human, <date>`. Where the code and the human's account differ, both stay: the code's claim and the human's claim at level 2, one level-1 sentence naming both marked `[gap]`.
4. **Check.** `node <base directory>/explain.js check .council/explanations/<slug>`. Exit 1 → the Explainer fixes the lines it prints (a fresh dispatch, its draft and those lines), then the check runs again.
5. **Second reader.** It reads code only at the stamped sha (`git show <sha>:<path>`, as step 0), tries to refute the weakest claim plus two it picks. For each refuted claim, append `; contested` to its tags, `[contested]` to each step resting on it, and one line `- T<n> — contested: <why> (<file:line>)` under `What I could not establish` (the line stays); then run the check again. These edits are yours: at most a few lines per refuted claim.
6. **Show the human.** The path, the level-1 steps as written, the `What I could not establish` lines, the second reader's count (`Second reader: <n> of 3 refuted`) and the `stale:` line. End with one line in the request's language: "Ask for the page and I will render it as one HTML file you can send." / "Demandez la page et je la rends en un seul fichier HTML à envoyer." (§ *Render*). Delete the run folder.

## Reread

An explanation named by its path: run `explain.js check` on it and show its `stale:` line and its level-1 steps.

## Render

On the human's ask only: `node <base directory>/explain.js page .council/explanations/<slug>`, then `node <base directory>/../team-view/render.js .council/explanations/<slug>/<slug>.json`; it prints the page's path and size. The run's last message ends with at most one line: "This page is one file you can send; say so and I can also publish it as a claude.ai artifact." / "Cette page est un seul fichier à envoyer ; dites-le et je peux aussi la publier comme artefact claude.ai." Nothing is sent or published by the run.

## Source format

`.council/explanations/<slug>/explanation.md`; prose in the request's language, markers in English.

```markdown
# <the reader's question>
Read at <sha, 7-40 hex>, <YYYY-MM-DD>
Lang: <en | fr>

## business
<plain-words paragraphs: no `path:line`, no URL, no backticks, no T-id>
![<alt>](figure-1.svg)
1. <step text> [<mark>] (T1, T2)
2. The code waits 30 days; you told me 15 on 2026-12-10. [the human] [gap] (T2, T3)

## tech
- **T1** <claim>. — `src/orders/cancel.js:42`
- **T2** Reminders go out 30 days after the due date. — `src/invoices/reminder.js:18-24`
- **T3** The reminder should go after 15 days. — the human, 2026-12-10
- **T4** <claim>. — <https://tracker.example/ORD-12>; `src/orders/ship.js:7`
- **T5** <claim>. — <https://example.org/spec>, read 2026-12-11
- **T6** 1,204 orders were cancelled after shipping in 2026 (`SELECT …`). — data, 2026-12-12
- **T7** <claim>. — unverified
- **T8** An order is cancelled only before shipping. — `src/orders/cancel.js:30`; contested
![<alt>](figure-2.svg)

## What I could not establish
- T8 — contested: <what the second reader found> (`src/orders/refund.js:88`)
- <an open point>
```

- Header: line 1 `# ` the question; line 2 the stamp, regex `^Read at ([0-9a-f]{7,40}), (\d{4}-\d{2}-\d{2})$`; line 3 `Lang: en|fr`, optional, absent means `en`.
- Exactly three `## ` sections, in this order: `business`, `tech`, `What I could not establish`. No other `## `.
- `business`: paragraphs, at most one figure line (the overview), and steps. A step: `^(\d+)\. (.+?)((?: \[(?:the human|unverified|data|contested|gap)\])*) \((T\d+(?:, T\d+)*)\)$`. Steps run 1..N in order.
- `tech`: claims and figure lines (one swimlane per scenario). A claim: `^- \*\*(T\d+)\*\* (.+) — (.+)$`, split on the last ` — `; its tags are split on `; `. Tag forms, nothing else: a code cite in backticks (`:N`, `:N-M`, `:N,M`); a link `<https://…>`; `<https://…>, read YYYY-MM-DD`; `the human, YYYY-MM-DD`; `data, YYYY-MM-DD` (the query in the claim's text); `unverified`; `contested` (a mark added after the second reader; never a claim's only tag).
- A claim's marks follow from its tags: `the human` tag → `[the human]`; `data` → `[data]`; `unverified` → `[unverified]`; `contested` → `[contested]`. A step resting on a marked claim carries the mark.
- `What I could not establish`: list lines, at least one.
- A figure line: `^!\[(.+)\]\((figure-\d+\.svg)\)$`.

## Red Flags

- A business line holding a path.
- A claim without a tag.
- A refuted line deleted: it stays, marked `contested`.
- A data command run before the yes.
- An explanation sent, attached or published without the human's act.
