const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { builtinModules } = require('node:module');

const { CHECK, repo, run, lines } = require('./helpers');

const SEAT = '.council/runs/r/r1-cto.md';
// A repo with one seat file whose text is `seat`, plus `files`; runs `cites` on the seat file.
function cites(seat, files, where) {
  const name = where || SEAT;
  const dir = repo(Object.assign({ [name]: seat }, files));
  return run('cites', dir, [name]);
}

test('E1: a bare name with 3 tracked matches is unchecked, counted, not flagged', () => {
  const r = cites('# CTO\nSee render.js:719 for the loop.\n',
    { 'a/render.js': lines(800), 'b/render.js': lines(800), 'c/render.js': lines(800) }, 'r1-cto.md');
  assert.equal(r.code, 0);
  assert.deepEqual(r.out.split('\n'), ['cites ok: 1 checked, 1 unchecked', 'r1-cto.md:2: unchecked: render.js:719 — 3 matches']);
});

test('a root behind a symlink (macOS /var → /private/var): paths stay relative to the root',
  { skip: process.platform === 'win32' && 'dir symlinks need privilege on Windows' }, () => {
    const real = repo({ 'r1-cto.md': '# CTO\nSee a.md:9 here.\n', 'a.md': lines(3) });
    const link = real + '-link';
    fs.symlinkSync(real, link, 'dir');
    try {
      const r = run('cites', link, ['r1-cto.md']);
      assert.equal(r.code, 1, r.out);
      assert.deepEqual(r.out.split('\n'), ['cites: 1 checked, 1 missing, 0 unchecked',
        'r1-cto.md:2: past EOF: a.md:9 — line 9 is past the end → the file has 3 lines']);
    } finally { fs.unlinkSync(link); }
  });

test('E2: one found, one past EOF, one unchecked → verdict first, exit 1', () => {
  const r = cites('a.md:2 holds it\nbut a.md:9 too\nand nothere.js:4\n', { 'a.md': lines(3) });
  assert.equal(r.code, 1);
  const out = r.out.split('\n');
  assert.equal(out[0], 'cites: 3 checked, 1 missing, 1 unchecked');
  assert.ok(out.includes(SEAT + ':2: past EOF: a.md:9 — line 9 is past the end → the file has 3 lines'), r.out);
  assert.ok(out.includes(SEAT + ':3: unchecked: nothere.js:4 — 0 matches'), r.out);
  assert.equal(out.length, 3);
});

test('E3: a path to a file that does not exist is not found, exit 1', () => {
  const r = cites('Rests on skills/x/missing.md:12.\n', {});
  assert.equal(r.code, 1);
  assert.match(r.out, /not found: skills\/x\/missing\.md:12/);
});

test('not found with one tracked file of that basename → moved? <that path>', () => {
  const r = cites('x\nSee `docs/gate.js:4`.\n', { 'tools/gate.js': lines(10) });
  assert.equal(r.code, 1);
  assert.deepEqual(r.out.split('\n'), [
    'cites: 1 checked, 1 missing, 0 unchecked',
    SEAT + ':2: not found: docs/gate.js:4 — no such file → moved? tools/gate.js'
  ]);
});

test('not found with no tracked file of that basename → no tracked file of that name', () => {
  const r = cites('See `docs/gate.js:4`.\n', {});
  assert.equal(r.code, 1);
  assert.ok(r.out.split('\n').includes(SEAT + ':1: not found: docs/gate.js:4 — no such file → no tracked file of that name'), r.out);
});

test('past EOF names the line and the file length', () => {
  const r = cites('`a.md:9`\n', { 'a.md': lines(3) });
  assert.equal(r.code, 1);
  assert.ok(r.out.includes(SEAT + ':1: past EOF: a.md:9 — line 9 is past the end → the file has 3 lines'), r.out);
});

// The observed shapes (decision sources evidence.md §1): each one found cite, counted once.
const SHAPES = {
  'backticked whole': 'See `lib/b.js:2`.\n',
  'backticked range': 'See `lib/b.js:2-3`.\n',
  'list': 'See lib/b.js:1,3.\n',
  'plain unwrapped': 'The loop at lib/b.js:2 runs twice.\n',
  'parenthesised': 'It runs twice (lib/b.js:2).\n',
  'backtick opened with more text inside': 'See `lib/b.js:2 — the loop`.\n',
  'inside a fenced block': 'Trace:\n```\nat lib/b.js:2\n```\n'
};
for (const [shape, seat] of Object.entries(SHAPES)) {
  test('shape: ' + shape + ' is one found cite', () => {
    const r = cites(seat, { 'lib/b.js': lines(3) });
    assert.equal(r.code, 0, r.out);
    assert.equal(r.out, 'cites ok: 1 checked, 0 unchecked');
  });
}

test('a list checks its largest line', () => {
  const r = cites('See lib/b.js:1,5.\n', { 'lib/b.js': lines(3) });
  assert.equal(r.code, 1);
  assert.ok(r.out.includes('past EOF: lib/b.js:1,5 — line 5 is past the end → the file has 3 lines'), r.out);
});

