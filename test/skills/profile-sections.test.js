const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const SCAN = read('skills/team-scan/SKILL.md');
const lines = SCAN.split('\n');
const fence = SCAN.slice(SCAN.indexOf('## Output: `.council/project-profile.md`'), SCAN.indexOf('## Sibling worktrees'));
const fenceLine = start => fence.split('\n').find(l => l.startsWith(start));
const universesIntro = fenceLine('Exceptions only, in the target project');
const pairsIntro = fenceLine('A product term that names');
const TEMPLATES = read('skills/team-debate/templates.md');
const DEBATE = read('skills/team-debate/SKILL.md');
const ROLES = ['po', 'cto', 'ux', 'philosopher', 'wildcard'];

test('council-structure E7: the Code universes intro says absence is not confirmed live', () => {
  assert.ok(fence.includes('## Code universes'));
  assert.ok(universesIntro, 'no universes intro line');
  assert.ok(universesIntro.includes('`ghost` = named or filed but not wired'), universesIntro);
  assert.ok(universesIntro.includes('Never implement against a ghost'), universesIntro);
  assert.ok(universesIntro.includes('absence means not recorded, not confirmed live'), universesIntro);
  assert.ok(universesIntro.includes("in the target project's code"), universesIntro);
});

test('council-structure E15: a rescan marks a vanished universe path stale and keeps it', () => {
  const step = lines.find(l => l.startsWith('3. Write `.council/project-profile.md`'));
  assert.ok(step.includes('stale'), step);
  assert.ok(step.includes('never deleted'), step);
  const intro = lines.find(l => l.startsWith('Produces the project profile'));
  assert.ok(intro.includes('`## Code universes`'), intro);
  assert.ok(intro.includes('`## Name pairs`'), intro);
});

test('council-structure E13: a confirmed name pair is written to the full profile and not asked again', () => {
  const bullet = TEMPLATES.split('\n').find(l => l.startsWith('- **Profile lines**'));
  assert.ok(bullet, 'no Profile lines bullet');
  assert.ok(bullet.includes('## Name pairs'), bullet);
  assert.ok(bullet.includes('source'), bullet);
  assert.ok(bullet.includes('.council/project-profile.md'), bullet);
  assert.ok(bullet.includes('never the per-run excerpt'), bullet);
  const gloss = DEBATE.split('\n').find(l => l.startsWith('  - **Glossary.**'));
  assert.ok(gloss, 'no Glossary bullet');
  assert.ok(gloss.includes("Read the profile's `## Name pairs` first"), gloss);
  assert.ok(gloss.includes('once'), gloss);
  assert.ok(gloss.includes('ask only about terms not recorded'), gloss);
  assert.ok(fence.includes('- <term> = `<identifier>` — '), 'no = shape');
  assert.ok(fence.includes('- `<code name>` ≠ <word>: for the business it means <meaning>'), 'no ≠ shape');
});

test('council-structure E14: a suspected ghost is proposed, declined by default, written only on approval', () => {
  for (const r of ROLES) {
    const text = read(`skills/team-debate/roles/role-${r}.md`);
    const i = text.indexOf('### Evidence');
    const bracket = text.slice(i, text.indexOf('### Trade-offs'));
    assert.ok(bracket.includes('proposed profile line:'), r);
    assert.ok(bracket.includes('nothing is written until the human says yes'), r);
    assert.ok(!text.includes('### Proposed profile lines'), r + ': no new heading in a role file');
  }
  const gate = TEMPLATES.split('\n').find(l => l.startsWith('- **Proposed profile lines**'));
  assert.ok(gate, 'no gate bullet');
  assert.ok(gate.includes('default: "decline"'), gate);
  const rec = TEMPLATES.split('\n').find(l => l.startsWith('- **Profile lines**'));
  assert.ok(rec.includes('.council/project-profile.md'), rec);
  assert.ok(TEMPLATES.includes('### Proposed profile lines'));
});

test('council-structure K9: team-scan never writes a universe line or a name pair', () => {
  assert.ok(universesIntro.includes('never by team-scan'), universesIntro);
  assert.ok(pairsIntro && pairsIntro.includes('never by team-scan'), pairsIntro);
  const note = lines.find(l => l.startsWith('- `## Code universes` and `## Name pairs` grow only'));
  assert.ok(note, 'no Notes line');
  assert.ok(note.includes('after the human'), note);
});

test('council-structure K17: lifted rows move under ### Lifted, text verbatim', () => {
  const plan = read('skills/team-plan/SKILL.md').split('\n').find(l => l.startsWith('On full approval'));
  assert.ok(plan, 'no On full approval line');
  assert.ok(plan.includes('`### Lifted`'), plan);
  assert.ok(plan.includes('verbatim'), plan);
  const bullet = TEMPLATES.split('\n').find(l => l.startsWith('- **`## Constraints`**'));
  assert.ok(bullet, 'no Constraints bullet');
  assert.ok(bullet.includes('`### Lifted`'), bullet);
  assert.ok(bullet.includes('verbatim'), bullet);
  const step = lines.find(l => l.startsWith('3. Write `.council/project-profile.md`'));
  assert.ok(step.includes('### Lifted'), step);
  const section = fence.slice(fence.indexOf('## Constraints'), fence.indexOf('## Known flakes'));
  assert.ok(section.split('\n').some(l => l.startsWith('### Lifted')), 'no ### Lifted in the fence Constraints section');
});

test('session-borrowings C5: the Recette personal data line is defined once in team-scan', () => {
  const defs = fence.split('\n').filter(l => l.startsWith('- Recette personal data ('));
  assert.strictEqual(defs.length, 1, defs.join('\n'));
  assert.ok(defs[0].endsWith('the user, <date>'), defs[0]);
  assert.ok(SCAN.includes('team-scan never writes the `Recette personal data` line'));
});

test('session-borrowings C12: the Publication language line is defined once in team-scan, cited by five skills', () => {
  const defs = fence.split('\n').filter(l => l.startsWith('- Publication language ('));
  assert.strictEqual(defs.length, 1, defs.join('\n'));
  assert.ok(SCAN.includes('team-scan never writes the `Publication language` line'));
  const skills = ['team-review', 'team-view', 'team-acceptance', 'team-deck', 'team-video'];
  for (const s of skills) {
    const text = read(`skills/${s}/SKILL.md`);
    assert.ok(text.includes('Publication language'), s);
    assert.ok(!text.includes('<fr | en'), s + ' must not define the line shape');
  }
  assert.ok(read('skills/team-view/contract.md').includes('`"fr"` or `"en"`'), 'contract lang rule kept');
});
