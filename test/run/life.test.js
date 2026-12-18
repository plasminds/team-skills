const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { RUN, RUN_DIR, tmp, git, write, plan, repo, cli, started, step, result, readRun } = require('./helpers');

const CHILD = [process.execPath, '-e', 'setInterval(()=>{},1000)'];
const slash = p => p.split(path.sep).join('/');
const RUN_SLASH = slash(RUN);
const BIG = '- Batches: [d1], [d2], [d3], [d19, d20, d21, d22], [d23], [d24]';
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Every pid a test started, ended when the file ends.
const pids = new Set();
function hardKill(pid) {
  if (process.platform === 'win32') {
    try { execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { windowsHide: true, stdio: 'ignore' }); } catch (e) { /* gone */ }
    return;
  }
  for (const target of [-pid, pid]) try { process.kill(target, 'SIGKILL'); } catch (e) { /* gone */ }
}
after(() => pids.forEach(hardKill));
const childOf = (dir, p) => JSON.parse(fs.readFileSync(path.resolve(dir, p.lock), 'utf8')).child;
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
function gone(pid) {
  for (let i = 0; i < 50; i++) { if (!alive(pid)) return true; sleep(100); }
  return false;
}

// `spawn --label <label> -- <argv>` (--root before the `--`: everything after it is the child's).
function guarded(dir, label, argv) {
  const r = spawnSync(process.execPath, [RUN, 'spawn', '--root', dir, '--label', label, '--', ...(argv || CHILD)], { cwd: dir, encoding: 'utf8' });
  for (const p of readRun(dir).procs) {
    pids.add(p.pid);
    try {
      const l = JSON.parse(fs.readFileSync(path.resolve(dir, p.lock), 'utf8'));
      pids.add(l.guard);
      pids.add(l.child);
    } catch (e) { /* no lock */ }
  }
  return { code: r.status, out: r.stdout.trim(), err: r.stderr.trim() };
}

// Dispatches the next batch, commits each dispatched step, records the result. → the batch's ids
function commitBatch(dir, n) {
  const d = cli(dir, ['next']);
  assert.match(d.out, new RegExp('^dispatch ' + n + ' '));
  const ids = d.out.split(' ')[2].split(',');
  const lines = ids.map(id => id + ': ' + step(dir, id));
  assert.equal(cli(dir, ['done', String(n), '--result', result(dir, 'result-' + n + '.md', lines)]).code, 0);
  return ids;
}
const green = (dir, n) => cli(dir, ['done', 'verify', String(n), 'green']);
const runBatch = (dir, n) => { commitBatch(dir, n); return green(dir, n); };
const rewrite = (dir, fn) => {
  const file = path.join(dir, RUN_DIR, 'run.json');
  const run = JSON.parse(fs.readFileSync(file, 'utf8'));
  fn(run);
  fs.writeFileSync(file, JSON.stringify(run, null, 2) + '\n');
};
const runJson = dir => fs.readFileSync(path.join(dir, RUN_DIR, 'run.json'), 'utf8');
// A run stopped at the boundary of batch 1 of the default two-batch plan.
function stoppedAfterOne() {
  const dir = started();
  cli(dir, ['next']);
  cli(dir, ['stop']);
  const ids = commitBatch(dir, 1);
  assert.deepEqual(ids, ['1']);
  green(dir, 1);
  return dir;
}

test('E1: stop --after d22 during batch 4 of 6 (d19–d22) → at the batch\'s green verify the run is stopped, stop_after is d22; status line 1 reads "stopped after d22 (HH:MM). Next: d23"', () => {
  const dir = started(plan({ batches: BIG }));
  for (const n of [1, 2, 3]) assert.equal(runBatch(dir, n).code, 0);
  assert.match(cli(dir, ['next']).out, /^dispatch 4 d19,d20,d21,d22 /);
  assert.equal(cli(dir, ['stop', '--after', 'd22']).out, 'stop recorded: after d22');
  assert.equal(readRun(dir).stop_after, 'd22');
  assert.equal(readRun(dir).state, 'running');
  const ids = commitBatch(dir, 4);
  assert.equal(ids.length, 4);
  green(dir, 4);
  const run = readRun(dir);
  assert.equal(run.state, 'stopped');
  assert.equal(run.stop_after, 'd22');
  assert.equal(run.stopped.after, 'd22');
  assert.equal(run.stopped.next, 'd23');
  const status = cli(dir, ['status']);
  assert.equal(status.code, 0);
  assert.match(status.out.split('\n')[0], /^stopped after d22 \(\d{2}:\d{2}\)\. Next: d23$/);
});

