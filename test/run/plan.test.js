const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const h = require('./helpers');
const { readBrief } = require(h.PLAN);

test('H2: a Batches: line [1, 2], [3] with prose after it → two batches; a plan with no Batches: line and no --batches → exit 2', () => {
  const steps = ['1. First — Size: S.', '2. Second — Size: S.', '3. Third — Size: S.'];
  const dir = h.repo(h.plan({ steps, batches: "- Batches: [1, 2], [3] — consecutive steps in the plan's order, at most 4; one commit per step" }));
  const r = h.cli(dir, ['init', '.council/plans/2026-12-18-x.md']);
  assert.strictEqual(r.out, 'ready: 2 batches, run folder ' + h.RUN_DIR);
  assert.strictEqual(r.code, 0);
  assert.deepStrictEqual(h.readRun(dir).batches.map(b => b.steps), [['1', '2'], ['3']]);

  const none = h.repo(h.plan({ steps, batches: null }));
  const n = h.cli(none, ['init', '.council/plans/2026-12-18-x.md']);
  assert.strictEqual(n.code, 2);
  assert.match(n.err, /^usage: /);
  assert.strictEqual(fs.existsSync(path.join(none, h.RUN_DIR, 'run.json')), false);
});

test('H2: --batches d19,d20/d21 on a review exec brief <date>-x.exec.md → run folder <date>-x-exec, ids d19 d20 d21', () => {
  const dir = h.repo();
  h.write(dir, '.council/reviews/2026-12-18-x.exec.md', '# Review fixes\n\n- d19: a\n- d20: b\n- d21: c\n');
  const r = h.cli(dir, ['init', '.council/reviews/2026-12-18-x.exec.md', '--batches', 'd19,d20/d21']);
  assert.strictEqual(r.out, 'ready: 2 batches, run folder ' + h.RUN_DIR);
  const run = h.readRun(dir);
  assert.deepStrictEqual(run.batches.map(b => b.steps), [['d19', 'd20'], ['d21']]);
  assert.strictEqual(run.brief, '.council/reviews/2026-12-18-x.exec.md');
});

test('H2: a plan with both a numbered Size list and ### Step headings → each step read once; a design-heavy step makes its batch opus', () => {
  const text = h.plan({
    steps: ['1. First — Size: S.', '2. Keystone — Size: L, design-heavy: the schema, the words.', '3. Third — Size: S.'],
    more: ['### Step 1 — first (S)', 'Files: a.', '', '### Step 2 — the keystone (L, design-heavy)', '2. Keystone again — Size: L, design-heavy: twice.', ''],
    batches: '- Batches: [1], [2], [3]',
  });
  assert.deepStrictEqual(readBrief(text).steps.map(s => s.id), ['1', '2', '3']);
  const dir = h.started(text);
  assert.deepStrictEqual(h.readRun(dir).batches.map(b => b.model), ['sonnet', 'opus', 'sonnet']);
});

test('S6: a CRLF plan parses as its LF twin', () => {
  const lf = h.plan({
    steps: ['1. First — Size: S.', '2. Second — Size: M, design-heavy: the shape, needs-human: gh pr view, a tunnel.'],
    batches: '- Batches: [1, 2]',
  });
  const crlf = lf.replace(/\n/g, '\r\n');
  assert.deepStrictEqual(readBrief(crlf), readBrief(lf));
  assert.deepStrictEqual(readBrief(lf).batches, [['1', '2']]);
  assert.deepStrictEqual(readBrief(lf).steps[1], { id: '2', size: 'M', designHeavy: true, needsHuman: 'gh pr view, a tunnel' });
});
