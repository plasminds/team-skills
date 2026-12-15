const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { EXPLAIN, FOLDER, repo, write, commit, git, lines, svg, source, explanation, swap, check } = require('./helpers');

const has = (r, re) => r.lines.some(l => re.test(l));
const REMINDER = 'src/invoices/reminder.js';

// A repo and the full source, written and ready to be checked.
function setup(edit, figures) {
  const { dir, sha } = repo();
  explanation(dir, edit ? edit(source(sha)) : source(sha), figures);
  return { dir, sha };
}

test('a full source with every tag form, an overview and a swimlane passes with exit 0', () => {
  const { dir } = setup();
  const r = check(dir);
  assert.strictEqual(r.code, 0, r.out);
  assert.match(r.lines[r.lines.length - 1], /^stale: 0 later changes; 0 cited files changed since [0-9a-f]{7}$/);
});

test('E5: a cite past the last line fails naming the claim; the last line passes, one past fails', () => {
  const at = n => setup(s => swap(s, REMINDER + ':18-24', REMINDER + ':' + n)).dir;
  const past = check(at(120));
  assert.strictEqual(past.code, 1);
  assert.ok(has(past, /: T2: `src\/invoices\/reminder\.js:120` past EOF at [0-9a-f]{7} \(98 lines\)$/), past.out);
  assert.strictEqual(check(at(98)).code, 0);
  assert.strictEqual(check(at(99)).code, 1);
});

test('E5: the check reads the stamped sha, not the working tree grown past the cite', () => {
  const { dir } = setup(s => swap(s, REMINDER + ':18-24', REMINDER + ':120'));
  write(dir, { [REMINDER]: lines(300) });
  const r = check(dir);
  assert.strictEqual(r.code, 1);
  assert.ok(has(r, /T2: .*past EOF at [0-9a-f]{7} \(98 lines\)/), r.out);
});

test('E8: a cited file git mv-ed in a later commit still passes at the stamp, and the stale line lists it', () => {
  const { dir } = setup();
  fs.mkdirSync(path.join(dir, 'src/billing'), { recursive: true });
  git(dir, 'mv', REMINDER, 'src/billing/reminder.js');
  commit(dir, 'move reminder');
  const r = check(dir);
  assert.strictEqual(r.code, 0, r.out);
  assert.ok(has(r, /^stale: 1 later changes; 1 cited files changed since [0-9a-f]{7}: src\/invoices\/reminder\.js$/), r.out);
});

test('a bare file name resolves by basename at the stamp; an ambiguous or unknown one is not found', () => {
  const { dir, sha } = repo();
  write(dir, { 'src/other/ship.js': lines(5) });
  const sha2 = commit(dir, 'second ship.js');
  explanation(dir, swap(source(sha2), 'src/orders/ship.js:7', 'ship.js:7'));
  const dup = check(dir);
  assert.ok(has(dup, /T4: `ship\.js:7` not found at/), dup.out);
  explanation(dir, swap(source(sha), 'src/orders/ship.js:7', 'refund.js:7'));
  assert.strictEqual(check(dir).code, 0);
  explanation(dir, swap(source(sha), 'src/orders/ship.js:7', 'nothere.js:7'));
  assert.ok(has(check(dir), /T4: `nothere\.js:7` not found at/));
});

test('a cite in What I could not establish past EOF fails', () => {
  const { dir } = setup(s => swap(s, 'refund.js:88', 'refund.js:101'));
  const r = check(dir);
  assert.strictEqual(r.code, 1);
  assert.ok(has(r, /`src\/orders\/refund\.js:101` past EOF at [0-9a-f]{7} \(100 lines\)/), r.out);
});

test('E3: a step naming a claim that does not exist fails naming T9', () => {
  const r = check(setup(s => swap(s, '[unverified] (T7)', '[unverified] (T9)')).dir);
  assert.strictEqual(r.code, 1);
  assert.ok(has(r, /step 5: T9 is not a claim at level 2$/), r.out);
});

test('E3: a step resting on a the-human, unverified, data or contested claim without its mark fails', () => {
  for (const [from, to, mark] of [
    ['[the human] [gap] (T2, T3)', '[gap] (T2, T3)', 'the human'],
    ['[unverified] (T7)', '(T7)', 'unverified'],
    ['[data] (T6)', '(T6)', 'data'],
    ['[contested] (T8)', '(T8)', 'contested'],
  ]) {
    const r = check(setup(s => swap(s, from, to)).dir);
    assert.strictEqual(r.code, 1, mark);
    assert.ok(has(r, new RegExp('rests on T\\d \\(' + mark + '\\) without \\[' + mark + '\\]')), mark + '\n' + r.out);
  }
});

