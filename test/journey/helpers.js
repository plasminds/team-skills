const { spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const JOURNEY = path.join(__dirname, '..', '..', 'skills', 'team-journey', 'journey.js');

// Every temporary directory a test makes, removed when its test process exits.
const made = [];
process.on('exit', () => made.forEach(d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* already gone */ } }));

const git = (dir, ...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tmp = () => { const d = fs.realpathSync.native(fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'journey-'))); made.push(d); return d; };

// Writes `text` at `rel` under `dir`, making the folders.
function record(dir, rel, text) {
  const file = path.join(dir, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

// A normal clone named `name` on `branch`, with one commit. Returns { top, dir } (the same folder).
function normalRepo(name, branch) {
  const top = tmp();
  const dir = path.join(top, name);
  fs.mkdirSync(dir);
  git(dir, 'init', '-q', '-b', branch || 'main');
  record(dir, 'README.md', 'x\n');
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'init');
  return { top, dir };
}

// A bare layout: `<top>/<name>/.bare` with a worktree `<top>/<name>/<branch>`. Returns { top, container, bare, dir }.
// `baseFiles` ({ rel: text }) are committed in the source before the clone, so the base holds them.
function bareRepo(name, branch, baseFiles) {
  const top = tmp();
  const src = path.join(top, 'src');
  fs.mkdirSync(src);
  git(src, 'init', '-q', '-b', 'main');
  record(src, 'README.md', 'x\n');
  Object.entries(baseFiles || {}).forEach(([rel, text]) => record(src, rel, text));
  git(src, 'add', '.');
  git(src, 'commit', '-q', '-m', 'init');
  const container = path.join(top, name);
  fs.mkdirSync(container);
  const bare = path.join(container, '.bare');
  execFileSync('git', ['clone', '-q', '--bare', src, bare], { stdio: ['ignore', 'pipe', 'pipe'] });
  const dir = path.join(container, branch);
  execFileSync('git', ['--git-dir=' + bare, 'worktree', 'add', '-q', dir, '-b', branch], { stdio: ['ignore', 'pipe', 'pipe'] });
  return { top, container, bare, dir };
}

function run(cmd, args, root) {
  const argv = [JOURNEY, ...(cmd ? [cmd] : []), ...(args || [])];
  if (root) argv.push('--root', root);
  const r = spawnSync(process.execPath, argv, { cwd: root || process.cwd(), encoding: 'utf8' });
  return { code: r.status, out: r.stdout.trim(), lines: r.stdout.trim().split('\n'), err: r.stderr.trim() };
}

// One swimlane figure that passes diagram-check.js; its marker id carries the figure number (`ah-1`).
function figureSvg(n, label, extra) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200" role="img" aria-label="' + label + '"' + (extra || '') + '>\n'
    + '<defs><marker id="ah-' + n + '" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6z"/></marker></defs>\n'
    + '<text x="20" y="30" font-size="12">Invoices</text><text x="20" y="130" font-size="12">Orders</text>\n'
    + '<line x1="120" y1="40" x2="120" y2="120" stroke="black" marker-end="url(#ah-' + n + ')"/>\n</svg>\n';
}

// One architecture figure that passes diagram-check.js: a `<text>` per marker id, beside the boxes it shapes.
function archSvg(n, markers) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200" role="img" aria-label="Architecture: invoices and orders">\n'
    + '<defs><marker id="ah-' + n + '" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6z"/></marker></defs>\n'
    + '<text x="20" y="30" font-size="12">Invoices</text><text x="420" y="30" font-size="12">Orders</text>\n'
    + '<line x1="120" y1="40" x2="400" y2="40" stroke="black" marker-end="url(#ah-' + n + ')"/>\n'
    + markers.map((m, i) => '<rect x="' + (150 + i * 60) + '" y="100" width="30" height="24" rx="4" fill="var(--surface, Canvas)" stroke="black"/><text x="' + (156 + i * 60) + '" y="116" font-size="12">' + m + '</text>').join('\n')
    + '\n</svg>\n';
}

