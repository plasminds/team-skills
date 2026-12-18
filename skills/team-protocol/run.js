#!/usr/bin/env node
// A plan run's transitions, from run.json v1 and an append-only run.log in the exec run folder
// (.council/runs/<brief base>-exec/ under --root). Node built-ins only; writes nothing outside the run folder.
//   node run.js init <brief> [--batches 1,2/3] [--unattended] [--root <dir>]   start a run: ready: <n> batches, run folder <path>
//   node run.js next [--run <folder>] [--root <dir>]   one idempotent line: what the session does now
//   node run.js done <n> --result <file>   the executor's result: each sha must be on run.branch
//   node run.js done verify <n> green|red | done final-review [--notes <file>] | done squash <sha>|none
//   node run.js done final-rerun green|red <sha> --commands "<cmds>"
//   node run.js status | stop [--after <id>] | stop --now | close | resume [--unattended] | cleanup | spawn [--label <name>] -- <argv…>
//   node run.js gate <footprint|recheck|other> <step> --ask "<q>" --options a,b | answer <id> <option>
//   node run.js park <step> unreachable|footprint "<text>" --undo "<line>" | blocked <step> "<reason>" | done push <sha>
//   node run.js close   the Status: line and ## Execution block the session appends, once the run is done
//   status only reads; stop records a stop at the batch boundary or at once; spawn starts a background process under a guard
// Every verb but init takes --run <folder> (the run folder, root-relative or absolute); it is needed only when
// <root>/.council/runs/ holds more than one run.
// Exit 0 go, 3 waiting on a gate, 1 blocked, stopped, busy or a finding, 2 usage or no run.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');
const state = require('./lib/state');
const procs = require('./lib/procs');
const { readBrief, parseBatches, modelFor } = require('./lib/plan');
const { pref } = require('./lib/profile');

const USAGE = 'usage: node run.js init <brief> [--batches 1,2/3] [--unattended] | next | done <n> --result <file>'
  + ' | done verify <n> green|red | done final-review [--notes <file>] | done squash <sha>|none'
  + ' | done final-rerun green|red <sha> --commands "<cmds>" | status | stop [--after <id>] | stop --now'
  + ' | gate <footprint|recheck|other> <step> --ask "<q>" --options a,b | answer <id> <option>'
  + ' | park <step> unreachable|footprint "<text>" --undo "<line>" | blocked <step> "<reason>" | done push <sha>'
  + ' | close | resume [--unattended] | cleanup | spawn [--label <name>] -- <argv…>  [--run <folder>] [--root <dir>]';
const PHASES = ['batches', 'final-review', 'squash', 'final-rerun', 'push', 'done'];
const VALUE_FLAGS = ['--batches', '--result', '--notes', '--commands', '--after', '--label', '--ask', '--options', '--undo'];
const VERBS = ['init', 'next', 'done', 'status', 'stop', 'resume', 'spawn', 'cleanup', 'gate', 'answer', 'park', 'blocked', 'close'];
const GUARD = path.join(__dirname, 'lib', 'guard.js');
const slash = p => p.split(path.sep).join('/');
// A path given to the CLI: relative to --root (as `next` prints them), an absolute one as is.
const at = (root, p) => path.resolve(root, p);
const RUN_JS = slash(__filename);

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }).trim();
function gitOk(root, args) {
  try { git(root, args); return true; } catch (e) { return false; }
}

// `p` relative to `root`, with `/`; symlinks resolved on both sides (macOS /var → /private/var).
function relTo(root, p) {
  const real = q => { try { return fs.realpathSync.native(q); } catch (e) { return path.resolve(q); } };
  return slash(path.relative(real(root), real(at(root, p))));
}

// The full sha of `sha` when it is a commit on `branch`, else null.
function onBranch(root, sha, branch) {
  if (!/^[0-9a-f]{4,40}$/.test(sha)) return null;
  let full;
  try { full = git(root, ['rev-parse', '--verify', '-q', sha + '^{commit}']); } catch (e) { return null; }
  return gitOk(root, ['merge-base', '--is-ancestor', full, branch]) ? full : null;
}

// The run a verb acts on: the folder `pick` names (--run), else the one `*-exec/` folder under .council/runs/ holding
// run.json. → { dir, rel }, { many: [rel] } when several runs and no pick, or null
function findRun(root, pick) {
  if (pick !== undefined) {
    const dir = at(root, pick);
    return fs.existsSync(path.join(dir, 'run.json')) ? { dir, rel: relTo(root, dir) } : null;
  }
  const runs = path.join(root, '.council', 'runs');
  let names = [];
  try { names = fs.readdirSync(runs).sort(); } catch (e) { return null; }
  const found = names.filter(n => n.endsWith('-exec') && fs.existsSync(path.join(runs, n, 'run.json')))
    .map(n => ({ dir: path.join(runs, n), rel: '.council/runs/' + n }));
  if (found.length > 1) return { many: found.map(f => f.rel) };
  return found[0] || null;
}

