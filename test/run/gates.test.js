const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tmp, git, write, plan, repo, cli, step, result, readRun, RUN_DIR } = require('./helpers');

const BRIEF = '.council/plans/2026-12-18-x.md';
const PROFILE = '.council/project-profile.md';
const withPush = value => '# Profile\n\n## Run preferences\n- Push: ' + value + ' — the user, 2026-12-18\n';
const ONE_BATCH = () => plan({ batches: '- Batches: [1, 2]' });

// A run started on `branch` (a new branch off main unless it is main), with the profile text when given.
function begin({ text, branch, unattended, profile, rename } = {}) {
  const dir = repo(text === undefined ? ONE_BATCH() : text);
  if (profile) write(dir, PROFILE, profile);
  if (rename) git(dir, 'branch', '-m', 'main', rename);
  else if (branch && branch !== 'main') git(dir, 'checkout', '-q', '-b', branch);
  const r = cli(dir, ['init', BRIEF, ...(unattended ? ['--unattended'] : [])]);
  assert.equal(r.code, 0, r.out + r.err);
  return dir;
}

// Drives batch 1 (steps 1 and 2) to green, then final-review. → the dir
function reachSquash(dir) {
  assert.match(cli(dir, ['next']).out, /^dispatch 1 1,2 /);
  const a = step(dir, '1');
  const b = step(dir, '2');
  const res = result(dir, 'result-1.md', ['1: ' + a, '2: ' + b]);
  assert.equal(cli(dir, ['done', '1', '--result', res]).code, 0);
  assert.equal(cli(dir, ['next']).out, 'verify 1');
  assert.equal(cli(dir, ['done', 'verify', '1', 'green']).code, 0);
  assert.equal(cli(dir, ['next']).out, 'final-review');
  assert.equal(cli(dir, ['done', 'final-review']).code, 0);
  return dir;
}
const toPush = dir => { reachSquash(dir); assert.equal(cli(dir, ['done', 'squash', 'none']).code, 0); return dir; };
function toRerun(dir, resultWord) {
  reachSquash(dir);
  const head = git(dir, 'rev-parse', 'HEAD');
  assert.equal(cli(dir, ['done', 'squash', head]).code, 0);
  return { head, r: cli(dir, ['done', 'final-rerun', resultWord, head, '--commands', 'node --test']) };
}

test('E7: Push: plan-approval, attended, branch feat-x -> next prints "gate push g1 go: git push origin feat-x", exit 0', () => {
  const dir = toPush(begin({ branch: 'feat-x', profile: withPush('plan-approval') }));
  const r = cli(dir, ['next']);
  assert.equal(r.out, 'gate push g1 go: git push origin feat-x');
  assert.equal(r.code, 0);
  assert.equal(cli(dir, ['next']).out, 'gate push g1 go: git push origin feat-x');
});

test('H8: Push line missing at push time, attended, branch feat-x -> "gate push g1 wait: feat-x", exit 3', () => {
  const dir = toPush(begin({ branch: 'feat-x' }));
  const r = cli(dir, ['next']);
  assert.equal(r.out, 'gate push g1 wait: feat-x');
  assert.equal(r.code, 3);
  const ask = begin({ branch: 'feat-y', profile: withPush('ask') });
  assert.equal(toPush(ask) && cli(ask, ['next']).out, 'gate push g1 wait: feat-y');
});

test('E8: branch main with Push: plan-approval in the profile -> "gate push g1 wait: main", exit 3', () => {
  const dir = toPush(begin({ profile: withPush('plan-approval') }));
  const r = cli(dir, ['next']);
  assert.equal(r.out, 'gate push g1 wait: main');
  assert.equal(r.code, 3);
});

test('RF4: no origin/HEAD, no main or master, branch develop, Push: plan-approval -> gate push wait, exit 3', () => {
  const dir = toPush(begin({ rename: 'develop', profile: withPush('plan-approval') }));
  const r = cli(dir, ['next']);
  assert.equal(r.out, 'gate push g1 wait: develop');
  assert.equal(r.code, 3);
});

