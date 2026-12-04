const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const SKILLS = path.join(__dirname, '..', '..', 'skills');
const read = f => fs.readFileSync(path.join(SKILLS, f), 'utf8');

test('E10: the five record writers copy the block\'s page note', () => {
  for (const f of ['team-debate/templates.md', 'team-plan/SKILL.md', 'team-refactor/templates.md', 'team-review/templates.md', 'team-kickoff/SKILL.md']) {
    assert.ok(read(f).includes('`page note:'), f);
  }
});

test('E10: team-view step 4 describes the page note line', () => {
  const t = read('team-view/SKILL.md');
  assert.ok(t.includes('`page note: <text>`'));
  assert.ok(t.includes('after `mode:`'));
  assert.ok(t.includes('page note: the options miss a rollback'));
});

test('E13: a moved branch is announced before any record, and re-opening is offered', () => {
  const s = read('team-review/SKILL.md');
  assert.ok(s.includes('before any record'));
  assert.ok(s.includes('re-open'));
  const t = read('team-review/templates.md');
  assert.ok(t.includes('keep them, or re-open the gate?'));
  assert.ok(t.includes('les garder, ou rouvrir la gate ?'));
});

test('E14: nothing is said when neither the forge nor the ref can be read', () => {
  assert.ok(read('team-review/SKILL.md').includes('say nothing'));
});

test('E15: the forge head is read before the branch ref, origin/<branch> for someone else\'s', () => {
  const s = read('team-review/SKILL.md');
  const i = s.indexOf('**The branch moved.**');
  assert.ok(i >= 0);
  const p = s.slice(i);
  assert.ok(p.indexOf('the head the forge reports') < p.indexOf('else the branch ref'));
  assert.ok(p.includes('`origin/<branch>` for someone else\'s'));
});

test('E13: the record keeps one line when the answers were kept after a moved branch', () => {
  assert.ok(read('team-review/templates.md').includes('Answers given against <reviewed SHA>; branch now at <new SHA>.'));
});

test('D3: the gate page template invites `story` on a gate of about 15 cards', () => {
  assert.ok(read('team-review/templates.md').includes('about 15 cards'));
});
