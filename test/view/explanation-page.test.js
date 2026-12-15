const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const { composedTemplate, render, explanationGate, writeExplanation, fakeDom } = require('./helpers');

const TEMPLATE = composedTemplate();
const region = (name, expose) => vm.runInNewContext(new RegExp('/\\*' + name + '-START\\*/([\\s\\S]*?)/\\*' + name + '-END\\*/').exec(TEMPLATE)[1] + '\n(' + expose + ')');

async function domOf(gate, flags) {
  const file = writeExplanation(gate);
  const r = render(file, ...(flags || []));
  assert.strictEqual(r.code, 0, r.stderr);
  const html = fs.readFileSync(file.replace(/\.gate\.json$/, '.html'), 'utf8');
  const dom = fakeDom(html);
  vm.createContext(dom.ctx);
  [...html.matchAll(/<script(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/g)].forEach(m => vm.runInContext(m[1], dom.ctx));
  for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve));
  return { dom, html, stderr: r.stderr };
}
const textOf = n => (n.textContent || '') + (n.children || []).map(textOf).join('');
const walkAll = dom => { const out = [], seen = new Set(); (function w(n) { (Array.isArray(n.children) ? n.children : []).forEach(c => { if (seen.has(c)) return; seen.add(c); out.push(c); w(c); }); })({ children: dom.roots() }); return out; };
const byClass = (dom, cls) => walkAll(dom).filter(n => typeof n.tagName === 'string' && String(n.className).split(/\s+/).includes(cls));
const inside = (root, pred) => { const out = []; (function w(n) { (n.children || []).forEach(c => { if (pred(c)) out.push(c); w(c); }); })(root); return out; };
const hasClass = (n, c) => String(n.className).split(/\s+/).includes(c);
const { makeL, CHROME_TEXT } = region('CHROME', '{ makeL: makeL, CHROME_TEXT: CHROME_TEXT }');
const EN = makeL('en'), FR = makeL('fr');
const blockOf = (dom, lens) => walkAll(dom).find(n => n.dataset && n.dataset.lens === lens && hasClass(n, 'blk'));

test('pageMode: an explanation decides nothing and opens on the business lens, as acceptance does', () => {
  const m = region('MODE', 'pageMode')('explanation');
  assert.strictEqual(m.decide, false);
  assert.strictEqual(m.lens, 'business');
  assert.ok(m.blocked.includes('Enter') && m.blocked.includes('1'));
  assert.ok(!m.blocked.includes('b') && !m.blocked.includes('t'), 'the lens keys still work');
});

test('E2: the Business block shows the gap and the human marks and the ids; T2 and its source sit in the Tech block', async () => {
  const { dom } = await domOf(explanationGate());
  const biz = blockOf(dom, 'business'), tech = blockOf(dom, 'tech');
  const step = inside(biz, n => n.tagName === 'LI')[0];
  assert.ok(textOf(step).includes('The code waits 30 days; you told me 15 on 2026-12-10.'));
  const marks = inside(step, n => hasClass(n, 'mark')).map(textOf);
  assert.deepStrictEqual(marks.sort(), [EN.L('mark.gap'), EN.L('mark.human')].sort());
  assert.deepStrictEqual(inside(step, n => n.tagName === 'BUTTON').map(textOf), ['T2', 'T3']);
  assert.ok(!inside(biz, n => n.tagName === 'CODE').length, 'no source on the business level');
  const t2 = inside(tech, n => n.tagName === 'LI' && n.id === 'claim-T2')[0];
  assert.ok(t2 && textOf(t2).includes('Reminders go out 30 days after the due date.'));
  assert.deepStrictEqual(inside(t2, n => n.tagName === 'CODE').map(textOf), ['src/invoices/reminder.js:18-24']);
  assert.ok(textOf(t2).includes(EN.L('ex.usedIn', { n: 2 })));
});

test('E2: activating the T3 button shows the Tech block and focuses the claim', async () => {
  const { dom } = await domOf(explanationGate());
  const biz = blockOf(dom, 'business');
  const card = walkAll(dom).find(n => n.tagName === 'ARTICLE');
  assert.strictEqual(card.dataset.lens, 'business', 'Tech starts closed');
  const t3 = inside(biz, n => n.tagName === 'BUTTON' && textOf(n) === 'T3')[0];
  assert.strictEqual(t3.attrs['aria-label'], EN.L('ex.showClaim', { id: 'T3' }));
  t3.click();
  const pressed = inside(byClass(dom, 'lswitch')[0], n => n.tagName === 'BUTTON' && n.attrs['aria-pressed'] === 'true').map(n => n.dataset.v);
  assert.deepStrictEqual(pressed, ['both'], 'both lenses are in view');
  const claim = walkAll(dom).find(n => n.id === 'claim-T3');
  assert.strictEqual(dom.ctx.document.activeElement, claim);
});

test('E6: a contested claim carries its mark under Tech; its line is in the open list with its mark, in view under the Business lens', async () => {
  const { dom } = await domOf(explanationGate());
  const t8 = inside(blockOf(dom, 'tech'), n => n.id === 'claim-T8')[0];
  assert.deepStrictEqual(inside(t8, n => hasClass(n, 'mark')).map(textOf), ['contested']);
  const open = byClass(dom, 'open-list')[0];
  assert.ok(textOf(open).includes('What I could not establish'));
  assert.ok(textOf(open).includes('the second reader found a refund after shipping'));
  assert.deepStrictEqual(inside(open, n => hasClass(n, 'mark')).map(textOf), ['contested']);
  const card = walkAll(dom).find(n => n.tagName === 'ARTICLE');
  assert.ok(!inside(card, n => n.dataset && n.dataset.lens === 'tech').some(n => n === open || inside(n, x => x === open).length), 'the open list is outside the lens-filtered blocks');
});

