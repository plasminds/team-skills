const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const SKILLS = path.join(ROOT, 'skills');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

const DISPATCHERS = ['team-debate', 'team-plan', 'team-review', 'team-refactor', 'team-acceptance', 'team-doubt', 'team-lessons', 'team-video', 'team-explain', 'team-journey'];

test('K19: every skill that dispatches agents carries a REQUIRED BACKGROUND line citing team-protocol', () => {
  for (const name of DISPATCHERS) {
    const text = read(SKILLS, name, 'SKILL.md');
    const head = text.split(/^## /m)[0];
    assert.match(head, /^\*\*REQUIRED BACKGROUND:\*\* follow `team-protocol` for dispatch/m, name);
  }
});

test('E1-E5, a URL naming nothing, a no, stop or question is not a yes: team-protocol § Dispatch holds the restate rule', () => {
  const text = read(SKILLS, 'team-protocol', 'SKILL.md');
  const slice = text.slice(text.indexOf('## Dispatch'), text.indexOf('## Writers'));
  for (const s of ['**Restate.**', 'a URL naming none is none', "user's language", 'ending in go?', "deliverable's shape",
    'Any reply but a correction, a no, a stop or a question is a yes', 'a correction is restated']) {
    assert.ok(slice.includes(s), s);
  }
  const named = slice.slice(slice.indexOf('Nothing named ('));
  for (const s of ['record', 'branch', 'path']) assert.ok(named.slice(0, named.indexOf(')')).includes(s), s);
});

test('K4 guard: team-debate and team-kickoff keep their explicit yes', () => {
  assert.ok(read(SKILLS, 'team-debate', 'SKILL.md').includes('get an explicit yes'));
  assert.ok(read(SKILLS, 'team-kickoff', 'SKILL.md').includes('**Get an explicit yes.**'));
});
