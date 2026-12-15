const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const SKILL = path.join(__dirname, '..', '..', 'skills', 'team-explain', 'SKILL.md');
const text = fs.readFileSync(SKILL, 'utf8');
const section = name => {
  const start = text.indexOf(`## ${name}`);
  assert.ok(start >= 0, `## ${name} is missing`);
  const next = text.slice(start + 1).search(/\n## (?!business|tech|What I could not establish)/);
  return text.slice(start, next < 0 ? undefined : start + 1 + next);
};

test('Source format holds the convention markers, every tag form and the five marks', () => {
  const src = section('Source format');
  for (const s of ['## business', '## tech', '## What I could not establish', 'Read at', 'Lang:',
    '`src/orders/cancel.js:42`', '<https://', ', read 2026-12-11', 'the human, 2026-12-10', 'data, 2026-12-12', '— unverified', '; contested',
    '[the human]', '[unverified]', '[data]', '[contested]', '[gap]']) {
    assert.ok(src.includes(s), s);
  }
});

test('E7: Flow reads code first, then tickets and docs, then asks once; step 3 keeps both sides marked [gap]', () => {
  const flow = section('Flow');
  const code = flow.indexOf('Code first');
  const tickets = flow.indexOf('tickets and docs');
  const ask = flow.indexOf('Ask once');
  assert.ok(code >= 0 && code < tickets && tickets < ask, `${code} ${tickets} ${ask}`);
  const step3 = flow.slice(flow.indexOf('3. **Write'), flow.indexOf('4. **Check'));
  assert.ok(step3.includes('[gap]'));
});

test('E6: the second reader step appends contested, marks the step and keeps the line', () => {
  const flow = section('Flow');
  const step5 = flow.slice(flow.indexOf('5. **Second reader'), flow.indexOf('6. **Show'));
  for (const s of ['; contested', '[contested]', 'What I could not establish']) assert.ok(step5.includes(s), s);
});

test('K2: Iron Laws say nothing leaves without the human\'s act', () => {
  assert.ok(section('Iron Laws').includes("Nothing leaves without the human's act"));
});

test('step 5: the description offers the page on request; Render names page, render.js and the human\'s ask; Flow step 6 points to it', () => {
  assert.ok(/^description: .*a second agent, rendered as one HTML page on request/m.test(text));
  const render = section('Render');
  for (const s of ['explain.js page', 'render.js', "human's ask"]) assert.ok(render.includes(s), s);
  const step6 = section('Flow').slice(section('Flow').indexOf('6. **Show'));
  assert.ok(step6.includes('§ *Render*'));
});
