const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const h = require('./helpers');

const short = sha => sha.slice(0, 7);

test('E16: a batch whose commit landed but whose done was not recorded → done finds the sha on the branch; next prints the following batch, never the same dispatch twice', () => {
  const dir = h.started();
  const first = h.cli(dir, ['next']);
  assert.strictEqual(first.out, 'dispatch 1 1 sonnet brief=' + h.RUN_DIR + '/brief-1.md result=' + h.RUN_DIR + '/result-1.md');
  assert.strictEqual(first.code, 0);
  const sha = h.step(dir, '1');
  const res = h.result(dir, 'result-1.md', ['1: ' + short(sha) + ' test "x" failed on its assertion']);
  // The session crashed here; the next one finds the result file and reports it.
  const done = h.cli(dir, ['done', '1', '--result', res]);
  assert.strictEqual(done.out, 'recorded batch 1: 1 ' + short(sha));
  assert.strictEqual(h.readRun(dir).batches[0].shas['1'], sha);
  assert.strictEqual(h.cli(dir, ['done', 'verify', '1', 'green']).code, 0);
  const second = h.cli(dir, ['next']);
  assert.match(second.out, /^dispatch 2 2 sonnet /);
  assert.strictEqual(h.git(dir, 'rev-list', '--count', 'main'), '2');
});

test('E16: a result naming a sha that is not on the branch → not on branch, exit 1, the batch stays in-flight', () => {
  const dir = h.started();
  h.cli(dir, ['next']);
  h.git(dir, 'switch', '-q', '-c', 'other');
  const sha = h.step(dir, '1');
  h.git(dir, 'switch', '-q', 'main');
  const res = h.result(dir, 'result-1.md', ['1: ' + sha + ' red']);
  const r = h.cli(dir, ['done', '1', '--result', res]);
  assert.strictEqual(r.code, 1);
  assert.strictEqual(r.out, 'not on branch: ' + sha);
  const b = h.readRun(dir).batches[0];
  assert.strictEqual(b.status, 'in-flight');
  assert.deepStrictEqual(b.shas, {});
});

test('RF2: done run with --root a second worktree on branch feat-x, HEAD elsewhere → the sha is found on run.branch', () => {
  const main = h.repo(h.plan());
  const wt = path.join(h.tmp(), 'feat x');
  h.git(main, 'worktree', 'add', '-q', '-b', 'feat-x', wt);
  assert.strictEqual(h.cli(wt, ['init', path.join(main, '.council', 'plans', '2026-12-18-x.md')]).code, 0);
  h.cli(wt, ['next']);
  const sha = h.step(wt, '1');
  h.git(wt, 'switch', '-q', '-c', 'elsewhere', 'HEAD~1');
  const res = h.result(wt, 'result-1.md', ['1: ' + sha + ' red']);
  const r = h.cli(wt, ['done', '1', '--result', path.join(wt, res)], { cwd: main });
  assert.strictEqual(r.out, 'recorded batch 1: 1 ' + short(sha));
  assert.strictEqual(r.code, 0);
  assert.strictEqual(h.readRun(wt).branch, 'feat-x');
});

test('S6: next twice with no done between → the same dispatch line, one in-flight batch', () => {
  const dir = h.started();
  const a = h.cli(dir, ['next']);
  const b = h.cli(dir, ['next']);
  assert.strictEqual(b.out, a.out);
  assert.strictEqual(b.code, 0);
  assert.deepStrictEqual(h.readRun(dir).batches.map(x => x.status), ['in-flight', 'pending']);
});

test('S6: done twice for one batch → the same line, run.json unchanged but heartbeat', () => {
  const dir = h.started();
  h.cli(dir, ['next']);
  const sha = h.step(dir, '1');
  const res = h.result(dir, 'result-1.md', ['1: ' + sha + ' red']);
  const a = h.cli(dir, ['done', '1', '--result', res]);
  const before = h.readRun(dir);
  const b = h.cli(dir, ['done', '1', '--result', res]);
  const after = h.readRun(dir);
  assert.strictEqual(b.out, a.out);
  assert.strictEqual(b.code, 0);
  delete before.heartbeat;
  delete after.heartbeat;
  assert.deepStrictEqual(after, before);
  assert.strictEqual(after.batches[0].status, 'verify');
});

