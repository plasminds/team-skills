const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const vm = require('node:vm');
const { git, record, normalRepo, bareRepo, run, authorFor } = require('./helpers.js');

const SKILLS = path.join(__dirname, '..', '..', 'skills');
const newSubject = (root, slug) => assert.strictEqual(run('new', [slug, 'Subject ' + slug], root).code, 0);
const join = (root, slug, wt, files, ticket) => {
  const r = run('add', [slug, wt, ...(ticket ? ['--ticket', ticket] : []), '--confirm', ...files], root);
  assert.strictEqual(r.code, 0, r.out);
};
// Runs `page` and returns the whole HTML; `home` is the folder that holds .council/journeys.
const page = (root, home, slug) => {
  authorFor(path.join(home, '.council', 'journeys', slug));
  const r = run('page', [slug], root);
  assert.strictEqual(r.code, 0, r.out);
  const file = path.join(home, '.council', 'journeys', slug, slug + '.html');
  assert.strictEqual(r.lines[0], file);
  assert.match(r.lines[1], /^size: \d+ KB$/);
  return fs.readFileSync(file, 'utf8');
};
const mainOf = html => /<main>([\s\S]*)<\/main>/.exec(html)[1];
const text = html => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
const plan = (title, status, body) => '# ' + title + '\n' + (status ? 'Status: ' + status + '\n' : '') + '\n' + (body || '');
const fold = (html, kind) => { const m = new RegExp('<details><summary><span data-t="[^"]+">' + kind + '</span> \\((\\d+)\\)</summary>([\\s\\S]*?)</details>').exec(html); return m ? m[2] : null; };
const councilFiles = dir => fs.readdirSync(path.join(dir, '.council'), { recursive: true }).filter(f => /\.(md|json)$/.test(f)).map(f => '.council/' + f);

// One member repo on `branch` holding `files` ({ rel: text }), all confirmed; returns the repo and the page.
function solo(files, branch, slug) {
  const r = normalRepo('invoices', branch || '412-invoice-dates');
  Object.entries(files).forEach(([rel, t]) => record(r.dir, rel, t));
  newSubject(r.dir, slug || 'topic');
  join(r.dir, slug || 'topic', r.dir, Object.keys(files));
  return { r, html: page(r.dir, r.dir, slug || 'topic') };
}
const P = '.council/plans/2026-12-09-p.md';

test('E1, E3: the header lists the repos as chips, only the empty ones read none yet; main reads main', () => {
  const a = bareRepo('invoices', '412-invoice-dates');
  record(a.dir, '.council/decisions/2026-12-09-invoice-dates.md', '# Decision — dates\nImplemented by: none\n');
  record(a.dir, '.council/plans/2026-12-09-invoice-dates.md', plan('Plan — dates', 'approved'));
  record(a.dir, '.council/gates/2026-12-09-g1.gate.json', '{"title":"Gate one"}');
  record(a.dir, '.council/gates/2026-12-09-g2.gate.json', '{"title":"Gate two"}');
  record(a.dir, '.council/reviews/2026-12-10-r1.md', '# Review one\n');
  record(a.dir, '.council/reviews/2026-12-10-r2.md', '# Review two\n');
  const o = normalRepo('orders', '88-order-totals');
  record(o.dir, '.council/reviews/2026-12-10-o.md', '# Review orders\n');
  ['a', 'b', 'c'].forEach(n => record(o.dir, '.council/gates/2026-12-10-' + n + '.gate.json', '{"title":"G' + n + '"}'));
  const p = normalRepo('payments', '15-payment-links');
  const m = normalRepo('billing', 'main');
  newSubject(a.dir, 'multi');
  join(a.dir, 'multi', a.dir, councilFiles(a.dir));
  join(a.dir, 'multi', o.dir, councilFiles(o.dir));
  join(a.dir, 'multi', p.dir, []);
  join(a.dir, 'multi', m.dir, []);
  const html = page(a.dir, a.container, 'multi');
  const chips = /<ul class="chips">([\s\S]*?)<\/ul>/.exec(html)[1].match(/<li>[\s\S]*?<\/li>/g);
  assert.deepStrictEqual(chips, [
    '<li>invoices · <code>412-invoice-dates</code></li>',
    '<li>orders · <code>88-order-totals</code></li>',
    '<li>payments · <code>15-payment-links</code> · <span data-t="noneYet">none yet</span></li>',
    '<li>billing · <code>main</code> · <span data-t="noneYet">none yet</span></li>',
  ]);
});

test('E4: a stopped plan reads Stopped in the member with the raw line, a derived Progress, and the stop line', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'stopped — final rerun red') });
  const body = mainOf(html);
  assert.match(body, /<strong data-t="stoppedIn" data-v="\{&quot;member&quot;:&quot;invoices&quot;\}">Stopped in invoices<\/strong>/);
  assert.match(body, /href="#next-step"/);
  assert.ok(body.includes('<code>Status: stopped — final rerun red</code>'));
  assert.ok(body.includes('<h3><span data-t="progress">Progress</span> <span class="mark" data-t="derived">derived</span></h3>'));
  assert.ok(text(body).includes('A human is needed here, in invoices: Plan — p stopped. Read its Execution section, then choose retry, keep or drop.'));
  assert.ok(text(body).includes('If you choose retry, paste:'));
  assert.ok(body.includes('<code id="prompt">execute .council/plans/2026-12-09-p.md with team-plan</code>'));
});

test('Headline: a stopped plan wins over a later approved plan; all executed reads Executed; draft and no plan read In progress', () => {
  const a = normalRepo('invoices', '412-invoice-dates');
  const o = normalRepo('orders', '88-order-totals');
  record(a.dir, '.council/plans/2026-11-10-a.md', plan('Plan — a', 'stopped — red'));
  record(o.dir, '.council/plans/2026-11-12-o.md', plan('Plan — o', 'approved'));
  newSubject(a.dir, 'two');
  join(a.dir, 'two', a.dir, ['.council/plans/2026-11-10-a.md']);
  join(a.dir, 'two', o.dir, ['.council/plans/2026-11-12-o.md']);
  const t = text(mainOf(page(a.dir, a.dir, 'two')));
  assert.ok(t.includes('Stopped in invoices'));
  assert.ok(t.includes('A human is needed here, in invoices: Plan — a stopped.'));

  const done = text(mainOf(solo({ [P]: plan('Plan — p', 'executed') }).html));
  assert.ok(done.includes('Executed'));
  assert.ok(!done.includes('Stopped') && !done.includes('In progress —'));

  const draft = solo({ [P]: plan('Plan — d', 'draft') }).html;
  assert.ok(mainOf(draft).includes('<strong data-t="inProgress">In progress</strong>'));
  assert.ok(mainOf(draft).includes('<code>Status: draft</code>'));
  assert.ok(text(mainOf(draft)).includes('Approve Plan — d at its gate, in invoices, then execute it.'));

  const none = solo({ '.council/gates/2026-12-09-g.gate.json': '{"title":"G"}' }).html;
  assert.ok(text(mainOf(none)).includes('In progress — no plan yet'));
});

