const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PROTOCOL = path.join(__dirname, '..', '..', 'skills', 'team-protocol');
const read = f => fs.readFileSync(path.join(PROTOCOL, f), 'utf8');

test('specialists.md lacks a rule heading: a caller cites a section that does not exist', () => {
  const text = read('specialists.md');
  for (const h of ['Roster line', 'Which entries count', 'A seated specialist']) {
    assert.ok(new RegExp(`^## ${h}$`, 'm').test(text), `## ${h}`);
  }
});

test('team-protocol copy list omits specialists.md: runs never get the shared rule', () => {
  const line = read('SKILL.md').split('\n').find(l => l.includes('{counting.md,'));
  assert.ok(line, 'cp list line');
  assert.ok(/\{[^}]*\bspecialists\.md\b[^}]*\}/.test(line));
});

test('team-protocol SKILL.md restates the roster rule instead of citing specialists.md', () => {
  assert.ok(read('SKILL.md').includes('`specialists.md` § *Roster line*'));
});

test('team-plan seats its specialist by its own recipe instead of the roster line', () => {
  const root = path.join(__dirname, '..', '..', 'skills', 'team-plan');
  const readPlan = f => fs.readFileSync(path.join(root, f), 'utf8');
  assert.ok(readPlan('templates.md').includes('`specialists.md` § *Roster line*'), 'templates.md lacks the citation');
});

test('team-review lacks the roster line citation or the specialist seat: a profile specialist never sits as a blind seat', () => {
  const root = path.join(__dirname, '..', '..', 'skills', 'team-review');
  const readReview = f => fs.readFileSync(path.join(root, f), 'utf8');
  assert.ok(readReview('SKILL.md').includes('`specialists.md` § *Roster line*'), 'SKILL.md lacks the citation');
  assert.ok(readReview('templates.md').includes('`specialists.md` § *Roster line*'), 'templates.md lacks the citation');
  assert.ok(/^## Specialist seat$/m.test(readReview('templates.md')), '## Specialist seat');
});

test('team-review Prefix bullet omits a reserved prefix: a specialist card id clashes with a fixed one', () => {
  const bullet = fs.readFileSync(path.join(__dirname, '..', '..', 'skills', 'team-review', 'templates.md'), 'utf8')
    .split('\n').find(l => l.startsWith('- **Prefix.**'));
  assert.ok(bullet, 'Prefix bullet');
  for (const p of ['CR', 'SE', 'IN', 'CF', 'HO', 'ST']) assert.ok(bullet.includes(`\`${p}\``), p);
});

test('a skill restates the seat recipe: specialists.md is no longer its one home (K1)', () => {
  const skills = path.join(__dirname, '..', '..', 'skills');
  const walk = d => fs.readdirSync(d, { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []);
  const hits = walk(skills).filter(f => /3[–-]5 tests/.test(fs.readFileSync(f, 'utf8')))
    .map(f => path.relative(path.join(skills, '..'), f).split(path.sep).join('/'));
  assert.deepEqual(hits, ['skills/team-protocol/specialists.md'], `recipe found in: ${hits.join(', ')}`);
});