test('S6: done verify red twice → a batch-red waiting item, next prints "gate batch-red g1 wait: 1", exit 3', () => {
  const dir = h.started();
  h.cli(dir, ['next']);
  const sha = h.step(dir, '1');
  h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + sha + ' red'])]);
  h.cli(dir, ['done', 'verify', '1', 'red']);
  assert.strictEqual(h.cli(dir, ['next']).out, 'fixup 1 result=' + h.RUN_DIR + '/result-1-fixup.md');
  const fix = h.step(dir, '1');
  h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1-fixup.md', ['1: ' + fix + ' fixed'])]);
  assert.strictEqual(h.cli(dir, ['next']).out, 'verify 1');
  h.cli(dir, ['done', 'verify', '1', 'red']);
  const r = h.cli(dir, ['next']);
  assert.strictEqual(r.out, 'gate batch-red g1 wait: 1');
  assert.strictEqual(r.code, 3);
  const run = h.readRun(dir);
  assert.strictEqual(run.state, 'waiting-on-you');
  delete run.waiting[0].asked_at;
  assert.deepStrictEqual(run.waiting, [{ id: 'g1', kind: 'batch-red', ref: '1',
    question: 'Batch 1 is still red after its fix. retry (another fix round) | stop (stop the run)',
    options: ['retry', 'stop'], notified_at: null, answer: null }]);
});

// A one-batch run carried through the CLI to phase final-rerun. → { dir, sha }
function toFinalRerun() {
  const dir = h.started(h.plan({ steps: ['1. Only — Size: S.'], batches: '- Batches: [1]' }));
  h.cli(dir, ['next']);
  const sha = h.step(dir, '1');
  h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + sha + ' red'])]);
  h.cli(dir, ['done', 'verify', '1', 'green']);
  assert.strictEqual(h.cli(dir, ['next']).out, 'final-review');
  h.cli(dir, ['done', 'final-review']);
  assert.strictEqual(h.cli(dir, ['next']).out, 'squash');
  h.cli(dir, ['done', 'squash', sha]);
  assert.strictEqual(h.cli(dir, ['next']).out, 'final-rerun ' + sha);
  return { dir, sha };
}

test('S6: done final-rerun red → a rerun-red waiting item, exit 3; green → phase push', () => {
  const red = toFinalRerun();
  const r = h.cli(red.dir, ['done', 'final-rerun', 'red', red.sha, '--commands', 'node --test']);
  assert.strictEqual(r.code, 3);
  assert.strictEqual(r.out, 'gate rerun-red g1 wait: ' + red.sha);
  const run = h.readRun(red.dir);
  assert.deepStrictEqual(run.final_rerun, { result: 'red', sha: red.sha, commands: 'node --test' });
  assert.deepStrictEqual([run.waiting[0].kind, run.waiting[0].ref, run.waiting[0].options], ['rerun-red', red.sha, ['retry', 'keep', 'drop']]);
  assert.deepStrictEqual(h.cli(red.dir, ['next']), { code: 3, out: 'gate rerun-red g1 wait: ' + red.sha, err: '' });

  const green = toFinalRerun();
  assert.strictEqual(h.cli(green.dir, ['done', 'final-rerun', 'green', green.sha, '--commands', 'node --test']).code, 0);
  assert.strictEqual(h.readRun(green.dir).phase, 'push');
  // No profile, so no Push: line: the push gate fails closed and waits for a fresh yes (H8).
  assert.deepStrictEqual(h.cli(green.dir, ['next']), { code: 3, out: 'gate push g1 wait: main', err: '' });
});

