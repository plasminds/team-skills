#!/usr/bin/env node
// Checks an explanation's source (.council/explanations/<slug>/explanation.md) against the source convention of
// team-explain's SKILL.md. Node built-ins only (KS41); writes nothing but stdout. Exit 0 pass, 1 a failure, 2 usage.
//   node explain.js check <folder or explanation.md> [--root <dir>]
//   node explain.js page <folder> [--root <dir>]   (the same checks, then writes <folder>/<slug>.json for team-view)
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { CITE } = require('../team-protocol/check.js');
const { checkSvg } = require('../team-protocol/diagram-check.js');

const USAGE = 'usage: node explain.js check <folder or explanation.md> [--root <dir>]\n       node explain.js page <folder> [--root <dir>]';
const NAME = 'explanation.md';
const SECTIONS = ['business', 'tech', 'What I could not establish'];
const STAMP = /^Read at ([0-9a-f]{7,40}), (\d{4}-\d{2}-\d{2})$/;
const STEP = /^(\d+)\. (.+?)((?: \[(?:the human|unverified|data|contested|gap)\])*) \((T\d+(?:, T\d+)*)\)$/;
const CLAIM = /^- \*\*(T\d+)\*\* (.+) — (.+)$/;
const FIGURE = /^!\[(.*)\]\((figure-\d+\.svg)\)$/;
const XMLNS = 'xmlns="http://www.w3.org/2000/svg"';
const DATE = '\\d{4}-\\d{2}-\\d{2}';

const cites = text => [...text.matchAll(CITE)].map(m => ({
  text: m[0], file: m[1], max: Math.max(Number(m[2]), Number(m[3] || 0), ...(m[4].match(/\d+/g) || []).map(Number)),
}));
const wholeId = (text, id) => new RegExp('(?<![A-Za-z0-9])' + id + '(?![0-9])').test(text);

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 });
}
const gitOk = (root, args) => { try { git(root, args); return true; } catch (e) { return false; } };

// One tag of a claim: its kind and the marks it implies, or null for a form the convention does not know.
function parseTag(tag) {
  if (tag === 'unverified') return { kind: 'unverified', mark: 'unverified', source: { kind: 'unverified' } };
  if (tag === 'contested') return { kind: 'contested', mark: 'contested' };
  const human = new RegExp('^the human, (' + DATE + ')$').exec(tag);
  if (human) return { kind: 'human', mark: 'the human', source: { kind: 'the human', date: human[1] } };
  const data = new RegExp('^data, (' + DATE + ')$').exec(tag);
  if (data) return { kind: 'data', mark: 'data', source: { kind: 'data', date: data[1] } };
  const link = new RegExp('^<(https?://[^>\\s]+)>(?:, read (' + DATE + '))?$').exec(tag);
  if (link) return { kind: 'link', source: link[2] ? { kind: 'url', value: link[1], date: link[2] } : { kind: 'url', value: link[1] } };
  const code = /^`([^`]+)`$/.exec(tag);
  if (code && cites(code[1]).length) return { kind: 'code', cites: cites(code[1]), source: { kind: 'code', value: code[1] } };
  return null;
}

// The one parse both modes use: the header, the sections and every line form, with the failures found on the way.
function parse(text) {
  const lines = text.split('\n');
  const doc = { question: '', sha: null, date: null, lang: 'en', text: [], steps: [], claims: [], figures: [], open: [], stampLine: 2, failures: [] };
  const fail = (line, msg) => doc.failures.push({ line, msg });
  doc.fail = fail;
  if (!/^# \S/.test(lines[0])) fail(1, 'the first line must be "# <the reader\'s question>"'); else doc.question = lines[0].slice(2);
  const stamp = STAMP.exec(lines[1] || '');
  if (!stamp) fail(2, 'stamp missing or malformed, wants "Read at <sha>, <YYYY-MM-DD>"'); else { doc.sha = stamp[1]; doc.date = stamp[2]; }
  let i = 2;
  const lang = /^Lang: (.*)$/.exec(lines[2] || '');
  if (lang) {
    if (lang[1] === 'en' || lang[1] === 'fr') doc.lang = lang[1]; else fail(3, 'Lang must be en or fr');
    i = 3;
  }
  let section = null;
  let seen = 0;
  for (; i < lines.length; i++) {
    const n = i + 1;
    const line = lines[i];
    if (/^## /.test(line)) {
      const name = line.slice(3);
      const at = SECTIONS.indexOf(name);
      if (at < 0) fail(n, 'section "' + name + '" is not one of business, tech, What I could not establish');
      else if (at !== seen) fail(n, 'section "' + name + '" is ' + (at < seen ? 'out of order or repeated' : 'out of order: ' + SECTIONS[seen] + ' comes first'));
      if (at >= 0) seen = Math.max(seen, at + 1);
      section = at >= 0 ? name : null;
      continue;
    }
    if (!line.trim()) continue;
    if (section === null) { fail(n, 'line outside the three sections'); continue; }
    if (section === 'business') businessLine(doc, line, n);
    else if (section === 'tech') techLine(doc, line, n);
    else if (/^- \S/.test(line)) doc.open.push({ line: n, text: line.slice(2) });
    else fail(n, 'a line here must be a list line');
  }
  SECTIONS.forEach((name, k) => { if (!lines.some(l => l === '## ' + name)) fail(lines.length, 'section "' + name + '" is missing'); else if (k === 2 && !doc.open.length) fail(lines.length, 'What I could not establish needs at least one list line'); });
  return doc;
}

function businessLine(doc, line, n) {
  const fig = FIGURE.exec(line);
  if (fig) {
    if (!fig[1].trim()) doc.fail(n, fig[2] + ': empty alt');
    if (doc.figures.some(f => f.section === 'business')) doc.fail(n, 'more than one figure under business');
    doc.figures.push({ line: n, alt: fig[1], file: fig[2], section: 'business' });
    return;
  }
  const step = STEP.exec(line);
  if (/^\d+\. /.test(line) && !step) { doc.fail(n, 'a step must read "N. <text> [mark] (T1, T2)"'); return; }
  const prose = step ? step[2] : line;
  if (cites(prose).length || /https?:\/\//.test(prose) || prose.includes('`') || /(?<![A-Za-z0-9])T\d+(?![A-Za-z0-9])/.test(prose)) doc.fail(n, 'business line holds a tech source');
  if (!step) { doc.text.push(line); return; }
  const marks = [...step[3].matchAll(/\[([^\]]+)\]/g)].map(m => m[1]);
  const num = Number(step[1]);
  const prev = doc.steps.length ? doc.steps[doc.steps.length - 1].num : 0;
  if (num !== prev + 1) doc.fail(n, 'step ' + num + ' follows ' + prev);
  doc.steps.push({ line: n, num, text: step[2], marks, ids: step[4].split(', ') });
}