test('E5 and real shapes: progress never guesses a count', () => {
  const prog = body => text(mainOf(solo({ [P]: plan('Plan — p', 'approved', body) }).html));
  const e5 = prog('just prose, no steps\n');
  assert.ok(e5.includes('Plan — p: progress unknown (no step list)'));
  assert.ok(!/ of \d+ steps/.test(e5));
  assert.ok(prog('### Step 1 — a\n### Step 2 — b\n\n## Execution economy\n- one commit per step\n').includes('Plan — p: 2 steps, none recorded as done'));
  const steps = '## Steps\n' + [1, 2, 3, 4, 5, 6].map(n => n + '. item ' + n + '\n').join('') + '\n' + [1, 2, 3, 4, 5, 6].map(n => '### Step ' + n + ' — item\nbody\n').join('\n');
  const all = prog(steps + '\n## Execution\nDone: steps 1-6 committed.\n');
  assert.ok(all.includes('Plan — p: 6 of 6 steps done'));
  assert.ok(!/12 steps| of 12/.test(all));
  assert.ok(prog(steps + '\n## Execution\nsteps 1-3 done.\n\n*Reverted or blocked*\nstep 4 reverted\n').includes('Plan — p: 3 of 6 steps done'));
  assert.ok(prog(steps + '\n## Execution\nnothing yet.\n').includes('Plan — p: 6 steps; its Execution section names no step'));
  const four = '### Step 1 — a\n### Step 2 — b\n### Step 3 — c\n### Step 4 — d\n\n## Execution progress (2026-11-11)\nsteps 1-3 committed.\n';
  const suffixed = prog(four);
  assert.ok(suffixed.includes('Plan — p: 3 of 4 steps done'));
  assert.ok(!suffixed.includes('none recorded as done'));
  assert.ok(prog('## Steps\n1. a\n2. b\n3. c\n').includes('Plan — p: 3 steps, none recorded as done'));
});

test('E8, E9: a squash-merged or an unmerged deleted branch both read branch gone, last commit, as of', () => {
  const r = normalRepo('invoices', 'main');
  git(r.dir, 'checkout', '-q', '-b', '412-x');
  record(r.dir, 'src.txt', 'one\n');
  record(r.dir, P, plan('Plan — p', 'executed'));
  git(r.dir, 'add', '.');
  git(r.dir, 'commit', '-q', '-m', 'work');
  const head = git(r.dir, 'rev-parse', 'HEAD');
  newSubject(r.dir, 'sq');
  join(r.dir, 'sq', r.dir, [P]);
  page(r.dir, r.dir, 'sq');
  git(r.dir, 'checkout', '-q', 'main');
  git(r.dir, 'merge', '--squash', '412-x');
  git(r.dir, 'commit', '-q', '-m', 'squashed');
  git(r.dir, 'branch', '-D', '412-x');
  record(r.dir, 'src.txt', 'two\n');
  git(r.dir, 'commit', '-q', '-am', 'later edit');
  const html = page(r.dir, r.dir, 'sq');
  assert.match(text(mainOf(html)), new RegExp('branch gone, last commit ' + head.slice(0, 7) + ', as of \\d{1,2} [A-Z][a-z]{2}'));
  assert.ok(mainOf(html).includes('<li>invoices · <code>412-x</code> · <span data-t="chipGone">branch gone</span></li>'));
  assert.ok(!mainOf(html).includes('merged'));

  const u = normalRepo('orders', 'main');
  git(u.dir, 'checkout', '-q', '-b', '88-y');
  record(u.dir, 'a.txt', 'a\n');
  git(u.dir, 'add', '.');
  git(u.dir, 'commit', '-q', '-m', 'wip');
  const uhead = git(u.dir, 'rev-parse', 'HEAD');
  record(u.dir, P, plan('Plan — p', 'executed'));
  newSubject(u.dir, 'un');
  join(u.dir, 'un', u.dir, [P]);
  git(u.dir, 'checkout', '-q', 'main');
  git(u.dir, 'branch', '-D', '88-y');
  assert.match(text(mainOf(page(u.dir, u.dir, 'un'))), new RegExp('branch gone, last commit ' + uhead.slice(0, 7) + ', as of'));
});

test('E10: reviews of a removed worktree keep their title and status, marked gone with the last read date', () => {
  const r = normalRepo('invoices', 'main');
  const wt = path.join(r.top, 'wt');
  git(r.dir, 'worktree', 'add', '-q', '-b', '412-x', wt);
  record(wt, P, plan('Plan — p', 'approved'));
  record(wt, '.council/reviews/2026-12-10-r1.md', '# Review one\nStatus: approved, not executed\n');
  record(wt, '.council/reviews/2026-12-10-r2.md', '# Review two\n');
  newSubject(r.dir, 'gone');
  join(r.dir, 'gone', wt, [P, '.council/reviews/2026-12-10-r1.md', '.council/reviews/2026-12-10-r2.md']);
  const before = page(r.dir, r.dir, 'gone');
  assert.ok(!text(mainOf(before)).includes('gone: the file no longer exists'));
  git(r.dir, 'worktree', 'remove', '--force', wt);
  const html = page(r.dir, r.dir, 'gone');
  const reviews = fold(html, 'Reviews');
  assert.ok(reviews.includes('Review one') && reviews.includes('Review two'));
  assert.strictEqual((reviews.match(/<span class="mark gone" data-t="gone">gone<\/span>/g) || []).length, 2);
  assert.strictEqual((text(reviews).match(/last read \d{1,2} [A-Z][a-z]{2}/g) || []).length, 2);
  assert.ok(text(mainOf(html)).includes('gone: the file no longer exists (its worktree was removed or moved); the title and status are from the last read.'));
  assert.ok(mainOf(html).includes('<code>Status: approved</code>'));
  assert.ok(!reviews.includes('<a href'));
});

