const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const h = require('./helpers');

// Child scripts: argv[1] is lib/state.js, argv[2] the run folder.
const SAVER = `const s = require(process.argv[1]); const fs = require('node:fs'); const dir = process.argv[2];
for (let i = 0; i < 200; i++) { const r = s.load(dir, { lock: true }); r.blob = 'x'.repeat(100000 + i); r.i = i; s.save(dir, r); }
fs.writeFileSync(process.argv[3], 'done');`;
// ADDER starts at the time in argv[3], so both children overlap.
const ADDER = `const s = require(process.argv[1]); const dir = process.argv[2]; while (Date.now() < Number(process.argv[3]));
for (let i = 0; i < 50; i++) { const r = s.load(dir, { lock: true }); r.counter = (r.counter || 0) + 1; s.save(dir, r); }`;
const HOLDER = `const s = require(process.argv[1]); s.load(process.argv[2], { lock: true }); process.stdout.write('locked\\n');
Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15000);`;

const child = (code, ...args) => spawn(process.execPath, ['-e', code, h.STATE, ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
const exit = c => new Promise(resolve => c.on('exit', resolve));

test('S2: a reader never sees a half file while a child process saves 200 times', async () => {
  const dir = h.started();
  const runDir = path.join(dir, h.RUN_DIR);
  const marker = path.join(runDir, 'saver.done');
  const saver = child(SAVER, runDir, marker);
  const exited = exit(saver);
  const { load } = require(h.STATE);
  let reads = 0;
  const halves = [];
  const deadline = Date.now() + 60000;
  while (!fs.existsSync(marker) && Date.now() < deadline) {
    try {
      const r = load(runDir);
      if (r.blob !== undefined && r.blob.length !== 100000 + r.i) halves.push('blob of ' + r.blob.length);
    } catch (e) { halves.push(e.message); }
    reads++;
  }
  assert.deepStrictEqual(halves.slice(0, 3), []);
  assert.strictEqual(await exited, 0);
  assert.ok(reads > 0);
});

test('S2: two child processes each adding 50 to a counter key through load and save → 100 (no lost update); with run.json.lock held fresh by a live pid, a verb exits 1 printing "busy: run.json is locked by <pid>"', async () => {
  const dir = h.started();
  const runDir = path.join(dir, h.RUN_DIR);
  const at = String(Date.now() + 700);
  const codes = await Promise.all([exit(child(ADDER, runDir, at)), exit(child(ADDER, runDir, at))]);
  assert.deepStrictEqual(codes, [0, 0]);
  assert.strictEqual(h.readRun(dir).counter, 100);

  const holder = child(HOLDER, runDir);
  const gone = exit(holder);
  await new Promise(resolve => holder.stdout.on('data', d => { if (String(d).includes('locked')) resolve(); }));
  const r = h.cli(dir, ['next']);
  holder.kill();
  await gone;
  assert.strictEqual(r.err, 'busy: run.json is locked by ' + holder.pid);
  assert.strictEqual(r.code, 1);
});

test('S2: a stray run.json.<pid>.tmp is gone after the next save', () => {
  const dir = h.started();
  // What a save killed between its write and its rename leaves behind.
  const stray = h.write(dir, h.RUN_DIR + '/run.json.99999.tmp', '{"v": 1, "sta');
  h.cli(dir, ['next']);
  assert.strictEqual(fs.existsSync(stray), false);
});

test('S2: an unknown key survives a rewrite', () => {
  const dir = h.started();
  const runDir = path.join(dir, h.RUN_DIR);
  const { load, save } = require(h.STATE);
  const run = load(runDir, { lock: true });
  run.future = { kept: true };
  save(runDir, run);
  assert.strictEqual(h.cli(dir, ['next']).code, 0);
  assert.deepStrictEqual(h.readRun(dir).future, { kept: true });
});
