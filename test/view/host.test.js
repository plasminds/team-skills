const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const { composedTemplate, boot, fakeDom, writeGate, render, shareGate, domText } = require('./helpers');

const TEMPLATE = composedTemplate();
const CHROME_SRC = TEMPLATE.match(/\/\*CHROME-START\*\/([\s\S]*?)\/\*CHROME-END\*\//)[1];
const chrome = vm.runInNewContext(CHROME_SRC + '\n({ makeL: makeL, CHROME_TEXT: CHROME_TEXT })');

const gate = lang => ({
  kind: 'debate', title: 'Host gate', lang,
  decisions: [{ id: 'D1', title: 'Build or buy?', options: [{ value: 'a', label: 'Build' }, { value: 'b', label: 'Buy' }, { value: 'none', label: 'Neither', negative: true }] }]
});
const htmlOf = (file, ...flags) => {
  const r = render(file, ...flags);
  assert.strictEqual(r.code, 0, r.stderr);
  return fs.readFileSync(file.replace(/\.gate\.json$/, '.html'), 'utf8');
};
const settle = () => new Promise(resolve => setImmediate(resolve));
async function served(html) {
  return boot(html, '', dom => {
    dom.ctx.location.protocol = 'http:';
    dom.ctx.fetch = () => Promise.resolve({ ok: true });
    dom.ctx.confirm = () => true;
    dom.ctx.close = () => {};
  });
}

test('E4: --host=Codex stamps the Send button, en and fr', async () => {
  for (const [lang, label, sent] of [['en', 'Send to Codex', 'Codex has your decisions'], ['fr', 'Envoyer à Codex', 'Codex a vos décisions']]) {
    const dom = await served(htmlOf(writeGate(gate(lang)), '--host=Codex'));
    assert.strictEqual(dom.document.getElementById('sendLabel').textContent, label);
    dom.document.getElementById('d-D1').querySelectorAll('.opt')[0].click();
    dom.document.getElementById('send').click();
    await settle(); await settle();
    assert.ok(dom.document.getElementById('toast').textContent.includes(sent), dom.document.getElementById('toast').textContent);
  }
});

test('--host=Codex leaves no Claude in any chrome string, en and fr, the copy block included', () => {
  for (const lang of ['en', 'fr']) {
    const { L, Lp } = chrome.makeL(lang, 'Codex');
    for (const key of Object.keys(chrome.CHROME_TEXT[lang])) {
      const v = chrome.CHROME_TEXT[lang][key];
      const shown = typeof v === 'object' ? [Lp(key, 1, {}), Lp(key, 2, {})] : [L(key)];
      shown.forEach(s => assert.ok(!/Claude/.test(s), lang + ' ' + key + ': ' + s));
    }
    assert.match(L('copy.blockIntro'), /Codex/);
  }
});

test('a rendered share dialog with --host=Codex shows no Claude', async () => {
  const dom = await served(htmlOf(writeGate(shareGate({ lang: 'en' })), '--host=Codex'));
  const share = dom.document.getElementById('share');
  if (share) share.click();
  await settle();
  const text = domText(dom.document.body);
  assert.ok(!/Claude/.test(text), 'Claude in the share dialog');
});

test('render with no flag, --host=Claude and --host= give identical files', () => {
  const file = writeGate(gate('en'));
  const plain = htmlOf(file);
  assert.strictEqual(htmlOf(file, '--host=Claude'), plain);
  assert.strictEqual(htmlOf(file, '--host='), plain);
  assert.notStrictEqual(htmlOf(file, '--host=Codex'), plain);
});

test('makeL(lang) leaves no {host} in any key', () => {
  for (const lang of ['en', 'fr']) {
    const { L, Lp } = chrome.makeL(lang);
    for (const key of Object.keys(chrome.CHROME_TEXT[lang])) {
      const v = chrome.CHROME_TEXT[lang][key];
      const shown = typeof v === 'object' ? [Lp(key, 1, {}), Lp(key, 2, {})] : [L(key)];
      shown.forEach(s => assert.ok(!s.includes('{host}'), lang + ' ' + key));
    }
    assert.match(L('bar.send'), /Claude/);
  }
});
