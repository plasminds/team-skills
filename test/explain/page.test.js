const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { EXPLAIN, FOLDER, repo, write, commit, lines, svg, source, explanation, swap } = require('./helpers');
const { fakeDom, RENDER } = require('../view/helpers');

const page = (dir, args) => {
  const r = spawnSync(process.execPath, [EXPLAIN, 'page', ...(args || [FOLDER]), '--root', dir], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: r.stdout.trim() };
};
const jsonFile = dir => path.join(dir, FOLDER, 'order-cancellation.json');
const labelled = label => svg().replace('An order, step by step', label);

// Writes the order-cancellation explanation at the repo's first commit and returns the repo.
function setup(text, figures) {
  const r = repo();
  explanation(r.dir, (text || source)(r.sha), figures || { 'figure-1.svg': labelled('Overview of a cancellation'), 'figure-2.svg': labelled('Cancel before shipping') });
  return r;
}

async function boot(dir) {
  const p = page(dir);
  assert.strictEqual(p.code, 0, p.out);
  const r = spawnSync(process.execPath, [RENDER, jsonFile(dir)], { cwd: dir, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  const html = fs.readFileSync(jsonFile(dir).replace(/\.json$/, '.html'), 'utf8');
  const dom = fakeDom(html);
  vm.createContext(dom.ctx);
  [...html.matchAll(/<script(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/g)].forEach(m => vm.runInContext(m[1], dom.ctx));
  for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve));
  return { dom, html };
}
const textOf = n => (n.textContent || '') + (n.children || []).map(textOf).join('');
const walkAll = dom => { const out = [], seen = new Set(); (function w(n) { (Array.isArray(n.children) ? n.children : []).forEach(c => { if (seen.has(c)) return; seen.add(c); out.push(c); w(c); }); })({ children: dom.roots() }); return out; };
const hasClass = (n, c) => String(n.className).split(/\s+/).includes(c);
const header = async dir => textOf(walkAll((await boot(dir)).dom).find(n => hasClass(n, 'meta')));

test('E4: page writes the JSON, render.js turns it into one file: figures inline, level 2 closed, no source link, the stamp in the header', async () => {
  const { dir } = setup();
  const { dom, html } = await boot(dir);
  const all = walkAll(dom);
  const walkInside = n => (n.children || []).flatMap(c => [c, ...walkInside(c)]);
  const flat = html.replace(/\\u003c/g, '<').replace(/\\"/g, '"');
  for (const label of ['Overview of a cancellation', 'Cancel before shipping']) {
    assert.ok(new RegExp('<svg[^>]*aria-label="' + label + '"').test(flat), label + ' inline');
  }
  assert.ok(!html.includes('src="figure-'), 'no figure left as a file');
  assert.ok(!/href="[^"]*src\/orders\//.test(html), 'no link to a source file');
  assert.ok(html.includes('src/orders/cancel.js:42'), 'file:line as text');
  assert.strictEqual(walkAll(dom).find(n => n.tagName === 'ARTICLE').dataset.lens, 'business', 'Tech starts closed');
  assert.ok(/Written by an agent on 12 Dec/.test(textOf(walkAll(dom).find(n => hasClass(n, 'meta')))));
  const card = all.find(n => n.tagName === 'ARTICLE');
  assert.ok(!walkInside(card).includes(all.find(n => hasClass(n, 'meta'))), 'the stamp sits in the header, outside the card');
});

test('E8: two cited files changed in two later commits; the header says so, in the one form for one commit, in FR too', async () => {
  const { dir } = setup();
  write(dir, { 'src/orders/cancel.js': lines(61), 'src/orders/ship.js': lines(21) });
  commit(dir, 'cancel', ['src/orders/cancel.js']);
  commit(dir, 'ship', ['src/orders/ship.js']);
  const sha7 = spawnSync('git', ['-C', dir, 'rev-parse', '--short=7', 'HEAD~2'], { encoding: 'utf8' }).stdout.trim();
  const two = await header(dir);
  assert.match(two, /Written by an agent on 12 Dec( 2026)?, before 2 later changes/);
  assert.ok(two.includes('2 cited files changed since ' + sha7), two);

  const one = setup();
  write(one.dir, { 'src/orders/cancel.js': lines(61) });
  commit(one.dir, 'cancel', ['src/orders/cancel.js']);
  const en = await header(one.dir);
  assert.match(en, /before 1 later change(?!s)/);
  assert.ok(en.includes('1 cited file changed since'), en);

  const fr = setup(sha => swap(source(sha), 'Lang: en', 'Lang: fr'));
  write(fr.dir, { 'src/orders/cancel.js': lines(61) });
  commit(fr.dir, 'cancel', ['src/orders/cancel.js']);
  const fh = await header(fr.dir);
  assert.match(fh, /avant 1 changement ultérieur(?!s)/);
  assert.ok(fh.includes('1 fichier cité modifié depuis'), fh);
});

test('the JSON holds the page shape: the sources by kind, the contested line without its prefix, the figures and the stamp', () => {
  const { dir, sha } = setup();
  const p = page(dir);
  assert.strictEqual(p.code, 0, p.out);
  assert.ok(p.out.endsWith('order-cancellation.json'), p.out);
  const j = JSON.parse(fs.readFileSync(jsonFile(dir), 'utf8'));
  assert.strictEqual(j.kind, 'explanation');
  assert.strictEqual(j.title, 'Why is an order cancelled?');
  assert.strictEqual(j.lang, 'en');
  assert.strictEqual(j.date, new Date().toISOString().slice(0, 10));
  assert.strictEqual(j.commit, sha);
  assert.deepStrictEqual(j.stamp, { date: '2026-12-12', later: 0, changed: 0 });
  assert.deepStrictEqual(j.business.text, ['An order can be cancelled by the customer, and a reminder goes out when an invoice is late.']);
  assert.deepStrictEqual(j.business.figure, { src: 'figure-1.svg', caption: 'Order cancellation overview' });
  assert.deepStrictEqual(j.business.steps[1], { n: 2, text: 'The code waits 30 days; you told me 15 on 2026-12-10.', marks: ['the human', 'gap'], rests: ['T2', 'T3'] });
  const claim = id => j.tech.claims.find(c => c.id === id);
  assert.deepStrictEqual(claim('T2').sources, [{ kind: 'code', value: 'src/invoices/reminder.js:18-24' }]);
  assert.deepStrictEqual(claim('T3').sources, [{ kind: 'the human', date: '2026-12-10' }]);
  assert.deepStrictEqual(claim('T3').marks, ['the human']);
  assert.deepStrictEqual(claim('T4').sources, [{ kind: 'url', value: 'https://tracker.example/ORD-12' }, { kind: 'code', value: 'src/orders/ship.js:7' }]);
  assert.deepStrictEqual(claim('T5').sources, [{ kind: 'url', value: 'https://example.org/spec', date: '2026-12-11' }]);
  assert.deepStrictEqual(claim('T6').sources, [{ kind: 'data', date: '2026-12-12' }]);
  assert.deepStrictEqual(claim('T7').sources, [{ kind: 'unverified' }]);
  assert.deepStrictEqual(claim('T8').sources, [{ kind: 'code', value: 'src/orders/cancel.js:30' }]);
  assert.deepStrictEqual(claim('T8').marks, ['contested']);
  assert.deepStrictEqual(j.tech.figures, [{ src: 'figure-2.svg', caption: 'Cancellation, one scenario' }]);
  assert.deepStrictEqual(j.open, [
    { id: 'T8', mark: 'contested', text: 'the refund path cancels after shipping (`src/orders/refund.js:88`)' },
    { text: 'Whether the 15 days were ever deployed' },
  ]);
});

test('a failing source (a cite past the end of the file): page exits 1, prints the claim and writes no JSON', () => {
  const { dir } = setup(sha => swap(source(sha), 'src/orders/cancel.js:42', 'src/orders/cancel.js:61'));
  const p = page(dir);
  assert.strictEqual(p.code, 1);
  assert.ok(p.out.includes('T1'), p.out);
  assert.ok(!fs.existsSync(jsonFile(dir)), 'no JSON written');
});

test('K12: no file under skills/team-view/ holds explanation.md', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const hits = walk(path.join(__dirname, '..', '..', 'skills', 'team-view')).filter(f => fs.readFileSync(f, 'utf8').includes('explanation.md'));
  assert.deepStrictEqual(hits, []);
});