function techLine(doc, line, n) {
  const fig = FIGURE.exec(line);
  if (fig) {
    if (!fig[1].trim()) doc.fail(n, fig[2] + ': empty alt');
    doc.figures.push({ line: n, alt: fig[1], file: fig[2], section: 'tech' });
    return;
  }
  const claim = CLAIM.exec(line);
  if (!claim) {
    const id = /^- \*\*(T\d+)\*\*/.exec(line);
    doc.fail(n, id ? id[1] + ': claim has no source tag' : 'a line here must be a claim "- **T1** <claim>. — <source>" or a figure');
    return;
  }
  const id = claim[1];
  if (doc.claims.some(c => c.id === id)) doc.fail(n, id + ': duplicate id');
  const tags = claim[3].split('; ');
  const parsed = [];
  for (const tag of tags) {
    const p = parseTag(tag);
    if (!p) doc.fail(n, id + ': unknown tag "' + tag + '"'); else parsed.push(p);
  }
  if (parsed.length && parsed.every(p => p.kind === 'contested')) doc.fail(n, id + ': contested is never a claim\'s only tag');
  doc.claims.push({
    id, line: n, text: claim[2], tags: parsed,
    marks: [...new Set(parsed.map(p => p.mark).filter(Boolean))],
    cites: parsed.flatMap(p => p.cites || []),
    sources: parsed.filter(p => p.source).map(p => p.source),
  });
}

// Every cite resolved at the stamped sha; returns the repo paths that resolved.
function resolveCites(root, sha, doc) {
  const sha7 = sha.slice(0, 7);
  let listing = null;
  const files = new Map();
  const where = file => {
    if (file.includes('/')) return gitOk(root, ['cat-file', '-e', sha + ':' + file]) ? file : null;
    if (!listing) listing = git(root, ['ls-tree', '-r', '--name-only', sha]).split('\n').filter(Boolean);
    const hits = listing.filter(f => path.basename(f) === file);
    return hits.length === 1 ? hits[0] : null;
  };
  const count = p => {
    if (!files.has(p)) { const t = git(root, ['show', sha + ':' + p]); files.set(p, t.split('\n').length - (t.endsWith('\n') ? 1 : 0)); }
    return files.get(p);
  };
  const used = new Set();
  const one = (c, line, who) => {
    const p = where(c.file);
    if (!p) { doc.fail(line, who + '`' + c.text + '` not found at ' + sha7); return; }
    used.add(p);
    const total = count(p);
    if (c.max > total) doc.fail(line, who + '`' + c.text + '` past EOF at ' + sha7 + ' (' + total + ' lines)');
  };
  doc.claims.forEach(cl => cl.cites.forEach(c => one(c, cl.line, cl.id + ': ')));
  doc.open.forEach(o => cites(o.text).forEach(c => one(c, o.line, '')));
  return [...used];
}

