# Web search

A public fact the project does not hold (a library's behaviour at a version, an API's limits, a standard, a regulation) is a seat's to look up, not a question for the human, once the human said yes.

- **Consent, once per project.** The profile's *Run preferences* line `Web search (sends search terms, never code or project data): yes | no` (`team-scan`). Missing: before the first dispatch, ask with AskUserQuestion: *"Let the agents search the web for public facts (a library's behaviour, an API's limits, a standard)? Only search terms leave the machine, never your code, data or project names."*, options `Yes, search when a fact needs it` / `No, stay offline`, and record the answer as that line (`the user, <date>`). To change it later, edit that line. No line and no one to ask (headless launch, auto-accept, a loop): offline, said in one line, nothing recorded.
- **With `yes`**, every agent that reads gets this line in its *How to work* block (not the Outsider, which reads nothing):
  `- A public fact the project does not answer (a library's behaviour at the pinned version, an API's limits, a standard, a regulation) is yours too: WebSearch, then WebFetch on the source, at most 3 searches; the vendor's docs, changelog or spec first. Cite it as <URL>, read <date>, in place of file:line. A query names only public things (the library, the API, the standard), never the project, its people, its code or its data.`
  A judge's block also gets: `- A web fact that decides a count: fetch its URL again before you count it.`
- **Offline** (`no`, or no line), the line is: `- A public fact the project does not answer: mark it unverified — web, with your questions for the human.`
- **On the gate.** A question answered from the web goes on *Settled without you* (`team-protocol` § *Settled without the human*) with its URL, so the human can reopen it.
- **Red flag.** A query that names the project, a client, a person, a table, a path or a value from the data. The search terms are the only thing that leaves the machine; keep them to what is already public.
