const { spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EXPLAIN = path.join(__dirname, '..', '..', 'skills', 'team-explain', 'explain.js');
const FOLDER = '.council/explanations/order-cancellation';

// Every temporary directory a test makes, removed when its test process exits.
const made = [];
process.on('exit', () => made.forEach(d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* already gone */ } }));

const git = (dir, ...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const lines = (n, prefix) => Array.from({ length: n }, (_, i) => (prefix || 'line ') + (i + 1) + '\n').join('');

// A real temp git repo with the order files committed; returns its dir and the sha of that commit.
function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'explain-'));
  made.push(dir);
  git(dir, 'init', '-q');
  write(dir, {
    'src/orders/cancel.js': lines(60), 'src/orders/ship.js': lines(20), 'src/orders/refund.js': lines(100),
    'src/invoices/reminder.js': lines(98),
  });
  return { dir, sha: commit(dir, 'orders') };
}

function write(dir, files) {
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
}

// Commits the named files (or every tracked change when none) and returns the new sha.
function commit(dir, msg, names) {
  git(dir, 'add', '--', ...(names || ['.']));
  git(dir, 'commit', '-q', '-m', msg);
  return git(dir, 'rev-parse', 'HEAD');
}

const svg = (width, extra) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (width || 800) + ' 300" role="img" aria-label="An order, step by step">'
  + '<text x="10" y="20" font-size="12">Pay</text>' + (extra || '') + '</svg>';

// The convention block of the plan, every tag form, an overview and a swimlane, valid at `sha`.
function source(sha) {
  return [
    '# Why is an order cancelled?',
    'Read at ' + sha + ', 2026-12-12',
    'Lang: en',
    '',
    '## business',
    'An order can be cancelled by the customer, and a reminder goes out when an invoice is late.',
    '![Order cancellation overview](figure-1.svg)',
    '1. The customer asks to cancel. (T1)',
    '2. The code waits 30 days; you told me 15 on 2026-12-10. [the human] [gap] (T2, T3)',
    '3. A tracker ticket and the spec describe the shipping. (T4, T5)',
    '4. 1,204 orders were cancelled after shipping in 2026. [data] (T6)',
    '5. The refund is manual. [unverified] (T7)',
    '6. An order is cancelled only before shipping. [contested] (T8)',
    '',
    '## tech',
    '- **T1** A cancellation request starts in the cancel handler. — `src/orders/cancel.js:42`',
    '- **T2** Reminders go out 30 days after the due date. — `src/invoices/reminder.js:18-24`',
    '- **T3** The reminder should go after 15 days. — the human, 2026-12-10',
    '- **T4** Shipping is tracked in a ticket. — <https://tracker.example/ORD-12>; `src/orders/ship.js:7`',
    '- **T5** The spec fixes the shipping states. — <https://example.org/spec>, read 2026-12-11',
    '- **T6** 1,204 orders were cancelled after shipping in 2026 (`SELECT count(*) FROM orders`). — data, 2026-12-12',
    '- **T7** The refund is manual. — unverified',
    '- **T8** An order is cancelled only before shipping. — `src/orders/cancel.js:30`; contested',
    '![Cancellation, one scenario](figure-2.svg)',
    '',
    '## What I could not establish',
    '- T8 — contested: the refund path cancels after shipping (`src/orders/refund.js:88`)',
    '- Whether the 15 days were ever deployed',
    '',
  ].join('\n');
}

// Writes the explanation and its two figures under the order-cancellation folder; `figures` overrides a file's text.
function explanation(dir, text, figures) {
  const f = Object.assign({ 'figure-1.svg': svg(), 'figure-2.svg': svg() }, figures || {});
  const files = { [FOLDER + '/explanation.md']: text };
  for (const [name, body] of Object.entries(f)) files[FOLDER + '/' + name] = body;
  write(dir, files);
}

// Replaces `from` by `to` in `text`; a missing `from` is a mistake in the test, not in the script.
function swap(text, from, to) {
  if (!text.includes(from)) throw new Error('test setup: "' + from + '" not in the source');
  return text.replace(from, to);
}

function check(dir, args) {
  const r = spawnSync(process.execPath, [EXPLAIN, 'check', ...(args || [FOLDER]), '--root', dir], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: r.stdout.trim(), lines: r.stdout.trim().split('\n') };
}

module.exports = { EXPLAIN, FOLDER, repo, write, commit, git, lines, svg, source, explanation, swap, check };
