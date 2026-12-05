const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { repo, run } = require('./helpers');

const D = '.council/decisions/';
const P = '.council/plans/';
const LEGEND = 'legend: no status = written before `approved` existed';
const dec = (status, extra) => '# D\nStatus: ' + status + '\n' + (extra || '') + '\nbody\n';
const plan = (decision, status) => '# Plan\n' + (status ? 'Status: ' + status + '\n' : '') + '_From debate decision: ' + decision + '_\n';
// Runs `index` over both folders of a repo made from `files`.
const index = files => run('index', repo(files), ['.council/decisions', '.council/plans']);

test('E8: an executed plan names a decision with no key → header missing, with the line to add; exit 0', () => {
  const r = index({ [D + 'd.md']: dec('decided 2026-12-05'), [P + 'p.md']: plan(D + 'd.md', 'executed') });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.out.split('\n'), [
    LEGEND,
    'decided  ' + D + 'd.md  header missing → add: Implemented by: ' + P + 'p.md  (2026-12-05)',
    '  executed  ' + P + 'p.md'
  ]);
});

test('E8, settled: an approved plan or a stopped plan under a decision with no key → no flag', () => {
  for (const status of ['approved', 'stopped — final rerun red']) {
    const r = index({ [D + 'd.md']: dec('decided'), [P + 'p.md']: plan(D + 'd.md', status) });
    assert.equal(r.code, 0, r.out);
    assert.ok(!r.out.includes('header missing'), r.out);
    assert.ok(r.out.split('\n').includes('  ' + status.split(' ')[0] + '  ' + P + 'p.md'), r.out);
  }
});

test('E9: the key names x.md, and x.md names another decision → key disagrees; x.md listed under its own decision; exit 1', () => {
  const r = index({
    [D + 'a.md']: dec('decided', 'Implemented by: ' + P + 'x.md'),
    [D + 'b.md']: dec('decided', 'Implemented by: ' + P + 'x.md'),
    [P + 'x.md']: plan(D + 'b.md', 'executed')
  });
  assert.equal(r.code, 1);
  const out = r.out.split('\n');
  assert.equal(out[1], 'decided  ' + D + 'a.md  key disagrees: names ' + P + 'x.md, which does not name this decision');
  assert.equal(out[2], 'decided  ' + D + 'b.md');
  assert.equal(out[3], '  executed  ' + P + 'x.md');
  assert.equal(out.length, 4);
});

test('E9, second case: an executed plan naming the decision is missing from the key → key disagrees: misses', () => {
  const r = index({
    [D + 'd.md']: dec('decided', 'Implemented by: ' + P + 'a.md'),
    [P + 'a.md']: plan(D + 'd.md', 'executed'),
    [P + 'b.md']: plan(D + 'd.md', 'executed')
  });
  assert.equal(r.code, 1);
  assert.ok(r.out.split('\n').includes('decided  ' + D + 'd.md  key disagrees: misses ' + P + 'b.md'), r.out);
});

test('E10: a plan whose decision path is on line 13 → under no decision, the last group; exit 0', () => {
  const text = '# Plan\nStatus: executed\n' + '\n'.repeat(10) + '_From debate decision: ' + D + 'd.md_\n';
  assert.equal(text.split('\n').findIndex(l => l.includes(D)), 12);
  const r = index({ [D + 'd.md']: dec('decided'), [P + 'p.md']: text });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.out.split('\n'), [LEGEND, 'decided  ' + D + 'd.md', 'no decision', '  executed  ' + P + 'p.md']);
});

test('E12: a plan with no Status line → no status; the legend is line 1; approved appears nowhere', () => {
  const r = index({ [D + 'd.md']: dec('decided'), [P + 'p.md']: plan(D + 'd.md') });
  assert.equal(r.code, 0, r.out);
  const out = r.out.split('\n');
  assert.equal(out[0], LEGEND);
  assert.ok(out.includes('  no status  ' + P + 'p.md'), r.out);
  assert.equal(out.slice(1).join('\n').includes('approved'), false);
});

test('A3: Superseded by prints superseded with the Status value as note; a dated status prints its first word and (date)', () => {
  const r = index({
    [D + 's.md']: dec('decided 2026-11-04', 'Superseded by: ' + D + 'n.md'),
    [D + 'n.md']: dec('decided 2026-12-05')
  });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.out.split('\n'), [
    LEGEND,
    'decided  ' + D + 'n.md  (2026-12-05)',
    'superseded  ' + D + 's.md  (decided 2026-11-04)'
  ]);
});

test('Review Focus 1: a key A.md, B.md with both executed and both naming the decision → no flag', () => {
  const r = index({
    [D + 'd.md']: dec('decided', 'Implemented by: ' + P + 'a.md, ' + P + 'b.md'),
    [P + 'a.md']: plan(D + 'd.md', 'executed'),
    [P + 'b.md']: plan(D + 'd.md', 'executed')
  });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.out.split('\n'), [LEGEND, 'decided  ' + D + 'd.md', '  executed  ' + P + 'a.md', '  executed  ' + P + 'b.md']);
});