test('a range checks its end', () => {
  const r = cites('See lib/b.js:2-4.\n', { 'lib/b.js': lines(3) });
  assert.equal(r.code, 1);
  assert.ok(r.out.includes('past EOF: lib/b.js:2-4 — line 4 is past the end → the file has 3 lines'), r.out);
});

test('last line: a 15-line file ending in a newline has :15, not :16', () => {
  const found = cites('`skills/team-protocol/counting.md:15`\n', { 'skills/team-protocol/counting.md': lines(15) });
  assert.equal(found.code, 0);
  assert.equal(found.out, 'cites ok: 1 checked, 0 unchecked');
  const past = cites('`skills/team-protocol/counting.md:16`\n', { 'skills/team-protocol/counting.md': lines(15) });
  assert.equal(past.code, 1);
  assert.ok(past.out.includes('line 16 is past the end → the file has 15 lines'), past.out);
});

// Resolution order. Each test puts a 20-line file at the rung under test and a 5-line one at a later
// rung: `:10` is found only if the search stopped at the first hit.
test('rung 1, root: wins over the seat folder', () => {
  const r = cites('`x/a.md:10`\n', { 'x/a.md': lines(20), '.council/runs/r/x/a.md': lines(5) });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out, 'cites ok: 1 checked, 0 unchecked');
});

test("rung 2, the seat file's folder: wins over skills/", () => {
  const r = cites('`x/a.md:10`\n', { '.council/runs/r/x/a.md': lines(20), 'skills/x/a.md': lines(5) });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out, 'cites ok: 1 checked, 0 unchecked');
});

test('rung 3, skills/<p>: found with a warning, wins over skills/<skill>/<p> and the run-folder copy', () => {
  const r = cites('`team-a/a.md:10`\n', { 'skills/team-a/a.md': lines(20), 'skills/b/team-a/a.md': lines(5), '.council/runs/r/a.md': lines(5) });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.out.split('\n'), [
    'cites ok: 1 checked, 0 unchecked, 1 warned',
    SEAT + ':1: warning: team-a/a.md:10 — found under skills/ → skills/team-a/a.md'
  ]);
});

test('rung 3, skills/<skill>/<p>: first skill in sorted order, wins over the run-folder copy', () => {
  const r = cites('`lib/page.js:10`\n', { 'skills/zz/lib/page.js': lines(5), 'skills/team-view/lib/page.js': lines(20), '.council/runs/r/page.js': lines(5) });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.out.split('\n'), [
    'cites ok: 1 checked, 0 unchecked, 1 warned',
    SEAT + ':1: warning: lib/page.js:10 — found under skills/ → skills/team-view/lib/page.js'
  ]);
});

test('a warning is counted in the failing verdict too', () => {
  const r = cites('`lib/page.js:10`\n`docs/gone.md:1`\n', { 'skills/team-view/lib/page.js': lines(20) });
  assert.equal(r.code, 1);
  assert.equal(r.out.split('\n')[0], 'cites: 2 checked, 1 missing, 0 unchecked, 1 warned');
});

test('rung 4, run-folder copy: team-protocol/counting.md:7 resolves to the seat folder counting.md', () => {
  const r = cites('`team-protocol/counting.md:7`\n', { '.council/runs/r/counting.md': lines(10), 'notes/counting.md': lines(3) });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out, 'cites ok: 1 checked, 0 unchecked');
});

test('rung 5, a bare name with exactly one tracked match: found, no warning', () => {
  const r = cites('See foo.js:3.\n', { 'lib/foo.js': lines(5) });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out, 'cites ok: 1 checked, 0 unchecked');
});

test('absolute paths and version numbers are skipped, in no count', () => {
  const r = cites('Config /etc/app/conf.yml:3 and release 1.2.3:4 and node 20.11.js:5.\n', {});
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out, 'cites ok: 0 checked, 0 unchecked');
});

test('silence: every cite resolves → only the verdict line', () => {
  const r = cites('`lib/b.js:1`, lib/b.js:2 and (b.js:3).\n', { 'lib/b.js': lines(3) });
  assert.equal(r.code, 0);
  assert.equal(r.out, 'cites ok: 3 checked, 0 unchecked');
});

test('K5: every require in check.js is a node built-in', () => {
  const names = [...fs.readFileSync(CHECK, 'utf8').matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1]);
  assert.ok(names.length > 0);
  for (const n of names) assert.ok(builtinModules.includes(n.replace(/^node:/, '')), n + ' is not a built-in');
});

test('K4: a run writes nothing', () => {
  const dir = repo({ [SEAT]: '`a.md:9` and docs/x.md:1 and foo.js:2\n', 'a.md': lines(3) });
  const list = () => fs.readdirSync(dir, { recursive: true }).filter(f => !f.split(path.sep).includes('.git')).sort();
  const before = list();
  const r = run('cites', dir, [SEAT]);
  assert.equal(r.code, 1);
  assert.match(r.out, /^cites: 3 checked, 2 missing, 1 unchecked/);
  assert.deepEqual(list(), before);
});