test('K24: commitsByStep maps each commit after base on run.branch, not HEAD, to its Plan-step trailer', () => {
  const dir = h.started();
  h.cli(dir, ['next']);
  const s1 = h.step(dir, '1');
  h.write(dir, 'loose.txt', 'x\n');
  h.git(dir, 'add', '.');
  h.git(dir, 'commit', '-q', '-m', 'no trailer');
  const s2 = h.git(dir, 'rev-parse', 'HEAD');
  h.git(dir, 'switch', '-q', '-c', 'elsewhere', 'HEAD~2');
  const { commitsByStep } = require(h.STATE);
  assert.deepStrictEqual(commitsByStep(dir, h.readRun(dir)), [{ sha: s1, step: '1' }, { sha: s2, step: null }]);
});

// A second worktree `feat x` on branch feat-x, started from a main with no plan of its own; the plan sits in the worktree.
function worktree() {
  const main = h.repo();
  const wt = path.join(h.tmp(), 'feat x');
  h.git(main, 'worktree', 'add', '-q', '-b', 'feat-x', wt);
  h.write(wt, '.council/plans/2026-12-18-x.md', h.plan());
  return { main, wt };
}

test('RF2: done --result with the root-relative path next printed, run with --root a worktree and cwd elsewhere → recorded', () => {
  const { main, wt } = worktree();
  assert.strictEqual(h.cli(wt, ['init', '.council/plans/2026-12-18-x.md']).code, 0);
  const next = h.cli(wt, ['next'], { cwd: main });
  const printed = /result=(\S+)$/.exec(next.out)[1];
  const sha = h.step(wt, '1');
  h.write(wt, printed, '1: ' + sha + ' red\n');
  const r = h.cli(wt, ['done', '1', '--result', printed], { cwd: main });
  assert.strictEqual(r.out, 'recorded batch 1: 1 ' + short(sha));
  assert.strictEqual(r.code, 0);
});

test('RF2: init <brief> given relative to --root, cwd elsewhere → ready', () => {
  const { main, wt } = worktree();
  const r = h.cli(wt, ['init', '.council/plans/2026-12-18-x.md'], { cwd: main });
  assert.strictEqual(r.out, 'ready: 2 batches, run folder ' + h.RUN_DIR);
  assert.strictEqual(r.code, 0);
  assert.strictEqual(h.readRun(wt).brief, '.council/plans/2026-12-18-x.md');
});

test('B2: init writes adopted: [] on every batch', () => {
  const dir = h.started();
  assert.deepStrictEqual(h.readRun(dir).batches.map(b => b.adopted), [[], []]);
});

test('B2: an adopted sha is not listed again by commitsByStep', () => {
  const dir = h.started();
  const runDir = path.join(dir, h.RUN_DIR);
  h.cli(dir, ['next']);
  h.write(dir, 'by-hand.txt', 'x\n');
  h.git(dir, 'add', '.');
  h.git(dir, 'commit', '-q', '-m', 'human hotfix');
  const loose = h.git(dir, 'rev-parse', 'HEAD');
  const { load, commitsByStep } = require(h.STATE);
  assert.deepStrictEqual(commitsByStep(dir, load(runDir)), [{ sha: loose, step: null }]);
  assert.strictEqual(h.cli(dir, ['stop', '--now']).code, 0);
  assert.strictEqual(h.cli(dir, ['resume']).code, 0);
  assert.strictEqual(h.cli(dir, ['answer', 'g1', 'adopt']).code, 0);
  assert.deepStrictEqual(commitsByStep(dir, load(runDir)), []);
});

test('B2: load of a batch lacking adopted reads it as []', () => {
  const dir = h.started();
  const runDir = path.join(dir, h.RUN_DIR);
  const { load, save } = require(h.STATE);
  const run = load(runDir, { lock: true });
  run.batches.forEach(b => { delete b.adopted; });
  save(runDir, run);
  assert.deepStrictEqual(load(runDir).batches.map(b => b.adopted), [[], []]);
});

