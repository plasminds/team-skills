const { test } = require('node:test');
const assert = require('node:assert');
const { repo, run } = require('./helpers');

const DEC = '.council/decisions/d.md';

// Runs `links` on one file of a temp repo; `files` adds the rest of the fixture.
function links(body, files, name) {
  const at = name || DEC;
  const dir = repo(Object.assign({ [at]: body }, files || {}));
  return run('links', dir, [at]);
}
const skipped = (body, files, n) => {
  const r = links(body, files);
  assert.strictEqual(r.code, 0, r.out);
  assert.strictEqual(r.out, 'links ok: 0 checked, ' + (n || 1) + ' skipped');
};

test('E4: a path into a run folder fails with its fix', () => {
  const r = links('Intro\nSee `.council/runs/2026-11-10-x/seat.md` here.\n');
  assert.strictEqual(r.code, 1);
  assert.strictEqual(r.out.split('\n')[0], 'links: 1 checked, 1 failed, 0 skipped');
  assert.ok(r.out.includes(DEC + ':2: fail: .council/runs/2026-11-10-x/seat.md — path into a run folder → rewrite as a plain sentence; run folders are deleted at handoff'), r.out);
});

test('run-folder rule: a concrete run folder fails (Review Focus 1)', () => {
  const r = links('`.council/runs/2026-11-10-story-cards-exec`\n');
  assert.strictEqual(r.code, 1);
  assert.ok(r.out.includes('fail: .council/runs/2026-11-10-story-cards-exec — path into a run folder'), r.out);
});

test('run-folder rule: fails in a plan, in an exec brief, when the folder exists, and in its absolute form', () => {
  const body = '`.council/runs/2026-11-10-x/a.md`\n';
  for (const name of ['.council/plans/p.md', '.council/reviews/2026-12-05-b.exec.md']) {
    const r = links(body, null, name);
    assert.strictEqual(r.code, 1, name);
    assert.ok(r.out.includes('fail: .council/runs/2026-11-10-x/a.md — path into a run folder'), r.out);
  }
  const exists = links(body, { '.council/runs/2026-11-10-x/a.md': 'x' });
  assert.strictEqual(exists.code, 1);
  const abs = links('`/home/u/proj/.council/runs/2026-11-10-x/a.md`\n');
  assert.strictEqual(abs.code, 1);
  assert.ok(abs.out.includes('fail: /home/u/proj/.council/runs/2026-11-10-x/a.md — path into a run folder'), abs.out);
  const open = links('`runs/2026-11-10-x/a.md`\n');
  assert.strictEqual(open.code, 1);
});

test('run-folder rule: placeholders, a date mask and a bare runs folder are skipped (Review Focus 1)', () => {
  skipped('`.council/runs/<date>-<topic>/`\n');
  skipped('`.council/runs/YYYY-MM-DD-lessons/`\n');
  skipped('`.council/runs/`\n');
});

test('E9: a skills-relative path resolves with a warning', () => {
  const r = links('Uses `lib/page.js` today.\n', { 'skills/team-view/lib/page.js': 'x' });
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.out.split('\n')[0], 'links ok: 1 checked, 0 skipped, 1 warned');
  const line = r.out.split('\n')[1];
  assert.ok(line.includes('warning: lib/page.js'), line);
  assert.ok(line.includes('→ skills/team-view/lib/page.js'), line);
});

test('E10: another project\'s path, first segment absent, is skipped', () => {
  skipped('`src/billing/x.ts:4`\n');
});

test('E11: first segment exists, file missing, fails with the two ways out', () => {
  const r = links('Quote `.claude/rules/` here.\n', { '.claude/other.md': 'x' });
  assert.strictEqual(r.code, 1);
  const line = r.out.split('\n')[1];
  assert.ok(line.includes('fail: .claude/rules/ — no such file here, but its first folder exists'), line);
  assert.ok(line.includes('plain sentence') && line.includes('fenced block'), line);
});

test('E11: a moved file names where it is', () => {
  const r = links('`lib/gate.js:41`\n', { 'lib/keep.js': 'x', 'tools/gate.js': 'x' });
  assert.strictEqual(r.code, 1);
  assert.ok(r.out.includes(DEC + ':1: fail: lib/gate.js:41 — no such file here → tools/gate.js'), r.out);
});