test('RF3: stop --after d99 → unknown step: d99, exit 2, run.json unchanged', () => {
  const dir = started();
  const before = runJson(dir);
  const r = cli(dir, ['stop', '--after', 'd99']);
  assert.equal(r.code, 2);
  assert.match(r.err, /unknown step: d99/);
  assert.equal(runJson(dir), before);
});

test('E13: stop mid-batch → the batch\'s verify still records its shas, then the run stops; nothing cut', () => {
  const dir = started();
  cli(dir, ['next']);
  assert.equal(cli(dir, ['stop']).out, 'stop recorded: at the batch boundary');
  assert.equal(readRun(dir).state, 'running');
  const [id] = commitBatch(dir, 1);
  const sha = git(dir, 'rev-parse', 'HEAD');
  green(dir, 1);
  const run = readRun(dir);
  assert.equal(run.batches[0].shas[id], sha);
  assert.equal(run.batches[0].status, 'done');
  assert.equal(run.state, 'stopped');
  assert.deepEqual(run.stopped.cut, []);
  assert.equal(run.stopped.after, '1');
  assert.equal(run.stopped.next, '2');
});

test('E14: stop --now mid-batch with step d19 committed (Plan-step: d19) and a guarded child running → the child is gone; stopped.cut is [d20], after is d19', () => {
  const dir = started(plan({ batches: '- Batches: [d19, d20]' }));
  cli(dir, ['next']);
  assert.equal(guarded(dir, 'srv').code, 0);
  const pid = childOf(dir, readRun(dir).procs[0]);
  assert.ok(alive(pid));
  const sha = step(dir, 'd19');
  const r = cli(dir, ['stop', '--now']);
  assert.equal(r.out, 'stopped now: cut d20');
  assert.ok(gone(pid), 'the guarded child is gone');
  const run = readRun(dir);
  assert.deepEqual(run.stopped.cut, ['d20']);
  assert.equal(run.stopped.after, 'd19');
  assert.equal(run.stopped.next, 'd20');
  assert.equal(run.batches[0].shas.d19, sha);
  assert.equal(run.state, 'stopped');
  assert.deepEqual(run.procs, []);
});

test('E3: four spawned processes and one process started outside the CLI → green verify kills the four, the fifth is alive, run.log has one cleanup line', () => {
  const dir = started();
  cli(dir, ['next']);
  for (const label of ['a', 'b', 'c', 'd']) assert.match(guarded(dir, label).out, new RegExp('^spawned ' + label + ' \\d+$'));
  const four = readRun(dir).procs.map(p => childOf(dir, p));
  assert.equal(four.length, 4);
  const outside = spawn(CHILD[0], CHILD.slice(1), { detached: true, stdio: 'ignore', windowsHide: true });
  outside.unref();
  pids.add(outside.pid);
  commitBatch(dir, 1);
  green(dir, 1);
  for (const pid of four) assert.ok(gone(pid), 'pid ' + pid + ' is gone');
  assert.ok(alive(outside.pid), 'the process outside the CLI is untouched');
  assert.deepEqual(readRun(dir).procs, []);
  const lines = fs.readFileSync(path.join(dir, RUN_DIR, 'run.log'), 'utf8').split('\n').filter(l => /cleanup/.test(l));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /cleanup: killed a, b, c, d; stale/);
});

test('H9: the guard killed hard and its lock aged 60 s → cleanup kills nothing, drops the entry, logs stale; the orphan child stays alive until the test ends it', () => {
  const dir = started();
  assert.equal(guarded(dir, 'orphan').code, 0);
  const entry = readRun(dir).procs[0];
  const lock = path.resolve(dir, entry.lock);
  const { guard, child } = JSON.parse(fs.readFileSync(lock, 'utf8'));
  assert.equal(guard, entry.pid);
  process.kill(guard, 'SIGKILL');
  const old = new Date(Date.now() - 60000);
  fs.utimesSync(lock, old, old);
  const r = cli(dir, ['cleanup']);
  assert.equal(r.code, 0);
  assert.equal(r.out, 'cleanup: killed ; stale orphan');
  assert.ok(alive(child), 'the orphan child is untouched');
  assert.deepEqual(readRun(dir).procs, []);
  assert.match(fs.readFileSync(path.join(dir, RUN_DIR, 'run.log'), 'utf8'), /stale: orphan|stale orphan/);
});

