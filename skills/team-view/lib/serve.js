// The one-shot local server.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { editorFor, editorArgs } = require('./files');

function readBody(req, max, done) {
  let body = '';
  req.setEncoding('utf8');
  req.on('data', chunk => { body += chunk; if (body.length > max) req.destroy(); });
  req.on('end', () => done(body));
}

// Through cmd.exe a missing command no longer fails at spawn, so look the editor up first: a path must exist, a bare name is searched on PATH with the PATHEXT extensions.
function findOnWindows(cmd, env) {
  const isFile = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };
  const exts = (env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean);
  const candidates = base => ['', ...exts].map(x => base + x);
  const pick = base => fs.readdirSync(path.dirname(base)).map(n => path.join(path.dirname(base), n))
    .find(f => candidates(base).some(c => c.toLowerCase() === f.toLowerCase()) && isFile(f));
  const dirs = /[\\/]/.test(cmd) ? [null] : (env.PATH || env.Path || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    try { const found = pick(dir ? path.join(dir, cmd) : cmd); if (found) return found; } catch (e) { /* unreadable folder */ }
  }
  return null;
}

// A .cmd or .bat runs only through cmd.exe: quote each word, cmd /s strips the outer pair. Anything else (.exe) is spawned directly.
function winCommandLine(argv) {
  return `"${argv.map(a => `"${String(a).replace(/"/g, '""')}"`).join(' ')}"`;
}

function spawnEditor(cmd, args) {
  const opts = { stdio: 'ignore', detached: true };
  if (process.platform !== 'win32') return spawn(cmd, args, opts);
  const found = findOnWindows(cmd, process.env);
  if (!found) throw Object.assign(new Error(`${cmd} not found`), { code: 'ENOENT' });
  if (!/\.(cmd|bat)$/i.test(found)) return spawn(found, args, { ...opts, windowsHide: true });
  return spawn('cmd.exe', ['/d', '/s', '/c', winCommandLine([found, ...args])], { ...opts, windowsVerbatimArguments: true, windowsHide: true });
}

// POST open { path, line }: opens a file the page names (files.list, repo-relative) in the editor. Never any other path.
function openFile(req, res, files) {
  readBody(req, 1e4, body => {
    const reply = (status, text) => { res.writeHead(status, { 'Content-Type': 'text/plain' }); res.end(text); };
    let ask;
    try { ask = JSON.parse(body); } catch (e) { return reply(400, 'not JSON'); }
    if (!files || !ask || !files.list.includes(ask.path)) return reply(404, 'Not a file this page names.');
    const cmd = editorFor(process.env);
    if (!cmd) return reply(500, 'No editor found: set TEAM_VIEW_EDITOR to its command (code, idea…) and render again.');
    const line = Number.isInteger(ask.line) && ask.line > 0 ? ask.line : null;
    const failed = e => reply(500, `Could not run ${cmd} (${e.code}): set TEAM_VIEW_EDITOR to your editor's command and render again.`);
    let child;
    try { child = spawnEditor(cmd, editorArgs(cmd, path.join(files.root, ask.path), line)); } catch (e) { return failed(e); }
    child.on('spawn', () => { child.unref(); res.writeHead(204); res.end(); });
    child.on('error', failed);
  });
}

// One page, one answer: the server lives until the first decisions block arrives.
// The random path keeps other local pages from posting to it.
// files: { root, list } of the project files the page names, or null.
function serve(page, decisionsFile, shareFile, { open, files, host }) {
  const http = require('http');
  const token = require('crypto').randomBytes(12).toString('hex');
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === `/${token}/`) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(page);
    }
    if (req.method === 'POST' && req.url === `/${token}/open`) return openFile(req, res, files);
    if (req.method === 'POST' && req.url === `/${token}/decisions`) {
      readBody(req, 1e6, body => {
        const share = /^(GATE|CEO) SHARE/.test(body);
        if (!share && !/^(GATE|CEO) DECISIONS/.test(body)) { res.writeHead(400); return res.end('not a decisions block'); }
        // A share hands the gate to someone else: its choices so far become the share page's --preset.
        fs.writeFileSync(share ? shareFile : decisionsFile, body + '\n');
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('ok', () => {
          console.log(share ? `share requested, choices saved to ${shareFile}\n\n${body}` : `decisions saved to ${decisionsFile}\n\n${body}`);
          server.close();
          server.closeAllConnections?.();
        });
      });
      return;
    }
    res.writeHead(404);
    res.end();
  });
  server.listen(0, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${server.address().port}/${token}/`;
    console.log(`serving ${url} (waiting for Send to ${host || 'Claude'})`);
    if (!open) return;
    const [cmd, cmdArgs] = process.platform === 'darwin' ? ['open', [url]]
      : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
      : ['xdg-open', [url]];
    spawn(cmd, cmdArgs, { stdio: 'ignore', detached: true })
      .on('error', () => console.log('could not open a browser: open the URL above'))
      .unref();
  });
}

module.exports = { serve };