test('the lens switch counts the steps and the claims', async () => {
  const { dom } = await domOf(explanationGate());
  const sw = byClass(dom, 'lswitch')[0];
  const counts = inside(sw, n => hasClass(n, 'n')).map(textOf);
  assert.deepStrictEqual(counts, ['· 1', '· 3']);
});

test('with no business figure the first block after the lens switch is the paragraph; without a tech figure Tech opens on its claims', async () => {
  const g = explanationGate();
  delete g.business.figure; g.tech.figures = [];
  const { dom } = await domOf(g);
  const biz = blockOf(dom, 'business'), tech = blockOf(dom, 'tech');
  assert.strictEqual(biz.children[0].tagName, 'P');
  assert.ok(textOf(biz.children[0]).includes('A reminder goes out after an invoice is late.'));
  assert.ok(hasClass(tech.children[0], 'claims'));
});

test('D3: no element links to a source file; a url source keeps its https link', async () => {
  const { dom } = await domOf(explanationGate());
  const anchors = walkAll(dom).filter(n => n.tagName === 'A');
  anchors.forEach(a => assert.ok(!String(a.href || '').includes('src/'), 'link to ' + a.href));
  const web = anchors.find(a => a.href === 'https://example.com/docs/refunds');
  assert.ok(web, 'the url source is a link');
  assert.ok(textOf(web).includes('example.com/docs/refunds'));
  assert.ok(textOf(web.parentNode).includes(EN.L('src.read', { date: '2026-12-11' })));
});

test('stamp: written with later changes, the one form, fresh, and unchanged; the header names the cited files changed', async () => {
  const head = async stamp => textOf(byClass((await domOf(explanationGate({ stamp }))).dom, 'meta')[0]);
  const two = await head({ date: '2026-12-12', later: 2, changed: 2 });
  assert.ok(two.includes('Written by an agent on 12 Dec, before 2 later changes'), two);
  assert.ok(two.includes('2 cited files changed since 9b1e4c7'), two);
  const one = await head({ date: '2026-12-12', later: 1, changed: 1 });
  const written = CHROME_TEXT.en['stamp.written'];
  assert.notStrictEqual(written.one, written.other, 'the one form is not the plural form');
  assert.ok(one.includes(EN.Lp('stamp.written', 1, { date: '12 Dec' })) && !one.includes('later changes'), one);
  assert.ok(one.includes(EN.L('stamp.changedOne', { sha: '9b1e4c7' })), one);
  const fresh = await head({ date: '2026-12-12', later: 0, changed: 0 });
  assert.ok(fresh.includes(EN.L('stamp.fresh', { date: '12 Dec', sha: '9b1e4c7' })) && !fresh.includes(EN.L('stamp.unchanged', { sha: '9b1e4c7' })), fresh);
  const none = await head({ date: '2026-12-12', later: 3, changed: 0 });
  assert.ok(none.includes(EN.L('stamp.unchanged', { sha: '9b1e4c7' })), none);
  const old = await head({ date: '2025-12-12', later: 3, changed: 0 });
  assert.ok(old.includes('12 Dec 2025'), 'a stamp from another year shows the year: ' + old);
});

test('an FR page holds no English source words and says "l\'humain" for the human source', async () => {
  const { dom } = await domOf(explanationGate({ lang: 'fr' }));
  const t = textOf({ children: dom.roots() });
  assert.ok(!t.includes('the human,'), 'English source word on an FR page');
  const fr = [FR.L('src.human', { date: '2026-12-10' }), FR.Lp('stamp.written', 2, { date: '12 déc.' }), FR.L('mark.human')];
  const en = [EN.L('src.human', { date: '2026-12-10' }), EN.Lp('stamp.written', 2, { date: '12 déc.' }), EN.L('mark.human')];
  fr.forEach((s, i) => {
    assert.notStrictEqual(s, en[i], 'the French form, not the English one: ' + s);
    assert.ok(t.includes(s), s);
  });
});

test('a claim naming S3 renders without a warning on stderr', async () => {
  const g = explanationGate();
  g.tech.claims[0].text = 'Reminders are stored in an S3 bucket.';
  const { stderr } = await domOf(g);
  assert.strictEqual(stderr, '');
});

test('--serve and --accept-recommended exit non-zero and name the kind', () => {
  const file = writeExplanation(explanationGate());
  ['--serve', '--accept-recommended'].forEach(flag => {
    const r = render(file, flag);
    assert.notStrictEqual(r.code, 0, flag);
    assert.ok(r.stderr.includes('explanation'), r.stderr);
  });
});

test('the page title has no Gate suffix and the size line is printed', () => {
  const file = writeExplanation(explanationGate());
  const r = render(file);
  assert.match(r.stdout, /size: \d+ KB/);
  const html = fs.readFileSync(file.replace(/\.gate\.json$/, '.html'), 'utf8');
  assert.ok(html.includes('<title>How is an invoice reminder sent?</title>'));
});
