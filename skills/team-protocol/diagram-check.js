#!/usr/bin/env node
// Size and accessibility check of a standalone SVG figure file. Node built-ins only (KS41); writes nothing but stdout.
//   node diagram-check.js <file.svg>…   viewBox width 700-900, font-size 12-13, role="img" and an aria-label
// Not checked: overlap or overflow. Exit 0 clean, 1 any problem, 2 usage or unreadable file.
const fs = require('node:fs');

function checkSvg(text) {
  const root = /<svg\b([^>]*)>/i.exec(text);
  if (!root) return ['root <svg> missing'];
  const problems = [];
  const attrs = root[1];
  const vb = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+[\d.]+\s*["']/i.exec(attrs);
  if (vb) {
    const w = Number(vb[1]);
    if (w < 700 || w > 900) problems.push('viewBox width ' + w + ', wants 700-900');
  }
  const sizes = [];
  let m;
  const attr = /font-size\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/gi;
  while ((m = attr.exec(text))) sizes.push(Number(m[1]));
  const style = /font-size\s*:\s*([\d.]+)(?:px)?/gi;
  while ((m = style.exec(text))) sizes.push(Number(m[1]));
  for (const n of sizes) {
    const msg = 'font-size ' + n + ', wants 12-13';
    if ((n < 12 || n > 13) && !problems.includes(msg)) problems.push(msg);
  }
  if (!sizes.length && /<text\b/i.test(text)) problems.push('<text> with no font-size declared');
  const role = /\brole\s*=\s*["']img["']/i.exec(attrs);
  const label = /\baria-label\s*=\s*["']([^"']*)["']/i.exec(attrs);
  if (!role || !label || !label[1].trim()) problems.push('needs role="img" and a non-empty aria-label');
  return problems;
}

function main() {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('usage: node diagram-check.js <file.svg>…'); process.exitCode = 2; return; }
  const out = [];
  for (const f of files) {
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch (e) { console.error(f + ': cannot read'); process.exitCode = 2; return; }
    for (const p of checkSvg(text)) out.push(f + ': ' + p);
  }
  for (const l of out) console.log(l);
  process.exitCode = out.length ? 1 : 0;
}

module.exports = { checkSvg };

if (require.main === module) main();