test('B3: main merged into the run branch mid-run → its commits are not listed as unrecorded', () => {
  const dir = h.repo(h.plan());
  h.git(dir, 'switch', '-q', '-c', 'feat');
  h.cli(dir, ['init', '.council/plans/2026-12-18-x.md']);
  h.cli(dir, ['next']);
  const s1 = h.step(dir, '1');
  h.git(dir, 'switch', '-q', 'main');
  const m = h.step(dir, 'other');
  h.git(dir, 'switch', '-q', 'feat');
  h.git(dir, 'merge', '-q', '--no-ff', '-m', 'merge main', 'main');
  h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + s1 + ' red'])]);
  const { load, commitsByStep } = require(h.STATE);
  const listed = commitsByStep(dir, load(path.join(dir, h.RUN_DIR))).map(c => c.sha);
  assert.ok(!listed.includes(m), 'main commit listed: ' + listed);
  assert.ok(!listed.includes(s1));
});

test('B4: steps of a batch committed out of id order (d20 before d19), both recorded → commitsByStep lists nothing', () => {
  const dir = h.started(h.plan({ batches: '- Batches: [1, 2]' }));
  assert.match(h.cli(dir, ['next']).out, /^dispatch 1 1,2 /);
  const d20 = h.step(dir, '2');
  const d19 = h.step(dir, '1');
  const res = h.result(dir, 'result-1.md', ['1: ' + d19, '2: ' + d20]);
  assert.strictEqual(h.cli(dir, ['done', '1', '--result', res]).code, 0);
  const { load, commitsByStep } = require(h.STATE);
  assert.deepStrictEqual(commitsByStep(dir, load(path.join(dir, h.RUN_DIR))), []);
});

// A run carried to a batch 1 in `fixup` (red once). → dir
function toFixup() {
  const dir = h.started();
  h.cli(dir, ['next']);
  const sha = h.step(dir, '1');
  h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + sha + ' red'])]);
  h.cli(dir, ['done', 'verify', '1', 'red']);
  return dir;
}

test('B5: done verify on a fixup batch → exit 2, run.json unchanged', () => {
  const dir = toFixup();
  const file = path.join(dir, h.RUN_DIR, 'run.json');
  const before = require('node:fs').readFileSync(file, 'utf8');
  for (const verdict of ['red', 'green']) {
    const r = h.cli(dir, ['done', 'verify', '1', verdict]);
    assert.strictEqual(r.code, 2);
    assert.strictEqual(r.out, '');
  }
  assert.strictEqual(require('node:fs').readFileSync(file, 'utf8'), before);
});

test('B5: done verify red on a done batch → exit 2; green again → the same line', () => {
  const dir = h.started();
  h.cli(dir, ['next']);
  const sha = h.step(dir, '1');
  h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + sha + ' red'])]);
  const first = h.cli(dir, ['done', 'verify', '1', 'green']);
  assert.strictEqual(h.cli(dir, ['done', 'verify', '1', 'red']).code, 2);
  assert.strictEqual(h.readRun(dir).batches[0].status, 'done');
  const again = h.cli(dir, ['done', 'verify', '1', 'green']);
  assert.deepStrictEqual([again.out, again.code], [first.out, 0]);
});

test('B1: a branch named docs with a docs/ folder → commitsByStep works', () => {
  const dir = h.repo(h.plan());
  h.write(dir, 'docs/a.md', 'x\n');
  h.git(dir, 'add', '.');
  h.git(dir, 'commit', '-q', '-m', 'docs');
  h.git(dir, 'switch', '-q', '-c', 'docs');
  assert.strictEqual(h.cli(dir, ['init', '.council/plans/2026-12-18-x.md']).code, 0);
  const s1 = h.step(dir, '1');
  const { load, commitsByStep } = require(h.STATE);
  assert.deepStrictEqual(commitsByStep(dir, load(path.join(dir, h.RUN_DIR))), [{ sha: s1, step: '1' }]);
});

