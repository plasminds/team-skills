const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');

const { writeGate, render, boot, shareGate, acceptanceGate, writeAcceptance, composedTemplate, cover } = require('./helpers');

// The "Whole page" row and the page note (D1 C3, D8, D9, K3, K8, K9): E10 (block), E11, E12.
const textOf = n => (n.textContent || '') + (n.children || []).map(textOf).join('');
const at = dom => { const r = dom.replaced[dom.replaced.length - 1]; return r && r[2]; };
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve)); };
const htmlOf = (file, ...flags) => {
  const r = render(file, ...flags);
  assert.strictEqual(r.code, 0, r.stderr);
  return fs.readFileSync(file.replace(/\.gate\.json$/, flags.includes('--share') ? '.share.html' : '.html'), 'utf8');
};
const type = (node, value) => { node.value = value; node.listeners.input.forEach(f => f({})); };

function debate() {
  return {
    kind: 'debate', title: 'Page note', lang: 'en', source: '.council/decisions/2026-12-04-x.md',
    ...cover([{ label: 'Direction', text: 'Do it.' }], { outcome: 0 }),
    decisions: [
      { id: 'D1', title: 'Build or buy?', unillustrated: 'a choice', options: [{ value: 'build', label: 'Build', recommended: true }, { value: 'buy', label: 'Buy' }, { value: 'none', label: 'Neither', negative: true }] },
      { id: 'D2', title: 'Where?', unillustrated: 'a place', options: [{ value: 'a', label: 'Here', recommended: true }, { value: 'b', label: 'There', negative: true }] }
    ],
    outcome: [{ view: 'ui', caption: 'The screen', after: { svg: '<svg viewBox="0 0 10 10"></svg>' } }]
  };
}
const bootDebate = hash => boot(htmlOf(writeGate(debate())), hash);
const copyOf = async dom => { dom.document.getElementById('copy').click(); await settle(); return dom.copied[dom.copied.length - 1]; };

test('E10: j from the recap reaches #d-_page; n focuses the page note; Copy writes page note: right after record:, before the first card line', async () => {
  const dom = await bootDebate('#d-_recap');
  dom.press('j');
  assert.strictEqual(at(dom), '#d-_page');
  dom.press('n');
  const note = dom.document.getElementById('note-_page');
  assert.strictEqual(dom.document.activeElement, note);
  type(note, 'an option is missing:  a\nb');
  const text = await copyOf(dom);
  const lines = text.slice(text.indexOf('GATE DECISIONS')).split('\n');
  const rec = lines.findIndex(l => l.startsWith('record:'));
  assert.ok(rec > 0, text);
  assert.strictEqual(lines[rec + 1], 'page note: an option is missing: a b');
  assert.ok(lines.findIndex(l => l.startsWith('D1 = ')) > rec + 1);
});

test('the Whole page row is the list\'s last row, with its own note mark shown only for a non-blank note', async () => {
  const dom = await bootDebate();
  const rows = dom.document.querySelectorAll('.row');
  assert.strictEqual(rows[rows.length - 1].id, 'r-_page');
  assert.ok(textOf(rows[rows.length - 1]).includes('Whole page'));
  const mark = rows[rows.length - 1].querySelectorAll('.nmark')[0];
  assert.ok(mark.hidden);
  const note = dom.document.getElementById('note-_page');
  type(note, 'x');
  assert.ok(!mark.hidden);
  type(note, '   ');
  assert.ok(mark.hidden);
  const text = await copyOf(dom);
  assert.ok(!text.includes('page note:'), text);
});

test('the recap card names the next row, and the page card is a labelled region with the note for Claude', async () => {
  const dom = await bootDebate();
  assert.ok(textOf(dom.document.getElementById('d-_recap')).includes('A note about the page as a whole goes in the next row.'));
  const card = dom.document.getElementById('d-_page');
  assert.strictEqual(card.querySelectorAll('.c-main')[0].getAttribute('role'), 'region');
  const label = dom.document.getElementById('note-_page').parentNode.children[0];
  assert.strictEqual(textOf(label), 'Note for Claude N');
});

test('E11: an empty row, auto-accept and an acceptance page write no page note and no row', async () => {
  const dom = await bootDebate();
  assert.ok(!(await copyOf(dom)).includes('page note:'));
  const acc = render(writeGate(debate()), '--accept-recommended');
  assert.strictEqual(acc.code, 0, acc.stderr);
  assert.ok(!acc.stdout.includes('page note:'), acc.stdout);
  const adom = await boot(htmlOf(writeAcceptance(acceptanceGate())));
  assert.ok(!adom.ids.has('r-_page') && !adom.ids.has('note-_page'));
});

test('E12: buildPrompt lists the page note first under My notes; a review share page has the row, labelled Note', async () => {
  const src = composedTemplate().match(/\/\*PROMPT-START\*\/([\s\S]*?)\/\*PROMPT-END\*\//)[1];
  const dom = await boot(htmlOf(writeGate(shareGate()), '--share'));
  const items = [{ id: 'S1', title: 'Do S1', kind: 'decision', options: [{ value: 'approve', label: 'Approve' }, { value: 'decline', label: 'Decline', negative: true }], brief: 'Do S1.' }];
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx);
  const out = ctx.buildPrompt({ lang: 'en', preamble: 'P' }, items, { _page: { note: 'x  y' }, S1: { choice: 'approve', note: 'later' } });
  const notes = out.split('## My notes')[1].split('\n').filter(Boolean);
  assert.strictEqual(notes[0], '- Whole page: x y');
  assert.strictEqual(notes[1], '- S1: later');
  assert.ok(dom.ids.has('r-_page'));
  const label = dom.document.getElementById('note-_page').parentNode.children[0];
  assert.strictEqual(textOf(label), 'Note N');
});

test('the "with note" filter shows the row for a page note alone, and hides it otherwise', async () => {
  const dom = await bootDebate();
  const pill = dom.document.querySelectorAll('.pill').filter(b => b.dataset.v === 'note')[0];
  const row = dom.document.getElementById('r-_page'), empty = dom.document.getElementById('sideScroll').children.find(c => String(c.className).includes('empty'));
  assert.ok(empty, 'the empty message is under sideScroll');
  pill.click();
  assert.ok(row.hidden, 'no note: the row is hidden');
  assert.ok(!empty.hidden, 'no note: the empty message is shown');
  type(dom.document.getElementById('note-_page'), 'a thought');
  assert.ok(!row.hidden);
  assert.ok(empty.hidden, 'a page note: the empty message is hidden');
  const search = dom.document.getElementById('find').children[0];
  search.value = 'Build'; search.listeners.input.forEach(f => f({}));
  assert.ok(row.hidden, 'a search word hides it');
  search.value = ''; search.listeners.input.forEach(f => f({}));
  assert.ok(!row.hidden);
  assert.ok(row.hidden === false && empty.hidden);
});

test('Reset clears the page note textarea and the state', async () => {
  const dom = await bootDebate();
  const note = dom.document.getElementById('note-_page');
  type(note, 'gone soon');
  dom.document.getElementById('reset').click();
  assert.strictEqual(note.value, '');
  assert.ok(!(await copyOf(dom)).includes('page note:'));
});

test('n on a card still focuses that card\'s own note', async () => {
  const dom = await bootDebate('#d-D1');
  dom.press('n');
  assert.strictEqual(dom.document.activeElement, dom.document.getElementById('note-D1'));
});
