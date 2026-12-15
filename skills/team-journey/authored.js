// Parses and checks the authored source (journey.md and its figures). Node built-ins only (KS41).
// The one file outside team-journey it requires is the shared figure check (K11).
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { checkSvg } = require('../team-protocol/diagram-check.js');

const XMLNS = 'xmlns="http://www.w3.org/2000/svg"';
const STAMP = /^Written on (\d{4}-\d{2}-\d{2}) at ([a-z0-9-]+ [0-9a-f]{7,40}(?:, [a-z0-9-]+ [0-9a-f]{7,40})*)$/;
const SECTIONS = ['Summary', 'Expectations', 'Scenarios', 'Choices', 'Technical choices', 'Merge order', 'Contracts', 'Notes'];
const FIGURE = /^!\[(.+)\]\((figure-\d+\.svg)\)$/;
const CHOICE = /^- \*\*([A-G])\*\* (.+) — instead of (.+)$/;
const TECH = /^- \*\*T([1-9])\*\* (.+?) — instead of (.+) — from `([^`]+)`(?: (D\d+(?:, D\d+)*)| § (.+))?$/;
const CARD = /^(\d+)\. \*\*(.+?)\*\* `(.+?)` — (.+)$/;
const HEADER = '| Link | Contract | Checked |';

// Paragraphs of a section's lines: runs of non-blank lines joined by a space.
function paragraphs(lines) {
  const out = [];
  let cur = [];
  for (const l of lines.concat([{ text: '' }])) {
    if (l.text.trim()) cur.push(l.text.trim());
    else if (cur.length) { out.push(cur.join(' ')); cur = []; }
  }
  return out;
}

function parse(text) {
  const doc = { title: '', date: '', stamps: [], summary: [], expectations: [], scenarios: [], choices: [], tech: null, merge: { cards: [], caption: '' }, contracts: [], notes: [], failures: [] };
  const fail = (line, msg) => doc.failures.push({ line, msg });
  const lines = text.split('\n').map((t, i) => ({ text: t, line: i + 1 }));
  const t1 = /^# (.+)$/.exec(lines[0].text);
  if (t1) doc.title = t1[1].trim(); else fail(1, 'line 1 must be "# <subject title>"');
  const stamp = STAMP.exec((lines[1] || { text: '' }).text);
  if (stamp) {
    doc.date = stamp[1];
    doc.stamps = stamp[2].split(', ').map(s => { const [name, sha] = s.split(' '); return { name, sha }; });
  } else fail(2, 'line 2 must be "Written on <YYYY-MM-DD> at <member> <sha>, …"');

  const sections = [];
  let last = -1;
  for (const l of lines.slice(2)) {
    const h = /^## (.*)$/.exec(l.text);
    if (h) {
      const at = SECTIONS.indexOf(h[1].trim());
      if (at < 0) fail(l.line, 'section "' + h[1].trim() + '" is not one of ' + SECTIONS.join(', '));
      else if (at <= last) fail(l.line, 'section "' + h[1].trim() + '" is out of order or repeated');
      else last = at;
      sections.push({ name: at < 0 ? null : SECTIONS[at], line: l.line, body: [] });
    } else if (sections.length) sections[sections.length - 1].body.push(l);
    else if (l.text.trim()) fail(l.line, 'text before the first ## section');
  }
  const get = name => sections.find(s => s.name === name);
  const bullets = (sec, into) => {
    for (const l of sec.body) {
      if (!l.text.trim()) continue;
      if (l.text.startsWith('- ')) into.push(l.text.slice(2).trim()); else fail(l.line, 'expected a "- " line');
    }
  };

  const summary = get('Summary');
  if (!summary) fail(1, 'missing ## Summary');
  else {
    doc.summary = paragraphs(summary.body);
    if (!doc.summary.length) fail(summary.line, '## Summary needs at least one paragraph');
  }
  if (get('Expectations')) bullets(get('Expectations'), doc.expectations);
  if (get('Notes')) bullets(get('Notes'), doc.notes);

  if (get('Scenarios')) {
    let cur = null;
    const close = () => {
      if (!cur) return;
      const figs = cur.figs;
      const prose = paragraphs(cur.prose);
      if (prose.length !== 1) fail(cur.line, 'scenario "' + cur.name + '" needs exactly one caption paragraph');
      if (figs.length !== 1) fail(cur.line, 'scenario "' + cur.name + '" needs exactly one figure line');
      else doc.scenarios.push({ name: cur.name, caption: prose[0] || '', alt: figs[0].alt, file: figs[0].file, line: figs[0].line });
    };
    for (const l of get('Scenarios').body) {
      const h = /^### (.+)$/.exec(l.text);
      if (h) { close(); cur = { name: h[1].trim(), line: l.line, prose: [], figs: [] }; continue; }
      if (!l.text.trim()) { if (cur) cur.prose.push(l); continue; }
      if (!cur) { fail(l.line, 'text before the first ### scenario'); continue; }
      const f = FIGURE.exec(l.text);
      if (f) cur.figs.push({ alt: f[1], file: f[2], line: l.line });
      else if (l.text.startsWith('![')) fail(l.line, 'figure line must read ![<alt>](figure-N.svg)');
      else cur.prose.push(l);
    }
    close();
  }

  if (get('Choices')) {
    for (const l of get('Choices').body) {
      if (!l.text.trim()) continue;
      const c = CHOICE.exec(l.text);
      if (c) doc.choices.push({ letter: c[1], chosen: c[2], instead: c[3], line: l.line });
      else fail(l.line, 'choice must read "- **A** <chosen> — instead of <rejected>"');
    }
  }

  const techSec = get('Technical choices');
  if (techSec) {
    const tech = doc.tech = { caption: '', figure: null, choices: [] };
    const paras = [];
    let cur = null;
    for (const l of techSec.body) {
      if (!l.text.trim()) { cur = null; continue; }
      const f = FIGURE.exec(l.text);
      const c = TECH.exec(l.text);
      if (f) {
        cur = null;
        if (tech.figure) fail(l.line, 'technical choices take at most one figure line'); else tech.figure = { alt: f[1], file: f[2], line: l.line };
      } else if (l.text.startsWith('![')) { cur = null; fail(l.line, 'figure line must read ![<alt>](figure-N.svg)'); }
      else if (c) {
        cur = null;
        const n = tech.choices.length + 1;
        tech.choices.push({ id: 'T' + c[1], n, chosen: c[2], instead: c[3], path: c[4], dids: c[5] ? c[5].split(', ') : [], heading: c[6] || '', line: l.line });
        if (Number(c[1]) !== n) fail(l.line, 'technical choice markers must run T1, T2, T3 in order: found T' + c[1] + ', expected T' + n);
      } else if (l.text.startsWith('- ')) { cur = null; fail(l.line, 'technical choice must read "- **T1** <chosen> — instead of <rejected> — from `<path>` [D<n> | § <heading>]"'); }
      else if (cur) cur.push(l.text.trim());
      else { cur = [l.text.trim()]; paras.push({ line: l.line, parts: cur }); }
    }
    if (paras.length > 1) fail(paras[1].line, 'technical choices take at most one caption paragraph');
    tech.caption = paras.length ? paras[0].parts.join(' ') : '';
    if (!tech.choices.length) fail(techSec.line, '## Technical choices needs at least one choice line');
  }

  if (get('Merge order')) {
    const rest = [];
    for (const l of get('Merge order').body) {
      const c = CARD.exec(l.text);
      if (c) doc.merge.cards.push({ n: Number(c[1]), name: c[2], ref: c[3], text: c[4], line: l.line });
      else rest.push(l);
    }
    const caption = paragraphs(rest);
    if (caption.length > 1) fail(rest.find(l => l.text.trim()).line, 'merge order takes at most one caption paragraph');
    doc.merge.caption = caption[0] || '';
    for (const c of rest) if (c.text.trim() && /^\d+\. /.test(c.text)) fail(c.line, 'merge card must read "N. **<member>** `<MR or branch>` — <what it adds>"');
    doc.merge.cards.forEach((c, i) => { if (c.n !== i + 1) fail(c.line, 'merge cards must be numbered 1..N: found ' + c.n + ', expected ' + (i + 1)); });
  }

  if (get('Contracts')) {
    const body = get('Contracts').body.filter(l => l.text.trim());
    const head = body[0];
    if (!head || head.text.trim() !== HEADER) fail(head ? head.line : get('Contracts').line, 'contracts header must be exactly ' + HEADER);
    const rows = body.slice(2);
    if (!rows.length) fail(get('Contracts').line, 'contracts need at least one row');
    for (const l of rows) {
      const cells = l.text.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
      if (cells.length !== 3 || !['yes', 'no'].includes(cells[2])) fail(l.line, 'contracts row needs three cells and yes or no as the third');
      else doc.contracts.push({ link: cells[0], contract: cells[1], checked: cells[2] === 'yes' });
    }
  }
  return doc;
}

// The failures of the format plus those that need the subject, git and the figure files. Each is { line, msg }.
function check(doc, subject, dir) {
  const out = doc.failures.slice();
  const fail = (line, msg) => out.push({ line, msg });
  const member = name => subject.members.find(m => m.name === name);
  for (const s of doc.stamps) {
    const m = member(s.name);
    if (!m) { fail(2, 'stamp: ' + s.name + ' is not a member of this subject'); continue; }
    try { execFileSync('git', ['--git-dir=' + m.common, 'cat-file', '-e', s.sha + '^{commit}'], { stdio: 'ignore' }); } catch (e) { fail(2, 'stamp: ' + s.name + ' ' + s.sha.slice(0, 7) + ' is not a commit in ' + s.name); }
  }
  for (const c of doc.merge.cards) if (!member(c.name)) fail(c.line, 'merge card names ' + c.name + ', which is not a member');
  doc.choices.forEach((c, i) => {
    const want = String.fromCharCode(65 + i);
    if (c.letter !== want) fail(c.line, 'choice letters must run A, B, C in order: found ' + c.letter + ', expected ' + want);
  });
  // The stored record a choice cites: a member's record (with its kind) or an attached file.
  const stored = p => {
    for (const m of subject.members) {
      const r = m.records.find(x => x.path === p);
      if (r) return { kind: r.kind, file: path.join(m.worktree, p) };
    }
    for (const a of subject.attached) {
      const m = member(a.member);
      if (a.path === p && m) return { kind: null, file: path.join(m.worktree, p) };
    }
    return null;
  };
  if (doc.tech) {
    for (const c of doc.tech.choices) {
      const rec = stored(c.path);
      if (!rec) { fail(c.line, 'technical choice ' + c.id + ' cites ' + c.path + ', which is not a stored record of this subject'); continue; }
      if (c.dids.length && rec.kind !== 'decision') { fail(c.line, 'technical choice ' + c.id + ' cites ' + c.dids[0] + ' in ' + c.path + ', which is not a decision record'); continue; }
      if (!fs.existsSync(rec.file)) continue;
      const text = fs.readFileSync(rec.file, 'utf8');
      const have = decisionLines(text).map(d => d.id);
      for (const d of c.dids) if (!have.includes(d)) fail(c.line, 'technical choice ' + c.id + ' cites ' + d + ', which ' + c.path + ' does not have under ## Decisions');
      if (c.heading && !text.split('\n').some(l => /^#{1,6} /.test(l) && l.replace(/^#{1,6} /, '').trim() === c.heading.trim())) fail(c.line, 'technical choice ' + c.id + ' cites § ' + c.heading + ', which ' + c.path + ' has no heading for');
    }
  }
  const figures = doc.scenarios.concat(doc.tech && doc.tech.figure ? [doc.tech.figure] : []);
  const cited = new Set();
  for (const f of figures) {
    if (cited.has(f.file)) fail(f.line, f.file + ' is cited twice: each figure line needs its own file');
    cited.add(f.file);
    let svg;
    try { svg = fs.readFileSync(path.join(dir, f.file), 'utf8'); } catch (e) { fail(f.line, f.file + ': file missing in the folder'); continue; }
    const root = /<svg\b[^>]*>/i.exec(svg);
    if (root && !root[0].includes(XMLNS)) fail(f.line, f.file + ': root <svg> without ' + XMLNS);
    checkSvg(svg).forEach(p => fail(f.line, f.file + ': ' + p));
    if (/<script|<foreignObject/i.test(svg)) fail(f.line, f.file + ': holds <script or <foreignObject');
    if (/\son\w+\s*=/i.test(svg)) fail(f.line, f.file + ': holds an event attribute (on…=)');
    if (/href\s*=\s*["']?[a-z][a-z0-9+.-]*:/i.test(svg)) fail(f.line, f.file + ': holds an href with a scheme');
    if (doc.tech && f === doc.tech.figure) {
      const markers = new Set([...svg.matchAll(/<text\b[^>]*>\s*(T\d+)\s*<\/text>/g)].map(m => m[1]));
      for (const m of markers) if (!doc.tech.choices.some(c => c.id === m)) fail(f.line, f.file + ': marker ' + m + ' has no technical choice line');
      for (const c of doc.tech.choices) if (!markers.has(c.id)) fail(c.line, 'technical choice ' + c.id + ' has no marker in ' + f.file);
    }
  }
  return out.sort((a, b) => a.line - b.line);
}

// The `- D<n>: text` lines under `## Decisions` of a decision record; other lines (`- Scope: …`) are skipped.
function decisionLines(text) {
  const out = [];
  let inside = false;
  for (const l of String(text).split('\n')) {
    if (/^## /.test(l)) { inside = /^## Decisions\s*$/.test(l); continue; }
    const m = inside && /^- (D\d+): (.+)$/.exec(l);
    if (m) out.push({ id: m[1], text: m[2] });
  }
  return out;
}

module.exports = { parse, check, decisionLines };
