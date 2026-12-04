const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { writeGate, render, boot, shareGate, cover, tmpDir } = require('./helpers');
const { readPreset } = require('../../skills/team-view/lib/share');

// A page note on a shared review reaches the branch owner: the share page, the meta line and the posted review.
const textOf = n => (n.textContent || '') + (n.children || []).map(textOf).join('');
const find = (n, pred, out = []) => { if (pred(n)) out.push(n); (n.children || []).forEach(c => find(c, pred, out)); return out; };
const items = [{ id: 'F1', kind: 'decision', options: [{ value: 'keep' }, { value: 'round' }] }];

function presetFile(lines) {
  const f = path.join(tmpDir('pn-'), 'b.share.txt');
  fs.writeFileSync(f, lines.join('\n') + '\n');
  return f;
}
const gateWithCover = () => writeGate(shareGate(cover([{ label: 'Verdict', text: 'Mergeable' }])));

test('readPreset reads "page note: <text>" into _page, and nothing for an empty text', () => {
  const errors = [];
  const out = readPreset(presetFile(['GATE SHARE — x', 'record: a.md', 'page note: the  whole thing', 'F1 = round']), items, errors);
  assert.deepStrictEqual(errors, []);
  assert.deepStrictEqual(out, { _page: { note: 'the  whole thing' }, F1: { choice: 'round' } });
  const none = readPreset(presetFile(['GATE SHARE', 'page note: ', 'F1 = round']), items, errors);
  assert.deepStrictEqual(none, { F1: { choice: 'round' } });
  assert.deepStrictEqual(errors, []);
});

test('the share page opens with the Whole page textarea filled, and the meta line does not count it as a note', async () => {
  const f = gateWithCover();
  const p = presetFile(['GATE SHARE — Gate', 'page note: look at the whole thing', 'F1 = round | note: why']);
  const r = render(f, '--share', '--preset=' + p);
  assert.strictEqual(r.code, 0, r.stderr);
  const dom = await boot(fs.readFileSync(f.replace(/\.gate\.json$/, '.share.html'), 'utf8'));
  assert.strictEqual(dom.document.getElementById('note-_page').value, 'look at the whole thing');
  const meta = find(dom.document.getElementById('gt'), n => String(n.className).split(/\s+/).includes('preset'));
  assert.strictEqual(meta.length, 1);
  assert.match(textOf(meta[0]), /1 choice.*1 note\b/);
  assert.doesNotMatch(textOf(meta[0]), /2 notes/);
});

function reviewBody(lines, over) {
  const f = writeGate(shareGate(Object.assign(cover([{ label: 'Verdict', text: 'Mergeable' }]), over)));
  const diff = path.join(path.dirname(f), 'g.diff');
  fs.writeFileSync(diff, '--- a/src/a.js\n+++ b/src/a.js\n@@ -1,1 +1,2 @@\n ctx\n+added\n');
  const r = render(f, '--share', '--preset=' + presetFile(lines), '--review=github', '--head=9b1e4c7a2f3d5e6b8c0a1d2e3f4a5b6c7d8e9f01', '--diff=' + diff, '--page-url=https://example.com/p.html');
  assert.strictEqual(r.code, 0, r.stderr);
  return JSON.parse(fs.readFileSync(f.replace(/\.gate\.json$/, '.review.github.json'), 'utf8')).body;
}

test('the posted review carries the page note after the page link and before the Questions/how-to, as a fact line', () => {
  const body = reviewBody(['GATE SHARE — Gate', 'page note: an option is  missing', 'F1 = round'],
    { questions: [{ id: 'Q1', title: 'Why?', source: 'a.js:1', who: 'Dev' }] });
  const line = '**Whole page**: an option is missing';
  assert.ok(body.includes(line), body);
  const at = body.indexOf(line);
  assert.ok(body.indexOf('https://example.com/p.html') < at, body);
  assert.ok(body.includes('### Questions for the author'), body);
  assert.ok(at < body.indexOf('### Questions for the author'), body);
  assert.ok(at < body.indexOf('Answer them in a reply'), body);
  assert.ok(body.slice(at + line.length).startsWith('\n\n'), body);
});

test('a French review labels the page note in French with the no-break colon', () => {
  const body = reviewBody(['GATE SHARE — Gate', 'page note: une option manque', 'F1 = round'], { lang: 'fr' });
  assert.ok(body.includes('**Page entière**\u00a0: une option manque'), body);
  assert.ok(body.includes('- **Verdict**\u00a0: Mergeable'), body);
});

test('the posted review has no Whole page line without a page note', () => {
  assert.ok(!reviewBody(['GATE SHARE — Gate', 'F1 = round']).includes('Whole page'));
});
