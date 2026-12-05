the next phase starts itself, outside the sandbox, detached. On Linux:

```bash
setsid -f claude -p --name "<topic>" --append-system-prompt "Launched team-* session, launcher <L>: no AskUserQuestion. Serve a gate's page, write other questions; end your turn at either. Then, and at the end, SendMessage <L> a line: what waits, where." "<the prompt>" > /dev/null 2>&1
```

`<L>`: your launcher, else your ListAgents name. Without `setsid` (macOS): `nohup` in its place, `& disown` at the end. Denied or failed: say so, never retry; else that it runs alone. The handoff block ends the message.