test('E11, K10, Remove: only attached files show after merge; files born after confirm and detached ones stay out', () => {
  const rules = '.claude/rules/invoices.md';
  const { r } = solo({ [P]: plan('Plan — p', 'approved'), '.council/reviews/2026-12-10-r.md': '# Review kept\n' });
  join(r.dir, 'topic', normalRepo('orders', '88-order-totals').dir, []);
  record(r.dir, rules, '# Invoice rules\n');
  record(r.dir, '.council/decisions/2026-12-11-late.md', '# Decision — late arrival\n');
  let html = page(r.dir, r.dir, 'topic');
  assert.ok(!html.includes('Invoice rules') && !html.includes('late arrival'));
  assert.strictEqual(run('attach', ['topic', path.join(r.dir, rules)], r.dir).code, 0);
  html = page(r.dir, r.dir, 'topic');
  const after = fold(html, 'After merge');
  assert.ok(after.includes('Invoice rules') && after.includes('attached'));
  assert.ok(!html.includes('late arrival'));
  assert.strictEqual(run('detach', ['topic', '.council/reviews/2026-12-10-r.md'], r.dir).code, 0);
  assert.ok(!page(r.dir, r.dir, 'topic').includes('Review kept'));
  assert.strictEqual(run('detach', ['topic', 'invoices'], r.dir).code, 0);
  html = page(r.dir, r.dir, 'topic');
  assert.ok(!html.includes('Plan — p') && !html.includes('<li>invoices ·'));
});

test('Next steps: N2, N3, N4, N5, N6, N8 and N9 name the row, the prompt and the paste line', () => {
  const dec = '.council/decisions/2026-12-09-d.md';
  const n2 = solo({ [dec]: '# Decision — d\n' }).html;
  assert.ok(text(mainOf(n2)).includes('Plan the decision, in invoices.'));
  assert.ok(mainOf(n2).includes('<code id="prompt">run team-plan on ' + dec + '</code>'));

  const n4 = solo({ [P]: plan('Plan — p', 'approved') });
  assert.ok(mainOf(n4.html).includes('<code id="prompt">execute .council/plans/2026-12-09-p.md with team-plan</code>'));
  assert.ok(text(mainOf(n4.html)).includes('Paste it in a session opened in ' + n4.r.dir));
  assert.ok(text(mainOf(n4.html)).includes('Execute the plan, in invoices.'));

  const rev = '.council/reviews/2026-12-10-r.md';
  const n5 = solo({ [rev]: '# Review\nStatus: approved, not executed\n' }).html;
  assert.ok(mainOf(n5).includes('<code id="prompt">execute the review fixes in .council/reviews/2026-12-10-r.exec.md</code>'));

  const n6 = solo({ [P]: plan('Plan — p', 'executed') }).html;
  assert.ok(mainOf(n6).includes('<code id="prompt">team-review 412-invoice-dates</code>'));
  assert.ok(text(mainOf(n6)).includes('Review 412-invoice-dates before merge, in invoices.'));

  const n3 = solo({ [P]: plan('Plan — p', null) }).html;
  assert.ok(text(mainOf(n3)).includes('No next step derived: Plan — p has no Status line.'));
  assert.ok(!mainOf(n3).includes('<pre'));

  const g = normalRepo('invoices', 'main');
  git(g.dir, 'checkout', '-q', '-b', '412-x');
  record(g.dir, P, plan('Plan — p', 'executed'));
  newSubject(g.dir, 'ends');
  join(g.dir, 'ends', g.dir, [P]);
  git(g.dir, 'checkout', '-q', 'main');
  git(g.dir, 'branch', '-D', '412-x');
  const n8 = mainOf(page(g.dir, g.dir, 'ends'));
  assert.ok(text(n8).includes('Every branch is gone. Attach what came after it: replace <path> with its file.'));
  assert.ok(n8.includes('<code id="prompt">run team-journey attach ends &lt;path&gt;</code>'));
  assert.ok(!n8.includes('Paste it in a session'));

  const n9 = mainOf(solo({ [P]: plan('Plan — p', 'executed'), [rev]: '# Review\nStatus: executed\n', '.council/acceptance/t/t.acceptance.json': '{"title":"A","branch":"412-invoice-dates"}' }).html);
  assert.ok(text(n9).includes('A human is needed here: no team skill step is left before the merge, which is yours.'));
  assert.ok(!n9.includes('<pre'));
});

test('Records: an empty Explanations reads none yet, a refactor row starts refactor: in the Reviews fold', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'approved'), '.council/refactors/2026-12-10-x.md': '# Refactor — x\n', '.council/reviews/2026-12-10-r.md': '# Review — r\n' });
  assert.ok(html.includes('<p class="empty" data-t="emptyGroup" data-v="{&quot;name&quot;:{&quot;t&quot;:&quot;groups.explanation&quot;}}">Explanations — none yet</p>'));
  assert.ok(html.includes('<p class="empty" data-t="emptyGroup" data-v="{&quot;name&quot;:{&quot;t&quot;:&quot;groups.decision&quot;}}">Decisions — none yet</p>'));
  const reviews = fold(html, 'Reviews');
  assert.ok(reviews.includes('<span data-t="refactorPrefix">refactor:</span> Refactor — x'));
  assert.ok(reviews.includes('Review — r'));
  assert.ok(!/<details open/.test(html));
  assert.match(fold(html, 'Plans'), /<a href="file:\/\/[^"]*2026-12-09-p\.md">\.council\/plans\/2026-12-09-p\.md<\/a> · invoices/);
  assert.ok(html.includes('<p class="empty" data-t="noDiagrams">No diagrams.</p>'));
  assert.ok(!html.includes('Ask team-journey') && !html.includes('Nothing written yet'));
});

test('a summary-only journey.md: Overview is Summary, then Where it stands with State, Next step, Progress; no figure, no Choices', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'approved') });
  const over = /<section role="tabpanel" id="panel-overview"[^>]*>([\s\S]*?)<\/section>/.exec(html)[1];
  const at = ['class="stamp"', '<h2 data-t="summary">Summary</h2>', '<h2 data-t="where">Where it stands</h2>', '<h3 data-t="state">State</h3>', '<h3 id="next-step" data-t="next">Next step</h3>', '<h3><span data-t="progress">Progress'].map(n => over.indexOf(n));
  assert.ok(at.every(i => i >= 0), JSON.stringify(at));
  assert.deepStrictEqual(at, [...at].sort((x, y) => x - y));
  assert.ok(!over.includes('<h2 data-t="expectations">Expectations</h2>') && !over.includes('<h2 data-t="choices">Choices</h2>') && !over.includes('<svg') && !over.includes('more scenario'));
});

