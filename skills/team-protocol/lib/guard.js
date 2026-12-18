// node guard.js <lock> -- <argv…>: runs argv as a child in its own process group, writes { guard, child } into <lock>,
// touches it every 10 s, and kills the child's tree when <lock>.stop appears. Exits, removing the lock, when the child
// exits. A guard killed hard leaves its lock to age: lib/procs.js reads a lock older than 30 s as a dead guard.
// Node built-ins only.
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { killTree } = require('./procs');

const [lock, sep, ...argv] = process.argv.slice(2);
if (!lock || sep !== '--' || !argv.length) process.exit(2);
const quiet = fn => { try { fn(); } catch (e) { /* already gone */ } };
const write = info => fs.writeFileSync(lock, JSON.stringify(info));
const leave = code => { quiet(() => fs.unlinkSync(lock + '.stop')); quiet(() => fs.unlinkSync(lock)); process.exit(code); };

// cmd.exe /s strips the first and last quote after /c: build the one quoted command line ourselves and pass it verbatim.
const cmdLine = parts => '"' + parts.map(p => '"' + String(p).replace(/"/g, '""') + '"').join(' ') + '"';
let cmd = argv[0];
let args = argv.slice(1);
const opts = { detached: true, stdio: 'ignore', windowsHide: true };
if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(cmd)) {
  args = ['/d', '/s', '/c', cmdLine(argv)];
  cmd = 'cmd.exe';
  opts.windowsVerbatimArguments = true;
}
const child = spawn(cmd, args, opts);
child.on('error', e => { write({ guard: process.pid, error: e.message }); process.exit(1); });
if (child.pid !== undefined) {
  write({ guard: process.pid, child: child.pid });
  child.on('exit', () => leave(0));
  setInterval(() => quiet(() => { const now = new Date(); fs.utimesSync(lock, now, now); }), 10000);
  setInterval(() => {
    if (!fs.existsSync(lock + '.stop')) return;
    killTree(child.pid);
    leave(0);
  }, 1000);
}
