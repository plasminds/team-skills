const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const ACC = fs.readFileSync(path.join(ROOT, 'skills/team-acceptance/SKILL.md'), 'utf8');
const lines = ACC.split('\n');
const CASES = '.council/acceptance/<topic>/cases.md';

test('session-borrowings C5/C6: a new pushed head re-shoots only the cases a changed file touches', () => {
  const bullet = lines.find(l => l.includes('**A new pushed head.**'));
  assert.ok(bullet, 'no new-head bullet in step 0');
  for (const s of ['keep the other cases', 'new screenshots only', 're-shoot every case', CASES]) {
    assert.ok(bullet.includes(s), s);
  }
});

test('session-borrowings C5: the standing keep leaves Iron Law 2 standing', () => {
  assert.ok(ACC.includes('Iron Law 2 stands'));
  assert.ok(ACC.includes('`Recette personal data` line keeps its kinds'));
});

test('session-borrowings C6: step 6 keeps cases.md for the next run', () => {
  const step6 = lines.find(l => l.startsWith('Give the human the page'));
  assert.ok(step6.includes('Copy `cases.md` into `.council/acceptance/<topic>/`'), step6);
  assert.ok(step6.includes('`Shows:`, `Files:` and `Source:`'), step6);
});

const HEUR_PATH = path.join(ROOT, 'skills/team-acceptance/heuristics.md');
const TPL = fs.readFileSync(path.join(ROOT, 'skills/team-acceptance/templates.md'), 'utf8');
const casesSlice = ACC.slice(ACC.indexOf('### 1. Cases'), ACC.indexOf('### 2. '));

test('K20: heuristics.md has showable rows only, no verdict words', () => {
  assert.ok(fs.existsSync(HEUR_PATH), 'heuristics.md missing');
  const h = fs.readFileSync(HEUR_PATH, 'utf8');
  const rows = h.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| The diff changes'));
  assert.deepStrictEqual(rows.map(r => r.split('|')[1].trim()),
    ['A form', 'A list or a table', 'Roles and rights', 'A shared component', 'Layout']);
  assert.ok(h.includes('never add one'));
  assert.ok(h.includes('a behaviour the diff adds or changes'));
  for (const s of ['Transverse', 'Console', 'Network']) assert.ok(!h.includes(s), s);
  const layout = rows.find(r => r.startsWith('| Layout'));
  for (const s of ['tablet', 'dark', 'zoom']) assert.ok(!layout.includes(s), s);
  assert.ok(!/\b(bug|KO|pass(es|ed)?|fail(s|ed|ure)?|defect|broken|verdict)\b/i.test(h));
});

test('K11: heuristics.md is English with neutral examples', () => {
  const h = fs.readFileSync(HEUR_PATH, 'utf8');
  for (const s of ['Le diff touche', 'Tester en priorité']) assert.ok(!h.includes(s), s);
  assert.ok(!/vehicle|véhicule|leasing|delivery|livraison|music|musique/i.test(h));
});

test('X4/K20: the Cases seat reads it, team-acceptance copies it', () => {
  assert.ok(casesSlice.includes('`heuristics.md`') && casesSlice.includes('never add one'));
  const req = lines.find(l => l.startsWith('**REQUIRED BACKGROUND:**'));
  assert.ok(req.includes('heuristics.md'), req);
  assert.ok(TPL.split('\n')[2].includes('heuristics.md'));
  const block = TPL.slice(TPL.indexOf('## Cases list'));
  assert.ok(block.includes('Behaviour:'));
  const intent = fs.readFileSync(path.join(ROOT, 'skills/team-review/roles/role-intent.md'), 'utf8');
  assert.ok(!intent.includes('heuristics'));
});

test('K20: Behaviour is in the chat list', () => {
  assert.ok(casesSlice.includes('<title> (<behaviour>): <expected>'));
});
