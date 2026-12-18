#!/usr/bin/env node
// Keeps one subject per slug under <home>/.council/journeys/<slug>/subject.json. Node built-ins only (KS41).
// Exit 0 pass, 1 a failure, 2 usage, a missing subject or a --root outside a git repo.
//   node journey.js list [--root <dir>]
//   node journey.js slug <worktree> [--root <dir>]
//   node journey.js new <slug> <title> [--root <dir>]
//   node journey.js add <slug> <worktree> [<record>...] [--ticket <t>] [--confirm <path>...]
//   node journey.js attach <slug> <path> [--root <dir>]
//   node journey.js detach <slug> <target> [--root <dir>]
//   node journey.js check <slug> [--root <dir>]
//   node journey.js page <slug> [--root <dir>]
//   node journey.js export <slug> [--root <dir>]
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { render } = require('./page.js');
const authoredSource = require('./authored.js');
const { relPosix } = require('./posix.js');

const USAGE = 'usage: node journey.js list [--root <dir>]\n       node journey.js slug <worktree> [--root <dir>]\n       node journey.js new <slug> <title> [--root <dir>]\n       node journey.js add <slug> <worktree> [<record>...] [--ticket <t>] [--confirm <path>...] [--root <dir>]\n       node journey.js attach <slug> <path> [--root <dir>]\n       node journey.js detach <slug> <target> [--root <dir>]\n       node journey.js check <slug> [--root <dir>]\n       node journey.js page <slug> [--root <dir>]\n       node journey.js export <slug> [--root <dir>]';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PLAN = /^\d{4}-\d{2}-\d{2}-.+\.md$/;
const KINDS = ['decision', 'plan', 'gate', 'review', 'refactor', 'acceptance', 'deck', 'video', 'explanation', 'spec', 'document'];

const git = args => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

function fail(code, msg) { console.log(msg); process.exit(code); }

const commonDir = wt => path.resolve(wt, git(['-C', wt, 'rev-parse', '--git-common-dir']).trim());

// The one place that reads the common dir: the folder that holds .council/journeys (K9).
function home(root) {
  try { return path.dirname(commonDir(root)); } catch (e) {
    return fail(2, root + ' is not inside a git repository: pass --root a worktree of the repo that holds the subject');
  }
}

// The page language: the first `Publication language` line of a project profile, in the --root worktree, then in each member worktree of the holding repo. `fr` or French gives `fr`, anything else `en`.
function langOf(root, subject) {
  const dirs = [];
  try { dirs.push(git(['-C', root, 'rev-parse', '--show-toplevel']).trim()); } catch (e) { /* no top level */ }
  const own = commonDir(root);
  for (const m of subject.members) { try { if (commonDir(m.worktree) === own) dirs.push(m.worktree); } catch (e) { /* worktree gone */ } }
  for (const d of dirs) {
    const m = /^- Publication language: *([^\s—]+)/m.exec(read(path.join(d, '.council', 'project-profile.md')));
    if (m) return /^(fr|french|fran[cç]ais)$/i.test(m[1]) ? 'fr' : 'en';
  }
  return 'en';
}

const journeys = root => path.join(home(root), '.council', 'journeys');

function load(root, slug) {
  const file = path.join(journeys(root), slug, 'subject.json');
  if (!fs.existsSync(file)) fail(2, 'no subject ' + slug + ' under ' + journeys(root));
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Fields `page` computes for one render and never stores.
const TRANSIENT = ['gone', 'branchGone', 'namedBy', 'decisions'];

function save(root, subject) {
  const dir = path.join(journeys(root), subject.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'subject.json'), JSON.stringify(subject, (k, v) => (TRANSIENT.includes(k) ? undefined : v), 2) + '\n');
}

function list(root) {
  const dir = journeys(root);
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir).sort()) {
    if (!fs.existsSync(path.join(dir, name, 'subject.json'))) continue;
    console.log(name + '  ' + load(root, name).title);
  }
}

function defaultSlug(wt) {
  const plans = path.join(wt, '.council', 'plans');
  const names = fs.existsSync(plans) ? fs.readdirSync(plans).filter(n => PLAN.test(n) && !n.endsWith('.exec.md')).sort() : [];
  if (names.length) return names[names.length - 1].slice(0, -3);
  return git(['-C', wt, 'rev-parse', '--abbrev-ref', 'HEAD']).trim().replace(/\//g, '-');
}

function create(root, slug, title) {
  if (!SLUG.test(slug)) fail(2, 'slug "' + slug + '" must be lowercase words and digits joined by dashes');
  if (fs.existsSync(path.join(journeys(root), slug, 'subject.json'))) fail(1, 'subject ' + slug + ' exists');
  save(root, { slug, title, created: new Date().toISOString().slice(0, 10), members: [], attached: [] });
}

const today = () => new Date().toISOString().slice(0, 10);
const entries = dir => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []);
const read = file => { try { return fs.readFileSync(file, 'utf8'); } catch (e) { return ''; } };

