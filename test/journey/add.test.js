const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { record, normalRepo, bareRepo, run, git } = require('./helpers.js');

const subjectOf = (root, slug) => {
  const r = run('new', [slug, 'Subject ' + slug], root);
  assert.strictEqual(r.code, 0, r.out);
};
const readSubject = (home, slug) => JSON.parse(fs.readFileSync(path.join(home, '.council', 'journeys', slug, 'subject.json'), 'utf8'));
const proposed = res => res.lines.map(l => l.split('\t')[1]).sort();

test('E2: add proposes the decision and both plans naming it, never an unrelated plan', () => {
  const r = normalRepo('invoices', 'main');
  const dec = '.council/decisions/2026-11-10-overhaul-direction.md';
  record(r.dir, dec, '# Decision — overhaul direction\nImplemented by: none\n');
  record(r.dir, '.council/plans/2026-11-10-overhaul-direction.md', '# Plan — overhaul\n_From debate decision: ' + dec + '_\n');
  record(r.dir, '.council/plans/2026-11-11-overhaul-slice-2.md', '# Plan — slice 2\n_From debate decision: ' + dec + '_\n');
  record(r.dir, '.council/plans/2026-11-12-order-export.md', '# Plan — order export\n');
  const slug = '2026-11-10-overhaul-direction';
  subjectOf(r.dir, slug);
  const res = run('add', [slug, r.dir], r.dir);
  assert.strictEqual(res.code, 0, res.out);
  assert.deepStrictEqual(proposed(res), [dec, '.council/plans/2026-11-10-overhaul-direction.md', '.council/plans/2026-11-11-overhaul-slice-2.md']);
  assert.strictEqual(res.lines[0].split('\t')[0], 'decision');
  assert.strictEqual(readSubject(r.dir, slug).members.length, 0);
  const conf = run('add', [slug, r.dir, '--confirm', ...proposed(res)], r.dir);
  assert.strictEqual(conf.code, 0, conf.out);
  const s = readSubject(r.dir, slug);
  assert.strictEqual(s.members.length, 1);
  assert.strictEqual(s.members[0].records.length, 3);
});

test('bare worktree: review, plan, decision, gate and acceptance are all proposed', () => {
  const r = bareRepo('invoices', '412-invoice-dates');
  const dec = '.council/decisions/2026-12-09-invoice-dates.md';
  const plan = '.council/plans/2026-12-09-invoice-dates.md';
  const rev = '.council/reviews/2026-12-10-412-sweep.md';
  record(r.dir, dec, '# Decision — invoice dates\nImplemented by: ' + plan + '\n');
  record(r.dir, plan, '# Plan — invoice dates\n_From debate decision: ' + dec + '_\n');
  record(r.dir, rev, '# Review — 412 sweep\nScope: branch `412-invoice-dates`\nIntent source: `' + plan + '`, `' + dec + '`\n');
  record(r.dir, '.council/gates/2026-12-10-412-sweep.gate.json', JSON.stringify({ title: 'Gate — 412 sweep', source: rev, items: [{ source: 'test/x.js:14' }] }));
  record(r.dir, '.council/acceptance/412/412.acceptance.json', JSON.stringify({ title: 'Acceptance — 412', branch: '412-invoice-dates' }));
  subjectOf(r.dir, 'invoice-dates-zzz');
  const res = run('add', ['invoice-dates-zzz', r.dir], r.dir);
  assert.strictEqual(res.code, 0, res.out);
  assert.deepStrictEqual(res.lines.map(l => l.split('\t')[0]), ['decision', 'plan', 'gate', 'review', 'acceptance']);
  assert.strictEqual(res.lines.length, 5);
});

test('real shapes: v2 branch review, item-only gate source are not proposed; confirm twice keeps one member', () => {
  const r = bareRepo('invoices', '412-invoice-dates');
  record(r.dir, '.council/plans/2026-12-09-invoice-dates.md', '# Plan — invoice dates\n');
  record(r.dir, '.council/reviews/2026-12-10-other.md', '# Review — other\nScope: branch `412-invoice-dates-v2`\n');
  record(r.dir, '.council/gates/2026-12-10-other.gate.json', JSON.stringify({ title: 'Gate', source: 'elsewhere.md', items: [{ source: '.council/plans/2026-12-09-invoice-dates.md' }] }));
  subjectOf(r.dir, '2026-12-09-invoice-dates');
  const res = run('add', ['2026-12-09-invoice-dates', r.dir], r.dir);
  assert.deepStrictEqual(proposed(res), ['.council/plans/2026-12-09-invoice-dates.md']);
  const p = '.council/plans/2026-12-09-invoice-dates.md';
  run('add', ['2026-12-09-invoice-dates', r.dir, '--confirm', p], r.dir);
  const again = run('add', ['2026-12-09-invoice-dates', r.dir, '--confirm', p], r.dir);
  assert.strictEqual(again.code, 0, again.out);
  const s = readSubject(r.container, '2026-12-09-invoice-dates');
  assert.strictEqual(s.members.length, 1);
  assert.strictEqual(s.members[0].records.length, 1);
  assert.strictEqual(s.members[0].common, r.bare);
  assert.strictEqual(s.members[0].branch, '412-invoice-dates');
  assert.match(s.members[0].lastSha, /^[0-9a-f]{40}$/);
});

