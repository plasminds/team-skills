const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const DEBATE = read('skills/team-debate/SKILL.md');
const line = start => DEBATE.split('\n').find(l => l.startsWith(start));
const has = part => DEBATE.split('\n').find(l => l.includes(part));

test('debate: the seats never learn which option the human leans to', () => {
  const copy = line("- **The seats' copy**");
  assert.ok(copy, "no seats' copy bullet");
  assert.ok(copy.includes('proposed or favours'), copy);
  assert.ok(copy.includes('the answers you expect from them'), copy);
  assert.ok(copy.includes('the synthesizer included'), copy);
  assert.ok(has('In each prompt, resolve').includes("`{DECISION_CONTEXT}` → the seats' copy"));
});

test('debate: the Outsider always sits, told only the question', () => {
  const roster = line('PO, CTO, Philosopher and Outsider always sit.');
  assert.ok(roster, 'no roster line with the Outsider');
  assert.ok(roster.includes('no profile, no framing facts, no evidence, no code'), roster);
  assert.ok(has('In each prompt, resolve').includes("The Outsider's `{QUESTION}`"));
  const role = read('skills/team-debate/roles/role-outsider.md');
  assert.ok(role.includes('{QUESTION}'));
  assert.ok(!role.includes('{PROJECT_PROFILE}') && !role.includes('{DECISION_CONTEXT}'));
});

test('debate: the PO weighs each option\'s upside', () => {
  assert.ok(read('skills/team-debate/roles/role-po.md').includes("- What does each option's best case buy, and what does it open up later?"));
});

test('debate: seats specialists by its own recipe instead of the shared roster rule', () => {
  assert.ok(DEBATE.includes('`specialists.md` § *Roster line*'), 'no citation of the roster rule');
  assert.ok(!/\bsummon/i.test(DEBATE), 'still summons extras outside the roster line');
});
