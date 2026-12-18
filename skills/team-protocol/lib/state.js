// run.json v1: load, save under run.json.lock, waiting items, and the commits on run.branch by Plan-step trailer.
// Node built-ins only. Unknown keys are kept on rewrite: a run is the parsed object itself.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');

const LEASE_MS = 30 * 60 * 1000; // a lock older than the lease is taken over
const TRIES = 20; // retries, PAUSE_MS apart (guessed, unmeasured until spike (b))
const PAUSE_MS = 100;

const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// fn(), retried while it throws one of `codes`.
function retry(fn, codes) {
  for (let i = 0; ; i++) {
    try { return fn(); } catch (e) {
      if (i >= TRIES || !codes.includes(e.code)) throw e;
      sleep(PAUSE_MS);
    }
  }
}

// The run folders whose run.json.lock this process holds.
const held = new Set();

// Takes <dir>/run.json.lock, the holder's pid in it. A fresh lock held elsewhere is retried, then throws
// `busy: run.json is locked by <pid>` (code RUNBUSY); a lock older than the lease is taken over.
function lock(dir) {
  if (held.has(dir)) return;
  const file = path.join(dir, 'run.json.lock');
  for (let i = 0; ; i++) {
    try {
      const fd = fs.openSync(file, 'wx');
      fs.writeSync(fd, String(process.pid));
      fs.closeSync(fd);
      held.add(dir);
      return;
    } catch (e) {
      if (!['EEXIST', 'EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      let age = 0;
      let pid = '?';
      try {
        age = Date.now() - fs.statSync(file).mtimeMs;
        pid = fs.readFileSync(file, 'utf8').trim() || '?';
      } catch (gone) { if (gone.code === 'ENOENT') continue; }
      if (age > LEASE_MS) {
        try { fs.unlinkSync(file); } catch (gone) { /* another taker was first */ }
        continue;
      }
      if (i >= TRIES) {
        const err = new Error('busy: run.json is locked by ' + pid);
        err.code = 'RUNBUSY';
        throw err;
      }
      sleep(PAUSE_MS);
    }
  }
}

function release(dir) {
  if (!held.has(dir)) return;
  held.delete(dir);
  try { retry(() => fs.unlinkSync(path.join(dir, 'run.json.lock')), ['EPERM', 'EBUSY', 'EACCES']); } catch (e) { /* already gone */ }
}

// The run in <dir>. With { lock: true } the lock is taken first and held until save or release: a read-modify-write.
function load(dir, opts) {
  if (opts && opts.lock) lock(dir);
  const run = retry(() => JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')), ['ENOENT', 'EPERM', 'EBUSY']);
  // v1 batches: { n, steps, model, status, reds, shas: {step: sha}, adopted: [sha], needs_human: {step: what} }; a run without `adopted` reads as [], without `needs_human` as {}.
  // parked[]: { step, kind: 'unreachable'|'footprint', text, undo }; skipped[]: { step, why: 'needs-human'|'dropped' }.
  for (const b of run.batches || []) if (!Array.isArray(b.adopted)) b.adopted = [];
  for (const b of run.batches || []) if (!b.needs_human || typeof b.needs_human !== 'object') b.needs_human = {};
  return run;
}

// Writes `run` over <dir>/run.json atomically (tmp file, fsync, rename), heartbeat set, then releases the lock.
function save(dir, run) {
  lock(dir);
  try {
    for (const name of fs.readdirSync(dir)) {
      if (/^run\.json\..+\.tmp$/.test(name)) try { fs.unlinkSync(path.join(dir, name)); } catch (e) { /* gone */ }
    }
    run.heartbeat = new Date().toISOString();
    const tmp = path.join(dir, 'run.json.' + process.pid + '.tmp');
    const fd = fs.openSync(tmp, 'w');
    try {
      fs.writeSync(fd, JSON.stringify(run, null, 2) + '\n');
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    retry(() => fs.renameSync(tmp, path.join(dir, 'run.json')), ['EPERM', 'EBUSY', 'EACCES']);
  } finally { release(dir); }
}

// Waiting kinds, a closed set: the question the session asks and the options as tokens. `x` carries what the
// question names beyond `ref`: `what` (needs-human), `reason` (blocked), `shas` (git-ahead: full shas, kept on the item).
const KINDS = {
  'push': { ask: r => 'Push ' + r + ' to origin? yes (push it) | no (leave it unpushed)', options: ['yes', 'no'] },
  'needs-human': { ask: (r, x) => 'Step ' + r + ' needs you: ' + x.what + '. go (dispatch it anyway) | skip (list it as not done)', options: ['go', 'skip'] },
  'batch-red': { ask: r => 'Batch ' + r + ' is still red after its fix. retry (another fix round) | stop (stop the run)', options: ['retry', 'stop'] },
  'rerun-red': { ask: () => 'Final rerun is red. retry (squash again) | keep (push as is) | drop (leave the branch unmerged)', options: ['retry', 'keep', 'drop'] },
  'blocked': { ask: (r, x) => 'Step ' + r + ' ' + x.reason + '. retry (dispatch it again) | drop (leave it out)', options: ['retry', 'drop'] },
  'git-ahead': {
    ask: (r, x) => x.shas.length + ' commits the run did not record: ' + x.shas.map(s => s.slice(0, 7)).join(', ')
      + '. adopt (record them on the in-flight batch) | stop (stop the run)',
    options: ['adopt', 'stop'],
  },
};
const SESSION_KINDS = ['footprint', 'recheck', 'other']; // question and options come from the session

// Notifications raised by wait() in this process, run by notify() once the verb has saved.
const queue = [];

// Appends a waiting item with a fresh id; the run waits on the human. An item given `answer` is recorded answered (the
// plan-approval yes of a push gate): the run does not wait and nothing is notified. With TEAM_NOTIFY set, a new
// unanswered item queues one notification. → the item
function wait(run, item) {
  const fixed = KINDS[item.kind];
  if (!fixed && !SESSION_KINDS.includes(item.kind)) throw new Error('unknown waiting kind: ' + item.kind);
  const n = run.waiting.reduce((max, w) => Math.max(max, Number(String(w.id).slice(1)) || 0), 0) + 1;
  const ref = String(item.ref);
  const added = {
    id: 'g' + n, kind: item.kind, ref,
    question: fixed ? fixed.ask(ref, item) : item.question,
    options: fixed ? fixed.options.slice() : item.options || [],
    ...(item.kind === 'git-ahead' ? { shas: item.shas.slice() } : {}),
    asked_at: new Date().toISOString(), notified_at: null, answer: item.answer === undefined ? null : item.answer,
  };
  run.waiting.push(added);
  if (added.answer !== null) return added;
  run.state = 'waiting-on-you';
  if (process.env.TEAM_NOTIFY && !added.notified_at) {
    added.notified_at = added.asked_at;
    queue.push({ cmd: process.env.TEAM_NOTIFY, state: run.state, id: added.id });
  }
  return added;
}

// Runs the queued TEAM_NOTIFY commands, `<cmd> "<run folder>" "<state>" "<item id>"`, each once. Waits up to 10 s for a
// child, then lets it go. → Promise of [{ cmd, failed }]
function notify(dir) {
  const folder = dir.split(path.sep).join('/');
  return Promise.all(queue.splice(0).map(n => new Promise(resolve => {
    const done = failed => { clearTimeout(timer); resolve({ cmd: n.cmd, failed }); };
    const child = spawn(n.cmd + ' "' + folder + '" "' + n.state + '" "' + n.id + '"', { shell: true, windowsHide: true, stdio: 'ignore' });
    const timer = setTimeout(() => { child.unref(); done(false); }, 10000);
    child.on('error', () => done(true));
    child.on('exit', code => done(code !== 0));
  })));
}

// The commits base..run.branch (first parent only) whose sha is neither recorded in a batch's `shas` nor `adopted`,
// oldest first, each with its Plan-step trailer or null. Callers run it only while phase is `batches`: the autosquash
// rewrites the recorded shas. → [{ sha, step }]
function commitsByStep(root, run) {
  const known = new Set();
  for (const b of run.batches) {
    for (const s of b.steps) if (b.shas[s]) known.add(b.shas[s]);
    for (const sha of b.adopted || []) known.add(sha);
  }
  // `--` ends the revisions: a branch named like a folder of the root is not read as a path.
  const out = execFileSync('git', ['log', '--first-parent', '--reverse', '--format=%H%x00%B%x1e', run.base + '..' + run.branch, '--'],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  return out.split('\x1e').map(c => c.trim()).filter(Boolean).map(c => {
    const [sha, body] = c.split('\0');
    const trailers = [...body.matchAll(/^Plan-step:[ \t]*(\S+)[ \t]*\r?$/gm)];
    return { sha, step: trailers.length ? trailers[trailers.length - 1][1] : null };
  }).filter(c => !known.has(c.sha));
}

module.exports = { LEASE_MS, KINDS, load, save, release, wait, notify, commitsByStep };
