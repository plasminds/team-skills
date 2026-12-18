const test = require('node:test');
const assert = require('node:assert/strict');
const { git, write, plan, repo, cli, step, result, readRun } = require('./helpers');

const BRIEF = '.council/plans/2026-12-18-x.md';
const short = sha => sha.slice(0, 7);

function begin(batches) {
  const dir = repo(plan({ batches: batches || '- Batches: [1, 2]' }));
  assert.equal(cli(dir, ['init', BRIEF]).code, 0);
  return dir;
}

// Drives a one-batch run (steps 1 and 2) to final-review's squash phase. → { dir, a, b }
function toSquash(dir, notes) {
  assert.match(cli(dir, ['next']).out, /^dispatch 1 1,2 /);
  const a = step(dir, '1');
  const b = step(dir, '2');
  assert.equal(cli(dir, ['done', '1', '--result', result(dir, 'result-1.md', ['1: ' + a, '2: ' + b])]).code, 0);
  assert.equal(cli(dir, ['done', 'verify', '1', 'green']).code, 0);
  const args = ['done', 'final-review'];
  if (notes) args.push('--notes', notes);
  assert.equal(cli(dir, args).code, 0);
  return { dir, a, b };
}

// Squash none, then the push gate answered no: phase done.
function finish(dir, gate) {
  assert.equal(cli(dir, ['done', 'squash', 'none']).code, 0);
  assert.equal(cli(dir, ['next']).code, 3);
  assert.equal(cli(dir, ['answer', gate || 'g1', 'no']).code, 0);
  assert.equal(readRun(dir).phase, 'done');
}

test('H1: close after a done run prints Status: executed, the Commits lines from the recorded shas, and the Final rerun line', () => {
  const dir = begin();
  const { a, b } = toSquash(dir, '.council/runs/2026-12-18-x-exec/notes.md');
  write(dir, '.council/runs/2026-12-18-x-exec/notes.md', 'first note\nsecond note\n');
  // No squash sha: one line per step.
  const r = cli(dir, ['done', 'squash', 'none']);
  assert.equal(r.code, 0);
  assert.equal(cli(dir, ['next']).code, 3);
  cli(dir, ['answer', 'g1', 'no']);
  assert.equal(cli(dir, ['close']).out, [
    'Status: executed', '## Execution', '### Commits', '- ' + short(a) + ' 1', '- ' + short(b) + ' 2',
    '### Reverted or blocked', '### Notes', '- first note', '- second note',
  ].join('\n'));
  assert.equal(cli(dir, ['close']).code, 0);

  // A squash sha: one line for the run, and the Final rerun line.
  const sq = begin();
  toSquash(sq);
  write(sq, 'squashed.txt', 'x\n');
  git(sq, 'add', '.');
  git(sq, 'commit', '-q', '-m', 'squashed');
  const head = git(sq, 'rev-parse', 'HEAD');
  assert.equal(cli(sq, ['done', 'squash', head]).code, 0);
  assert.equal(cli(sq, ['done', 'final-rerun', 'green', head, '--commands', 'node --test']).code, 0);
  assert.equal(cli(sq, ['next']).code, 3);
  cli(sq, ['answer', 'g1', 'no']);
  assert.equal(cli(sq, ['close']).out, [
    'Status: executed', '## Execution', '### Commits', '- ' + short(head) + ' 1, 2',
    '### Reverted or blocked', '### Notes', 'Final rerun: node --test green ' + short(head),
  ].join('\n'));
});