test('Review Focus: a normal clone stores an absolute common and name orders; P10: paths are relative', () => {
  const r = normalRepo('orders', '88-order-totals');
  record(r.dir, '.council/plans/2026-12-01-order-totals.md', '# Plan — order totals\nStatus: draft\n');
  record(r.dir, '.council/reviews/2026-12-02-totals.md', '# Review — totals\nScope: branch `88-order-totals`\n');
  subjectOf(r.dir, 'order-totals');
  const res = run('add', ['order-totals', r.dir, '--ticket', 'orders#88', '--confirm', '.council/plans/2026-12-01-order-totals.md', path.join(r.dir, '.council/reviews/2026-12-02-totals.md')], r.dir);
  assert.strictEqual(res.code, 0, res.out);
  const s = readSubject(r.dir, 'order-totals');
  const m = s.members[0];
  assert.strictEqual(m.common, path.join(r.dir, '.git'));
  assert.ok(path.isAbsolute(m.common));
  assert.strictEqual(m.name, 'orders');
  assert.strictEqual(m.ticket, 'orders#88');
  assert.ok(m.records.length === 2 && m.records.every(x => !x.path.startsWith('/')));
  assert.deepStrictEqual(m.records.map(x => x.kind).sort(), ['plan', 'review']);
});

test('confirm of a path that is not a record exits 1 naming the path', () => {
  const r = normalRepo('orders', 'main');
  record(r.dir, '.council/schemas/x.html', '<p>x</p>');
  subjectOf(r.dir, 'order-totals');
  const res = run('add', ['order-totals', r.dir, '--confirm', '.council/schemas/x.html'], r.dir);
  assert.strictEqual(res.code, 1);
  assert.match(res.out, /\.council\/schemas\/x\.html: not a record: it is not in \.council\/, not an \.md under docs\/ and not an \.md the branch changed/);
});

