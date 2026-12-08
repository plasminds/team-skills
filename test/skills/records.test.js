const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(f, 'utf8');

test('E9: the debate record format writes Revisit when: <condition> or none named on accepted trade-offs', () => {
  const text = read(path.join(ROOT, 'skills', 'team-debate', 'templates.md'));
  const line = text.split('\n').find(l => l.startsWith('- **`## Accepted trade-offs`**'));
  assert.ok(line, 'templates.md has no `## Accepted trade-offs` spec line');
  assert.ok(line.includes('Revisit when: <condition>'), line);
  assert.ok(line.includes('Revisit when: none named'), line);
});

const PLAN = read(path.join(ROOT, 'skills', 'team-plan', 'SKILL.md'));
const exec = PLAN.slice(PLAN.indexOf('## Execution'), PLAN.indexOf('## Rationalizations'));
const pre = PLAN.slice(PLAN.indexOf('## Preconditions'), PLAN.indexOf('## Flow'));

test('E6: team-plan writes Implemented by on the decision record when the plan is executed, a kept red rerun included, and appends to a value already there', () => {
  const last = exec.trim().split('\n').pop();
  assert.ok(last.includes('Implemented by: <plan path>'), last);
  assert.ok(last.includes('Status'), last);
  assert.ok(last.includes('final rerun kept red'), last);
  assert.ok(last.includes('append this plan to its value'), last);
  assert.ok(last.includes('separated by commas'), last);
  assert.ok(last.includes('unless it is already listed'), last);
  assert.ok(last.includes('never add a second line'), last);
});

test('E7: team-plan writes no Implemented by on a stopped plan', () => {
  const last = exec.trim().split('\n').pop();
  assert.ok(/a plan that stopped[^.]*gets none/.test(last), last);
  assert.ok(last.includes('a drop after a red final rerun'), last);
});

test("E8: team-plan's decision pick says so and asks before planning an implemented decision again, with no Pick another option when none exists", () => {
  const bullet = pre.split('\n').find(l => l.startsWith('- **A resolved decision**'));
  assert.ok(bullet, 'no first Preconditions bullet');
  assert.ok(bullet.includes('already carries Implemented by: <plan path> (read from its header, not checked against the code).'), bullet);
  assert.ok(bullet.includes('AskUserQuestion'), bullet);
  assert.ok(bullet.includes('Plan this decision again?'), bullet);
  for (const o of ['Plan it again', 'Pick another decision', 'Stop']) assert.ok(bullet.includes('`' + o + '`'), o);
  assert.ok(bullet.includes('omitted when no other record exists'), bullet);
  assert.ok(bullet.includes('never refuses'), bullet);
});

test("E6/E7: team-plan writes a record from the human's choices in chat, then plans", () => {
  const bullet = pre.split('\n').find(l => l.startsWith('- **A resolved decision**'));
  assert.ok(bullet.includes("the chat holds the human's choices"), bullet);
  assert.ok(bullet.includes('run-folder copy of'), bullet);
  assert.ok(bullet.includes('`templates.md` § *Plan without a debate*'), bullet);
  assert.ok(bullet.includes('point the user to `team-debate`'), bullet);
  const desc = PLAN.split('\n').find(l => l.startsWith('description:'));
  assert.ok(desc.includes("the human's choices are in chat"), desc);
  assert.ok(!desc.includes('Not for planning work no debate decided'), desc);
});

test("S6/K18/K22: the chat record's shape", () => {
  const t = read(path.join(ROOT, 'skills', 'team-plan', 'templates.md'));
  let fence = false;
  const heads = t.split('\n').filter(l => { if (l.startsWith('```')) fence = !fence; return !fence && l.startsWith('## '); });
  assert.strictEqual(heads[heads.length - 1], '## Plan without a debate');
  const sec = t.slice(t.indexOf('## Plan without a debate'));
  for (const p of ['Status: decided YYYY-MM-DD', 'No debate seated. The human chose in chat.', '## Not decided here',
    'Examples: none recorded (decided in chat)', 'Write this record and plan it?', 'A bare "ok" or "yes"', 'is not one',
    'point to `team-debate`', '`team-protocol` § *Structural choices*', 'Constraints: none stated',
    'replaces the one-line restate of `team-protocol` § *Dispatch*', 'the record keeps its English headings']) {
    assert.ok(sec.includes(p), p);
  }
});