test('Accessibility and no script: tabs, keys, the copy button and print', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'approved') });
  assert.strictEqual((html.match(/<[a-z]+ role="tablist"/g) || []).length, 1);
  assert.match(html, /<div role="tablist" aria-label="Journey sections" hidden>/);
  const tabs = html.match(/<button type="button" role="tab"[^>]*>/g);
  assert.strictEqual(tabs.length, 3);
  tabs.forEach(t => {
    const panel = /aria-controls="([^"]+)"/.exec(t)[1];
    assert.match(html, new RegExp('<section role="tabpanel" id="' + panel + '"'));
  });
  assert.strictEqual(tabs.filter(t => t.includes('aria-selected="true"')).length, 1);
  assert.deepStrictEqual(['Overview', 'Diagrams', 'Records'].map(l => html.includes('>' + l + '</button>')), [true, true, true]);
  assert.match(html, /<button type="button" id="copy" hidden data-t="copy">Copy prompt<\/button>/);
  assert.ok(html.includes('<span id="copied" role="status" aria-live="polite" data-done="Copied" data-pick="Press Ctrl+C (Cmd+C on a Mac) to copy"></span>'));
  assert.strictEqual((html.match(/<main>/g) || []).length, 1);
  assert.ok(html.includes('pre-wrap'));
  assert.ok(html.includes('beforeprint'));
  const region = /\/\*TABS-START\*\/([\s\S]*?)\/\*TABS-END\*\//.exec(html)[1];
  const { nextTab, select } = vm.runInNewContext(region + '\n({ nextTab, select })');
  assert.strictEqual(nextTab('ArrowRight', 2, 3), 0);
  assert.strictEqual(nextTab('ArrowLeft', 0, 3), 2);
  assert.strictEqual(nextTab('Home', 1, 3), 0);
  assert.strictEqual(nextTab('End', 1, 3), 2);
  const el = () => ({ attrs: {}, hidden: false, setAttribute(k, v) { this.attrs[k] = v; } });
  const ui = { tabs: [el(), el(), el()], panels: [el(), el(), el()], copied: { textContent: 'Copied' } };
  select(ui, 1);
  assert.strictEqual(ui.copied.textContent, '');
  assert.deepStrictEqual(ui.tabs.map(t => t.attrs['aria-selected']), ['false', 'true', 'false']);
  assert.deepStrictEqual(ui.tabs.map(t => t.attrs.tabindex), ['-1', '0', '-1']);
  assert.deepStrictEqual(ui.panels.map(p => p.hidden), [true, false, true]);
});