test('E11: attach stores one entry with title, member and relative path; twice keeps one; outside exits 1', () => {
  const r = normalRepo('orders', 'main');
  record(r.dir, '.council/plans/2026-12-01-order-totals.md', '# Plan — order totals\n');
  record(r.dir, '.claude/rules/invoices.md', 'intro\n# Invoice rules\nbody\n');
  subjectOf(r.dir, 'order-totals');
  run('add', ['order-totals', r.dir, '--confirm', '.council/plans/2026-12-01-order-totals.md'], r.dir);
  const file = path.join(r.dir, '.claude/rules/invoices.md');
  assert.strictEqual(run('attach', ['order-totals', file], r.dir).code, 0);
  assert.strictEqual(run('attach', ['order-totals', file], r.dir).code, 0);
  const s = readSubject(r.dir, 'order-totals');
  assert.strictEqual(s.attached.length, 1);
  assert.deepStrictEqual([s.attached[0].member, s.attached[0].path, s.attached[0].title], ['orders', '.claude/rules/invoices.md', 'Invoice rules']);
  assert.match(s.attached[0].date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(!s.attached[0].path.startsWith('/'));
  const other = normalRepo('payments', 'main');
  record(other.dir, 'notes.md', '# N\n');
  const out = run('attach', ['order-totals', path.join(other.dir, 'notes.md')], r.dir);
  assert.strictEqual(out.code, 1);
  assert.match(out.out, /not inside a member worktree/);
  const gone = run('attach', ['order-totals', path.join(r.dir, 'missing.md')], r.dir);
  assert.strictEqual(gone.code, 1);
  assert.match(gone.out, /not found/);
});

test('detach removes a record, a member, an attached path; an unknown target exits 1', () => {
  const r = normalRepo('orders', 'main');
  const rev = '.council/reviews/2026-12-02-totals.md';
  record(r.dir, rev, '# Review — totals\n');
  record(r.dir, '.council/plans/2026-12-01-order-totals.md', '# Plan\n');
  record(r.dir, '.claude/rules/invoices.md', '# Invoice rules\n');
  subjectOf(r.dir, 'order-totals');
  run('add', ['order-totals', r.dir, '--confirm', rev, '.council/plans/2026-12-01-order-totals.md'], r.dir);
  run('attach', ['order-totals', path.join(r.dir, '.claude/rules/invoices.md')], r.dir);
  assert.strictEqual(run('detach', ['order-totals', rev], r.dir).code, 0);
  let s = readSubject(r.dir, 'order-totals');
  assert.deepStrictEqual([s.members.length, s.members[0].records.length], [1, 1]);
  assert.strictEqual(run('detach', ['order-totals', path.join(r.dir, '.claude/rules/invoices.md')], r.dir).code, 0);
  assert.strictEqual(readSubject(r.dir, 'order-totals').attached.length, 0);
  const unknown = run('detach', ['order-totals', 'nothing'], r.dir);
  assert.strictEqual(unknown.code, 1);
  assert.match(unknown.out, /nothing: not in order-totals/);
  assert.strictEqual(run('detach', ['order-totals', 'orders'], r.dir).code, 0);
  s = readSubject(r.dir, 'order-totals');
  assert.strictEqual(s.members.length, 0);
});

// A branch that holds council records, docs, changed notes and a rename; the base holds notes/old.md.
function docsRepo() {
  const r = bareRepo('invoices', '412-invoice-dates', { 'notes/old.md': '# Old notes\n' });
  record(r.dir, '.council/plans/2026-12-09-invoice-dates.md', '# Plan — invoice dates\n');
  record(r.dir, '.council/reviews/2026-12-10-412-sweep.md', '# Review — 412 sweep\nScope: branch `412-invoice-dates`\n');
  record(r.dir, 'docs/superpowers/plans/2026-12-07-x.md', '# X plan\n');
  record(r.dir, 'docs/superpowers/specs/2026-12-07-x-design.md', '# X design\n');
  record(r.dir, 'docs/guide/setup.md', '# Setup\n');
  record(r.dir, 'docs/img/logo.png', 'png');
  record(r.dir, 'notes/todo.md', '# Todo\n');
  record(r.dir, 'CLAUDE.md', '# Rules\n');
  git(r.dir, 'add', '.');
  git(r.dir, 'mv', 'notes/old.md', 'notes/new.md');
  git(r.dir, 'commit', '-q', '-m', 'branch work');
  record(r.dir, 'scratch/u.md', '# Untracked\n');
  return r;
}

test('add proposes .council/, then docs/, then the branch-changed .md, each path once', () => {
  const r = docsRepo();
  subjectOf(r.dir, 'invoice-dates');
  const res = run('add', ['invoice-dates', r.dir], r.dir);
  assert.strictEqual(res.code, 0, res.out);
  assert.deepStrictEqual(res.lines.map(l => l.split('\t').slice(0, 2).join(' ')), [
    'plan .council/plans/2026-12-09-invoice-dates.md',
    'review .council/reviews/2026-12-10-412-sweep.md',
    'plan docs/superpowers/plans/2026-12-07-x.md',
    'spec docs/superpowers/specs/2026-12-07-x-design.md',
    'document docs/guide/setup.md',
    'document CLAUDE.md',
    'document notes/new.md',
    'document notes/todo.md',
  ]);
});

test('add with no base branch resolving prints .council/ and docs/ only', () => {
  const r = normalRepo('invoices', 'trunk');
  record(r.dir, '.council/plans/2026-12-09-invoice-dates.md', '# Plan — invoice dates\n');
  record(r.dir, 'docs/guide/setup.md', '# Setup\n');
  record(r.dir, 'notes/todo.md', '# Todo\n');
  git(r.dir, 'add', '.');
  git(r.dir, 'commit', '-q', '-m', 'work');
  subjectOf(r.dir, 'invoice-dates');
  const res = run('add', ['invoice-dates', r.dir], r.dir);
  assert.strictEqual(res.code, 0, res.out);
  assert.deepStrictEqual(proposed(res), ['.council/plans/2026-12-09-invoice-dates.md', 'docs/guide/setup.md']);
});

test('K1: documents reach the subject only on confirm, with their kinds; an untracked file is refused', () => {
  const r = docsRepo();
  subjectOf(r.dir, 'invoice-dates');
  run('add', ['invoice-dates', r.dir], r.dir);
  assert.strictEqual(readSubject(r.container, 'invoice-dates').members.length, 0);
  const paths = ['docs/superpowers/plans/2026-12-07-x.md', 'docs/superpowers/specs/2026-12-07-x-design.md', 'notes/todo.md'];
  const conf = run('add', ['invoice-dates', r.dir, '--confirm', ...paths], r.dir);
  assert.strictEqual(conf.code, 0, conf.out);
  const recs = readSubject(r.container, 'invoice-dates').members[0].records;
  assert.deepStrictEqual(recs.map(x => [x.kind, x.path]), [['plan', paths[0]], ['spec', paths[1]], ['document', paths[2]]]);
  assert.strictEqual(run('add', ['invoice-dates', r.dir, '--confirm', 'scratch/u.md'], r.dir).code, 1);
});
