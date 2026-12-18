// The run's background processes: the guard's lock, the tree kill, and the kill through a guard whose lock is fresh.
// Node built-ins only. A kill happens only by writing <lock>.stop for a guard that touched its lock under 30 s ago.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

const FRESH_MS = 30 * 1000; // a guard touches its lock every 10 s; older means the guard is gone (a guessed value)
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Kills `pid` and what it started: taskkill /T /F on win32, else SIGTERM to the child's own process group.
// A process that traps SIGTERM, or a grandchild that left the group, survives. → true when nothing is left to kill
function killTree(pid) {
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { windowsHide: true, stdio: 'ignore' });
      return true;
    } catch (e) { return e.status === 128; } // 128: no such process
  }
  try { process.kill(-pid, 'SIGTERM'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
  return true;
}

// The lock's age in ms, null when there is no lock.
function lockAge(lock) {
  try { return Date.now() - fs.statSync(lock).mtimeMs; } catch (e) { return null; }
}

// What a starting guard wrote in its lock, polled up to `ms`. → { child } | { error } | { error: 'no lock after <s> s' }
function awaitStart(lock, ms) {
  for (let waited = 0; waited < ms; waited += 20) {
    try {
      const info = JSON.parse(fs.readFileSync(lock, 'utf8'));
      if (info.child !== undefined || info.error !== undefined) return info;
    } catch (e) { /* not written yet, or half written */ }
    sleep(20);
  }
  return { error: 'no lock after ' + ms / 1000 + ' s' };
}

// Asks each entry's guard (lock path resolved by `abs`) to kill its child. A fresh lock: <lock>.stop is written and the
// lock polled up to 5 s; an older one is stale and nothing is killed; no lock: the guard is already gone.
// → { killed: [label], stale: [label] }
function stopGuards(procs, abs) {
  const killed = [];
  const stale = [];
  const waiting = [];
  for (const p of procs) {
    const lock = abs(p.lock);
    const age = lockAge(lock);
    if (age === null) continue;
    if (age >= FRESH_MS) { stale.push(p.label); continue; }
    try { fs.writeFileSync(lock + '.stop', ''); waiting.push({ p, lock }); } catch (e) { stale.push(p.label); }
  }
  for (const { p, lock } of waiting) {
    for (let i = 0; i < 50 && lockAge(lock) !== null; i++) sleep(100);
    killed.push(p.label);
  }
  return { killed, stale };
}

module.exports = { FRESH_MS, killTree, lockAge, awaitStart, stopGuards };