test('KS3, K11: the page fetches nothing, and nothing outside team-journey names it', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'approved') });
  assert.ok(html.startsWith('<!DOCTYPE html>') && html.includes('<html lang="en">'));
  assert.ok(!/\bsrc=/.test(html) && !/<link/.test(html) && !html.includes('@import') && !/url\((?!#)/.test(html));
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
  const named = walk(SKILLS).filter(f => !f.startsWith(path.join(SKILLS, 'team-journey') + path.sep)).filter(f => fs.readFileSync(f, 'utf8').includes('team-journey'));
  assert.deepStrictEqual(named, []);
  fs.readdirSync(path.join(SKILLS, 'team-journey')).filter(f => f.endsWith('.js')).forEach(f => {
    assert.ok(!/require\([^)]*team-view/.test(fs.readFileSync(path.join(SKILLS, 'team-journey', f), 'utf8')), f);
  });
});

test('N7, N8: a reviewed executed plan on a present branch asks for acceptance; once the branch is merged and deleted, every branch is gone', () => {
  const rev = '.council/reviews/2026-12-10-r.md';
  const g = normalRepo('invoices', 'main');
  git(g.dir, 'checkout', '-q', '-b', '412-x');
  record(g.dir, P, plan('Plan — p', 'executed'));
  record(g.dir, rev, '# Review\nStatus: executed\n');
  git(g.dir, 'add', '.');
  git(g.dir, 'commit', '-q', '-m', 'work');
  newSubject(g.dir, 'ends');
  join(g.dir, 'ends', g.dir, [P, rev]);
  const before = mainOf(page(g.dir, g.dir, 'ends'));
  assert.ok(before.includes('<code id="prompt">run team-acceptance on 412-x</code>'));
  git(g.dir, 'checkout', '-q', 'main');
  git(g.dir, 'merge', '-q', '--squash', '412-x');
  git(g.dir, 'commit', '-q', '-m', 'squash 412-x');
  git(g.dir, 'branch', '-D', '412-x');
  const after = mainOf(page(g.dir, g.dir, 'ends'));
  assert.ok(after.includes('<code id="prompt">run team-journey attach ends &lt;path&gt;</code>'), 'N8 expected after the branch is gone');
  assert.ok(!after.includes('team-acceptance'));
});

test('N2: a plan that names its decision keeps the decision planned after its worktree is removed', () => {
  const a = bareRepo('invoices', '412-invoice-dates');
  const dec = '.council/decisions/2026-12-08-invoice-dates.md';
  const rev = '.council/reviews/2026-12-10-r.md';
  const acc = '.council/acceptance/t/t.acceptance.json';
  record(a.dir, dec, '# Decision — dates\nImplemented by: none\n');
  record(a.dir, P, plan('Plan — p', 'executed', '_From debate decision: ' + dec + '_\n'));
  record(a.dir, rev, '# Review\nStatus: executed\n');
  record(a.dir, acc, '{"title":"A","branch":"412-invoice-dates"}');
  const h = normalRepo('home', 'main');
  newSubject(h.dir, 'gone');
  join(h.dir, 'gone', a.dir, [dec, P, rev, acc]);
  const before = mainOf(page(h.dir, h.dir, 'gone'));
  assert.ok(text(before).includes('A human is needed here: no team skill step is left before the merge'));
  execFileSync('git', ['--git-dir=' + a.bare, 'worktree', 'remove', '--force', a.dir], { stdio: 'ignore' });
  const after = mainOf(page(h.dir, h.dir, 'gone'));
  assert.ok(!text(after).includes('Plan the decision'), 'N2 must not show once the worktree is gone');
});

test('no journey.md: page exits 2 naming the folder, writes no page, and still refreshes lastSha', () => {
  const r = normalRepo('invoices', '412-invoice-dates');
  newSubject(r.dir, 'topic');
  join(r.dir, 'topic', r.dir, []);
  const folder = path.join(r.dir, '.council', 'journeys', 'topic');
  git(r.dir, 'commit', '--allow-empty', '-q', '-m', 'later');
  const out = run('page', ['topic'], r.dir);
  assert.strictEqual(out.code, 2);
  assert.strictEqual(out.lines[0], 'journey.md missing in ' + folder);
  assert.ok(!fs.existsSync(path.join(folder, 'topic.html')));
  const subject = JSON.parse(fs.readFileSync(path.join(folder, 'subject.json'), 'utf8'));
  assert.strictEqual(subject.members[0].lastSha, git(r.dir, 'rev-parse', 'HEAD'));
});

test('a stamped member then detached: page exits 1 with the stamp line and writes no page', () => {
  const r = normalRepo('invoices', '412-invoice-dates');
  newSubject(r.dir, 'topic');
  join(r.dir, 'topic', r.dir, []);
  const folder = path.join(r.dir, '.council', 'journeys', 'topic');
  authorFor(folder);
  assert.strictEqual(run('detach', ['topic', 'invoices'], r.dir).code, 0);
  const out = run('page', ['topic'], r.dir);
  assert.strictEqual(out.code, 1);
  assert.match(out.lines[0], /^journey\.md:2: stamp: invoices is not a member of this subject$/);
  assert.ok(!fs.existsSync(path.join(folder, 'topic.html')));
});

const boxes = (n, checked) => Array.from({ length: n }, (_, i) => '- [' + (i < checked ? 'x' : ' ') + '] task ' + (i + 1)).join('\n') + '\n';
const XP = 'docs/superpowers/plans/2026-12-07-x.md';
const xPlan = checked => '# Plan — x\n\n' + boxes(4, checked);

test('Step 4: a status-less checkbox plan shows x of N checked and does not hit N3 before another member draft', () => {
  const a = normalRepo('invoices', '412-invoice-dates');
  record(a.dir, XP, xPlan(1));
  const o = normalRepo('orders', '88-order-totals');
  record(o.dir, '.council/plans/2026-12-09-q.md', plan('Plan — q', 'draft'));
  newSubject(a.dir, 'cb');
  join(a.dir, 'cb', a.dir, [XP]);
  join(a.dir, 'cb', o.dir, ['.council/plans/2026-12-09-q.md']);
  const body = text(mainOf(page(a.dir, a.dir, 'cb')));
  assert.ok(body.includes('Plan — x: 1 of 4 checked'));
  assert.ok(body.includes('Approve Plan — q at its gate, in orders, then execute it.'));
});

test('Step 4: the oldest plan not complete drives; the older approved plan beats the newer draft, both stay listed', () => {
  const files = { '.council/plans/2026-12-05-a.md': plan('Plan — a', 'approved'), '.council/plans/2026-12-09-b.md': plan('Plan — b', 'draft') };
  const { html } = solo(files);
  const body = text(mainOf(html));
  assert.ok(body.includes('Execute the plan, in invoices.'));
  assert.ok(body.includes('Plan — a: progress unknown (no step list)') && body.includes('Plan — b: progress unknown (no step list)'));
  assert.match(fold(html, 'Plans'), /Plan — a[\s\S]*Plan — b/);
  assert.ok(html.includes('<summary><span data-t="groups.plan">Plans</span> (2)</summary>'));
});

test('Step 4: a fully checked older plan yields to the newer draft; one box left it drives through the progress row', () => {
  const draft = { '.council/plans/2026-12-09-b.md': plan('Plan — b', 'draft') };
  const done = text(mainOf(solo({ [XP]: xPlan(4), ...draft }).html));
  assert.ok(done.includes('Approve Plan — b at its gate, in invoices, then execute it.'));
  const open = text(mainOf(solo({ [XP]: xPlan(3), ...draft }).html));
  assert.ok(open.includes('Work is in progress in invoices: Plan — x is at 3 of 4 checked.'));
  assert.ok(!open.includes('Approve Plan — b'));
});

test('Step 4: every plan executed, the newest drives; a same-date pair, the .council/ plan first', () => {
  const done = text(mainOf(solo({ '.council/plans/2026-12-05-a.md': plan('Plan — a', 'executed'), '.council/plans/2026-12-09-b.md': plan('Plan — b', 'executed') }).html));
  assert.ok(done.includes('Review 412-invoice-dates before merge, in invoices.'));
  const tie = text(mainOf(solo({ '.council/plans/2026-12-09-c.md': plan('Plan — c', 'draft'), 'docs/superpowers/plans/2026-12-09-d.md': '# Plan — d\n\n' + boxes(4, 1) }).html));
  assert.ok(tie.includes('Approve Plan — c at its gate, in invoices, then execute it.'));
});

test('Step 4: a checkbox plan at 1 of 4 gives the progress row without a prompt; at 4 of 4 the row does not match', () => {
  const part = mainOf(solo({ [XP]: xPlan(1) }).html);
  assert.ok(text(part).includes('Work is in progress in invoices: Plan — x is at 1 of 4 checked.'));
  assert.ok(!part.includes('id="prompt"'));
  const all = text(mainOf(solo({ [XP]: xPlan(4) }).html));
  assert.ok(!all.includes('Work is in progress'));
  assert.ok(all.includes('A human is needed here: no team skill step is left before the merge, which is yours.'));
});

test('Step 4: the Records tab groups specs and documents, and reads none yet without them', () => {
  const S = 'docs/superpowers/specs/2026-12-07-s.md';
  const { html } = solo({ [S]: '# Spec — s\n', 'docs/guide.md': '# Guide\n' });
  assert.ok(html.includes('<summary><span data-t="groups.spec">Specs</span> (1)</summary>') && html.includes('<summary><span data-t="groups.document">Documents</span> (1)</summary>'));
  assert.match(fold(html, 'Specs'), /<li>Spec — s · <a href="[^"]*">docs\/superpowers\/specs\/2026-12-07-s\.md<\/a> · invoices<\/li>/);
  assert.match(fold(html, 'Documents'), /<li>Guide · <a href="[^"]*">docs\/guide\.md<\/a> · invoices<\/li>/);
  const none = solo({ [P]: plan('Plan — p', 'approved') }).html;
  assert.ok(none.includes('<p class="empty" data-t="emptyGroup" data-v="{&quot;name&quot;:{&quot;t&quot;:&quot;groups.spec&quot;}}">Specs — none yet</p>') && none.includes('<p class="empty" data-t="emptyGroup" data-v="{&quot;name&quot;:{&quot;t&quot;:&quot;groups.document&quot;}}">Documents — none yet</p>'));
});

// A solo journey whose repo holds a profile with the given Publication language line (null: no profile).
function soloLang(lang, files) {
  const r = normalRepo('invoices', '412-invoice-dates');
  Object.entries(files).forEach(([rel, t]) => record(r.dir, rel, t));
  if (lang) record(r.dir, '.council/project-profile.md', '## Run preferences\n- Publication language: ' + lang + ' — the user, 2026-12-09\n');
  newSubject(r.dir, 'topic');
  join(r.dir, 'topic', r.dir, Object.keys(files));
  return page(r.dir, r.dir, 'topic');
}

test('Publication language fr: every label of the page is French, prompts and paths stay as they are', () => {
  const html = soloLang('fr', { [P]: plan('Plan — p', 'approved') });
  for (const w of ['<html lang="fr">', '>Vue d’ensemble</button>', '>Schémas</button>', '>Sources</button>', 'aria-label="Sections du suivi"',
    '<h2 data-t="where">Où en est-on</h2>', '<h3 data-t="state">État</h3>', '<strong data-t="inProgress">En cours</strong>', '<h3 id="next-step" data-t="next">Prochaine étape</h3>',
    'Exécutez le plan, dans invoices.</span> <span class="mark" data-t="derived">déduit</span>', 'execute .council/plans/2026-12-09-p.md with team-plan',
    'Collez-le dans une session ouverte dans ', '>Copier le prompt</button>', 'data-done="Copié"', '<h3><span data-t="progress">Avancement</span> <span class="mark" data-t="derived">déduit</span></h3>',
    '<p class="empty" data-t="emptyGroup" data-v="{&quot;name&quot;:{&quot;t&quot;:&quot;groups.decision&quot;}}">Décisions — rien pour l’instant</p>', '<h2 data-t="summary">Résumé</h2>', '<p class="empty" data-t="noDiagrams">Aucun schéma.</p>', 'Calculé le ']) {
    assert.ok(html.includes(w), w);
  }
});

test('Publication language de: the page stays English', () => {
  const html = soloLang('de', { [P]: plan('Plan — p', 'approved') });
  assert.ok(html.includes('<html lang="en">') && html.includes('>Overview</button>'));
});

test('Publication language fr: a stamp from a past year reads in French with the year', () => {
  const r = normalRepo('invoices', '412-invoice-dates');
  record(r.dir, P, plan('Plan — p', 'approved'));
  record(r.dir, '.council/project-profile.md', '## Run preferences\n- Publication language: fr — the user, 2026-12-09\n');
  newSubject(r.dir, 'topic');
  join(r.dir, 'topic', r.dir, [P]);
  const sha = git(r.dir, 'rev-parse', 'HEAD');
  record(r.dir, '.council/journeys/topic/journey.md', ['# Subject topic', 'Written on 2025-12-12 at invoices ' + sha, '', '## Summary', 'Invoices carry a due date.', '', '## Expectations', '- A new invoice shows its due date.', ''].join('\n'));
  const html = page(r.dir, r.dir, 'topic');
  assert.ok(html.includes('Écrit par un agent le 12 déc. 2025 ; aucun changement depuis.'), 'stamp');
});

const DEC = '.council/decisions/2026-12-09-dates.md';
const DEC2 = '.council/decisions/2026-12-09-other.md';
const decText = '# Decision — dates\nStatus: decided 2026-12-09\n\n## Decisions\n- D1: Store the due date on the invoice.\n- D2: Round totals to whole cents.\n- Scope: both apply.\n\n## Constraints\n- D9: not a decision line.\n';
const diagramsOf = html => /<section role="tabpanel" id="panel-diagrams"[^>]*>([\s\S]*?)<\/section>/.exec(html)[1];

test('Step 2: the Diagrams tab lists the D-lines of each stored decision record, folded, derived and never stored', () => {
  const r = normalRepo('invoices', '412-invoice-dates');
  record(r.dir, DEC, decText);
  record(r.dir, DEC2, '# Decision — other\nStatus: decided 2026-12-09\n\nNo decision lines here.\n');
  newSubject(r.dir, 'topic');
  join(r.dir, 'topic', r.dir, [DEC, DEC2]);
  const html = page(r.dir, r.dir, 'topic');
  const dia = diagramsOf(html);
  for (const w of ['<h2 data-t="tech">Technical choices</h2>', '<h3><span data-t="fromRecords">From the decision records</span> <span class="mark" data-t="derived">derived</span></h3>', '<summary>Decision — dates · invoices (2)</summary>',
    '<li id="dl-1-D1"><span class="letter">D1</span> Store the due date on the invoice.</li>']) assert.ok(dia.includes(w), w);
  assert.ok(!dia.includes('D9') && !dia.includes('Scope') && !dia.includes('No diagrams.') && !dia.includes('<details open'));
  assert.ok(!/<summary>[^<]*Decision — other/.test(dia));
  assert.ok(!/<section role="tabpanel" id="panel-overview"[^>]*>([\s\S]*?)<\/section>/.exec(html)[1].includes('dl-'));
  assert.ok(!fs.readFileSync(path.join(r.dir, '.council/journeys/topic/subject.json'), 'utf8').includes('"decisions"'));
  assert.ok(fs.readFileSync(path.join(SKILLS, 'team-journey', 'page.html'), 'utf8').includes('a[href^="#dl-"]'));
});

test('Step 2: Publication language fr names the D-lines block in French', () => {
  const r = normalRepo('invoices', '412-invoice-dates');
  record(r.dir, DEC, decText);
  record(r.dir, '.council/project-profile.md', '## Run preferences\n- Publication language: fr — the user, 2026-12-09\n');
  newSubject(r.dir, 'topic');
  join(r.dir, 'topic', r.dir, [DEC]);
  const dia = diagramsOf(page(r.dir, r.dir, 'topic'));
  assert.ok(dia.includes('<h2 data-t="tech">Choix techniques</h2>') && dia.includes('Tirés des décisions</span> <span class="mark" data-t="derived">déduit</span>'));
});

test('Step 2: decisionLines returns the D-lines between ## Decisions and the next heading', () => {
  const { decisionLines } = require(path.join(SKILLS, 'team-journey', 'authored.js'));
  assert.deepStrictEqual(decisionLines(decText), [{ id: 'D1', text: 'Store the due date on the invoice.' }, { id: 'D2', text: 'Round totals to whole cents.' }]);
});

// The reader's language switch: the server's labels carry their key, params and date, and both tables ride along.
const tablesOf = html => JSON.parse(/<script type="application\/json" id="strings">([\s\S]*?)<\/script>/.exec(html)[1]);
const i18n = html => vm.runInNewContext(/\/\*I18N-START\*\/([\s\S]*?)\/\*I18N-END\*\//.exec(html)[1] + '\n({ lookup, fillT, dateLocale, formatDate, pickLang, writeMode })');
const labelled = html => [...html.matchAll(/<([a-z0-9]+)(\s[^>]*?data-t="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/g)].map(m => ({ key: m[3], attrs: m[2], inner: m[4] }));
const flat = (o, p) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, (p || '') + k + '.') : [(p || '') + k]));
const STOPPED = { [P]: plan('Plan — p', 'stopped — final rerun red'), '.council/reviews/2026-12-10-r.md': '# Review — r\n', '.council/refactors/2026-12-10-x.md': '# Refactor — x\n' };

test('Language switch: the header holds a Language group, EN and FR, the Publication language pressed', () => {
  const en = soloLang(null, { [P]: plan('Plan — p', 'approved') });
  assert.ok(/<header>[\s\S]*<div role="group" aria-labelledby="sw-lang">[\s\S]*<\/header>/.test(en));
  assert.ok(en.includes('<span id="sw-lang" class="sw-label" data-t="language">Language</span>'));
  assert.ok(en.includes('<button type="button" lang="en" data-lang="en" aria-pressed="true">EN</button>'));
  assert.ok(en.includes('<button type="button" lang="fr" data-lang="fr" aria-pressed="false">FR</button>'));
  const fr = soloLang('fr', { [P]: plan('Plan — p', 'approved') });
  assert.ok(fr.includes('<span id="sw-lang" class="sw-label" data-t="language">Langue</span>'));
  assert.ok(fr.includes('<button type="button" lang="fr" data-lang="fr" aria-pressed="true">FR</button>'));
  assert.ok(fr.includes('<button type="button" lang="en" data-lang="en" aria-pressed="false">EN</button>'));
});

test('Language switch: every data-t key is in both embedded tables, which hold the same keys; the JSON holds no </', () => {
  for (const html of [soloLang(null, STOPPED), soloLang('fr', STOPPED)]) {
    const json = /<script type="application\/json" id="strings">([\s\S]*?)<\/script>/.exec(html)[1];
    assert.ok(!json.includes('</'));
    const { en, fr } = tablesOf(html);
    const { lookup } = i18n(html);
    const keys = labelled(html).map(l => l.key);
    assert.ok(keys.length > 20, String(keys.length));
    keys.forEach(k => assert.ok(typeof lookup(en, k) === 'string' && typeof lookup(fr, k) === 'string', k));
    assert.deepStrictEqual(flat(en).sort(), flat(fr).sort());
  }
});

test('Language switch: the I18N region fills a template with params and gives each language its date locale', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'approved') });
  const { fillT, dateLocale, formatDate, pickLang } = i18n(html);
  assert.strictEqual(fillT('Stopped in {member}', { member: 'invoices' }, {}), 'Stopped in invoices');
  assert.strictEqual(fillT('{title}: {x} of {n} checked', { title: 'Plan', x: 1, n: 4 }, {}), 'Plan: 1 of 4 checked');
  assert.strictEqual(fillT('{name} — none yet', { name: { t: 'groups.plan' } }, { groups: { plan: 'Plans' } }), 'Plans — none yet');
  assert.strictEqual(fillT('keeps {other}', {}, {}), 'keeps {other}');
  assert.strictEqual(dateLocale('fr'), 'fr-FR');
  assert.strictEqual(dateLocale('en'), 'en-GB');
  assert.strictEqual(formatDate('2025-12-12', 'fr', true), '12 déc. 2025');
  assert.strictEqual(formatDate('2025-12-12', 'en', false), '12 Dec');
  assert.deepStrictEqual([pickLang('fr', 'en'), pickLang('de', 'en'), pickLang(null, 'fr')], ['fr', 'en', 'fr']);
});