test('steps numbered 1 then 3 fail naming "step 3 follows 1"', () => {
  const r = check(setup(s => swap(s, '2. The code waits', '3. The code waits')).dir);
  assert.strictEqual(r.code, 1);
  assert.ok(has(r, /step 3 follows 1$/), r.out);
});

test('E2: the step holding the code, the human and the gap passes', () => {
  const r = check(setup().dir);
  assert.strictEqual(r.code, 0, r.out);
});

test('E6: a contested claim that What I could not establish does not name fails; named, it passes', () => {
  const unlisted = check(setup(s => swap(s, '- T8 — contested: the refund path cancels after shipping (`src/orders/refund.js:88`)', '- an open point')).dir);
  assert.strictEqual(unlisted.code, 1);
  assert.ok(has(unlisted, /T8 is contested but not listed under What I could not establish$/), unlisted.out);
  assert.strictEqual(check(setup().dir).code, 0);
});

// Ten claims, one cite each, a step on the first.
function tenClaims(sha, ids, open) {
  return [
    '# Why is an order cancelled?', 'Read at ' + sha + ', 2026-12-12', '', '## business',
    ids.includes('T1') ? '1. The first thing. [contested] (T1)' : '1. The tenth thing. [contested] (T10)',
    '', '## tech',
    ...ids.map(id => '- **' + id + '** A claim. — `src/orders/cancel.js:1`; contested'), '',
    '## What I could not establish', '- ' + open + ' — contested: seen elsewhere', '',
  ].join('\n');
}