// The .md files the branch added or changed against its base (a rename reads as added); empty when no base resolves.
function changedMd(wt) {
  try {
    const base = ['origin/HEAD', 'origin/main', 'origin/master', 'main', 'master'].find(b => {
      try { git(['-C', wt, 'rev-parse', '--verify', '-q', b]); return true; } catch (e) { return false; }
    });
    if (!base) return [];
    return git(['-C', wt, 'diff', '--name-only', '--no-renames', '--diff-filter=AM', base + '...HEAD']).split('\n').filter(n => n.endsWith('.md')).sort();
  } catch (e) { return []; }
}

const docKind = rel => (rel.startsWith('docs/superpowers/specs/') ? 'spec' : rel.startsWith('docs/superpowers/plans/') ? 'plan' : 'document');

// Every record of a worktree: .council/ by kind (group 0), every .md under docs/ (group 1), every .md the branch changed elsewhere (group 2). Paths are relative to the worktree.
function records(wt) {
  const out = [];
  const c = path.join(wt, '.council');
  const add = (kind, rel) => out.push({ kind, path: '.council/' + rel });
  const files = (dir, ok) => entries(path.join(c, dir)).filter(e => e.isFile() && ok(e.name)).map(e => dir + '/' + e.name).sort();
  const nested = (dir, file) => entries(path.join(c, dir)).filter(e => e.isDirectory()).map(e => dir + '/' + e.name + '/' + file(e.name))
    .filter(rel => fs.existsSync(path.join(c, rel))).sort();
  const md = n => n.endsWith('.md') && !n.endsWith('.exec.md');
  files('decisions', n => n.endsWith('.md')).forEach(r => add('decision', r));
  files('plans', md).forEach(r => add('plan', r));
  files('gates', n => n.endsWith('.gate.json') || n.endsWith('.ceo.json')).forEach(r => add('gate', r));
  files('reviews', md).forEach(r => add('review', r));
  files('refactors', md).forEach(r => add('refactor', r));
  nested('acceptance', t => t + '.acceptance.json').forEach(r => add('acceptance', r));
  files('decks', n => n.endsWith('.deck.json')).forEach(r => add('deck', r));
  entries(path.join(c, 'video')).filter(e => e.isDirectory()).map(e => 'video/' + e.name).sort().forEach(r => add('video', r));
  nested('explanations', () => 'explanation.md').forEach(r => add('explanation', r));
  const seen = new Set();
  const outside = (group, rel) => { if (!seen.has(rel)) { seen.add(rel); out.push({ kind: docKind(rel), path: rel, group }); } };
  const docs = path.join(wt, 'docs');
  if (fs.existsSync(docs)) {
    fs.readdirSync(docs, { recursive: true }).map(n => 'docs/' + n.split(path.sep).join('/')).filter(n => n.endsWith('.md') && fs.statSync(path.join(wt, n)).isFile())
      .sort().forEach(n => outside(1, n));
  }
  changedMd(wt).filter(n => !n.startsWith('.council/') && fs.existsSync(path.join(wt, n))).forEach(n => outside(n.startsWith('docs/') ? 1 : 2, n));
  return out.map(r => ({ group: 0, ...r, title: titleOf(path.join(wt, r.path)) }));
}

function titleOf(file) {
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) return path.basename(file);
  const text = read(file);
  if (file.endsWith('.json')) { try { return JSON.parse(text).title || path.basename(file); } catch (e) { return path.basename(file); } }
  const m = /^# (.+)$/m.exec(text);
  return m ? m[1].trim() : path.basename(file);
}