test('Review Focus 2: a plan naming two decisions is listed under the first only', () => {
  const text = '# Plan\nStatus: executed\n' + D + 'a.md and ' + D + 'b.md\n';
  const r = index({ [D + 'a.md']: dec('decided'), [D + 'b.md']: dec('decided'), [P + 'p.md']: text });
  const out = r.out.split('\n');
  assert.deepEqual(out.slice(1), ['decided  ' + D + 'a.md  header missing → add: Implemented by: ' + P + 'p.md', '  executed  ' + P + 'p.md', 'decided  ' + D + 'b.md']);
});

test('Review Focus 3: files inside a decision *-sources folder are never listed', () => {
  const r = index({ [D + 'd.md']: dec('decided'), [D + 'd-sources/evidence.md']: '# evidence\n' });
  assert.deepEqual(r.out.split('\n'), [LEGEND, 'decided  ' + D + 'd.md']);
});

test('Review Focus 4: a suffixed plan status prints its first word', () => {
  const r = index({ [D + 'd.md']: dec('decided', 'Implemented by: ' + P + 'p.md'), [P + 'p.md']: plan(D + 'd.md', 'executed — step 9 red') });
  assert.equal(r.code, 0, r.out);
  assert.ok(r.out.split('\n').includes('  executed  ' + P + 'p.md'), r.out);
});

test('header missing lists two plans, sorted by name, joined by ", "', () => {
  const r = index({
    [D + 'overhaul-direction.md']: dec('decided'),
    [P + '2026-11-11-overhaul-slice-2.md']: plan(D + 'overhaul-direction.md', 'executed'),
    [P + '2026-11-10-overhaul-direction.md']: plan(D + 'overhaul-direction.md', 'executed')
  });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out.split('\n')[1], 'decided  ' + D + 'overhaul-direction.md  header missing → add: Implemented by: '
    + P + '2026-11-10-overhaul-direction.md, ' + P + '2026-11-11-overhaul-slice-2.md');
});

test('a suffixed Status with a backticked Superseded by prints superseded, the whole value as note, and still gets header missing, flags in order', () => {
  const r = index({
    [D + 'd.md']: '# D\nStatus: decided 2026-11-04 — replaced\nSuperseded by: `' + D + 'n.md`\n',
    [P + 'p.md']: plan(D + 'd.md', 'executed')
  });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out.split('\n')[1], 'superseded  ' + D + 'd.md  header missing → add: Implemented by: ' + P + 'p.md  (decided 2026-11-04 — replaced)');
});

test('a stopped plan and an unlabelled plan name one decision: the add line names only the unlabelled one; the stopped plan is listed', () => {
  const r = index({
    [D + 'd.md']: dec('decided'),
    [P + 'a.md']: plan(D + 'd.md', 'stopped — reason'),
    [P + 'b.md']: plan(D + 'd.md')
  });
  const out = r.out.split('\n');
  assert.equal(out[1], 'decided  ' + D + 'd.md  header missing → add: Implemented by: ' + P + 'b.md');
  assert.deepEqual(out.slice(2), ['  stopped  ' + P + 'a.md', '  no status  ' + P + 'b.md']);
});

test('a decision with no sources folder is listed; a subfolder of the plans folder is skipped', () => {
  const r = index({ [D + 'd.md']: dec('decided'), [P + 'sub/inner.md']: plan(D + 'd.md', 'executed'), [P + 'p.md']: plan(D + 'd.md', 'approved') });
  assert.equal(r.code, 0, r.out);
  assert.ok(!r.out.includes('inner.md'), r.out);
  assert.deepEqual(r.out.split('\n'), [LEGEND, 'decided  ' + D + 'd.md', '  approved  ' + P + 'p.md']);
});

test('usage: index with no file → exit 2', () => {
  const r = run('index', repo({ 'a.md': 'x\n' }), []);
  assert.equal(r.code, 2);
  assert.match(r.err, /usage:.*index/);
});

test('K11: a run writes nothing', () => {
  const dir = repo({ [D + 'd.md']: dec('decided'), [P + 'p.md']: plan(D + 'd.md', 'executed') });
  const list = () => fs.readdirSync(dir, { recursive: true }).filter(f => !f.split(path.sep).includes('.git')).sort();
  const before = list();
  const r = run('index', dir, ['.council/decisions', '.council/plans']);
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(list(), before);
});

test('a missing plans folder counts as empty: the decision is listed; exit 0', () => {
  const r = index({ [D + 'd.md']: dec('decided') });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.out.split('\n'), [LEGEND, 'decided  ' + D + 'd.md']);
});

test('neither folder exists: the legend line only; exit 0', () => {
  const r = index({ 'README.md': '# x\n' });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.out.split('\n'), [LEGEND]);
});