test('H9: spawn -- <missing executable> → spawn failed, exit 1, procs empty', () => {
  const dir = started();
  const r = guarded(dir, 'nope', [path.join(dir, 'no-such-executable')]);
  assert.equal(r.code, 1);
  assert.match(r.out, /^spawn failed: /);
  assert.deepEqual(readRun(dir).procs, []);
});

test('H9: a .cmd argv on win32 starts through cmd.exe', { skip: process.platform !== 'win32' }, () => {
  const dir = started();
  const cmd = write(dir, 'child.cmd', '@"' + process.execPath + '" -e "setInterval(()=>{},1000)"\r\n');
  assert.match(guarded(dir, 'cmd', [cmd]).out, /^spawned cmd \d+$/);
  assert.ok(alive(childOf(dir, readRun(dir).procs[0])));
});

test('E2: status prints one line per batch, the last-call age, and a waiting item with its question and reply, readable alone', () => {
  const dir = stoppedAfterOne();
  const sha = git(dir, 'rev-parse', 'HEAD');
  const foreign = (write(dir, 'foreign.txt', 'x\n'), git(dir, 'add', '.'), git(dir, 'commit', '-q', '-m', 'by hand'), git(dir, 'rev-parse', 'HEAD'));
  assert.equal(cli(dir, ['resume']).code, 0);
  const before = runJson(dir);
  const r = cli(dir, ['status']);
  assert.equal(r.code, 0);
  const lines = r.out.split('\n');
  assert.equal(lines[0], 'waiting on you — batch 2 of 2 — 1 question(s) — parked 0');
  assert.equal(lines[1], 'batch 1 — steps 1 — done — 1 ' + sha.slice(0, 7));
  assert.equal(lines[2], 'batch 2 — steps 2 — pending');
  assert.ok(lines.some(l => /^last call \d+ min ago$/.test(l)));
  assert.ok(lines.includes('waiting g1 git-ahead — 1 commits the run did not record: ' + foreign.slice(0, 7)
    + '. adopt (record them on the in-flight batch) | stop (stop the run) — reply: adopt or stop'));
  assert.equal(runJson(dir), before, 'status changes nothing');
});

test('E12: heartbeat aged 31 minutes → status reads stalled with the quoted stop --now command, exit 0; the spawned child is still alive; resume refuses and kills nothing', () => {
  const dir = started();
  cli(dir, ['next']);
  assert.equal(guarded(dir, 'srv').code, 0);
  const pid = childOf(dir, readRun(dir).procs[0]);
  rewrite(dir, run => { run.heartbeat = new Date(Date.now() - 31 * 60000).toISOString(); });
  const before = runJson(dir);
  const s = cli(dir, ['status']);
  assert.equal(s.code, 0);
  const stop = 'node "' + RUN_SLASH + '" stop --now --root "' + slash(dir) + '" --run "' + RUN_DIR + '"';
  assert.equal(s.out.split('\n')[0], 'stalled — no call for 31 min — if the session is gone: ' + stop + ', then resume; a step still running → wait');
  assert.ok(alive(pid));
  const r = cli(dir, ['resume']);
  assert.equal(r.code, 1);
  assert.ok(r.out.includes(stop));
  assert.ok(alive(pid));
  assert.equal(runJson(dir), before);
});

test('RF5: status in a folder named "a b" → the printed stop command has both paths double-quoted', () => {
  const dir = path.join(tmp(), 'a b');
  fs.renameSync(repo(plan()), dir);
  assert.equal(cli(dir, ['init', '.council/plans/2026-12-18-x.md']).code, 0);
  cli(dir, ['next']);
  rewrite(dir, run => { run.heartbeat = new Date(Date.now() - 95 * 60000).toISOString(); });
  const s = cli(dir, ['status']);
  assert.equal(s.code, 0);
  assert.ok(s.out.includes('no call for 1 h 35 min'));
  assert.ok(s.out.includes('stop --now --root "' + slash(dir) + '" --run "' + RUN_DIR + '"'));
  assert.ok(s.out.includes('node "' + RUN_SLASH + '"'));
});