test('T1 vs T10: with ten claims, T1 contested and only T10 named, T1 fails "not listed" and T10 is not taken for it', () => {
  const { dir, sha } = repo();
  explanation(dir, tenClaims(sha, ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10'], 'T10'));
  const r = check(dir);
  assert.strictEqual(r.code, 1);
  assert.ok(has(r, /: T1 is contested but not listed under/), r.out);
  assert.ok(!has(r, /: T10 is contested but not listed/), r.out);
});

test('T1 vs T10: a step on T1 when only T10 is a claim fails "T1 is not a claim", and T10 does not', () => {
  const { dir, sha } = repo();
  explanation(dir, tenClaims(sha, ['T10'], 'T10').replace('(T10)', '(T1, T10)'));
  const r = check(dir);
  assert.strictEqual(r.code, 1);
  assert.ok(has(r, /step 1: T1 is not a claim at level 2$/), r.out);
  assert.ok(!has(r, /T10 is not a claim/), r.out);
});

test('stale: two later commits changing 2 of 4 cited files read "2 later changes; 2 cited files changed" with both paths', () => {
  const { dir, sha } = repo();
  explanation(dir, source(sha));
  write(dir, { 'src/orders/cancel.js': lines(61) });
  commit(dir, 'edit cancel', ['src/orders/cancel.js']);
  write(dir, { 'src/orders/refund.js': lines(101) });
  commit(dir, 'edit refund', ['src/orders/refund.js']);
  const r = check(dir);
  const last = r.lines[r.lines.length - 1];
  assert.match(last, new RegExp('^stale: 2 later changes; 2 cited files changed since ' + sha.slice(0, 7) + ': '));
  assert.ok(last.includes('src/orders/cancel.js') && last.includes('src/orders/refund.js'), last);
  assert.ok(!last.includes('ship.js') && !last.includes('reminder.js'), last);
});

test('stale: with no code cite, a later commit changing a file reads "0 cited files changed", not every file', () => {
  const { dir, sha } = repo();
  const noCode = source(sha)
    .replace(/ — `[^`]+`(; contested)?$/gm, (m, c) => (c ? ' — unverified; contested' : ' — unverified'))
    .replace('; `src/orders/ship.js:7`', '')
    .replace(/\(`src\/orders\/refund\.js:88`\)/, '(nothing found)');
  explanation(dir, noCode);
  write(dir, { 'src/orders/ship.js': lines(21), 'src/orders/cancel.js': lines(61) });
  commit(dir, 'edit files');
  const r = check(dir);
  const last = r.lines[r.lines.length - 1];
  assert.match(last, /^stale: 1 later changes; 0 cited files changed since [0-9a-f]{7}$/, r.out);
});

test('D5 layer 1: consecutive business paragraphs, the first and the second holding a cite, both fail', () => {
  const { dir, sha } = repo();
  const text = swap(source(sha), 'An order can be cancelled by the customer, and a reminder goes out when an invoice is late.',
    'The cancel handler lives in `src/orders/cancel.js:42`.\nShipping lives in src/orders/ship.js:7.');
  explanation(dir, text);
  const r = check(dir);
  const at = text.split('\n').findIndex(l => l.startsWith('The cancel handler')) + 1;
  assert.strictEqual(r.code, 1);
  assert.ok(has(r, new RegExp(':' + at + ': business line holds a tech source$')), r.out);
  assert.ok(has(r, new RegExp(':' + (at + 1) + ': business line holds a tech source$')), r.out);
});

test('D5 layer 1: a business line holding a URL, a backtick or a T-id outside a step fails', () => {
  for (const bad of ['See https://example.org/spec.', 'The `cancel` handler.', 'This is T3.']) {
    const { dir, sha } = repo();
    explanation(dir, swap(source(sha), 'An order can be cancelled by the customer, and a reminder goes out when an invoice is late.', bad));
    const r = check(dir);
    assert.strictEqual(r.code, 1, bad);
    assert.ok(has(r, /business line holds a tech source$/), bad + '\n' + r.out);
  }
});

test('D5 layer 1: a claim with no tag, and one with an unknown tag, fail', () => {
  const none = check(setup(s => swap(s, '- **T7** The refund is manual. — unverified', '- **T7** The refund is manual.')).dir);
  assert.strictEqual(none.code, 1);
  assert.ok(has(none, /T7: claim has no source tag$/), none.out);
  const unknown = check(setup(s => swap(s, '— unverified', '— somebody said so')).dir);
  assert.strictEqual(unknown.code, 1);
  assert.ok(has(unknown, /T7: unknown tag "somebody said so"$/), unknown.out);
});

test('a contested tag alone, a duplicate id and a missing section each fail', () => {
  assert.ok(has(check(setup(s => swap(s, '— unverified', '— contested')).dir), /T7: contested is never a claim's only tag$/));
  assert.ok(has(check(setup(s => swap(s, '- **T7** The refund is manual. — unverified', '- **T2** The refund is manual. — unverified')).dir), /T2: duplicate id$/));
  assert.ok(has(check(setup(s => swap(s, '## What I could not establish\n- T8', '## Notes\n- T8')).dir), /section "Notes" is not one of/));
});

test('figures: a 1200-wide overview fails naming figure-1.svg; an SVG without xmlns fails; a missing file fails', () => {
  const wide = check(setup(null, { 'figure-1.svg': svg(1200) }).dir);
  assert.strictEqual(wide.code, 1);
  assert.ok(has(wide, /figure-1\.svg: viewBox width 1200, wants 700-900$/), wide.out);
  const bare = check(setup(null, { 'figure-2.svg': svg().replace(' xmlns="http://www.w3.org/2000/svg"', '') }).dir);
  assert.strictEqual(bare.code, 1);
  assert.ok(has(bare, /figure-2\.svg: root <svg> without xmlns="http:\/\/www\.w3\.org\/2000\/svg"$/), bare.out);
  const { dir } = setup();
  fs.rmSync(path.join(dir, FOLDER, 'figure-2.svg'));
  assert.ok(has(check(dir), /figure-2\.svg: file missing in the folder$/));
});

test('figures: an empty alt and a second overview under business fail', () => {
  assert.ok(has(check(setup(s => swap(s, '![Order cancellation overview]', '![]')).dir), /figure-1\.svg: empty alt$/));
  const two = check(setup(s => swap(s, '1. The customer', '![Another](figure-2.svg)\n1. The customer')).dir);
  assert.ok(has(two, /more than one figure under business$/), two.out);
});

test('a stamp sha this clone lacks exits 2 and says so', () => {
  const { dir } = repo();
  explanation(dir, source('abcdef1'));
  const r = check(dir);
  assert.strictEqual(r.code, 2);
  assert.strictEqual(r.out, 'stamp abcdef1 is not a commit in this clone');
});

test('a malformed stamp fails, a missing file and a bad usage exit 2', () => {
  const { dir, sha } = repo();
  explanation(dir, swap(source(sha), 'Read at ' + sha + ', 2026-12-12', 'Read at today'));
  const r = check(dir);
  assert.strictEqual(r.code, 1);
  assert.ok(has(r, /explanation\.md:2: stamp missing or malformed/), r.out);
  assert.strictEqual(check(dir, ['nowhere']).code, 2);
  assert.strictEqual(spawnSync(process.execPath, [EXPLAIN], { cwd: dir }).status, 2);
});

test('K11: nothing under team-protocol or team-view requires team-explain', () => {
  const skills = path.join(__dirname, '..', '..', 'skills');
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]);
  const hits = ['team-protocol', 'team-view'].flatMap(s => walk(path.join(skills, s))).filter(f => f.endsWith('.js') && fs.readFileSync(f, 'utf8').includes('team-explain'));
  assert.deepStrictEqual(hits, []);
});
