const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHECK = path.join(__dirname, '..', '..', 'skills', 'team-protocol', 'check.js');

// Every temporary directory a test makes, removed when its test process exits.
const made = [];
process.on('exit', () => made.forEach(d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* already gone */ } }));
function tmpDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  return dir;
}

// A temp git repo holding `files` ({ 'a/b.md': 'text' }), every file staged so `git ls-files` lists it.
function repo(files) {
  const dir = tmpDir('check-');
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  spawnSync('git', ['init', '-q'], { cwd: dir });
  spawnSync('git', ['add', '-A'], { cwd: dir });
  return dir;
}

// Runs check.js <mode> --root <dir> <files…> from <dir>; `extra` goes before the files.
function run(mode, dir, files, extra) {
  const r = spawnSync(process.execPath, [CHECK, mode, '--root', dir, ...(extra || []), ...files], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: r.stdout.trim(), err: r.stderr };
}

// `n` numbered lines, each ending in a newline.
const lines = n => Array.from({ length: n }, (_, i) => 'line ' + (i + 1) + '\n').join('');

module.exports = { CHECK, tmpDir, repo, run, lines };