test('B2: a commit without trailer made before a recorded step commit is still listed', () => {
  const dir = h.started();
  h.cli(dir, ['next']);
  h.write(dir, 'hotfix.txt', 'x\n');
  h.git(dir, 'add', '.');
  h.git(dir, 'commit', '-q', '-m', 'human hotfix');
  const loose = h.git(dir, 'rev-parse', 'HEAD');
  const s1 = h.step(dir, '1');
  assert.strictEqual(h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + s1 + ' red'])]).code, 0);
  const { load, commitsByStep } = require(h.STATE);
  assert.deepStrictEqual(commitsByStep(dir, load(path.join(dir, h.RUN_DIR))), [{ sha: loose, step: null }]);
});

test('B2: a result naming only step 2 while step 1\'s Plan-step commit exists → commitsByStep maps step 1\'s commit', () => {
  const dir = h.started(h.plan({ batches: '- Batches: [1, 2]' }));
  assert.match(h.cli(dir, ['next']).out, /^dispatch 1 1,2 /);
  const s1 = h.step(dir, '1');
  const s2 = h.step(dir, '2');
  const done = h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['2: ' + s2 + ' red'])]);
  assert.strictEqual(done.out, 'recorded batch 1: 2 ' + short(s2));
  const { load, commitsByStep } = require(h.STATE);
  assert.deepStrictEqual(commitsByStep(dir, load(path.join(dir, h.RUN_DIR))), [{ sha: s1, step: '1' }]);
});

test('B3: an in-flight batch whose unrecorded step is parked → next prints verify, not dispatch', () => {
  const dir = h.started(h.plan({ batches: '- Batches: [1, 2]' }));
  h.cli(dir, ['next']);
  const s1 = h.step(dir, '1');
  h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + s1 + ' red'])]);
  assert.strictEqual(h.readRun(dir).batches[0].status, 'in-flight');
  assert.strictEqual(h.cli(dir, ['park', '2', 'unreachable', 'touches billing', '--undo', 'git revert']).code, 0);
  assert.deepStrictEqual(h.cli(dir, ['next']), { code: 0, out: 'verify 1', err: '' });
  assert.strictEqual(h.readRun(dir).batches[0].status, 'verify');
});

const Y_DIR = '.council/runs/2026-12-18-y-exec';

// A root holding two runs: x (started first) and y.
function twoRuns() {
  const dir = h.started();
  h.write(dir, '.council/plans/2026-12-18-y.md', h.plan());
  assert.strictEqual(h.cli(dir, ['init', '.council/plans/2026-12-18-y.md']).code, 0);
  return dir;
}

test('A4: two runs under one root and no --run → exit 2 listing both', () => {
  const dir = twoRuns();
  const r = h.cli(dir, ['next']);
  assert.strictEqual(r.code, 2);
  assert.strictEqual(r.out, '');
  assert.deepStrictEqual(r.err.split(/\r?\n/).filter(l => l.startsWith('--run ')),
    ['--run "' + h.RUN_DIR + '"', '--run "' + Y_DIR + '"']);
});

test('A4: --run picks the named run, the other run.json unchanged', () => {
  const dir = twoRuns();
  const fs = require('node:fs');
  const other = path.join(dir, Y_DIR, 'run.json');
  const before = fs.readFileSync(other, 'utf8');
  const line = 'dispatch 1 1 sonnet brief=' + h.RUN_DIR + '/brief-1.md result=' + h.RUN_DIR + '/result-1.md';
  assert.deepStrictEqual(h.cli(dir, ['next', '--run', h.RUN_DIR]), { code: 0, out: line, err: '' });
  assert.deepStrictEqual(h.cli(dir, ['next', '--run', path.join(dir, h.RUN_DIR)]), { code: 0, out: line, err: '' });
  assert.strictEqual(h.readRun(dir).batches[0].status, 'in-flight');
  assert.strictEqual(fs.readFileSync(other, 'utf8'), before);
});

test('A6: init on a detached HEAD → exit 2, no run folder', () => {
  const dir = h.repo(h.plan());
  h.git(dir, 'switch', '-q', '--detach');
  const r = h.cli(dir, ['init', '.council/plans/2026-12-18-x.md']);
  assert.deepStrictEqual(r, { code: 2, out: '', err: 'detached HEAD: check out the run\'s branch' });
  assert.strictEqual(require('node:fs').existsSync(path.join(dir, '.council', 'runs')), false);
});

