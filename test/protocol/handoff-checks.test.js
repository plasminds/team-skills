const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', '..', 'skills', 'team-protocol', 'handoff-checks.md');
const text = fs.readFileSync(FILE, 'utf8');
const lines = text.split('\n');
const section = h => {
  const i = lines.indexOf(`## ${h}`);
  assert.ok(i >= 0, `heading: ${h}`);
  const out = [];
  let fenced = false;
  for (const l of lines.slice(i + 1)) {
    if (l.startsWith('```')) fenced = !fenced;
    if (!fenced && /^## /.test(l)) break;
    out.push(l);
  }
  return out.join('\n');
};
const fences = s => [...s.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map(m => m[1]);

const HEADINGS = ['Order at handoff', 'Links (C2)', 'Cold read (C3)', 'Judge', 'Failure', 'Run-only ids'];

const PROMPT = `You are opening a project cold, in a new session, with only one file to go on: <handoff file>. Its next step is <next phase>.

Read only that file: no other file, no search, no command. Then write five blocks:

## What to do
The next step this file asks for, in one or two lines.

## Files to read
Every path the file says the next step must read, one per line.

## Decided
Every decision the file records as taken: its id (D1, K2, S-a…; a card title when it has no id) and the pick, one line each.

## Open
Every question the file leaves open: its id when it has one, one line each.

## Could not answer
Only what this file should say and does not: a decision named without its pick, an open question with no way to settle it, a file the next step must read that the file does not name, a contradiction between two of its lines. Not what the code or the files it names will tell the next step. One line each; write "nothing" when there is nothing.
`;

const C2_STOP = `Handoff stopped: the links check still fails after one fix.
Still failing:
- <file>:<line>  <path> — <reason>
The run folder is kept at <run folder> (nothing was deleted).
Options: fix the line yourself and I rerun the check / hand off as it is.
`;

const MOVED = 'Before deleting the run folder, grep the deliverables for `runs/` and for ids that exist only in the run (reviewer defects); rewrite those as plain sentences.';

test('handoff-checks.md: the six headings exist', () => {
  for (const h of HEADINGS) assert.ok(lines.includes(`## ${h}`), `heading: ${h}`);
});

test('the C3 prompt appears verbatim in one fenced block with its five block headings', () => {
  const blocks = fences(text).filter(b => b === PROMPT);
  assert.equal(blocks.length, 1, 'the prompt, verbatim, in one fence');
  assert.deepEqual(blocks[0].split('\n').filter(l => /^## /.test(l)),
    ['## What to do', '## Files to read', '## Decided', '## Open', '## Could not answer']);
  assert.ok(fences(section('Cold read (C3)')).includes(PROMPT), 'under Cold read (C3)');
});

test('E6, E8: a pass is silent; Decided and Open compared by id; ids complete with Could not answer non-empty passes', () => {
  const judge = section('Judge');
  assert.match(judge, /A pass is silent/);
  assert.match(judge, /\*Decided\*/);
  assert.match(judge, /\*Open\*/);
  assert.match(judge, /ids complete, \*Could not answer\* non-empty: pass/);
});

test('the amended rule: Could not answer lines never fail the check and go to the fixer as hints', () => {
  assert.match(section('Judge'), /\*Could not answer\* lines never fail the check and go to the fixer as hints/);
});

test('E7: a decided id missing under Decided fails the check', () => {
  assert.match(section('Judge'), /a decided id missing under \*Decided\* fails the check/);
});

test('E4, E5: the failure rule', () => {
  const f = section('Failure');
  assert.match(f, /one fix per check/i);
  assert.match(f, /one rerun/);
  assert.match(f, /keeps the run folder/);
  assert.match(f, /The C2 run after a C3 fix is C2's rerun when C2 had not failed before, and a second failure when it had\./);
  const accepted = 'Cold read: the record does not say <X>; handed off anyway.';
  assert.ok(f.includes(`\`${accepted}\``), 'the literal accepted line');
  assert.match(f, /above the fenced prompt of the handoff message, never inside it/);
  assert.ok(!fences(text).some(b => b.includes(accepted)), 'never inside a fence');
});

test('the stop messages of Failure', () => {
  const f = section('Failure');
  assert.ok(fences(f).includes(C2_STOP), 'the C2 message, verbatim');
  assert.match(f, /Handoff stopped: the cold read still misses/);
  assert.match(f, /fix the record yourself and I rerun the check \/ hand off as it is/);
  assert.match(f, /on "hand off as it is" the run folder stays and the human deletes it/);
  assert.match(f, /An accepted C2 failure adds no line/);
});

test('the order line: C2, C3, C2 again if C3 edited, then the delete after an exit 0', () => {
  const order = section('Order at handoff');
  assert.match(order, /^Rewrite run-only ids as plain sentences \(`## Run-only ids`\)/m);
  assert.match(order, /C2, then C3 on the final text, then C2 again if C3 edited, then the delete of the run folder, only after an exit 0/);
  assert.ok(order.indexOf('Rewrite run-only ids') < order.indexOf('C2, then C3'));
});

test('the exit 0 rule and what checked counts', () => {
  const links = section('Links (C2)');
  assert.match(links, /the human is told nothing, warnings and unchecked lines included/);
  assert.match(links, /`checked` counts every cite read/);
});

test('the moved sentence appears whole', () => {
  assert.equal(MOVED.length, 158);
  assert.ok(section('Run-only ids').includes(MOVED));
});