test('E12: a missing file warns in a plan and fails in a decision', () => {
  const body = '`skills/team-protocol/check.js`\n';
  const files = { 'skills/other.md': 'x' };
  const plan = links(body, files, '.council/plans/p.md');
  assert.strictEqual(plan.code, 0);
  assert.ok(plan.out.split('\n')[1].includes('warning: skills/team-protocol/check.js'), plan.out);
  assert.strictEqual(plan.out.split('\n')[0], 'links ok: 1 checked, 0 skipped, 1 warned');
  const brief = links(body, files, '.council/plans/p.exec.md');
  assert.strictEqual(brief.code, 0);
  const dec = links(body, files);
  assert.strictEqual(dec.code, 1);
  assert.ok(dec.out.includes('fail: skills/team-protocol/check.js'), dec.out);
});

test('folders resolve silently, with a trailing slash (Review Focus 2)', () => {
  const r = links('`skills/` and `d-sources/`\n', { 'skills/a.md': 'x', '.council/decisions/d-sources/n.md': 'x', 'd-sources/n.md': 'x' });
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.out, 'links ok: 2 checked, 0 skipped');
});

test('a span with whitespace is no token (Review Focus 5)', () => {
  const r = links('Verify: `node --test test/x` and `node --test \'test/protocol/*.test.js\'`.\n', { 'test/y.js': 'x' });
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.out, 'links ok: 0 checked, 0 skipped');
});

test('skip: fenced blocks, backtick and tilde', () => {
  const files = { '.claude/x.md': 'x' };
  skipped('```\n`.claude/rules/a.md`\n```\n', files);
  skipped('~~~\n`.claude/rules/a.md`\n~~~\n', files);
});

test('skip: placeholders and globs', () => {
  const files = { 'skills/a.md': 'x' };
  skipped('`skills/<x>/a.md`\n', files);
  skipped('`skills/*/a.md`\n', files);
  skipped('`skills/{a,b}.md`\n', files);
  skipped('`skills/$X/a.md`\n', files);
  skipped('`skills/YYYY-MM-DD/a.md`\n', files);
});

test('skip: absolute paths, paths out of the repo, web links, anchors, ids, scopes, home paths', () => {
  const files = { 'TA/x.txt': 'x', '@scope/y.txt': 'x' };
  skipped('`/nowhere/x.md`\n', files);
  skipped('`../other/x.js`\n', files);
  skipped('[t](https://example.com/a.md)\n', files);
  skipped('[t](#intro)\n', files);
  skipped('`TA/D`\n', files);
  skipped('`@scope/pkg`\n', files);
  skipped('`~/notes/x.md`\n', files);
});

test('markdown link targets are tokens', () => {
  const r = links('[label](skills/a.md) and [other](skills/gone.md)\n', { 'skills/a.md': 'x' });
  assert.strictEqual(r.code, 1);
  assert.strictEqual(r.out.split('\n')[0], 'links: 2 checked, 1 failed, 0 skipped');
});

test('the record\'s own folder: a sources file resolves its neighbour, no warning', () => {
  const r = links('`data/cites.js`\n', { '.council/decisions/d-sources/data/cites.js': 'x' }, '.council/decisions/d-sources/evidence.md');
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.out, 'links ok: 1 checked, 0 skipped');
});

test('a folder argument reads the .md files under it', () => {
  const dir = repo({ 'src-sources/a.md': '`lib/gone.js`\n', 'src-sources/n/b.md': '`lib/gone2.js`\n', 'src-sources/c.txt': '`lib/gone3.js`\n', 'lib/k.js': 'x' });
  const r = run('links', dir, ['src-sources']);
  assert.strictEqual(r.code, 1);
  assert.strictEqual(r.out.split('\n')[0], 'links: 2 checked, 2 failed, 0 skipped');
});

test('trailing punctuation is stripped before resolving', () => {
  const r = links('`lib/gate.js:41-45\\` and (`lib/gate.js`), then `lib/gate.js`.\n', { 'lib/gate.js': 'x' });
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.out, 'links ok: 3 checked, 0 skipped');
});

test('silence: every path resolves, only the verdict line', () => {
  const r = links('`skills/a.md` and `skills/a.md:3`\n', { 'skills/a.md': 'x' });
  assert.strictEqual(r.code, 0);
  assert.strictEqual(r.out, 'links ok: 2 checked, 0 skipped');
});

test('usage: no file exits 2', () => {
  const dir = repo({ 'a.md': 'x' });
  assert.strictEqual(run('links', dir, []).code, 2);
});

test('a suffix mixing a list and a range resolves on the file', () => {
  for (const cite of ['x/y.md:14,44-53', 'x/y.md:80,106-111,143']) {
    const r = links('See `' + cite + '`.\n', { 'x/y.md': 'x' });
    assert.strictEqual(r.code, 0, r.out);
    assert.strictEqual(r.out, 'links ok: 1 checked, 0 skipped');
  }
});
