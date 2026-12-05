const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { repo, run } = require('./helpers');

const ROOT = path.join(__dirname, '..', '..');
const PROFILE = '.council/project-profile.md';
const pointer = n => '`## Constraints` omitted (' + n + ' lines); read it in the full profile at `' + PROFILE
  + '` only if your Constraints block cites an id';

const HEAD = '# Project profile\n\n## Stack\n- Node\n\n';
const TAIL = '## Code universes\nIntro line.\n- invoices\n\n## Name pairs\nIntro line.\n- order = commande\n\n## Known flakes\n- none\n';
const FIRST = HEAD + '## Constraints\nIntro line.\n- KS1 — first rule — a.md:1 — confirmed\n- KS2 — second rule — b.md:2 — confirmed\n\n### Lifted\n- KS3 — old rule — lifted by c.md\n\n' + TAIL;
const SECOND = HEAD + '## Constraints\n- KS1 — first rule — a.md:1 — confirmed\n- KS2 — second rule — b.md:2 — confirmed\n\n' + TAIL;

const profile = text => repo({ [PROFILE]: text });
const excerpt = dir => run('profile', dir, [PROFILE]);

test('E1: the output is the profile with the Constraints block replaced by the pointer line; no KS row, no Lifted', () => {
  const r = excerpt(profile(FIRST));
  assert.equal(r.code, 0, r.err);
  assert.equal(r.out, (HEAD + pointer(7) + '\n\n' + TAIL).trim());
  assert.ok(!/^- KS/m.test(r.out), r.out);
  assert.ok(!r.out.includes('### Lifted'), r.out);
  for (const h of ['## Stack', '## Code universes', '## Name pairs', '## Known flakes']) assert.ok(r.out.includes(h), h);
});

test('E2: the excerpt holds no KS id; the pointer fires only if the Constraints block cites an id; the framing still carries KS<n>', () => {
  const r = excerpt(profile(FIRST));
  assert.ok(!/KS\d/.test(r.out), r.out);
  assert.ok(r.out.includes('only if your Constraints block cites an id'));
  assert.ok(fs.readFileSync(path.join(ROOT, 'skills/team-debate/SKILL.md'), 'utf8').split('\n').some(l => l.includes('the constraints') && l.includes('KS<n>')));
});

test('E3: the pointer line is exact, with the fixture N and the profile path', () => {
  const r = excerpt(profile(FIRST));
  assert.ok(r.out.split('\n').includes(pointer(7)), r.out);
});

test('E4: the profile bytes are equal before and after the run; team-debate redirects the excerpt into the run folder', () => {
  const dir = profile(FIRST);
  const before = fs.readFileSync(path.join(dir, PROFILE));
  excerpt(dir);
  assert.ok(before.equals(fs.readFileSync(path.join(dir, PROFILE))));
  const skill = fs.readFileSync(path.join(ROOT, 'skills/team-debate/SKILL.md'), 'utf8');
  const line = skill.split('\n').find(l => l.includes('check.js profile'));
  assert.ok(line, 'no check.js profile line');
  assert.ok(line.includes('> <run folder>/profile-excerpt.md'));
  assert.ok(line.includes("that excerpt's path"));
});

test('Review Focus 5: no intro line, no Lifted tail → N counts the heading and every row; the blank line before the next ## is kept', () => {
  const r = excerpt(profile(SECOND));
  assert.equal(r.code, 0, r.err);
  assert.ok(r.out.includes(pointer(3) + '\n\n## Code universes'), r.out);
});

test('usage: profile with no file → exit 2', () => {
  const r = run('profile', profile(FIRST), []);
  assert.equal(r.code, 2);
  assert.match(r.err, /usage:.*profile/);
});
