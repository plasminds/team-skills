const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { git, tmp, record, normalRepo, bareRepo, run } = require('./helpers.js');

test('K9: new from a bare layout worktree lands beside .bare', () => {
  const r = bareRepo('invoices', '412-invoice-dates');
  const res = run('new', ['2026-12-09-invoice-dates', 'Invoice due dates'], r.dir);
  assert.strictEqual(res.code, 0, res.out);
  const file = path.join(r.container, '.council', 'journeys', '2026-12-09-invoice-dates', 'subject.json');
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepStrictEqual([s.slug, s.title, s.members, s.attached], ['2026-12-09-invoice-dates', 'Invoice due dates', [], []]);
  assert.match(s.created, /^\d{4}-\d{2}-\d{2}$/);
});

test('K9: new from a normal clone lands in its .council/journeys', () => {
  const r = normalRepo('orders', '88-order-totals');
  const res = run('new', ['order-totals', 'Order totals'], r.dir);
  assert.strictEqual(res.code, 0, res.out);
  assert.ok(fs.existsSync(path.join(r.dir, '.council', 'journeys', 'order-totals', 'subject.json')));
});

test('E3: slug prints the newest plan name, without .exec.md files', () => {
  const r = normalRepo('invoices', 'main');
  record(r.dir, '.council/plans/2026-11-10-invoice-dates.md', 'x');
  record(r.dir, '.council/plans/2026-11-11-invoice-dates-slice-2.md', 'x');
  record(r.dir, '.council/plans/2026-11-12-invoice-dates-slice-2.exec.md', 'x');
  assert.strictEqual(run('slug', [r.dir], r.dir).out, '2026-11-11-invoice-dates-slice-2');
});

test('E3: slug falls back to the branch with slashes turned into dashes', () => {
  const r = normalRepo('invoices', '412/invoice-dates');
  assert.strictEqual(run('slug', [r.dir], r.dir).out, '412-invoice-dates');
  assert.strictEqual(run('new', [run('slug', [r.dir], r.dir).out, 'T'], r.dir).code, 0);
});

test('new twice exits 1 with "subject <slug> exists"; list prints slug and title', () => {
  const r = normalRepo('orders', 'main');
  assert.strictEqual(run('new', ['order-totals', 'Order totals'], r.dir).code, 0);
  const again = run('new', ['order-totals', 'Other'], r.dir);
  assert.strictEqual(again.code, 1);
  assert.match(again.out, /subject order-totals exists/);
  assert.strictEqual(run('list', [], r.dir).out, 'order-totals  Order totals');
});

test('new rejects a slug that is not lowercase words and dashes', () => {
  const r = normalRepo('orders', 'main');
  assert.strictEqual(run('new', ['Bad Slug', 'T'], r.dir).code, 2);
});

test('list with no subject prints nothing and exits 0', () => {
  const r = normalRepo('orders', 'main');
  const res = run('list', [], r.dir);
  assert.deepStrictEqual([res.code, res.out], [0, '']);
});

test('Review Focus: --root at a bare container or outside any repo exits 2', () => {
  const r = bareRepo('invoices', '412-invoice-dates');
  const a = run('list', [], r.container);
  assert.strictEqual(a.code, 2);
  assert.match(a.out, /not inside a git repository/);
  const b = run('list', [], tmp());
  assert.strictEqual(b.code, 2);
  assert.match(b.out, /not inside a git repository/);
});

test('a wrong command prints usage and exits 2', () => {
  const r = normalRepo('orders', 'main');
  const res = run('bogus', [], r.dir);
  assert.strictEqual(res.code, 2);
  assert.match(res.out, /usage/);
});