function checkClaims(doc) {
  const byId = new Map(doc.claims.map(c => [c.id, c]));
  for (const s of doc.steps) {
    for (const id of s.ids) {
      const cl = byId.get(id);
      if (!cl) { doc.fail(s.line, 'step ' + s.num + ': ' + id + ' is not a claim at level 2'); continue; }
      for (const m of cl.marks) if (!s.marks.includes(m)) doc.fail(s.line, 'step ' + s.num + ' rests on ' + id + ' (' + m + ') without [' + m + ']');
    }
  }
  for (const cl of doc.claims) {
    if (cl.marks.includes('contested') && !doc.open.some(o => wholeId(o.text, cl.id))) doc.fail(cl.line, cl.id + ' is contested but not listed under What I could not establish');
  }
}

function checkFigures(doc, dir) {
  for (const f of doc.figures) {
    let svg;
    try { svg = fs.readFileSync(path.join(dir, f.file), 'utf8'); } catch (e) { doc.fail(f.line, f.file + ': file missing in the folder'); continue; }
    const root = /<svg\b[^>]*>/i.exec(svg);
    if (root && !root[0].includes(XMLNS)) doc.fail(f.line, f.file + ': root <svg> without ' + XMLNS);
    checkSvg(svg).forEach(p => doc.fail(f.line, f.file + ': ' + p));
  }
}

// The `stale:` values: commits since the stamp and cited code paths changed since it.
function staleness(root, doc, paths) {
  const later = Number(git(root, ['rev-list', '--count', doc.sha + '..HEAD']).trim());
  // No cited code path: git is not asked, a bare `--` would list every changed file.
  const changed = paths.length ? git(root, ['diff', '--name-only', '--no-renames', doc.sha, 'HEAD', '--', ...paths]).split('\n').filter(Boolean) : [];
  return { later, changed };
}

const OPEN_CONTESTED = /^(T\d+) — contested: (.*)$/;

// The page JSON of step 4, from a source that passed every check.
function pageJson(doc, stale) {
  const fig = f => ({ src: f.file, caption: f.alt });
  const overview = doc.figures.find(f => f.section === 'business');
  const business = { text: doc.text };
  if (overview) business.figure = fig(overview);
  business.steps = doc.steps.map(s => ({ n: s.num, text: s.text, marks: s.marks, rests: s.ids }));
  return {
    kind: 'explanation', title: doc.question, date: new Date().toISOString().slice(0, 10), lang: doc.lang, commit: doc.sha,
    stamp: { date: doc.date, later: stale.later, changed: stale.changed.length },
    business,
    tech: {
      claims: doc.claims.map(c => ({ id: c.id, text: c.text, sources: c.sources, marks: c.marks })),
      figures: doc.figures.filter(f => f.section === 'tech').map(fig),
    },
    open: doc.open.map(o => { const m = OPEN_CONTESTED.exec(o.text); return m ? { id: m[1], mark: 'contested', text: m[2] } : { text: o.text }; }),
  };
}

function main() {
  const [mode, ...rest] = process.argv.slice(2);
  let root = process.cwd();
  const targets = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--root') root = path.resolve(rest[++i] || '.'); else targets.push(rest[i]);
  }
  if ((mode !== 'check' && mode !== 'page') || targets.length !== 1) { console.log(USAGE); process.exit(2); }
  let file = path.resolve(targets[0]);
  try { if (fs.statSync(file).isDirectory()) file = path.join(file, NAME); } catch (e) { console.log(targets[0] + ': not found'); process.exit(2); }
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { console.log(targets[0] + ': not readable'); process.exit(2); }

  const doc = parse(text);
  let paths = [];
  if (doc.sha) {
    const sha7 = doc.sha.slice(0, 7);
    if (!gitOk(root, ['cat-file', '-e', doc.sha + '^{commit}'])) { console.log('stamp ' + sha7 + ' is not a commit in this clone'); process.exit(2); }
    paths = resolveCites(root, doc.sha, doc);
  }
  checkClaims(doc);
  checkFigures(doc, path.dirname(file));

  doc.failures.sort((a, b) => a.line - b.line);
  doc.failures.forEach(f => console.log(NAME + ':' + f.line + ': ' + f.msg));
  const stale = doc.sha ? staleness(root, doc, paths) : null;
  if (mode === 'check' && stale) {
    console.log('stale: ' + stale.later + ' later changes; ' + stale.changed.length + ' cited files changed since ' + doc.sha.slice(0, 7) + (stale.changed.length ? ': ' + stale.changed.join(', ') : ''));
  }
  if (mode === 'page' && !doc.failures.length) {
    const dir = path.dirname(file);
    const out = path.join(dir, path.basename(dir) + '.json');
    fs.writeFileSync(out, JSON.stringify(pageJson(doc, stale), null, 2) + '\n');
    console.log(out);
  }
  process.exit(doc.failures.length ? 1 : 0);
}

if (require.main === module) main();