test('RF4: origin/HEAD names the trunk: a branch that is the trunk waits, another goes', () => {
  const remote = tmp();
  git(remote, 'init', '-q', '--bare', '-b', 'develop');
  const dir = begin({ rename: 'develop', profile: withPush('plan-approval') });
  git(dir, 'remote', 'add', 'origin', remote);
  git(dir, 'push', '-q', 'origin', 'develop');
  git(dir, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/develop');
  toPush(dir);
  assert.equal(cli(dir, ['next']).out, 'gate push g1 wait: develop');
});

test('E4: an unattended run with a green final rerun -> gate push wait, exit 3; run.log has no push line and the branch has no upstream', () => {
  const dir = begin({ branch: 'feat-x', unattended: true, profile: withPush('plan-approval') });
  const { r } = toRerun(dir, 'green');
  assert.equal(r.code, 0, r.out + r.err);
  const n = cli(dir, ['next']);
  assert.equal(n.out, 'gate push g1 wait: feat-x');
  assert.equal(n.code, 3);
  const log = fs.readFileSync(path.join(dir, RUN_DIR, 'run.log'), 'utf8');
  assert.ok(!/git push/.test(log), log);
  assert.throws(() => git(dir, 'rev-parse', '--abbrev-ref', '@{u}'));
});

test('E9: an unattended batch holding a needs-human step -> gate needs-human before any dispatch, exit 3; a result line "blocked — denied: gh pr view" -> blocked, exit 1', () => {
  const dir = begin({ unattended: true, text: plan({ steps: ['1. First — Size: S, needs-human: run gh pr view.', '2. Second — Size: S.'], batches: '- Batches: [1], [2]' }) });
  const r = cli(dir, ['next']);
  assert.equal(r.out, 'gate needs-human g1 wait: 1');
  assert.equal(r.code, 3);
  assert.equal(readRun(dir).batches[0].status, 'pending');
  const other = begin({});
  assert.match(cli(other, ['next']).out, /^dispatch 1 /);
  const res = result(other, 'result-1.md', ['1: blocked — denied: gh pr view']);
  const d = cli(other, ['done', '1', '--result', res]);
  assert.equal(d.out, 'blocked 1: denied: gh pr view');
  assert.equal(d.code, 1);
  const n = cli(other, ['next']);
  assert.equal(n.out, 'blocked 1: denied: gh pr view');
  assert.equal(n.code, 1);
  assert.equal(readRun(other).state, 'blocked');
});

test('E9: attended, a needs-human step dispatches as any other', () => {
  const dir = begin({ text: plan({ steps: ['1. First — Size: S, needs-human: run gh pr view.', '2. Second — Size: S.'], batches: '- Batches: [1], [2]' }) });
  assert.match(cli(dir, ['next']).out, /^dispatch 1 1 /);
});

test('A9: the needs-human gate reads run.json after the brief is deleted', () => {
  const dir = begin({ unattended: true, text: plan({ steps: ['1. First — Size: S, needs-human: run gh pr view.', '2. Second — Size: S.'], batches: '- Batches: [1], [2]' }) });
  fs.rmSync(path.join(dir, BRIEF));
  const r = cli(dir, ['next']);
  assert.equal(r.out, 'gate needs-human g1 wait: 1');
  assert.equal(r.code, 3);
});

test('E5: a result with one unreachable line and one sha -> the sha recorded, the item parked with its undo, next goes on to verify', () => {
  const dir = begin({});
  cli(dir, ['next']);
  const a = step(dir, '1');
  const res = result(dir, 'result-1.md', ['1: ' + a, '2: blocked — unreachable: state is not reachable, src/guard.js:42']);
  const d = cli(dir, ['done', '1', '--result', res]);
  assert.equal(d.code, 0, d.out + d.err);
  const run = readRun(dir);
  assert.equal(run.batches[0].shas['1'], a);
  assert.deepEqual(run.parked, [{ step: '2', kind: 'unreachable', text: 'state is not reachable, src/guard.js:42',
    undo: 'write the branch at src/guard.js:42 and its test, as a fixup! of step 2' }]);
  assert.equal(cli(dir, ['next']).out, 'verify 1');
});

test('E11: the item parked in batch 2 shows in status with its undo while a gate waits', () => {
  const dir = begin({ text: plan({ steps: ['1. A — Size: S.', '2. B — Size: S.', '3. C — Size: S.'], batches: '- Batches: [1], [2, 3]' }) });
  cli(dir, ['next']);
  const a = step(dir, '1');
  cli(dir, ['done', '1', '--result', result(dir, 'result-1.md', ['1: ' + a])]);
  cli(dir, ['next']);
  cli(dir, ['done', 'verify', '1', 'green']);
  assert.match(cli(dir, ['next']).out, /^dispatch 2 2,3 /);
  const b = step(dir, '2');
  cli(dir, ['done', '2', '--result', result(dir, 'result-2.md', ['2: ' + b, '3: blocked — unreachable: x is unset, lib/a.js:7'])]);
  const g = cli(dir, ['gate', 'other', '2', '--ask', 'Which?', '--options', 'a,b']);
  assert.equal(g.code, 3);
  const s = cli(dir, ['status']).out;
  assert.match(s, /parked 3 unreachable — x is unset, lib\/a\.js:7 — undo: write the branch at lib\/a\.js:7 and its test, as a fixup! of step 3/);
  assert.match(s, /waiting g1 other — Which\?/);
});

test('E6: park footprint with an undo -> listed by status; gate footprint with options stays a waiting item, exit 3', () => {
  const dir = begin({});
  const p = cli(dir, ['park', '1', 'footprint', 'renamed the helper', '--undo', 'git revert <sha>']);
  assert.equal(p.code, 0, p.out + p.err);
  assert.match(cli(dir, ['status']).out, /parked 1 footprint — renamed the helper — undo: git revert <sha>/);
  const g = cli(dir, ['gate', 'footprint', '2', '--ask', 'Split the module?', '--options', 'split,keep']);
  assert.equal(g.out, 'gate footprint g1 wait: 2');
  assert.equal(g.code, 3);
  const run = readRun(dir);
  assert.deepEqual(run.waiting[0].options, ['split', 'keep']);
  assert.equal(run.waiting[0].question, 'Split the module?');
  assert.equal(run.state, 'waiting-on-you');
  assert.equal(cli(dir, ['answer', 'g1', 'keep']).code, 0);
  assert.equal(readRun(dir).state, 'running');
});

test('S5: answer rerun-red drop -> dropped true, phase done; answer needs-human skip -> skipped holds the step', () => {
  const dir = begin({});
  const { head, r } = toRerun(dir, 'red');
  assert.equal(r.out, 'gate rerun-red g1 wait: ' + head);
  assert.equal(r.code, 3);
  assert.equal(cli(dir, ['answer', 'g1', 'drop']).code, 0);
  const run = readRun(dir);
  assert.equal(run.dropped, true);
  assert.equal(run.phase, 'done');
  const h = begin({ unattended: true, text: plan({ steps: ['1. First — Size: S, needs-human: run gh pr view.', '2. Second — Size: S.'], batches: '- Batches: [1], [2]' }) });
  assert.equal(cli(h, ['next']).out, 'gate needs-human g1 wait: 1');
  assert.equal(cli(h, ['answer', 'g1', 'skip']).code, 0);
  assert.deepEqual(readRun(h).skipped, [{ step: '1', why: 'needs-human' }]);
  assert.equal(cli(h, ['next']).out, 'verify 1');
});

test('A1/A8: answer adopt files the item\'s shas under adopted of the in-flight batch, never under shas', () => {
  const dir = begin({});
  cli(dir, ['next']);
  write(dir, 'extra.txt', 'x\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'stray');
  const stray = git(dir, 'rev-parse', 'HEAD');
  assert.equal(cli(dir, ['stop', '--now']).code, 0);
  const r = cli(dir, ['resume']);
  assert.equal(r.code, 0, r.out + r.err);
  const item = readRun(dir).waiting[0];
  assert.equal(item.kind, 'git-ahead');
  assert.deepEqual(item.shas, [stray]);
  assert.equal(cli(dir, ['answer', 'g1', 'adopt']).code, 0);
  const run = readRun(dir);
  assert.deepEqual(run.batches[0].adopted, [stray]);
  assert.deepEqual(run.batches[0].shas, {});
  assert.equal(run.state, 'running');
});

test('A2: answer blocked drop appends { step, why: "dropped" } to skipped; retry dispatches the step again', () => {
  const dir = begin({ text: plan({ batches: '- Batches: [1], [2]' }) });
  cli(dir, ['next']);
  const res = result(dir, 'result-1.md', ['1: blocked — needs a decision']);
  const d = cli(dir, ['done', '1', '--result', res]);
  assert.equal(d.out, 'gate blocked g1 wait: 1');
  assert.equal(d.code, 3);
  assert.match(readRun(dir).waiting[0].question, /^Step 1 blocked — needs a decision\. retry/);
  assert.equal(cli(dir, ['answer', 'g1', 'retry']).code, 0);
  assert.match(cli(dir, ['next']).out, /^dispatch 1 1 /);
  cli(dir, ['done', '1', '--result', res]);
  assert.equal(cli(dir, ['answer', 'g2', 'drop']).code, 0);
  assert.deepEqual(readRun(dir).skipped, [{ step: '1', why: 'dropped' }]);
  assert.equal(cli(dir, ['next']).out, 'verify 1');
});

test('answer: an unknown id or option is a usage error; the blocked verb records a denied call', () => {
  const dir = begin({});
  assert.equal(cli(dir, ['answer', 'g9', 'yes']).code, 2);
  cli(dir, ['gate', 'other', '1', '--ask', 'q', '--options', 'a,b']);
  assert.equal(cli(dir, ['answer', 'g1', 'zzz']).code, 2);
  const b = cli(dir, ['blocked', '1', 'denied: gh pr view']);
  assert.equal(b.out, 'blocked 1: denied: gh pr view');
  assert.equal(b.code, 1);
  assert.equal(cli(dir, ['next']).code, 1);
});

test('answer push yes -> go, push no -> phase done; done push records the sha', () => {
  const dir = toPush(begin({ branch: 'feat-x' }));
  assert.equal(cli(dir, ['next']).code, 3);
  assert.equal(cli(dir, ['done', 'push', git(dir, 'rev-parse', 'HEAD')]).code, 1);
  assert.equal(cli(dir, ['answer', 'g1', 'yes']).code, 0);
  assert.equal(cli(dir, ['next']).out, 'gate push g1 go: git push origin feat-x');
  const head = git(dir, 'rev-parse', 'HEAD');
  assert.equal(cli(dir, ['done', 'push', head]).code, 0);
  const run = readRun(dir);
  assert.equal(run.pushed, head);
  assert.equal(run.phase, 'done');
  const no = toPush(begin({ branch: 'feat-z' }));
  cli(no, ['next']);
  cli(no, ['answer', 'g1', 'no']);
  assert.equal(readRun(no).phase, 'done');
  assert.equal(readRun(no).pushed, null);
});

// A node command for TEAM_NOTIFY that appends its three arguments to a marker file.
function notifier() {
  const dir = tmp();
  const marker = path.join(dir, 'marker.txt');
  const script = write(dir, 'notify.js', 'require("fs").appendFileSync(' + JSON.stringify(marker) + ', process.argv.slice(2).join("|") + "\\n");\n');
  return { marker, cmd: '"' + process.execPath + '" "' + script + '"' };
}
const needsHumanRun = () => begin({ unattended: true, text: plan({ steps: ['1. First — Size: S, needs-human: run gh pr view.', '2. Second — Size: S.'], batches: '- Batches: [1], [2]' }) });
function withNotify(cmd, fn) {
  const before = process.env.TEAM_NOTIFY;
  process.env.TEAM_NOTIFY = cmd;
  try { return fn(); } finally { if (before === undefined) delete process.env.TEAM_NOTIFY; else process.env.TEAM_NOTIFY = before; }
}

test('E10: TEAM_NOTIFY holding a node command that writes a marker file -> the marker appears once after two next calls on the same gate; status reads waiting-on-you', async () => {
  const { marker, cmd } = notifier();
  const dir = needsHumanRun();
  withNotify(cmd, () => {
    assert.equal(cli(dir, ['next']).code, 3);
    assert.equal(cli(dir, ['next']).code, 3);
  });
  for (let i = 0; i < 150 && !fs.existsSync(marker); i++) await new Promise(r => setTimeout(r, 100));
  const lines = fs.readFileSync(marker, 'utf8').split(/\r?\n/).filter(Boolean);
  assert.equal(lines.length, 1);
  const [folder, state, id] = lines[0].split('|');
  assert.ok(folder.endsWith(RUN_DIR), folder);
  assert.equal(state, 'waiting-on-you');
  assert.equal(id, 'g1');
  assert.match(cli(dir, ['status']).out, /^waiting on you/);
  assert.equal(readRun(dir).state, 'waiting-on-you');
  assert.ok(readRun(dir).waiting[0].notified_at);
});

test('F8: close before done prints next\'s line but records and notifies nothing; the following next pings once', async () => {
  const { marker, cmd } = notifier();
  const dir = needsHumanRun();
  withNotify(cmd, () => {
    const r = cli(dir, ['close']);
    assert.equal(r.code, 1);
    assert.match(r.out, /gate needs-human g1 wait: 1/);
    assert.equal(readRun(dir).waiting.length, 0, 'close saved nothing');
    assert.equal(cli(dir, ['next']).code, 3);
  });
  for (let i = 0; i < 150 && !fs.existsSync(marker); i++) await new Promise(r => setTimeout(r, 100));
  await new Promise(r => setTimeout(r, 500));
  const lines = fs.readFileSync(marker, 'utf8').split(/\r?\n/).filter(Boolean);
  assert.equal(lines.length, 1);
  assert.equal(readRun(dir).waiting.length, 1);
});

test('E10: TEAM_NOTIFY naming a missing command -> run.log has one notify failed line and status shows it', () => {
  const dir = needsHumanRun();
  withNotify('no-such-command-xyz', () => assert.equal(cli(dir, ['next']).code, 3));
  const log = fs.readFileSync(path.join(dir, RUN_DIR, 'run.log'), 'utf8').split(/\r?\n/).filter(l => l.includes('notify failed'));
  assert.equal(log.length, 1);
  assert.ok(log[0].includes('notify failed: no-such-command-xyz'), log[0]);
  assert.ok(cli(dir, ['status']).out.includes('notify failed: no-such-command-xyz'));
});
