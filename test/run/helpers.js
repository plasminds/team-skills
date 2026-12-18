const { spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PROTOCOL = path.join(__dirname, '..', '..', 'skills', 'team-protocol');
const RUN = path.join(PROTOCOL, 'run.js');
const STATE = path.join(PROTOCOL, 'lib', 'state.js');
const PLAN = path.join(PROTOCOL, 'lib', 'plan.js');
// The run folder `init` makes for the default brief `.council/plans/2026-12-18-x.md`, root-relative.
const RUN_DIR = '.council/runs/2026-12-18-x-exec';

// Every temporary directory a test makes, removed when its test process exits.
const made = [];
process.on('exit', () => made.forEach(d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* already gone */ } }));

// Rooted in the real temp path (8.3 names on Windows, /private/var on macOS), in a folder whose name holds a space.
const tmp = () => {
  const d = fs.realpathSync.native(fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'run dir-')));
  made.push(d);
  return d;
};
const git = (dir, ...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// Writes `text` at `rel` under `dir`, making the folders.
function write(dir, rel, text) {
  const file = path.join(dir, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

// A plan with a numbered `## Steps` list and an `## Execution economy` holding `batches` (null: no Batches: line).
function plan({ steps, batches, more } = {}) {
  return ['# Plan: x', '', '## Goal', 'A goal.', '', '## Steps',
    ...(steps || ['1. First — Size: S.', '2. Second — Size: S.']), '', ...(more || []),
    '## Execution economy', '- Executors: sonnet',
    ...(batches === null ? [] : [batches || '- Batches: [1], [2] — one commit per step']), ''].join('\n');
}

// A temp git repo on main with one commit and `.council/` ignored; `text` written at `.council/plans/<name>`.
function repo(text, name) {
  const dir = tmp();
  git(dir, 'init', '-q', '-b', 'main');
  write(dir, '.gitignore', '.council/\n');
  write(dir, 'README.md', 'x\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'init');
  if (text !== undefined) write(dir, '.council/plans/' + (name || '2026-12-18-x.md'), text);
  return dir;
}

// Runs run.js <args> --root <root> from <cwd> (both default to dir).
function cli(dir, args, opts) {
  const o = opts || {};
  const r = spawnSync(process.execPath, [RUN, ...args, '--root', o.root || dir], { cwd: o.cwd || dir, encoding: 'utf8' });
  return { code: r.status, out: r.stdout.trim(), err: r.stderr.trim() };
}

// A repo whose run was started by `init` on the default brief.
function started(text) {
  const dir = repo(text === undefined ? plan() : text);
  const r = cli(dir, ['init', '.council/plans/2026-12-18-x.md']);
  if (r.code !== 0) throw new Error('init failed: ' + r.out + r.err);
  return dir;
}

// One commit for step `id`, its message ending in the Plan-step trailer. → the full sha
let k = 0;
function step(dir, id) {
  k++;
  write(dir, 's' + id + '-' + k + '.txt', 'x\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'step ' + id, '-m', 'Plan-step: ' + id);
  return git(dir, 'rev-parse', 'HEAD');
}

// The executor's result file in the run folder. → its root-relative path
function result(dir, name, lines) {
  write(dir, RUN_DIR + '/' + name, lines.join('\n') + '\n');
  return RUN_DIR + '/' + name;
}

const readRun = (dir, runDir) => JSON.parse(fs.readFileSync(path.join(dir, runDir || RUN_DIR, 'run.json'), 'utf8'));

module.exports = { RUN, STATE, PLAN, RUN_DIR, tmp, git, write, plan, repo, cli, started, step, result, readRun };