test('Language switch: each data-t text is the table string of the default language filled with its data-v params', () => {
  for (const [lang, html] of [['en', soloLang(null, STOPPED)], ['fr', soloLang('fr', STOPPED)]]) {
    const T = tablesOf(html)[lang];
    const { lookup, fillT, formatDate } = i18n(html);
    const all = labelled(html);
    assert.ok(all.some(l => /data-v=/.test(l.attrs)) && all.some(l => /data-d=/.test(l.attrs)));
    all.forEach(l => {
      const v = /data-v="([^"]*)"/.exec(l.attrs);
      const vars = v ? JSON.parse(text(v[1])) : {};
      const want = fillT(lookup(T, l.key), vars, T);
      assert.strictEqual(/data-raw/.test(l.attrs) ? l.inner : text(l.inner), want, l.key);
      const d = /data-d="([^"]*)"/.exec(l.attrs);
      if (d) assert.strictEqual(formatDate(d[1], lang, /\sdata-y\b/.test(l.attrs)), vars.date, l.key);
    });
  }
});

test('Language switch: no id appears twice, the next-step link and the tabs stay', () => {
  for (const html of [soloLang(null, STOPPED), soloLang('fr', STOPPED)]) {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.deepStrictEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
    assert.ok(html.includes('href="#next-step"') && (html.match(/<button type="button" role="tab"/g) || []).length === 3);
  }
});