// A commit for step `id` without the Plan-step trailer.
function bare(dir, id) {
  h.write(dir, 'bare' + id + '.txt', 'x\n');
  h.git(dir, 'add', '.');
  h.git(dir, 'commit', '-q', '-m', 'step ' + id);
  return h.git(dir, 'rev-parse', 'HEAD');
}

test('A9: a plan with a needs-human step → init stores its text on that step\'s batch; the other batch holds {}', () => {
  const dir = h.started(h.plan({ steps: ['1. First — Size: S.', '2. Second — Size: S, needs-human: sign the contract.'] }));
  assert.deepStrictEqual(h.readRun(dir).batches.map(b => b.needs_human), [{}, { 2: 'sign the contract' }]);
});

test('A9: load of a batch lacking needs_human reads it as {}', () => {
  const dir = h.started();
  const runDir = path.join(dir, h.RUN_DIR);
  const { load, save } = require(h.STATE);
  const run = load(runDir, { lock: true });
  run.batches.forEach(b => { delete b.needs_human; });
  save(runDir, run);
  assert.deepStrictEqual(load(runDir).batches.map(b => b.needs_human), [{}, {}]);
});

test('A9: next and done never read the brief after init', () => {
  const dir = h.started();
  require('node:fs').rmSync(path.join(dir, '.council', 'plans'), { recursive: true });
  const s1 = h.step(dir, '1');
  assert.strictEqual(h.cli(dir, ['next']).code, 0);
  assert.strictEqual(h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + s1])]).code, 0);
  assert.strictEqual(h.cli(dir, ['next']).code, 0);
});

test('A10: a fixup result does not replace the step\'s recorded sha; commitsByStep never lists the first commit again', () => {
  const dir = h.started();
  const s1 = bare(dir, '1');
  h.cli(dir, ['next']);
  h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1.md', ['1: ' + s1])]);
  h.cli(dir, ['done', 'verify', '1', 'red']);
  const f1 = h.step(dir, '1');
  const r = h.cli(dir, ['done', '1', '--result', h.result(dir, 'result-1-fixup.md', ['1: ' + f1])]);
  assert.strictEqual(r.code, 0);
  const run = h.readRun(dir);
  assert.strictEqual(run.batches[0].shas['1'], s1);
  assert.strictEqual(run.batches[0].status, 'verify');
  const { commitsByStep } = require(h.STATE);
  assert.ok(!commitsByStep(dir, run).some(c => c.sha === s1));
});

test('A10: a fixup batch given the original result again stays fixup', () => {
  const dir = h.started();
  const s1 = h.step(dir, '1');
  h.cli(dir, ['next']);
  const res = h.result(dir, 'result-1.md', ['1: ' + s1]);
  h.cli(dir, ['done', '1', '--result', res]);
  h.cli(dir, ['done', 'verify', '1', 'red']);
  h.cli(dir, ['done', '1', '--result', res]);
  const run = h.readRun(dir);
  assert.strictEqual(run.batches[0].status, 'fixup');
  assert.strictEqual(run.batches[0].shas['1'], s1);
});

test('A11: a tag named like the branch → branch recorded as v2, not heads/v2', () => {
  const dir = h.repo(h.plan());
  h.git(dir, 'switch', '-q', '-c', 'v2');
  h.git(dir, 'tag', 'v2');
  assert.strictEqual(h.cli(dir, ['init', '.council/plans/2026-12-18-x.md']).code, 0);
  assert.strictEqual(h.readRun(dir).branch, 'v2');
});

test('A12: a footprint-parked step with no sha is still dispatched', () => {
  const dir = h.started(h.plan({ batches: '- Batches: [1, 2]' }));
  assert.strictEqual(h.cli(dir, ['park', '2', 'footprint', 'touches billing', '--undo', 'git revert']).code, 0);
  assert.match(h.cli(dir, ['next']).out, /^dispatch 1 1,2 /);
});