// The `## Technical choices` section citing the decision record at `dec` (D1 and D2).
function techMd(dec) {
  return [
    '## Technical choices',
    'Invoices own the due date; orders only read it.',
    '![Architecture: invoices and orders](figure-3.svg)',
    '- **T1** Store the due date on the invoice — instead of computing it from the order — from `' + dec + '` D1',
    '- **T2** Round totals to whole cents — instead of keeping fractions — from `' + dec + '` D2',
    '',
  ].join('\n');
}

// A full authored source in the plan's format; `stamps` is [[member name, sha], …], `date` an ISO day (today's by default).
function journeyMd(stamps, date) {
  const day = date || new Date().toISOString().slice(0, 10);
  return [
    '# Invoice due dates across invoices and orders',
    'Written on ' + day + ' at ' + stamps.map(([n, sha]) => n + ' ' + sha).join(', '),
    '',
    '## Summary',
    'Invoices now carry a due date, and orders read it when they compute their totals.',
    '',
    'Nothing changes for invoices that are already issued.',
    '',
    '## Expectations',
    '- A new invoice shows its due date.',
    '- An order total ignores invoices past due.',
    '',
    '## Scenarios',
    '### Issue an invoice',
    'An invoice is issued and the order learns its due date.',
    '![Swimlane: issue an invoice, invoices to orders](figure-1.svg)',
    '',
    '### Settle an order',
    'An order is settled once its invoice is paid.',
    '![Swimlane: settle an order, orders to invoices](figure-2.svg)',
    '',
    '## Choices',
    '- **A** Store the due date on the invoice — instead of computing it from the order',
    '- **B** Round totals to whole cents — instead of keeping fractions',
    '- **C** Send the reminder at issue time — instead of a nightly job',
    '',
    '## Merge order',
    '1. **invoices** `412-invoice-dates` — adds the due date field',
    '2. **orders** `88-order-totals` — reads the due date',
    '3. **invoices** `412-invoice-dates` — backfills old invoices',
    'Orders show no due date until the second card lands.',
    '',
    '## Contracts',
    '| Link | Contract | Checked |',
    '|---|---|---|',
    '| Due date (invoices → orders) | `dueDate: ISO-8601 string` | yes |',
    '| Totals (orders → invoices) | `totalCents: integer` | no |',
    '',
    '## Notes',
    '- The reminder email wording is still open.',
    '',
  ].join('\n');
}

// Writes `md` and the two figures into a subject folder, as the maker would.
function writeJourney(folder, md, figures) {
  record(folder, 'journey.md', md);
  const f = figures || [figureSvg(1, 'Swimlane: issue an invoice, invoices to orders'), figureSvg(2, 'Swimlane: settle an order, orders to invoices')];
  f.forEach((svg, i) => record(folder, 'figure-' + (i + 1) + '.svg', svg));
}

// Writes a valid summary-only journey.md in a subject folder: the stamp holds every member with its lastSha.
function authorFor(folder) {
  const own = path.join(folder, 'journey.md');
  if (fs.existsSync(own) && fs.readFileSync(own, 'utf8').includes('## Expectations')) return;
  const subject = JSON.parse(fs.readFileSync(path.join(folder, 'subject.json'), 'utf8'));
  const stamp = subject.members.map(m => m.name + ' ' + m.lastSha).join(', ');
  record(folder, 'journey.md', ['# ' + subject.title, 'Written on ' + new Date().toISOString().slice(0, 10) + ' at ' + stamp, '', '## Summary', 'Invoices now carry a due date.', ''].join('\n'));
}

module.exports = { JOURNEY, authorFor, git, tmp, record, normalRepo, bareRepo, run, figureSvg, archSvg, techMd, journeyMd, writeJourney };