test('Theme switch: the header holds a Theme group with Light and Dark, in the page language', () => {
  const en = soloLang(null, { [P]: plan('Plan — p', 'approved') });
  assert.ok(/<header>[\s\S]*<div role="group" aria-labelledby="sw-theme">[\s\S]*<\/header>/.test(en));
  assert.ok(en.includes('<span id="sw-theme" class="sw-label" data-t="theme">Theme</span>'));
  assert.ok(en.includes('<button type="button" data-theme="light" aria-pressed="false" data-t="light">Light</button>'));
  assert.ok(en.includes('<button type="button" data-theme="dark" aria-pressed="false" data-t="dark">Dark</button>'));
  const fr = soloLang('fr', { [P]: plan('Plan — p', 'approved') });
  for (const w of ['data-t="theme">Thème</span>', 'data-t="light">Clair</button>', 'data-t="dark">Sombre</button>']) assert.ok(fr.includes(w), w);
});

test('Theme switch: the THEME region, before the page body, maps a stored pick or the system preference to data-view-theme', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'approved') });
  assert.ok(html.indexOf('/*THEME-START*/') > html.indexOf('<body>') && html.indexOf('/*THEME-START*/') < html.indexOf('<main>'));
  const { themeOf } = vm.runInNewContext(/\/\*THEME-START\*\/([\s\S]*?)\/\*THEME-END\*\//.exec(html)[1] + '\n({ themeOf })');
  assert.strictEqual(themeOf('light', false), 'light');
  assert.strictEqual(themeOf('dark', true), null);
  assert.strictEqual(themeOf(null, true), 'light');
  assert.strictEqual(themeOf(null, false), null);
  assert.strictEqual(themeOf('blue', true), 'light');
});

