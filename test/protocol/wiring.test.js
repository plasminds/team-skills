const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const section = (text, h) => {
  const lines = text.split('\n');
  const i = lines.indexOf(`## ${h}`);
  assert.ok(i >= 0, `heading: ${h}`);
  const out = [];
  for (const l of lines.slice(i + 1)) {
    if (/^## /.test(l)) break;
    out.push(l);
  }
  return out.join('\n');
};

test('team-protocol copies handoff-checks.md and names check.js as a script', () => {
  const lines = read('skills/team-protocol/SKILL.md').split('\n')
    .filter(l => l.includes('Skill files go into the run folder first'));
  assert.equal(lines.length, 1, 'one copy-list bullet');
  const groups = [...lines[0].matchAll(/team-protocol\/\{([^}]*)\}/g)].map(m => m[1].split(','));
  assert.ok(groups.some(g => g.includes('handoff-checks.md')), 'handoff-checks.md in the team-protocol brace group');
  assert.match(lines[0], /Scripts run through Bash \([^)]*`check\.js`[^)]*\)/, 'check.js among the scripts');
});

test('team-protocol § Handoff points to handoff-checks.md, no grep sentence', () => {
  const handoff = section(read('skills/team-protocol/SKILL.md'), 'Handoff');
  assert.ok(handoff.includes('`handoff-checks.md` § *Order at handoff*'));
  assert.ok(!handoff.includes('grep the deliverables'), 'grep sentence moved out');
});

test('team-debate § Synthesis runs check.js cites on the seat files before the synthesizer', () => {
  const skill = read('skills/team-debate/SKILL.md');
  const sec = skill.slice(skill.indexOf('### Synthesis'), skill.indexOf('### Reachability'));
  assert.match(sec, /check\.js cites/);
  assert.ok(sec.includes('r[12]-*'), 'round 1 and round 2 seat files');
  assert.ok(sec.includes('citation missing:'), 'the flag copy');
  assert.match(sec, /keeps its count/);
  assert.match(sec, /record writer keeps each card's `citation missing` flag/);
  assert.match(sec, /relay none of it to the human/);
  assert.match(sec, /On exit 1, pass its `past EOF` and `not found` lines in the synthesizer's dispatch/);
});

test('no other skill gets a C1 line', () => {
  for (const d of fs.readdirSync(path.join(ROOT, 'skills'))) {
    if (d === 'team-debate' || d === 'team-protocol') continue;
    const f = path.join(ROOT, 'skills', d, 'SKILL.md');
    if (fs.existsSync(f)) assert.ok(!fs.readFileSync(f, 'utf8').includes('check.js cites'), d);
  }
});

test('council-structure: check.js index appears in team-plan and team-debate only (K1, K2)', () => {
  const has = d => read(`skills/${d}/SKILL.md`).includes('check.js index');
  assert.ok(has('team-plan'), 'team-plan');
  assert.ok(has('team-debate'), 'team-debate');
  assert.ok(read('skills/team-debate/SKILL.md').includes('on exit 1, carry on and pass the lines as written'));
  for (const d of fs.readdirSync(path.join(ROOT, 'skills'))) {
    if (d === 'team-plan' || d === 'team-debate') continue;
    if (fs.existsSync(path.join(ROOT, 'skills', d, 'SKILL.md'))) assert.ok(!has(d), d);
  }
});

test('council-structure: check.js profile appears in team-debate only (D4)', () => {
  const has = d => read(`skills/${d}/SKILL.md`).includes('check.js profile');
  assert.ok(has('team-debate'), 'team-debate');
  for (const d of fs.readdirSync(path.join(ROOT, 'skills'))) {
    if (d === 'team-debate') continue;
    if (fs.existsSync(path.join(ROOT, 'skills', d, 'SKILL.md'))) assert.ok(!has(d), d);
  }
});

test('H2: the plan template\'s Batches line parses with run.js\'s own reader', () => {
  const { readBrief } = require(path.join(ROOT, 'skills/team-protocol/lib/plan.js'));
  const line = section(read('skills/team-plan/templates.md'), 'Execution economy')
    .split('\n').find(l => l.startsWith('- Batches:'));
  assert.ok(line, 'a Batches line');
  assert.deepEqual(readBrief('## Execution economy\n' + line + '\n').batches, [['1', '2'], ['3']]);
});
