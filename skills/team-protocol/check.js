#!/usr/bin/env node
// Mechanical checks on the files a run writes. Node built-ins only (K5); writes nothing but stdout (K4).
//   node check.js cites [--root <dir>] <file>…   the `file:line` citations of seat files: does the line exist?
//   node check.js links [--root <dir>] <file|folder>…   the paths a record names: do they resolve?
//   node check.js index [--root <dir>] <file|folder>…   decisions and plans with status: does each header key agree with the plans?
//   node check.js profile [--root <dir>] <profile>   the profile without ## Constraints, for debate seats
// Exit 0 nothing to report, 1 findings, 2 usage.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// `name.ext:N`, `:N-M` or `:N,M,…`. A trailing `\ . , ) :` never enters the path (capture 1).
const CITE = /([A-Za-z0-9_.@\/-]*[A-Za-z0-9_-]\.[A-Za-z0-9]{1,6}):(\d+)(?:-(\d+))?((?:,\s?\d+)*)/g;
const USAGE = 'usage: node check.js cites|links|index|profile [--root <dir>] <file|folder>…';

// The repo's tracked files, repo-relative; read once per root, and only when asked. A failing git gives [].
const trackedCache = new Map();
function tracked(root) {
  if (!trackedCache.has(root)) {
    let list = [];
    try {
      list = execFileSync('git', ['-C', root, 'ls-files'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }).split('\n').filter(Boolean);
    } catch (e) { list = []; }
    trackedCache.set(root, list);
  }
  return trackedCache.get(root);
}

// Symlinks resolved on the deepest part that exists: a root behind one (macOS /var → /private/var) and a path from
// process.cwd() (always resolved) must agree before path.relative.
function real(p) {
  let head = path.resolve(p);
  const tail = [];
  for (;;) {
    try { return path.join(fs.realpathSync(head), ...tail); } catch (e) {
      const up = path.dirname(head);
      if (up === head) return path.resolve(p);
      tail.unshift(path.basename(head));
      head = up;
    }
  }
}
const rel = (root, p) => path.relative(real(root), real(p)).split(path.sep).join('/');
const sameBase = (root, p) => tracked(root).filter(f => path.basename(f) === path.basename(p));
function kindOf(p) {
  try { const s = fs.statSync(p); return s.isFile() ? 'file' : s.isDirectory() ? 'dir' : null; } catch (e) { return null; }
}

// Where `p` points, in the decision's order, stopping at the first hit:
// root; the folder of `from`; for a path with `/`, skills/<p> then skills/<skill>/<p> (warn);
// cites only: `from`'s folder plus the basename (a run-folder copy), then, for a bare name, its one tracked match.
// cites wants a file, so a folder is no hit there. → { status: found|warn|missing|unchecked, file, kind, hint }
function resolve(p, { root, from, mode }) {
  const wants = k => k === 'file' || (k === 'dir' && mode !== 'cites');
  const hit = (abs, status) => {
    const kind = kindOf(abs);
    return wants(kind) ? { status, file: rel(root, abs), kind, hint: null } : null;
  };
  const dir = from ? path.dirname(path.resolve(from)) : null;
  let r = hit(path.join(root, p), 'found') || (dir && hit(path.join(dir, p), 'found'));
  if (r) return r;
  const bare = !p.includes('/');
  if (!bare) {
    const skills = path.join(root, 'skills');
    r = hit(path.join(skills, p), 'warn');
    if (r) return r;
    let names = [];
    try { names = fs.readdirSync(skills).sort(); } catch (e) { names = []; }
    for (const s of names) if ((r = hit(path.join(skills, s, p), 'warn'))) return r;
  }
  if (mode === 'cites') {
    if (dir && (r = hit(path.join(dir, path.basename(p)), 'found'))) return r;
    if (bare) {
      const m = sameBase(root, p);
      if (m.length === 1 && (r = hit(path.join(root, m[0]), 'found'))) return r;
      return { status: 'unchecked', file: null, kind: null, hint: null };
    }
  }
  const m = sameBase(root, p);
  return { status: 'missing', file: null, kind: null, hint: m.length === 1 ? m[0] : null };
}

const lineCount = text => text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

// Reads each file's citations. A found cite means the line exists, never that it backs the claim (K7).
// `checked` counts every cite read, unchecked included. → { checked, missing, unchecked, warned, lines }
function cites(files, opts) {
  const root = path.resolve(opts.root);
  const out = { checked: 0, missing: 0, unchecked: 0, warned: 0, lines: [] };
  for (const f of files) {
    const at = rel(root, f);
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      for (const m of line.matchAll(CITE)) {
        const p = m[1];
        if (path.isAbsolute(p) || /^\d+\.\d+/.test(p)) continue;
        out.checked++;
        const say = s => out.lines.push(at + ':' + (i + 1) + ': ' + s);
        const cite = m[0];
        const r = resolve(p, { root, from: f, mode: 'cites' });
        if (r.status === 'unchecked') {
          out.unchecked++;
          say('unchecked: ' + cite + ' — ' + sameBase(root, p).length + ' matches');
        } else if (r.status === 'missing') {
          out.missing++;
          say('not found: ' + cite + ' — no such file → ' + (r.hint ? 'moved? ' + r.hint : 'no tracked file of that name'));
        } else {
          const want = Math.max(...[m[2], m[3], ...m[4].split(',')].filter(s => s && s.trim()).map(Number));
          const has = lineCount(fs.readFileSync(path.join(root, r.file), 'utf8'));
          if (want > has) {
            out.missing++;
            say('past EOF: ' + cite + ' — line ' + want + ' is past the end → the file has ' + has + ' lines');
          } else if (r.status === 'warn') {
            out.warned++;
            say('warning: ' + cite + ' — found under skills/ → ' + r.file);
          }
        }
      }
    });
  }
  return out;
}