test('Storage: the STORAGE region gives null, never a throw, where localStorage is null or throws', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'approved') });
  const region = /\/\*STORAGE-START\*\/([\s\S]*?)\/\*STORAGE-END\*\//.exec(html)[1];
  const using = window => vm.runInNewContext(region + '\n({ load, save })', { window });
  const none = using({ localStorage: null });
  assert.strictEqual(none.load('journey-lang'), null);
  none.save('journey-lang', 'fr');
  const boom = name => using({ get localStorage() { throw Object.assign(new Error('x'), { name }); } });
  for (const name of ['SecurityError', 'TypeError']) assert.strictEqual(boom(name).load('k'), null);
  const bad = using({ localStorage: { getItem() { throw new TypeError('x'); }, setItem() { throw new TypeError('x'); } } });
  assert.strictEqual(bad.load('k'), null);
  bad.save('k', 'v');
  const kept = {};
  const ok = using({ localStorage: { getItem: k => kept[k] || null, setItem: (k, v) => { kept[k] = v; } } });
  ok.save('journey-lang', 'fr');
  assert.strictEqual(ok.load('journey-lang'), 'fr');
});

test('Language switch: only a key of the client-side raw set is refilled as markup, whatever the element is marked', () => {
  const { html } = solo({ [P]: plan('Plan — p', 'approved') });
  const { writeMode } = i18n(html);
  assert.strictEqual(writeMode('n8'), 'html');
  assert.strictEqual(writeMode('summary', true), 'text');
  assert.strictEqual(writeMode('fromPlan', true), 'text');
});

// A member whose plan P has a run started by run.js in its worktree, taken by `moves` (run.js argument lists) to a state; the page.
const RUN_JS = path.join(SKILLS, 'team-protocol', 'run.js');
const runPlan = status => plan('Plan — p', status, '## Steps\n1. First — Size: S.\n\n## Execution economy\n- Batches: [1]\n');
function withRun(status, moves) {
  const r = normalRepo('invoices', '412-invoice-dates');
  record(r.dir, P, runPlan(status));
  newSubject(r.dir, 'topic');
  join(r.dir, 'topic', r.dir, [P]);
  for (const args of [['init', P], ...moves]) {
    const o = require('node:child_process').spawnSync(process.execPath, [RUN_JS, ...args, '--root', r.dir], { cwd: r.dir, encoding: 'utf8' });
    assert.ok([0, 1, 3].includes(o.status), args.join(' ') + ': ' + o.stdout + o.stderr);
  }
  const state = JSON.parse(fs.readFileSync(path.join(r.dir, '.council/runs/2026-12-09-p-exec/run.json'), 'utf8')).state;
  return { state, html: page(r.dir, r.dir, 'topic') };
}
const headline = (html, key, member) => '<strong data-t="' + key + '" data-v="{&quot;member&quot;:&quot;' + member + '&quot;}">';
const GATE = ['gate', 'other', '1', '--ask', 'q', '--options', 'a,b'];

test('E10: a member whose run waits at a gate → headline Waiting on you in invoices; both languages hold the key', () => {
  const { state, html } = withRun('approved', [['next'], GATE]);
  assert.strictEqual(state, 'waiting-on-you');
  assert.ok(mainOf(html).includes(headline(html, 'waitingOnYou', 'invoices') + 'Waiting on you in invoices</strong>'));
  const { en, fr } = tablesOf(html);
  assert.strictEqual(en.waitingOnYou, 'Waiting on you in {member}');
  assert.strictEqual(fr.waitingOnYou, 'Vous attend dans {member}');
});

test('E10: a run stopped by stop --after → headline Stopped on request; a blocked run → Blocked in invoices', () => {
  const s = withRun('approved', [['next'], ['stop', '--now']]);
  assert.strictEqual(s.state, 'stopped');
  assert.ok(mainOf(s.html).includes(headline(s.html, 'runStopped', 'invoices') + 'Stopped on request in invoices</strong>'));
  assert.strictEqual(tablesOf(s.html).fr.runStopped, 'Arrêté à votre demande dans {member}');
  const b = withRun('approved', [['next'], ['blocked', '1', 'denied: gh pr view']]);
  assert.strictEqual(b.state, 'blocked');
  assert.ok(mainOf(b.html).includes(headline(b.html, 'runBlocked', 'invoices') + 'Blocked in invoices</strong>'));
  assert.strictEqual(tablesOf(b.html).fr.runBlocked, 'Bloqué dans {member}');
});

test('K15: Status: stopped — final rerun red with a waiting run.json → Stopped in invoices, as today', () => {
  const { state, html } = withRun('stopped — final rerun red', [['next'], GATE]);
  assert.strictEqual(state, 'waiting-on-you');
  assert.ok(mainOf(html).includes(headline(html, 'stoppedIn', 'invoices') + 'Stopped in invoices</strong>'));
  assert.ok(!mainOf(html).includes('waitingOnYou'));
});

test('K15: Status: executed with a leftover waiting run.json → the executed headline', () => {
  const { state, html } = withRun('executed', [['next'], GATE]);
  assert.strictEqual(state, 'waiting-on-you');
  assert.ok(mainOf(html).includes('<strong data-t="executed">Executed</strong>'));
  assert.ok(!mainOf(html).includes('waitingOnYou'));
});
