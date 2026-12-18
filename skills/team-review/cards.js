#!/usr/bin/env node
// team-review step 3: keep each high or med card's heading, Scenario and Fix from the seat files, so the
// verifier never sees a card's Evidence or Refutation. Drops low cards. It lives here, not in SKILL.md,
// so the card rules stay in one tested file.
// Usage: node cards.js <run folder>   reads <run folder>/seat-*.md, writes <run folder>/cards.md.
// Prints "cards ok: <n>" and exits 0, or "MISMATCH: ..." and exits 1.
// Then appends each seat's "answered:" and "author choice:" lines as ST-<n> blocks under "## Settled lines",
// and prints "settled lines: <m>" when there are any.
'use strict';
const fs = require('node:fs');

const R = process.argv[2];
if (!R) { console.error('usage: node cards.js <run folder>'); process.exit(2); }

const files = fs.existsSync(R) ? fs.readdirSync(R).filter(n => /^seat-.*\.md$/.test(n)).sort().map(n => R + '/' + n) : [];
const linesOf = file => {
  const l = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  if (l.length && l[l.length - 1] === '') l.pop();
  return l;
};
const fence = /^(```|~~~)/;

// Cards: heading, Scenario and Fix of each card that is not low.
let out = '', c = '', low = false, f = false, keep = false;
for (const file of files) {
  linesOf(file).forEach((raw, i) => {
    let line = raw;
    if (i === 0) { f = false; keep = false; }
    if (fence.test(line)) f = !f;
    if (!f && /^### [A-Z][A-Z]+-[0-9]/.test(line)) {
      if (c !== '' && !low) out += c + '\n\n';
      c = line; low = false; keep = false;
      return;
    }
    if (!f && /^###? /.test(line)) keep = false;
    if (!f && /^- \*\*[A-Z][a-z]+(:\*\*|\*\*:)/.test(line)) line = line.replace(/^- \*\*/, '- ').replace(/(:\*\*|\*\*:)/, ':');
    if (!f && /^- [A-Z][a-z]+:/.test(line)) keep = /^- (Scenario|Fix):/.test(line);
    if (!f && /^- Confidence: *`?low/.test(line)) low = true;
    if (keep) c += '\n' + line;
  });
}
if (c !== '' && !low) out += c + '\n';
const cardsFile = R + '/cards.md';
try { fs.writeFileSync(cardsFile, out); } catch (e) { console.error(e.message); process.exit(1); }
if (!files.length) { console.error('no seat-*.md in ' + R); process.exit(1); }

const count = re => out.split('\n').filter(l => re.test(l)).length;
const h = count(/^### [A-Z][A-Z]*-[0-9]/), s = count(/^- Scenario:/), x = count(/^- Fix:/);

// Settled lines: each seat's "answered:" and "author choice:" lines, numbered ST-1… across seat files, for the verifier.
let S = '', n = 0;
f = false;
for (const file of files) {
  const seat = file.replace(/.*seat-/, '').replace(/\.md$/, '');
  linesOf(file).forEach((line, i) => {
    if (i === 0) f = false;
    if (fence.test(line)) { f = !f; return; }
    if (f || !/^- /.test(line)) return;
    // The label as seats write it: plain, **bold**, `in backticks`, any case. Written back plain.
    let l = line.replace(/^- /, '');
    if (/^`.*`$/.test(l)) l = l.slice(1, -1);
    l = l.replace(/\*\*/g, '');
    const lab = l.toLowerCase();
    if (/^answered:/.test(lab)) l = 'answered:' + l.slice(9);
    else if (/^author choice:/.test(lab)) l = 'author choice:' + l.slice(14);
    else return;
    n++;
    S += `### ST-${n}: ${l}\n- Seat: ${seat}\n\n`;
  });
}
S = S.replace(/\n+$/, '');

if (h !== s || h !== x) { console.log(`MISMATCH: ${h} headings, ${s} Scenario, ${x} Fix`); process.exit(1); }
console.log('cards ok: ' + h);
if (S !== '') {
  const tail = (out !== '' ? '\n' : '') + '## Settled lines\n\n' + S + '\n';
  fs.appendFileSync(cardsFile, tail);
  console.log('settled lines: ' + n);
}