test('H1: close lists adopted commits as "adopted" when no squash sha is recorded (A1)', () => {
  const dir = begin();
  assert.match(cli(dir, ['next']).out, /^dispatch 1 1,2 /);
  write(dir, 'by-hand.txt', 'x\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'human hotfix');
  const stray = git(dir, 'rev-parse', 'HEAD');
  assert.equal(cli(dir, ['stop', '--now']).code, 0);
  assert.equal(cli(dir, ['resume']).code, 0);
  assert.equal(cli(dir, ['answer', 'g1', 'adopt']).code, 0);
  const a = step(dir, '1');
  const b = step(dir, '2');
  assert.equal(cli(dir, ['done', '1', '--result', result(dir, 'result-1.md', ['1: ' + a, '2: ' + b])]).code, 0);
  assert.equal(cli(dir, ['done', 'verify', '1', 'green']).code, 0);
  assert.equal(cli(dir, ['done', 'final-review']).code, 0);
  finish(dir, 'g2');
  assert.match(cli(dir, ['close']).out, new RegExp('### Commits\\n- \\w{7} 1\\n- \\w{7} 2\\n- ' + short(stray) + ' adopted\\n### Reverted'));
});

test('E6: close lists a parked footprint item with its undo line under Notes and an unreachable one under Reverted or blocked', () => {
  const dir = begin();
  toSquash(dir);
  assert.equal(cli(dir, ['park', '2', 'unreachable', 'a state no screen makes', '--undo', 'write the branch']).code, 0);
  assert.equal(cli(dir, ['park', '1', 'footprint', 'renamed the helper', '--undo', 'git revert abc']).code, 0);
  finish(dir);
  const out = cli(dir, ['close']).out;
  assert.match(out, /### Reverted or blocked\n- 2: parked unreachable — a state no screen makes — undo: write the branch\n### Notes\n- 1: footprint — renamed the helper — undo: git revert abc$/);
});

test('A2: close lists a dropped step as dropped (blocked: <reason>) and a needs-human skip as skipped (needs-human)', () => {
  const dir = repo(plan({ steps: ['1. First — Size: S.', '2. Second — Size: S, needs-human: run gh pr view.'], batches: '- Batches: [1], [2]' }));
  assert.equal(cli(dir, ['init', BRIEF, '--unattended']).code, 0);
  cli(dir, ['next']);
  const res = result(dir, 'result-1.md', ['1: blocked — needs a decision']);
  assert.equal(cli(dir, ['done', '1', '--result', res]).code, 3);
  assert.equal(cli(dir, ['answer', 'g1', 'drop']).code, 0);
  assert.equal(cli(dir, ['next']).out, 'verify 1');
  assert.equal(cli(dir, ['done', 'verify', '1', 'green']).code, 0);
  assert.equal(cli(dir, ['next']).out, 'gate needs-human g2 wait: 2');
  assert.equal(cli(dir, ['answer', 'g2', 'skip']).code, 0);
  assert.equal(cli(dir, ['next']).out, 'verify 2');
  assert.equal(cli(dir, ['done', 'verify', '2', 'green']).code, 0);
  assert.equal(cli(dir, ['done', 'final-review']).code, 0);
  finish(dir, 'g3');
  assert.match(cli(dir, ['close']).out, /### Reverted or blocked\n- 1: dropped \(blocked: needs a decision\)\n- 2: skipped \(needs-human\)\n### Notes/);
});

test('E:31: close on a dropped run prints Status: stopped — final rerun red and the dropped line', () => {
  const dir = begin();
  toSquash(dir);
  write(dir, 'squashed.txt', 'x\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'squashed');
  const head = git(dir, 'rev-parse', 'HEAD');
  cli(dir, ['done', 'squash', head]);
  assert.equal(cli(dir, ['done', 'final-rerun', 'red', head, '--commands', 'node --test']).code, 3);
  assert.equal(cli(dir, ['answer', 'g1', 'drop']).code, 0);
  assert.equal(cli(dir, ['close']).out, [
    'Status: stopped — final rerun red', '## Execution', '### Commits', '- ' + short(head) + ' 1, 2',
    '### Reverted or blocked', '- dropped — final rerun red, branch left unmerged', '### Notes',
    'Final rerun: node --test red ' + short(head),
  ].join('\n'));
});

test('H1: close before done prints next\'s line, exit 1, and writes no file outside the run folder', () => {
  const dir = begin();
  const before = git(dir, 'status', '--porcelain', '--ignored');
  const r = cli(dir, ['close']);
  assert.equal(r.code, 1);
  assert.equal(r.out, 'dispatch 1 1,2 sonnet brief=.council/runs/2026-12-18-x-exec/brief-1.md result=.council/runs/2026-12-18-x-exec/result-1.md');
  assert.equal(git(dir, 'status', '--porcelain', '--ignored'), before);
  assert.equal(readRun(dir).batches[0].status, 'pending');
});
