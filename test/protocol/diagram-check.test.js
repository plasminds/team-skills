const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { checkSvg } = require('../../skills/team-protocol/diagram-check');

const SCRIPT = path.join(__dirname, '../../skills/team-protocol/diagram-check.js');
const svg = (w, size, root, text) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' 400" ' + (root === undefined ? 'role="img" aria-label="An order, step by step"' : root) + '>' +
  (text === undefined ? '<text x="10" y="20" ' + (size ? 'font-size="' + size + '"' : '') + '>Pay</text>' : text) + '</svg>';

test('a clean 800-wide figure passes, with font-size in px too', () => {
  assert.deepStrictEqual(checkSvg(svg(800, '12')), []);
  assert.deepStrictEqual(checkSvg(svg(800, '12px')), []);
});

test('a 1200-wide figure is not caught as fine: the viewBox line names its width', () => {
  assert.deepStrictEqual(checkSvg(svg(1200, '12')), ['viewBox width 1200, wants 700-900']);
});

test('font-size 16 is not caught as fine', () => {
  assert.deepStrictEqual(checkSvg(svg(800, '16')), ['font-size 16, wants 12-13']);
});

test('a font-size in a style attribute is read too', () => {
  const s = svg(800, '', undefined, '<text style="font-size: 18px">Pay</text>');
  assert.deepStrictEqual(checkSvg(s), ['font-size 18, wants 12-13']);
});

test('text with no font-size declared anywhere fails', () => {
  assert.deepStrictEqual(checkSvg(svg(800, '')), ['<text> with no font-size declared']);
});

test('a root without role, or with an empty aria-label, fails', () => {
  const need = 'needs role="img" and a non-empty aria-label';
  assert.deepStrictEqual(checkSvg(svg(800, '12', 'aria-label="x"')), [need]);
  assert.deepStrictEqual(checkSvg(svg(800, '12', 'role="img" aria-label=""')), [need]);
});

test('a file with no root <svg> fails', () => {
  assert.deepStrictEqual(checkSvg('<div>x</div>'), ['root <svg> missing']);
});

test('the CLI prints one line per problem across files, exits 1; clean exits 0; usage and unreadable exit 2', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-'));
  const ok = path.join(dir, 'ok.svg'), bad = path.join(dir, 'bad.svg');
  fs.writeFileSync(ok, svg(800, '12'));
  fs.writeFileSync(bad, svg(1200, '16'));
  const run = (...a) => spawnSync('node', [SCRIPT, ...a], { encoding: 'utf8' });
  const r = run(ok, bad);
  assert.strictEqual(r.status, 1);
  assert.deepStrictEqual(r.stdout.trim().split('\n'), [bad + ': viewBox width 1200, wants 700-900', bad + ': font-size 16, wants 12-13']);
  assert.strictEqual(run(ok).status, 0);
  assert.strictEqual(run().status, 2);
  assert.strictEqual(run(path.join(dir, 'gone.svg')).status, 2);
});