test('E15: after E1\'s stop, resume kills the guarded child and next prints dispatch 5 d23', () => {
  const dir = started(plan({ batches: BIG }));
  for (const n of [1, 2, 3]) runBatch(dir, n);
  cli(dir, ['next']);
  cli(dir, ['stop', '--after', 'd22']);
  commitBatch(dir, 4);
  green(dir, 4);
  assert.equal(readRun(dir).state, 'stopped');
  assert.equal(guarded(dir, 'night').code, 0);
  const pid = childOf(dir, readRun(dir).procs[0]);
  const r = cli(dir, ['resume']);
  assert.equal(r.code, 0);
  assert.equal(r.out, 'resumed: killed 1 guarded processes; git matches');
  assert.ok(gone(pid));
  const run = readRun(dir);
  assert.equal(run.state, 'running');
  assert.equal(run.stopped, null);
  assert.equal(run.stop_after, null);
  assert.equal(run.stop_boundary, false);
  assert.match(cli(dir, ['next']).out, /^dispatch 5 d23 /);
});

test('E15: commits on the branch with no Plan-step trailer → resume prints git ahead by 2; status shows the git-ahead item with its question', () => {
  const dir = stoppedAfterOne();
  const shas = ['one', 'two'].map(n => {
    write(dir, 'by-hand-' + n + '.txt', 'x\n');
    git(dir, 'add', '.');
    git(dir, 'commit', '-q', '-m', 'by hand ' + n);
    return git(dir, 'rev-parse', 'HEAD');
  });
  const r = cli(dir, ['resume']);
  assert.equal(r.code, 0);
  assert.equal(r.out, 'resumed: killed 0 guarded processes; git ahead by 2');
  const item = readRun(dir).waiting[0];
  assert.equal(item.kind, 'git-ahead');
  assert.deepEqual(item.shas, shas);
  assert.equal(item.question, '2 commits the run did not record: ' + shas.map(x => x.slice(0, 7)).join(', ')
    + '. adopt (record them on the in-flight batch) | stop (stop the run)');
  assert.match(cli(dir, ['status']).out, /^waiting g1 git-ahead — 2 commits the run did not record: /m);
});

test('E15: resume while the last call is 5 minutes old → lease held, exit 1', () => {
  const dir = started();
  cli(dir, ['next']);
  rewrite(dir, run => { run.heartbeat = new Date(Date.now() - 5 * 60000).toISOString(); });
  const r = cli(dir, ['resume']);
  assert.equal(r.code, 1);
  assert.match(r.out, /^lease held: last call 5 min ago; wait, or run .*stop --now.* first$/);
});

test('RF1: batch of d19 and d20, one commit with Plan-step: d19, no result file, resume → d19\'s sha recorded, next prints a dispatch naming d20 only', () => {
  const dir = started(plan({ batches: '- Batches: [d19, d20]' }));
  assert.match(cli(dir, ['next']).out, /^dispatch 1 d19,d20 /);
  assert.equal(cli(dir, ['stop', '--now']).code, 0);
  const sha = step(dir, 'd19');
  const r = cli(dir, ['resume']);
  assert.equal(r.code, 0);
  assert.equal(r.out, 'resumed: killed 0 guarded processes; git matches');
  const run = readRun(dir);
  assert.equal(run.batches[0].shas.d19, sha);
  assert.equal(run.batches[0].status, 'in-flight');
  assert.match(cli(dir, ['next']).out, /^dispatch 1 d20 /);
});

test('E15: the run stopped at the push gate after the autosquash (phase push, recorded shas no longer on the branch), then resume → no git-ahead item', () => {
  const dir = started();
  runBatch(dir, 1);
  runBatch(dir, 2);
  assert.equal(cli(dir, ['done', 'final-review']).code, 0);
  git(dir, 'reset', '-q', '--soft', readRun(dir).base);
  git(dir, 'commit', '-q', '-m', 'squashed');
  const sha = git(dir, 'rev-parse', 'HEAD');
  assert.equal(cli(dir, ['done', 'squash', sha]).code, 0);
  assert.equal(cli(dir, ['done', 'final-rerun', 'green', sha, '--commands', 'true']).code, 0);
  assert.equal(cli(dir, ['next']).code, 3);
  assert.equal(readRun(dir).phase, 'push');
  const r = cli(dir, ['resume']);
  assert.equal(r.code, 0);
  assert.equal(r.out, 'resumed: killed 0 guarded processes; git matches');
  assert.deepEqual(readRun(dir).waiting.map(w => w.kind), ['push']);
});