test('Implemented by is a header key, never a Status value', () => {
  const text = read(path.join(ROOT, 'skills', 'team-debate', 'templates.md'));
  const line = text.split('\n').find(l => l.includes('Status: decided YYYY-MM-DD'));
  assert.ok(line, 'no header spec line');
  assert.ok(line.includes('Implemented by: <plan path>'), line);
  assert.ok(line.includes('written by team-plan only'), line);
  assert.ok(line.includes('never a `Status:` value'), line);
  assert.ok(line.includes('never renamed'), line);
  const debate = read(path.join(ROOT, 'skills', 'team-debate', 'SKILL.md'));
  const step = debate.split('\n').find(l => l.startsWith('- **Earlier decisions**'));
  assert.ok(step.includes('Implemented by:'), step);
});

test('council-structure E5: a second executed plan of 2026-11-10-overhaul-direction is appended to Implemented by, one line', () => {
  const last = exec.trim().split('\n').pop();
  assert.ok(last.includes('append this plan'), last);
  assert.ok(last.includes('separated by commas'), last);
  assert.ok(last.includes('a list of one'), last);
  const text = read(path.join(ROOT, 'skills', 'team-debate', 'templates.md'));
  const line = text.split('\n').find(l => l.includes('Status: decided YYYY-MM-DD'));
  assert.ok(line.includes('a list of one or more plans separated by commas'), line);
  assert.ok(line.includes('each new plan appended'), line);
});

test('council-structure E11: approval writes Status: approved, execution overwrites it', () => {
  const flow = PLAN.split('\n').find(l => l.includes('approved:'));
  assert.ok(flow.includes('set Status: approved'), flow);
  assert.ok(!PLAN.includes('remove Status: draft'));
  assert.ok(!PLAN.includes('remove `Status: draft`'));
  const full = PLAN.split('\n').find(l => l.startsWith('On full approval'));
  assert.ok(full.includes('`Status: approved`'), full);
  assert.ok(full.includes('executed'), full);
  assert.ok(full.includes('stopped — <reason>'), full);
});

test('C2: team-plan drafts within a step budget of 7, the rest one line each in ## Optional steps, checked by the PO', () => {
  const t = read(path.join(ROOT, 'skills', 'team-plan', 'templates.md'));
  assert.ok(t.includes('At most 7 steps'), 'templates.md lacks the step budget');
  const block = t.slice(t.indexOf('```markdown'), t.indexOf('## Review (reviewers)'));
  assert.ok(block.includes('## Optional steps'), 'template block lacks ## Optional steps');
  const po = t.split('\n').find(l => l.startsWith('- **PO**'));
  assert.ok(po.includes('step budget'), po);
  assert.ok(PLAN.includes('at most 7 steps'), 'SKILL.md § 2 lacks the step budget');
});

test('C3/C4: team-plan reruns an outside-service red once, records it, and cleans up per batch', () => {
  for (const s of ['outside service', 'rerun once', 'is ours', 'touches the code', 'Final rerun', 'red (outside service)', 'overriding the **Final rerun** rule', 'no halt', 'background processes', 'Batch <n>', 'closing message']) {
    assert.ok(exec.includes(s), s);
  }
});

test('C8: team-refactor never edits an existing test file: Code Brief guard, Verify reply, needs-a-test-change list, Step 0', () => {
  const t = read(path.join(ROOT, 'skills', 'team-refactor', 'templates.md'));
  const s = read(path.join(ROOT, 'skills', 'team-refactor', 'SKILL.md'));
  for (const x of ['--name-status HEAD', 'existing test file modified', 'without this guard line', 'needs a test change', '### Needs a test change', 'no existing test\'s expected value changed at all']) {
    assert.ok(t.includes(x), x);
  }
  const verify = t.split('\n').find(l => l.startsWith('Verify:'));
  assert.ok(verify.includes('needs a test change'), verify);
  assert.ok(s.includes('new test files only'), 'SKILL.md Step 0 lacks the new-test-files rule');
});