const EXT = /\.(md|js|json|sh|html|java|ts|vue|xml|yml|yaml|css|sql|txt|py|kt|properties|gradle|png)$/;
const MDLINK = /\[[^\]]*\]\(([^)\s]+)\)/g;

// The `.md` files under a folder, sorted; any other argument is one file.
function expand(args) {
  const out = [];
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const q = path.join(d, e.name);
      if (e.isDirectory()) walk(q); else if (e.name.endsWith('.md')) out.push(q);
    }
  };
  for (const a of args) { if (kindOf(a) === 'dir') walk(a); else out.push(a); }
  return out;
}

// Backticked spans without whitespace, then markdown link targets.
function spans(line) {
  const out = [];
  for (const m of line.matchAll(MDLINK)) out.push(m[1]);
  for (const m of line.replace(MDLINK, '').matchAll(/`([^`]*)`/g)) if (!/\s/.test(m[1])) out.push(m[1]);
  return out;
}

// Reads the paths each file names, outside fences. A plan or an exec brief only warns where a record fails (it lists
// files to create). → { checked, failed, skipped, warned, lines }
function links(files, opts) {
  const root = path.resolve(opts.root);
  const out = { checked: 0, failed: 0, skipped: 0, warned: 0, lines: [] };
  for (const f of expand(files)) {
    const at = rel(root, f);
    const soft = at.startsWith('.council/plans/') || at.endsWith('.exec.md');
    let fence = false;
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return; }
      const say = s => out.lines.push(at + ':' + (i + 1) + ': ' + s);
      for (const t of spans(line)) {
        if (/^(https?:|mailto:|#)/.test(t)) { out.skipped++; continue; }
        if (/^-|=|^[a-z]+\(|^\.\.\.$/.test(t)) continue;
        const shown = t.replace(/#.*$/, '').replace(/[\\.,):]+$/, '');
        const base = shown.replace(/:\d+(?:-\d+)?(?:,\s?\d+(?:-\d+)?)*$/, '');
        if (!(base.includes('/') || EXT.test(base))) continue;
        const p = base.replace(/\/+$/, '');
        if (!p) continue;
        if (fence || /[<>*{}$]|YYYY-MM-DD/.test(p)) { out.skipped++; continue; }
        const segs = p.split('/');
        const run = segs.findIndex((s, k) => s === 'runs' && (k === 0 || segs[k - 1] === '.council'));
        if (run === segs.length - 1 && run >= 0) { out.skipped++; continue; }
        if (run >= 0) {
          out.checked++; out.failed++;
          say('fail: ' + shown + ' — path into a run folder → rewrite as a plain sentence; run folders are deleted at handoff');
          continue;
        }
        if (path.isAbsolute(p) || p.startsWith('~') || p.startsWith('@') || segs.every(s => /^[A-Z]{1,2}$/.test(s))
          || rel(root, path.resolve(root, p)).startsWith('..')) { out.skipped++; continue; }
        const r = resolve(p, { root, from: f, mode: 'links' });
        if (r.status === 'found') { out.checked++; continue; }
        if (r.status === 'warn') {
          out.checked++; out.warned++;
          say('warning: ' + shown + ' — found under skills/ → ' + r.file);
          continue;
        }
        if (!fs.existsSync(path.join(root, segs[0]))) { out.skipped++; continue; }
        out.checked++;
        const why = r.hint ? 'no such file here → ' + r.hint : 'no such file here, but its first folder exists → rewrite as a plain sentence or put it in a fenced block';
        if (soft) { out.warned++; say('warning: ' + shown + ' — ' + why); } else { out.failed++; say('fail: ' + shown + ' — ' + why); }
      }
    });
  }
  return out;
}

// A folder's top-level `.md` files, sorted by name (never recursing); any other argument is one file.
function records(args) {
  const out = [];
  for (const a of args) {
    if (!fs.existsSync(a)) continue;
    if (kindOf(a) === 'dir') {
      for (const e of fs.readdirSync(a, { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : 1))) {
        if (e.isFile() && e.name.endsWith('.md')) out.push(path.join(a, e.name));
      }
    } else out.push(a);
  }
  return out;
}

const DECISION_PATH = /\.council\/decisions\/[^\s`'")\]\/]+\.md/;
const firstWord = s => s.split(/\s+/)[0];

// Decisions and the plans naming them, with a flag where a header key disagrees with the plans.
// → { lines, disagrees }
function index(files, opts) {
  const root = path.resolve(opts.root);
  const decisions = [];
  const plans = [];
  for (const f of files) {
    const at = rel(root, f);
    const text = fs.readFileSync(f, 'utf8').split('\n');
    const find = prefix => { const l = text.find(x => x.startsWith(prefix)); return l === undefined ? null : l.slice(prefix.length).trim(); };
    const status = find('Status:');
    if (path.posix.basename(path.posix.dirname(at)) === 'decisions') {
      const superseded = text.some(x => x.startsWith('Superseded by:'));
      const word = superseded ? 'superseded' : status ? firstWord(status) : 'no status';
      const note = superseded ? status || '' : status ? status.slice(firstWord(status).length).trim() : '';
      const key = find('Implemented by:');
      decisions.push({ at, status: word, note, key: key === null ? null : key.split(',').map(s => s.trim()).filter(Boolean) });
    } else {
      const m = text.slice(0, 12).join('\n').match(DECISION_PATH);
      plans.push({ at, status: status ? firstWord(status) : 'no status', decision: m ? m[0] : null });
    }
  }
  const byName = (a, b) => (a.at < b.at ? -1 : 1);
  decisions.sort(byName);
  plans.sort(byName);
  const lines = ['legend: no status = written before `approved` existed'];
  let disagrees = false;
  for (const d of decisions) {
    const mine = plans.filter(p => p.decision === d.at);
    const flags = [];
    const add = mine.filter(p => p.status === 'executed' || p.status === 'no status');
    if (!d.key && add.length) flags.push('header missing → add: Implemented by: ' + add.map(p => p.at).join(', '));
    if (d.key) {
      for (const k of d.key) {
        if (!mine.some(p => p.at === k)) { flags.push('key disagrees: names ' + k + ', which does not name this decision'); disagrees = true; }
      }
      for (const p of mine) {
        if (p.status === 'executed' && !d.key.includes(p.at)) { flags.push('key disagrees: misses ' + p.at); disagrees = true; }
      }
    }
    lines.push([d.status, d.at].join('  ') + (flags.length ? '  ' + flags.join('; ') : '') + (d.note ? '  (' + d.note + ')' : ''));
    for (const p of mine) lines.push('  ' + p.status + '  ' + p.at);
  }
  const orphans = plans.filter(p => !p.decision);
  if (orphans.length) {
    lines.push('no decision');
    for (const p of orphans) lines.push('  ' + p.status + '  ' + p.at);
  }
  return { lines, disagrees };
}

// The profile with its `## Constraints` block (heading up to the next `## `, trailing blank lines kept) replaced by one
// pointer line. A profile with no such heading comes back as it is. → the text to print
function profile(file, opts) {
  const root = path.resolve(opts.root);
  const text = fs.readFileSync(file, 'utf8').split('\n');
  const start = text.indexOf('## Constraints');
  if (start < 0) return text.join('\n');
  let next = text.findIndex((l, i) => i > start && l.startsWith('## '));
  if (next < 0) next = text.length;
  let last = next;
  while (last > start + 1 && text[last - 1].trim() === '') last--;
  const pointer = '`## Constraints` omitted (' + (last - start) + ' lines); read it in the full profile at `' + rel(root, file)
    + '` only if your Constraints block cites an id';
  return [...text.slice(0, start), pointer, ...text.slice(last)].join('\n');
}

module.exports = { CITE, tracked, resolve, cites, links };

function main() {
  const [mode, ...args] = process.argv.slice(2);
  let root = process.cwd();
  const files = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--root') root = args[++i];
    else files.push(args[i]);
  }
  if (!['cites', 'links', 'index', 'profile'].includes(mode) || !root || !files.length) { console.error(USAGE); process.exit(2); }
  if (mode === 'profile') {
    process.stdout.write(profile(files[0], { root }));
    return;
  }
  if (mode === 'index') {
    const r = index(records(files), { root });
    for (const l of r.lines) console.log(l);
    process.exitCode = r.disagrees ? 1 : 0;
    return;
  }
  if (mode === 'links') {
    const r = links(files, { root });
    const warned = r.warned ? ', ' + r.warned + ' warned' : '';
    console.log(r.failed
      ? 'links: ' + r.checked + ' checked, ' + r.failed + ' failed, ' + r.skipped + ' skipped' + warned
      : 'links ok: ' + r.checked + ' checked, ' + r.skipped + ' skipped' + warned);
    for (const l of r.lines) console.log(l);
    process.exitCode = r.failed ? 1 : 0;
    return;
  }
  const r = cites(files, { root });
  const warned = r.warned ? ', ' + r.warned + ' warned' : '';
  console.log(r.missing
    ? 'cites: ' + r.checked + ' checked, ' + r.missing + ' missing, ' + r.unchecked + ' unchecked' + warned
    : 'cites ok: ' + r.checked + ' checked, ' + r.unchecked + ' unchecked' + warned);
  for (const l of r.lines) console.log(l);
  process.exitCode = r.missing ? 1 : 0;
}

if (require.main === module) main();
