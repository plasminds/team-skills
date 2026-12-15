const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', '..', 'skills', 'team-journey', 'SKILL.md');
const text = fs.readFileSync(FILE, 'utf8');
// The text of one `## ` section; a `## ` line inside a code fence does not end it.
const section = name => {
  const out = [];
  let on = false, fence = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('```')) fence = !fence;
    if (!fence && line.startsWith('## ')) on = line === '## ' + name;
    if (on) out.push(line);
  }
  assert.ok(out.length, 'missing ## ' + name);
  return '\n' + out.join('\n') + '\n';
};

test('Authored format holds every heading of the format and the Written on line', () => {
  const s = section('Authored format');
  for (const h of ['## Summary', '## Expectations', '## Scenarios', '## Choices', '## Merge order', '## Contracts', '## Notes']) assert.ok(s.includes('\n' + h + '\n'), h);
  assert.ok(s.includes('Written on <YYYY-MM-DD> at <member> <sha>'));
});

test('Next step holds the nine prompts of the table', () => {
  const s = section('Next step');
  for (const p of ['execute {plan} with team-plan', 'run team-plan on {decision}', 'execute the review fixes in {review without .md}.exec.md',
    'team-review {branch}', 'run team-acceptance on {branch}', 'run team-journey attach {slug} <path>', 'If you choose retry, paste:']) assert.ok(s.includes(p), p);
  for (const n of ['N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8', 'N9']) assert.ok(s.includes('| ' + n + ' |'), n);
});

test('Flow names add, --confirm, --root and check before page, and detach', () => {
  const s = section('Flow');
  for (const w of ['add', '--confirm', '--root', 'detach']) assert.ok(s.includes(w), w);
  assert.ok(s.indexOf('journey.js check') >= 0 && s.indexOf('journey.js check') < s.lastIndexOf('journey.js page'));
});

test('Flow writes unasked on a stale journey.md; Red Flags names a page that asks the human to write it', () => {
  const s = section('Flow');
  assert.ok(s.includes('stale'));
  assert.ok(!s.includes('asks to rewrite'));
  assert.ok(section('Red Flags').includes('A page that asks the human to write or rewrite it.'));
});

test('Flow step 0 routes an existing slug to step 3, never past it to step 4', () => {
  const start = section('Flow').split('\n').find(l => l.startsWith('0. '));
  assert.ok(/exists\s*→\s*step 3/.test(start), start);
  assert.ok(!/→\s*step 4/.test(start), start);
});

test('Iron Laws name that the page never scans', () => {
  assert.ok(section('Iron Laws').includes('never scans'));
});

test('the file holds no end-of-run offer line', () => {
  assert.ok(!text.includes('Ask for an export'));
});

test('Page language names the Publication language line', () => {
  assert.ok(section('Page language').includes('Publication language'));
});

test('Step 3: Authored format holds the Technical choices section and a T1 line', () => {
  const s = section('Authored format');
  assert.ok(s.includes('\n## Technical choices\n') && s.includes('- **T1**'));
});