const councilPaths = line => (line || '').match(/\.council\/[^\s,`_)]+/g) || [];
const lineOf = (text, label) => { const m = new RegExp('^' + label + ':?(.*)$', 'm').exec(text); return m ? m[1] : ''; };

// K10: candidates inside one worktree: seeds, then closure through the links records name.
function candidates(wt, slug, seeds, branch) {
  const all = records(wt);
  const byPath = new Map(all.map(r => [r.path, r]));
  const picked = new Set();
  const topic = slug.replace(/^\d{4}-\d{2}-\d{2}-/, '');
  const council = r => r.group === 0;
  const take = p => { if (byPath.has(p) && !picked.has(p)) { picked.add(p); return true; } return false; };
  for (const s of seeds) take(relPosix(wt, path.resolve(wt, s)));
  for (const r of all) {
    if (!council(r)) { take(r.path); continue; }
    const text = r.kind === 'video' ? '' : read(path.join(wt, r.path));
    if (r.path.split('/').slice(2).join('/').includes(topic)) take(r.path);
    else if (r.kind === 'review' && (text.match(/`([^`]+)`/g) || []).some(t => t.slice(1, -1) === branch)) take(r.path);
    else if (r.kind === 'acceptance') { try { if (JSON.parse(text).branch === branch) take(r.path); } catch (e) { /* not JSON */ } }
  }
  for (let grew = true; grew;) {
    grew = false;
    for (const r of all) {
      if (!council(r)) continue;
      const text = r.kind === 'video' || r.kind === 'gate' || r.kind === 'acceptance' || r.kind === 'deck' ? '' : read(path.join(wt, r.path));
      const named = [];
      if (picked.has(r.path)) {
        if (r.kind === 'plan') named.push(...councilPaths(lineOf(text, '_From debate decision')));
        if (r.kind === 'decision') {
          named.push(...councilPaths(lineOf(text, 'Implemented by')));
          for (const p of all) if (p.kind === 'plan' && councilPaths(lineOf(read(path.join(wt, p.path)), '_From debate decision')).includes(r.path)) named.push(p.path);
        }
        if (r.kind === 'review') named.push(...councilPaths(lineOf(text, 'Intent')), ...councilPaths(lineOf(text, 'Intent source')));
        if (r.kind === 'refactor') named.push(...councilPaths(lineOf(text, 'Source review record')));
      } else if (r.kind === 'gate') {
        try { if (picked.has(JSON.parse(read(path.join(wt, r.path))).source)) named.push(r.path); } catch (e) { /* not JSON */ }
      }
      for (const p of named) if (take(p)) grew = true;
    }
  }
  return all.filter(r => picked.has(r.path)).sort((a, b) => a.group - b.group || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.path < b.path ? -1 : 1));
}

function addMembers(root, slug, wtArg, seeds, ticket, confirmed, confirming) {
  const wt = path.resolve(wtArg);
  let common, branch;
  try {
    common = commonDir(wt);
    branch = git(['-C', wt, 'rev-parse', '--abbrev-ref', 'HEAD']).trim();
  } catch (e) { return fail(2, wtArg + ' is not inside a git repository'); }
  const subject = load(root, slug);
  if (!confirming) {
    const found = candidates(wt, slug, seeds, branch);
    if (!found.length) console.log('no candidate records in ' + wt);
    for (const r of found) console.log(r.kind + '\t' + r.path + '\t' + r.title);
    return;
  }
  const known = new Map(records(wt).map(r => [r.path, r]));
  const chosen = confirmed.map(p => {
    const rel = relPosix(wt, path.resolve(wt, p));
    if (!known.has(rel)) fail(1, p + ': not a record: it is not in .council/, not an .md under docs/ and not an .md the branch changed');
    return known.get(rel);
  });
  let member = subject.members.find(m => m.common === common && m.branch === branch);
  if (!member) {
    member = { name: path.basename(path.dirname(common)), common, worktree: wt, branch, records: [] };
    subject.members.push(member);
  }
  if (ticket) member.ticket = ticket;
  member.lastSha = git(['--git-dir=' + common, 'rev-parse', '--verify', 'refs/heads/' + branch]).trim();
  member.seen = today();
  for (const r of chosen) {
    const entry = { kind: r.kind, path: r.path, title: r.title, seen: today() };
    const at = member.records.findIndex(x => x.path === r.path);
    if (at >= 0) member.records[at] = { ...member.records[at], ...entry }; else member.records.push(entry);
  }
  save(root, subject);
}

function attach(root, slug, target) {
  const subject = load(root, slug);
  const abs = path.resolve(target);
  if (!fs.existsSync(abs)) fail(1, target + ': not found');
  const member = subject.members.find(m => abs.startsWith(m.worktree + path.sep));
  if (!member) fail(1, target + ': not inside a member worktree');
  const rel = relPosix(member.worktree, abs);
  if (subject.attached.some(a => a.member === member.name && a.path === rel)) return;
  subject.attached.push({ member: member.name, path: rel, title: titleOf(abs), date: today() });
  save(root, subject);
}