// Appends `<ISO time> <verb> <args> -> <line>`; a torn last line gets its newline first.
function log(dir, words, line) {
  const file = path.join(dir, 'run.log');
  let lead = '';
  try {
    const size = fs.statSync(file).size;
    if (size) {
      const fd = fs.openSync(file, 'r');
      const last = Buffer.alloc(1);
      fs.readSync(fd, last, 0, 1, size - 1);
      fs.closeSync(fd);
      if (last[0] !== 10) lead = '\n';
    }
  } catch (e) { /* no log yet */ }
  fs.appendFileSync(file, lead + [new Date().toISOString(), ...words].join(' ') + ' -> ' + line + '\n');
}

const gateLine = item => 'gate ' + item.kind + ' ' + item.id + ' wait: ' + item.ref;
const past = (run, phase) => PHASES.indexOf(run.phase) > PHASES.indexOf(phase);
const openItem = (run, kind, ref) => run.waiting.find(w => w.answer == null && (!kind || (w.kind === kind && w.ref === String(ref))));
const recorded = b => 'recorded batch ' + b.n + ': ' + b.steps.filter(s => b.shas[s]).map(s => s + ' ' + b.shas[s].slice(0, 7)).join(', ');
// A batch's steps still to dispatch: no sha yet, not parked unreachable, not skipped (needs-human or dropped).
const left = (run, b) => b.steps.filter(s => !b.shas[s] && !run.parked.some(p => p.kind === 'unreachable' && String(p.step) === s) && !run.skipped.some(k => String(k.step) === s));