function detach(root, slug, target) {
  const subject = load(root, slug);
  const named = subject.members.findIndex(m => m.name === target);
  if (named >= 0) { subject.members.splice(named, 1); return save(root, subject); }
  const abs = path.resolve(target);
  for (const m of subject.members) {
    const at = m.records.findIndex(r => path.join(m.worktree, r.path) === abs || r.path === target);
    if (at >= 0) { m.records.splice(at, 1); return save(root, subject); }
  }
  const at = subject.attached.findIndex(a => {
    const m = subject.members.find(x => x.name === a.member);
    return a.path === target || (m && path.join(m.worktree, a.path) === abs);
  });
  if (at < 0) fail(1, target + ': not in ' + slug);
  subject.attached.splice(at, 1);
  save(root, subject);
}

const statusOf = text => { const l = text.split('\n').slice(0, 6).find(x => x.startsWith('Status: ')); return l; };

// Plan progress from the plan's text: total steps, the steps its Execution section names, and whether it has one.
function progressOf(text) {
  const lines = text.split('\n');
  const heads = new Set(lines.map(l => /^### Step (\d+)/.exec(l)).filter(Boolean).map(m => m[1]));
  let total = heads.size || null;
  if (total === null) {
    const at = lines.findIndex(l => /^## Steps\s*$/.test(l));
    if (at >= 0) {
      let n = 0;
      for (let i = at + 1; i < lines.length && !/^## /.test(lines[i]); i++) if (/^\d+\. /.test(lines[i])) n++;
      total = n || null;
    }
  }
  const start = lines.findIndex(l => /^## Execution(\s.*)?$/.test(l) && !/^## Execution economy/.test(l));
  const done = new Set();
  if (start >= 0 && total) {
    let skip = null;
    for (let i = start + 1; i < lines.length && !/^## /.test(lines[i]); i++) {
      const l = lines[i];
      if (/^### Reverted or blocked/.test(l)) { skip = 'heading'; continue; }
      if (l.includes('*Reverted or blocked*')) { skip = 'blank'; continue; }
      if (skip === 'heading' && /^#/.test(l)) skip = null;
      if (skip === 'blank' && l.trim() === '') skip = null;
      if (skip) continue;
      for (const m of l.matchAll(/steps?\s+(\d+)\s*[-–]\s*(\d+)/gi)) for (let n = +m[1]; n <= +m[2]; n++) done.add(n);
      for (const m of l.matchAll(/steps\s+(\d+(?:\s*(?:,|and|&)\s*\d+)+)/gi)) m[1].match(/\d+/g).forEach(n => done.add(+n));
      for (const m of l.matchAll(/step\s+(\d+)/gi)) done.add(+m[1]);
    }
  }
  const marks = lines.filter(l => /^\s*- \[( |x|X)\] /.test(l));
  const boxes = marks.length ? { checked: marks.filter(l => !/^\s*- \[ \] /.test(l)).length, total: marks.length } : null;
  return { total, done: [...done].filter(n => n >= 1 && n <= total).sort((a, b) => a - b), execution: start >= 0, boxes };
}

// Keeps only the state of the run beside the plan, when its run.json is there (no scan).
function runOf(r, worktree) {
  const dir = path.join(worktree, '.council', 'runs', path.basename(r.path, '.md') + '-exec');
  const file = path.join(dir, 'run.json');
  try { r.run = { state: JSON.parse(read(file)).state }; } catch (e) { delete r.run; }
}

// Refreshes what git and the files say; `gone` and `branchGone` live for this render only.
function refresh(subject) {
  for (const m of subject.members) {
    try {
      m.lastSha = git(['--git-dir=' + m.common, 'rev-parse', '--verify', '-q', 'refs/heads/' + m.branch]).trim();
      m.seen = today();
    } catch (e) { m.branchGone = true; }
    for (const r of m.records) {
      const file = path.join(m.worktree, r.path);
      if (!fs.existsSync(file)) { r.gone = true; continue; }
      r.title = titleOf(file);
      if (r.kind === 'video' || r.kind === 'gate' || r.kind === 'acceptance' || r.kind === 'deck') continue;
      const text = read(file);
      if (['plan', 'review', 'decision'].includes(r.kind)) { const s = statusOf(text); if (s) r.status = s; else delete r.status; }
      if (r.kind === 'decision') r.decisions = authoredSource.decisionLines(text);
      if (r.kind === 'plan') { runOf(r, m.worktree); r.progress = progressOf(text); r.namedBy = councilPaths(lineOf(text, '_From debate decision')); }
    }
  }
  for (const a of subject.attached) {
    const m = subject.members.find(x => x.name === a.member);
    const file = m ? path.join(m.worktree, a.path) : '';
    if (!file || !fs.existsSync(file)) a.gone = true; else a.title = titleOf(file);
  }
}

// Commits since each stamp, summed over the stamped members: to the branch, or to lastSha when it is gone.
function laterChanges(subject, doc) {
  let n = 0;
  for (const s of doc.stamps) {
    const m = subject.members.find(x => x.name === s.name);
    if (!m) continue;
    let ref = m.lastSha;
    try { ref = git(['--git-dir=' + m.common, 'rev-parse', '--verify', '-q', 'refs/heads/' + m.branch]).trim(); } catch (e) { /* branch gone */ }
    try { n += Number(git(['--git-dir=' + m.common, 'rev-list', '--count', s.sha + '..' + ref]).trim()); } catch (e) { /* unknown sha: check reports it */ }
  }
  return n;
}

// The authored half: null when there is no journey.md, `{ failed }` when it fails its check, else the parsed source with its figures.
function authoredOf(root, subject) {
  const dir = path.join(journeys(root), subject.slug);
  const file = path.join(dir, 'journey.md');
  if (!fs.existsSync(file)) return null;
  const doc = authoredSource.parse(read(file));
  const failed = authoredSource.check(doc, subject, dir);
  if (failed.length) return { failed };
  const svgs = {};
  for (const f of doc.scenarios.concat(doc.tech && doc.tech.figure ? [doc.tech.figure] : [])) svgs[f.file] = read(path.join(dir, f.file));
  return { doc, svgs, later: laterChanges(subject, doc) };
}

// The refusals both `check` and `page` print: null is a missing journey.md (exit 2), a list is its failures, one line each.
function reportFailed(dir, failed) {
  if (!failed) fail(2, 'journey.md missing in ' + dir);
  for (const f of failed) console.log('journey.md:' + f.line + ': ' + f.msg);
}

function checkOf(root, slug) {
  const subject = load(root, slug);
  const dir = path.join(journeys(root), slug);
  if (!fs.existsSync(path.join(dir, 'journey.md'))) reportFailed(dir, null);
  const doc = authoredSource.parse(read(path.join(dir, 'journey.md')));
  const failed = authoredSource.check(doc, subject, dir);
  reportFailed(dir, failed);
  console.log('stale: ' + laterChanges(subject, doc) + ' later changes since ' + (doc.date || 'unknown'));
  process.exit(failed.length ? 1 : 0);
}

function pageOf(root, slug, exporting) {
  const subject = load(root, slug);
  refresh(subject);
  save(root, subject);
  const authored = authoredOf(root, subject);
  const dir = path.join(journeys(root), slug);
  if (!authored) reportFailed(dir, null);
  if (authored.failed) {
    reportFailed(dir, authored.failed);
    process.exit(1);
  }
  const html = render(subject, { today: today(), lang: langOf(root, subject) }, authored, { export: !!exporting });
  const file = path.join(journeys(root), slug, slug + (exporting ? '.export.html' : '.html'));
  fs.writeFileSync(file, html);
  console.log(file);
  console.log('size: ' + Math.round(Buffer.byteLength(html) / 1024) + ' KB');
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  let root = process.cwd();
  let ticket = null;
  let confirming = false;
  const args = [];
  const confirmed = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--root') root = path.resolve(rest[++i] || '.');
    else if (rest[i] === '--ticket') ticket = rest[++i];
    else if (rest[i] === '--confirm') confirming = true;
    else (confirming ? confirmed : args).push(rest[i]);
  }
  const n = { list: 0, slug: 1, page: 1, export: 1, check: 1, new: 2, attach: 2, detach: 2, add: 2 }[cmd];
  const isAdd = cmd === 'add';
  if (n === undefined || (isAdd ? args.length < n : args.length !== n) || (!isAdd && (confirmed.length || ticket || confirming))) { console.log(USAGE); process.exit(2); }
  if (cmd === 'list') list(root);
  else if (cmd === 'slug') {
    try { console.log(defaultSlug(path.resolve(args[0]))); } catch (e) { fail(2, args[0] + ' is not inside a git repository'); }
  } else if (cmd === 'add') addMembers(root, args[0], args[1], args.slice(2), ticket, confirmed, confirming);
  else if (cmd === 'page') pageOf(root, args[0]);
  else if (cmd === 'export') pageOf(root, args[0], true);
  else if (cmd === 'check') checkOf(root, args[0]);
  else if (cmd === 'attach') attach(root, args[0], args[1]);
  else if (cmd === 'detach') detach(root, args[0], args[1]);
  else create(root, args[0], args[1]);
}

if (require.main === module) main();