// The target branch: origin/HEAD without `origin/`, else a local main, else a local master, else null.
function targetBranch(root) {
  try { return git(root, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']).replace(/^origin\//, ''); } catch (e) { /* no origin/HEAD */ }
  return ['main', 'master'].find(n => gitOk(root, ['show-ref', '--verify', '-q', 'refs/heads/' + n])) || null;
}

// The push gate: `go` for an attended run on a work branch with `Push: plan-approval`, else a wait (KS4: nothing is pushed here).
function pushGate(run, root) {
  const yes = run.waiting.find(w => w.kind === 'push' && w.ref === run.branch && w.answer === 'yes');
  const goLine = w => ({ line: 'gate push ' + w.id + ' go: git push origin ' + run.branch, code: 0 });
  if (yes) return goLine(yes);
  const target = root === undefined ? null : targetBranch(root);
  if (!run.unattended && target && run.branch !== target && pref(root, 'Push') === 'plan-approval') {
    const item = state.wait(run, { kind: 'push', ref: run.branch, answer: 'yes' });
    run.state = 'running';
    return goLine(item);
  }
  return { line: gateLine(state.wait(run, { kind: 'push', ref: run.branch })), code: 3 };
}

// An unattended batch's step marked `needs-human` (from run.json) that has no gate yet, before its dispatch.
const humanStep = (run, b) => (b.status === 'pending' && run.unattended
  ? b.steps.find(s => b.needs_human[s] && !b.shas[s] && !run.skipped.some(k => String(k.step) === s) && !run.waiting.some(w => w.kind === 'needs-human' && w.ref === s))
  : undefined);

// Starts a run from the brief. → { line, code } or { usage }
function init(root, brief, flags) {
  if (!brief) return { usage: USAGE };
  let text;
  try { text = fs.readFileSync(at(root, brief), 'utf8'); } catch (e) { return { usage: e.message }; }
  const plan = readBrief(text);
  const batches = flags.batches !== undefined ? parseBatches(flags.batches) : plan.batches;
  if (!batches) return { usage: USAGE };
  const name = path.basename(brief).replace(/\.md$/, '').replace(/\.exec$/, '') + '-exec';
  const rel = '.council/runs/' + name;
  const dir = path.join(root, '.council', 'runs', name);
  if (fs.existsSync(path.join(dir, 'run.json'))) return { line: 'exists: ' + rel + '/run.json; use resume', code: 1 };
  if (!gitOk(root, ['symbolic-ref', '-q', 'HEAD'])) return { usage: 'detached HEAD: check out the run\'s branch' };
  const run = {
    v: 1, brief: relTo(root, brief),
    branch: git(root, ['symbolic-ref', '-q', 'HEAD']).replace(/^refs\/heads\//, ''), base: git(root, ['rev-parse', 'HEAD']),
    unattended: !!flags.unattended, state: 'ready', heartbeat: null, phase: 'batches',
    batches: batches.map((steps, i) => ({ n: i + 1, steps, model: modelFor(steps, plan.steps), status: 'pending', reds: 0, shas: {}, adopted: [],
      needs_human: Object.fromEntries(plan.steps.filter(x => x.needsHuman && steps.includes(x.id)).map(x => [x.id, x.needsHuman])) })),
    stop_after: null, stop_boundary: false, stopped: null, waiting: [], parked: [], skipped: [], blocked: null, procs: [],
    notes: null, squash: null, final_rerun: null, dropped: false, pushed: null,
  };
  fs.mkdirSync(dir, { recursive: true });
  state.save(dir, run);
  return { line: 'ready: ' + batches.length + ' batches, run folder ' + rel, code: 0, dir };
}

// The one line the session acts on, from the facts, in the v1 order. Mutates run. → { line, code }
function next(run, rel, root) {
  if (run.blocked) return { line: 'blocked ' + run.blocked.step + ': ' + run.blocked.reason, code: 1 };
  if (run.stopped) {
    const s = run.stopped;
    const then = s.next == null ? 'final-review' : s.next;
    return { line: (s.after == null ? 'stopped before ' + then : 'stopped after ' + s.after) + '. Next: ' + then, code: 1 };
  }
  const open = openItem(run);
  if (open) return { line: gateLine(open), code: 3 };
  if (run.phase === 'batches') {
    const b = run.batches.find(x => x.status !== 'done');
    if (!b) run.phase = 'final-review';
    else if (b.status === 'verify') return { line: 'verify ' + b.n, code: 0 };
    else if (b.status === 'fixup') return { line: 'fixup ' + b.n + ' result=' + rel + '/result-' + b.n + '-fixup.md', code: 0 };
    else {
      const human = humanStep(run, b);
      if (human) return { line: gateLine(state.wait(run, { kind: 'needs-human', ref: human, what: b.needs_human[human] })), code: 3 };
      const ids = left(run, b).join(',');
      if (!ids) {
        b.status = 'verify';
        return { line: 'verify ' + b.n, code: 0 };
      }
      b.status = 'in-flight';
      run.state = 'running';
      return { line: 'dispatch ' + b.n + ' ' + ids + ' ' + b.model + ' brief=' + rel + '/brief-' + b.n + '.md result=' + rel + '/result-' + b.n + '.md', code: 0 };
    }
  }
  if (run.phase === 'final-rerun') return { line: 'final-rerun ' + run.squash, code: 0 };
  if (run.phase === 'push') return pushGate(run, root);
  if (run.phase === 'done') run.state = 'done';
  return { line: run.phase, code: 0 };
}

// The session's report. Mutates run; `keep: true` when nothing is to be recorded. → { line, code[, keep] } or { usage }
function done(root, run, args, flags, dir) {
  const [what, a, b] = args;
  if (what === 'push') {
    if (!a) return { usage: USAGE };
    if (run.phase === 'push') {
      if (!run.waiting.some(w => w.kind === 'push' && w.answer === 'yes')) return { line: 'push not approved: no yes recorded for the push gate', code: 1, keep: true };
      const full = onBranch(root, a, run.branch);
      if (!full) return { line: 'not on branch: ' + a, code: 1, keep: true };
      run.pushed = full;
      run.phase = 'done';
    } else if (!run.pushed) return { usage: USAGE };
    return { line: 'recorded push ' + run.pushed.slice(0, 7), code: 0 };
  }
  if (what === 'verify') {
    const batch = run.batches.find(x => String(x.n) === a);
    if (!batch || !['green', 'red'].includes(b) || ['pending', 'in-flight'].includes(batch.status)) return { usage: USAGE };
    const open = openItem(run, 'batch-red', batch.n);
    if (open) return { line: gateLine(open), code: 3 };
    if (batch.status === 'fixup' || (batch.status === 'done' && b !== 'green')) return { usage: USAGE };
    if (batch.status === 'verify' && b === 'green') {
      batch.status = 'done';
      if (run.batches.every(x => x.status === 'done')) run.phase = 'final-review';
      if (dir) sweepLogged(root, dir, run);
      stopAtBoundary(run, batch);
    } else if (batch.status === 'verify' && batch.reds === 0) {
      batch.reds = 1;
      batch.status = 'fixup';
    } else if (batch.status === 'verify') {
      batch.reds++;
      return { line: gateLine(state.wait(run, { kind: 'batch-red', ref: batch.n })), code: 3 };
    }
    return { line: 'recorded verify ' + batch.n + ' ' + (batch.status === 'done' ? 'green' : 'red'), code: 0 };
  }
  if (what === 'final-review') {
    if (run.phase === 'final-review') {
      run.notes = flags.notes ? relTo(root, flags.notes) : null;
      run.phase = 'squash';
    } else if (!past(run, 'final-review')) return { usage: USAGE };
    return { line: 'recorded final-review', code: 0 };
  }
  if (what === 'squash') {
    if (!a) return { usage: USAGE };
    if (run.phase === 'squash') {
      const full = a === 'none' ? 'none' : onBranch(root, a, run.branch);
      if (!full) return { line: 'not on branch: ' + a, code: 1, keep: true };
      run.squash = full;
      run.phase = full === 'none' ? 'push' : 'final-rerun';
    } else if (!past(run, 'squash')) return { usage: USAGE };
    return { line: 'recorded squash ' + (run.squash === 'none' ? 'none' : run.squash.slice(0, 7)), code: 0 };
  }
  if (what === 'final-rerun') {
    if (!['green', 'red'].includes(a) || !b || flags.commands === undefined) return { usage: USAGE };
    const open = openItem(run, 'rerun-red', run.final_rerun && run.final_rerun.sha);
    if (open) return { line: gateLine(open), code: 3 };
    if (run.phase === 'final-rerun') {
      const full = onBranch(root, b, run.branch);
      if (!full) return { line: 'not on branch: ' + b, code: 1, keep: true };
      run.final_rerun = { result: a, sha: full, commands: flags.commands };
      if (a === 'red') return { line: gateLine(state.wait(run, { kind: 'rerun-red', ref: full })), code: 3 };
      run.phase = 'push';
    } else if (!past(run, 'final-rerun')) return { usage: USAGE };
    return { line: 'recorded final-rerun ' + run.final_rerun.result + ' ' + run.final_rerun.sha.slice(0, 7), code: 0 };
  }
  const batch = run.batches.find(x => String(x.n) === what);
  if (!batch || a !== undefined || !flags.result || batch.status === 'pending') return { usage: USAGE };
  if (batch.status === 'in-flight' || batch.status === 'fixup') {
    let text;
    try { text = fs.readFileSync(at(root, flags.result), 'utf8'); } catch (e) { return { usage: e.message }; }
    const found = {};
    const stops = [];
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*(?:-\s*)?([A-Za-z0-9_.-]+):\s+([0-9a-f]{7,40})\b/.exec(line);
      if (m && batch.steps.includes(m[1])) found[m[1]] = m[2];
      const s = /^\s*(?:-\s*)?([A-Za-z0-9_.-]+):\s+(blocked|stopped)\s+—\s+(.+?)\s*$/.exec(line);
      if (s && batch.steps.includes(s[1])) stops.push({ step: s[1], word: s[2], reason: s[3] });
    }
    const full = {};
    for (const [id, sha] of Object.entries(found)) {
      full[id] = onBranch(root, sha, run.branch);
      if (!full[id]) return { line: 'not on branch: ' + sha, code: 1, keep: true };
    }
    // A fixup's commit is a sha no batch has recorded; shas keeps the first sha of each step.
    const known = new Set(run.batches.flatMap(x => [...Object.values(x.shas), ...x.adopted]));
    const fresh = Object.values(full).some(sha => !known.has(sha));
    for (const [id, sha] of Object.entries(full)) if (!batch.shas[id]) batch.shas[id] = sha;
    // `unreachable:` parks the step (A12), `denied:` blocks the run (E9), anything else is a question.
    let raised = null;
    for (const x of stops) {
      if (x.word === 'blocked' && x.reason.startsWith('unreachable:')) {
        const detail = x.reason.slice('unreachable:'.length).trim();
        const guard = detail.includes(', ') ? detail.slice(detail.lastIndexOf(', ') + 2) : detail;
        if (!run.parked.some(p => p.kind === 'unreachable' && String(p.step) === x.step)) {
          run.parked.push({ step: x.step, kind: 'unreachable', text: detail, undo: 'write the branch at ' + guard + ' and its test, as a fixup! of step ' + x.step });
        }
      } else if (x.word === 'blocked' && x.reason.startsWith('denied:')) {
        run.blocked = { step: x.step, reason: x.reason };
        run.state = 'blocked';
      } else if (!openItem(run, 'blocked', x.step)) {
        raised = state.wait(run, { kind: 'blocked', ref: x.step, reason: x.word + ' — ' + x.reason });
      }
    }
    if (batch.status === 'fixup' ? fresh : !left(run, batch).length) batch.status = 'verify';
    if (run.blocked && stops.some(x => x.reason.startsWith('denied:'))) return { line: 'blocked ' + run.blocked.step + ': ' + run.blocked.reason, code: 1 };
    if (raised) return { line: gateLine(raised), code: 3 };
  }
  return { line: recorded(batch), code: 0 };
}

// ---- life cycle: stop, resume, spawn, cleanup, status ----

const LEASE_MS = state.LEASE_MS;
const sinceBeat = run => (run.heartbeat ? Date.now() - Date.parse(run.heartbeat) : 0);
const ageOf = ms => { const m = Math.floor(ms / 60000); return m < 90 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
const q = s => '"' + s + '"';
// A command line the session can run as printed: paths double-quoted, `/` separators.
const command = (root, rel, words) => 'node ' + q(RUN_JS) + ' ' + words + ' --root ' + q(slash(path.resolve(root))) + ' --run ' + q(rel);
const stalledLine = (root, rel, run) => 'stalled — no call for ' + ageOf(sinceBeat(run)) + ' — if the session is gone: '
  + command(root, rel, 'stop --now') + ', then resume; a step still running → wait';
// The first step the run still has to do, or null.
const nextStep = run => { const b = run.batches.find(x => x.status !== 'done'); return b ? (left(run, b)[0] || b.steps[0]) : null; };
const lastOf = list => (list.length ? list[list.length - 1] : null);

// Kills every `procs` entry through its guard and empties `procs`. → { killed, stale, had, line }
function sweep(root, run) {
  const { killed, stale } = procs.stopGuards(run.procs, p => at(root, p));
  const had = run.procs.length;
  run.procs = [];
  return { killed, stale, had, line: 'cleanup: killed ' + killed.join(', ') + '; stale ' + stale.join(', ') };
}
// sweep, with its own run.log line when there was something to kill.
function sweepLogged(root, dir, run) {
  const c = sweep(root, run);
  if (c.had) log(dir, ['cleanup'], c.line);
  return c;
}

// Records the in-flight batch's steps that have a Plan-step commit on run.branch; all committed → verify.
// → the commits no batch has recorded (empty after the autosquash: the recorded shas are no longer on the branch)
function adoptCommits(root, run, b) {
  if (run.phase !== 'batches') return [];
  const commits = state.commitsByStep(root, run);
  if (b && b.status === 'in-flight') {
    for (const c of commits) if (c.step && b.steps.includes(c.step) && !b.shas[c.step]) b.shas[c.step] = c.sha;
    if (!left(run, b).length) b.status = 'verify';
  }
  return commits;
}

// At a green verify: the stop the human asked for, the batch's last id as `after`.
function stopAtBoundary(run, b) {
  if (!run.stop_boundary && !(run.stop_after && b.steps.includes(run.stop_after))) return;
  run.stopped = { at: new Date().toISOString(), after: lastOf(b.steps), cut: [], next: nextStep(run) };
  run.state = 'stopped';
}

function stop(root, dir, run, flags) {
  if (flags.now) {
    sweepLogged(root, dir, run);
    const b = run.batches.find(x => x.status === 'in-flight');
    adoptCommits(root, run, b);
    const cut = b ? b.steps.filter(s => !b.shas[s]) : [];
    const have = b ? b.steps.filter(s => b.shas[s]) : (lastOf(run.batches.filter(x => x.status === 'done')) || { steps: [] }).steps;
    run.stopped = { at: new Date().toISOString(), after: lastOf(have), cut, next: cut[0] || nextStep(run) };
    run.state = 'stopped';
    return { line: 'stopped now: cut ' + (cut.join(',') || 'nothing'), code: 0 };
  }
  if ('after' in flags) {
    if (!flags.after || !run.batches.some(b => b.steps.includes(flags.after))) return { usage: 'unknown step: ' + (flags.after || '') };
    run.stop_after = flags.after;
    return { line: 'stop recorded: after ' + flags.after, code: 0 };
  }
  run.stop_boundary = true;
  return { line: 'stop recorded: at the batch boundary', code: 0 };
}

function resume(root, dir, rel, run, flags) {
  if (run.state === 'done') return { line: 'run is done: nothing to resume', code: 1, keep: true };
  if (run.state === 'running') {
    if (sinceBeat(run) > LEASE_MS) return { line: stalledLine(root, rel, run), code: 1, keep: true };
    return { line: 'lease held: last call ' + ageOf(sinceBeat(run)) + ' ago; wait, or run ' + command(root, rel, 'stop --now') + ' first', code: 1, keep: true };
  }
  const c = sweepLogged(root, dir, run);
  const b = run.batches.find(x => x.status === 'in-flight');
  const ahead = adoptCommits(root, run, b).filter(x => !x.step).map(x => x.sha);
  run.unattended = !!flags.unattended;
  run.stopped = null;
  run.stop_after = null;
  run.stop_boundary = false;
  run.state = 'running';
  if (ahead.length) {
    const open = run.waiting.some(w => w.answer == null && w.kind === 'git-ahead' && w.shas.join() === ahead.join());
    const target = b || run.batches.find(x => x.status !== 'done') || lastOf(run.batches);
    if (!open) state.wait(run, { kind: 'git-ahead', ref: target.n, shas: ahead });
  }
  run.state = run.blocked ? 'blocked' : openItem(run) ? 'waiting-on-you' : 'running';
  return { line: 'resumed: killed ' + c.killed.length + ' guarded processes; git ' + (ahead.length ? 'ahead by ' + ahead.length : 'matches'), code: 0 };
}

// Starts argv under a guard, in the run's root. → { line, code[, keep] } or { usage }
function spawnProc(root, dir, run, label, argv) {
  label = label || 'proc';
  if (!argv.length || !/^[A-Za-z0-9_.-]+$/.test(label)) return { usage: USAGE };
  fs.mkdirSync(path.join(dir, 'procs'), { recursive: true });
  let k = 1;
  while (fs.existsSync(path.join(dir, 'procs', label + '-' + k + '.lock'))) k++;
  const lock = path.join(dir, 'procs', label + '-' + k + '.lock');
  const guard = spawn(process.execPath, [GUARD, lock, '--', ...argv], { cwd: root, detached: true, stdio: 'ignore', windowsHide: true });
  guard.on('error', () => {});
  guard.unref();
  const info = procs.awaitStart(lock, 3000);
  if (info.error !== undefined) {
    try { fs.unlinkSync(lock); } catch (e) { /* none written */ }
    return { line: 'spawn failed: ' + info.error, code: 1, keep: true };
  }
  const b = run.batches.find(x => x.status === 'in-flight');
  run.procs.push({ pid: info.guard, label, batch: b ? b.n : null, lock: relTo(root, lock), started: new Date().toISOString() });
  return { line: 'spawned ' + label + ' ' + info.guard, code: 0 };
}

// ---- gates and records: gate, answer, park, blocked ----

function gate(run, args, flags) {
  const [kind, step] = args;
  if (!['footprint', 'recheck', 'other'].includes(kind) || !step || !flags.ask) return { usage: USAGE };
  const options = flags.options ? flags.options.split(',').map(x => x.trim()).filter(Boolean) : [];
  return { line: gateLine(state.wait(run, { kind, ref: step, question: flags.ask, options })), code: 3 };
}

function park(run, args, flags) {
  const [step, kind, text] = args;
  if (!step || !['unreachable', 'footprint'].includes(kind) || !text || !flags.undo) return { usage: USAGE };
  run.parked.push({ step, kind, text, undo: flags.undo });
  return { line: 'parked ' + step + ' ' + kind, code: 0 };
}

function blockedVerb(run, args) {
  const [step, reason] = args;
  if (!step || !reason) return { usage: USAGE };
  run.blocked = { step, reason };
  run.state = 'blocked';
  return { line: 'blocked ' + step + ': ' + reason, code: 1 };
}

// Records the human's answer and its effect on the run. → { line, code[, keep] } or { usage }
function answer(run, args) {
  const [id, option] = args;
  const item = run.waiting.find(w => w.id === id);
  if (!item || !option) return { usage: USAGE };
  if (item.answer != null) return { line: 'already answered: ' + id + ' ' + item.answer, code: 1, keep: true };
  if (item.options.length && !item.options.includes(option)) return { usage: id + ' takes: ' + item.options.join(', ') };
  item.answer = option;
  const key = item.kind + ' ' + option;
  const stopRun = () => {
    const lastDone = lastOf(run.batches.filter(x => x.status === 'done'));
    run.stopped = { at: new Date().toISOString(), after: lastDone ? lastOf(lastDone.steps) : null, cut: [], next: nextStep(run) };
  };
  if (key === 'push no' || key === 'rerun-red drop') {
    run.phase = 'done';
    if (option === 'drop') run.dropped = true;
  } else if (key === 'needs-human skip') {
    if (!run.skipped.some(k => String(k.step) === item.ref)) run.skipped.push({ step: item.ref, why: 'needs-human' });
  } else if (key === 'batch-red retry') {
    const b = run.batches.find(x => String(x.n) === item.ref);
    if (b) b.status = 'fixup';
  } else if (key === 'batch-red stop' || key === 'git-ahead stop') stopRun();
  else if (key === 'rerun-red retry') run.phase = 'squash';
  else if (key === 'rerun-red keep') run.phase = 'push';
  else if (key === 'git-ahead adopt') {
    const b = run.batches.find(x => x.status === 'in-flight') || run.batches.find(x => x.status !== 'done') || lastOf(run.batches);
    for (const sha of item.shas) if (!b.adopted.includes(sha)) b.adopted.push(sha);
  } else if (key === 'blocked drop') {
    if (!run.skipped.some(k => String(k.step) === item.ref)) run.skipped.push({ step: item.ref, why: 'dropped' });
  }
  run.state = run.stopped ? 'stopped' : run.blocked ? 'blocked' : run.waiting.some(w => w.answer == null) ? 'waiting-on-you' : 'running';
  return { line: 'answered ' + id + ' ' + option, code: 0 };
}

const replies = o => (o.length < 2 ? o.join('') : o.slice(0, -1).join(', ') + ' or ' + o[o.length - 1]);
const hhmm = iso => { const d = new Date(iso); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

// The status text: reads, never writes. → string
function status(root, dir, rel, run) {
  const m = run.batches.length;
  const cur = run.batches.find(b => b.status !== 'done') || lastOf(run.batches);
  const parked = ' — parked ' + run.parked.length;
  const open = run.waiting.filter(w => w.answer == null);
  const beat = run.heartbeat ? ageOf(sinceBeat(run)) : '?';
  let head;
  if (run.state === 'ready') head = 'ready — ' + m + ' batches, nothing dispatched' + parked;
  else if (run.state === 'running') head = sinceBeat(run) > LEASE_MS ? stalledLine(root, rel, run) : 'running — batch ' + cur.n + ' of ' + m + ' — last call ' + beat + ' ago' + parked;
  else if (run.state === 'waiting-on-you') head = 'waiting on you — batch ' + cur.n + ' of ' + m + ' — ' + open.length + ' question(s)' + parked;
  else if (run.state === 'blocked' && run.blocked) head = 'blocked at ' + run.blocked.step + ': ' + run.blocked.reason + parked;
  else if (run.state === 'stopped' && run.stopped) {
    const s = run.stopped;
    const then = s.next == null ? 'final-review' : s.next;
    head = 'stopped ' + (s.after == null ? 'before ' + then : 'after ' + s.after) + ' (' + hhmm(s.at) + '). Next: ' + then;
  } else if (run.state === 'done') head = 'done — run closed, nothing to do' + parked;
  else head = run.state;
  const lines = [head];
  for (const b of run.batches) {
    const shas = b.steps.filter(s => b.shas[s]).map(s => s + ' ' + b.shas[s].slice(0, 7));
    lines.push('batch ' + b.n + ' — steps ' + b.steps.join(', ') + ' — ' + b.status + (shas.length ? ' — ' + shas.join(', ') : ''));
  }
  if (run.heartbeat && !['running', 'done', 'ready'].includes(run.state)) lines.push('last call ' + beat + ' ago');
  for (const w of open) lines.push('waiting ' + w.id + ' ' + w.kind + ' — ' + w.question + (w.options.length ? ' — reply: ' + replies(w.options) : ''));
  for (const p of run.parked) lines.push('parked ' + p.step + ' ' + p.kind + ' — ' + p.text + ' — undo: ' + p.undo);
  if (run.stopped && run.stopped.cut.length) lines.push('cut: ' + run.stopped.cut.join(', '));
  let notify = null;
  try { notify = fs.readFileSync(path.join(dir, 'run.log'), 'utf8').split(/\r?\n/).filter(l => l.includes('notify failed')).pop(); } catch (e) { /* no log */ }
  if (notify) lines.push(notify);
  return lines.join('\n');
}

// ---- close: the record block the session appends ----

const dropReason = (run, step) => {
  const w = run.waiting.find(x => x.kind === 'blocked' && x.ref === String(step) && x.answer === 'drop');
  const m = w && /^Step \S+ (?:blocked|stopped) — (.*)\. retry \(/.exec(w.question);
  return m ? m[1] : w ? w.question : 'unknown';
};

// The block for the session to append to the plan; reads only, writes nothing. A run not done prints next's line.
function close(root, run, rel) {
  if (run.phase !== 'done') return { line: next(run, rel, root).line, code: 1, keep: true };
  const steps = run.batches.flatMap(b => b.steps);
  const fin = run.final_rerun;
  const sq = run.squash && run.squash !== 'none' ? run.squash : null;
  const commits = sq ? ['- ' + sq.slice(0, 7) + ' ' + steps.join(', ')]
    : [...run.batches.flatMap(b => b.steps.filter(s => b.shas[s]).map(s => '- ' + b.shas[s].slice(0, 7) + ' ' + s)),
      ...run.batches.flatMap(b => b.adopted.map(a => '- ' + a.slice(0, 7) + ' adopted'))];
  const reverted = [
    ...run.parked.filter(p => p.kind === 'unreachable').map(p => '- ' + p.step + ': parked unreachable — ' + p.text + ' — undo: ' + p.undo),
    ...run.skipped.map(k => '- ' + k.step + ': ' + (k.why === 'dropped' ? 'dropped (blocked: ' + dropReason(run, k.step) + ')' : 'skipped (needs-human)')),
    ...(run.dropped ? ['- dropped — final rerun red, branch left unmerged'] : []),
  ];
  let notes = [];
  try { notes = fs.readFileSync(at(root, run.notes), 'utf8').split(/\r?\n/).filter(l => l.trim()).map(l => '- ' + l.replace(/^\s*-\s+/, '')); } catch (e) { /* no notes file */ }
  notes.push(...run.parked.filter(p => p.kind === 'footprint').map(p => '- ' + p.step + ': footprint — ' + p.text + ' — undo: ' + p.undo));
  if (fin) notes.push('Final rerun: ' + fin.commands + ' ' + fin.result + ' ' + fin.sha.slice(0, 7));
  const lines = [run.dropped ? 'Status: stopped — final rerun red' : 'Status: executed', '## Execution', '### Commits', ...commits,
    '### Reverted or blocked', ...reverted, '### Notes', ...notes];
  return { line: lines.join('\n'), code: 0, keep: true };
}

function main() {
  const [verb, ...all] = process.argv.slice(2);
  let root = process.cwd();
  const args = [];
  const words = [verb];
  const flags = {};
  let pick;
  // spawn: everything after `--` is the child's argv, flags included.
  const cut = verb === 'spawn' ? all.indexOf('--') : -1;
  const argv = cut < 0 ? [] : all.slice(cut + 1);
  const rest = cut < 0 ? all : all.slice(0, cut);
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--root') { root = rest[++i]; continue; }
    if (rest[i] === '--run') { pick = rest[++i] || ''; continue; }
    words.push(rest[i]);
    if (VALUE_FLAGS.includes(rest[i])) { flags[rest[i].slice(2)] = rest[++i]; words.push(JSON.stringify(rest[i] === undefined ? '' : rest[i])); }
    else if (rest[i] === '--unattended') flags.unattended = true;
    else if (rest[i] === '--now') flags.now = true;
    else args.push(rest[i]);
  }
  if (cut >= 0) words.push('--', ...argv.map(a => JSON.stringify(a)));
  if (!root || !VERBS.includes(verb) || (pick !== undefined && (verb === 'init' || !pick))) { console.error(USAGE); process.exitCode = 2; return; }
  let found = null;
  let r;
  try {
    if (verb === 'init') {
      r = init(root, args[0], flags);
      if (r.dir) log(r.dir, words, r.line);
    } else {
      found = findRun(root, pick);
      if (!found && verb === 'status') { console.log('no run here: node ' + q(RUN_JS) + ' init <brief>'); return; }
      if (!found) { console.error('no run here: node "' + RUN_JS + '" init <brief>'); process.exitCode = 2; return; }
      if (found.many) {
        console.error(found.many.length + ' runs here; name one:\n' + found.many.map(rel => '--run "' + rel + '"').join('\n'));
        found = null;
        process.exitCode = 2;
        return;
      }
      const { dir, rel } = found;
      const run = state.load(dir, { lock: verb !== 'status' });
      if (verb === 'next') r = next(run, rel, root);
      else if (verb === 'done') r = done(root, run, args, flags, dir);
      else if (verb === 'status') r = { line: status(root, dir, rel, run), code: 0, keep: true };
      else if (verb === 'stop') r = stop(root, dir, run, flags);
      else if (verb === 'resume') r = resume(root, dir, rel, run, flags);
      else if (verb === 'spawn') r = spawnProc(root, dir, run, flags.label, argv);
      else if (verb === 'gate') r = gate(run, args, flags);
      else if (verb === 'answer') r = answer(run, args);
      else if (verb === 'park') r = park(run, args, flags);
      else if (verb === 'blocked') r = blockedVerb(run, args);
      else if (verb === 'close') r = close(root, run, rel);
      else r = { line: sweep(root, run).line, code: 0 };
      if (!r.usage && !r.keep) {
        state.save(dir, run);
        log(dir, words, r.line);
      }
    }
  } catch (e) {
    if (e.code !== 'RUNBUSY') throw e;
    console.error(e.message);
    process.exitCode = 1;
    return;
  } finally {
    if (found) state.release(found.dir);
  }
  if (r.usage) { console.error(r.usage); process.exitCode = 2; return; }
  console.log(r.line);
  process.exitCode = r.code;
  if (!found || r.keep) return undefined;
  return state.notify(found.dir).then(ran => ran.forEach(n => {
    log(found.dir, ['notify'], 'notify ran');
    if (n.failed) log(found.dir, ['notify'], 'notify failed: ' + n.cmd);
  }));
}

module.exports = { USAGE, PHASES, init, next, done, findRun };

if (require.main === module) main();
