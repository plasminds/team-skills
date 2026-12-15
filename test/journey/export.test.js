const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { git, record, normalRepo, run, journeyMd, writeJourney, authorFor } = require('./helpers.js');

const P = '.council/plans/2026-12-09-p.md';
const plan = (title, status) => '# ' + title + '\nStatus: ' + status + '\n\n';
const asOf = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// One invoices member holding a stopped plan (the E4 subject); returns the repo, its subject folder and the slug.
function stopped(slug) {
  const r = normalRepo('invoices', '412-invoice-dates');
  record(r.dir, P, plan('Plan — p', 'stopped — final rerun red'));
  assert.strictEqual(run('new', [slug, 'Subject ' + slug], r.dir).code, 0);
  const added = run('add', [slug, r.dir, '--confirm', P], r.dir);
  assert.strictEqual(added.code, 0, added.out);
  return { r, folder: path.join(r.dir, '.council', 'journeys', slug), slug };
}
const exported = s => {
  authorFor(s.folder);
  const r = run('export', [s.slug], s.r.dir);
  assert.strictEqual(r.code, 0, r.out + r.err);
  const file = path.join(s.folder, s.slug + '.export.html');
  assert.strictEqual(r.lines[0], file);
  assert.match(r.lines[1], /^size: \d+ KB$/);
  return fs.readFileSync(file, 'utf8');
};
const mainOf = html => /<main>([\s\S]*)<\/main>/.exec(html)[1];

test('E7: the export says when it was exported and drops the live parts, the paths and the prompt', () => {
  const s = stopped('topic');
  const html = exported(s);
  assert.ok(html.includes('Exported ' + asOf()), 'Exported <day with year>');
  for (const bad of ['Computed on', 'id="prompt"', 'Copy prompt', 'Paste it in', 'file://', '/home/', 'up to date', 'href="#next-step"', 'Next step']) {
    assert.ok(!html.includes(bad), 'export holds ' + bad);
  }
  assert.ok(html.includes('State as of ' + asOf()));
  assert.ok(html.includes('Progress as of ' + asOf()));
  const body = mainOf(html);
  assert.match(body, /<strong data-t="stoppedIn" data-v="\{&quot;member&quot;:&quot;invoices&quot;\}">Stopped in invoices<\/strong>/);
  assert.ok(body.includes('<code>Status: stopped — final rerun red</code>'));
  assert.ok(body.includes('<code>' + P + '</code>'));
  assert.ok(!body.includes(s.r.dir), 'no worktree path');
  assert.ok(!/href="[^#]/.test(body), 'no link out of the page');
});

test('no journey.md: export exits 2 naming the folder and writes no page', () => {
  const s = stopped('topic');
  const r = run('export', [s.slug], s.r.dir);
  assert.strictEqual(r.code, 2);
  assert.strictEqual(r.lines[0], 'journey.md missing in ' + s.folder);
  assert.ok(!fs.existsSync(path.join(s.folder, s.slug + '.export.html')));
});

test('a failing journey.md: export exits 1 with one journey.md:<line> line per failure and writes no page', () => {
  const s = stopped('topic');
  const sha = git(s.r.dir, 'rev-parse', 'HEAD');
  writeJourney(s.folder, journeyMd([['invoices', sha]]).replace('## Summary\n', '## Summary\n![x](https://example.com/x.png)\n'), []);
  const r = run('export', [s.slug], s.r.dir);
  assert.strictEqual(r.code, 1);
  assert.ok(r.lines.length >= 1 && r.lines.every(l => /^journey\.md:\d+: .+/.test(l)), r.out);
  assert.ok(!fs.existsSync(path.join(s.folder, s.slug + '.export.html')));
});

test('a summary-only journey.md: the export Diagrams tab reads No diagrams.', () => {
  const s = stopped('topic');
  assert.ok(exported(s).includes('<p class="empty" data-t="noDiagrams">No diagrams.</p>'));
});

test('an authored half in the export has no rewrite line and a year on every date', () => {
  const s = stopped('topic');
  const o = normalRepo('orders', '88-order-totals');
  assert.strictEqual(run('add', [s.slug, o.dir, '--confirm'], s.r.dir).code, 0);
  const sha = git(s.r.dir, 'rev-parse', 'HEAD');
  writeJourney(s.folder, journeyMd([['invoices', sha], ['orders', git(o.dir, 'rev-parse', 'HEAD')]]));
  const body = mainOf(exported(s));
  assert.ok(body.includes('Written by an agent on ' + asOf()));
  assert.ok(!body.includes('Ask team-journey to rewrite it'));
  assert.ok(body.includes('Issue an invoice'));
});

test('a stale journey.md: the export states the later commits as a fact, with no ask', () => {
  const s = stopped('topic');
  const o = normalRepo('orders', '88-order-totals');
  assert.strictEqual(run('add', [s.slug, o.dir, '--confirm'], s.r.dir).code, 0);
  const sha = git(s.r.dir, 'rev-parse', 'HEAD');
  writeJourney(s.folder, journeyMd([['invoices', sha], ['orders', git(o.dir, 'rev-parse', 'HEAD')]], '2025-01-12'));
  git(s.r.dir, 'commit', '--allow-empty', '-q', '-m', 'later one');
  git(s.r.dir, 'commit', '--allow-empty', '-q', '-m', 'later two');
  const body = mainOf(exported(s));
  assert.ok(body.includes('Written by an agent on 12 Jan 2025, before 2 later commit(s) on the member branches.'));
  assert.ok(!body.includes('Ask team-journey to rewrite it'));
});

test('the export Where it stands holds State and Progress as of a dated year, and no Next step', () => {
  const s = stopped('topic');
  const body = mainOf(exported(s));
  const over = /<section role="tabpanel" id="panel-overview"[^>]*>([\s\S]*?)<\/section>/.exec(body)[1];
  const asOfAttrs = ' data-t="KEY" data-v="{&quot;date&quot;:&quot;' + asOf() + '&quot;}" data-d="' + new Date().toISOString().slice(0, 10) + '" data-y>';
  const at = ['<h2 data-t="where">Where it stands</h2>', '<h3' + asOfAttrs.replace('KEY', 'stateAsOf') + 'State as of ' + asOf() + '</h3>', '<h3><span' + asOfAttrs.replace('KEY', 'progressAsOf') + 'Progress as of ' + asOf() + '</span> <span class="mark" data-t="derived">derived</span></h3>'].map(n => over.indexOf(n));
  assert.ok(at.every(i => i >= 0), JSON.stringify(at));
  assert.deepStrictEqual(at, [...at].sort((x, y) => x - y));
  assert.ok(!over.includes('Next step') && !over.includes('id="prompt"'));
});

test('page after export still writes the Next step block in <slug>.html', () => {
  const s = stopped('topic');
  exported(s);
  const r = run('page', [s.slug], s.r.dir);
  assert.strictEqual(r.code, 0, r.out);
  const html = fs.readFileSync(path.join(s.folder, s.slug + '.html'), 'utf8');
  assert.ok(html.includes('<h3 id="next-step" data-t="next">Next step</h3>'));
  assert.ok(html.includes('Computed on'));
  assert.ok(fs.existsSync(path.join(s.folder, s.slug + '.export.html')));
});

test('Publication language fr: the export labels are French, with the year on every date', () => {
  const s = stopped('topic');
  record(s.r.dir, '.council/project-profile.md', '## Run preferences\n- Publication language: fr — the user, 2026-12-09\n');
  const html = exported(s);
  assert.ok(html.includes('Exporté le '));
  assert.match(html, /<h3 data-t="stateAsOf"[^>]*>État au \d{1,2} [^ ]+ \d{4}<\/h3>/);
  assert.match(html, /Avancement au \d{1,2} [^ ]+ \d{4}/);
});

test('the export carries the language switch and both tables', () => {
  const s = stopped('topic');
  const html = exported(s);
  assert.ok(/<header>[\s\S]*<div role="group" aria-labelledby="sw-lang">[\s\S]*<\/header>/.test(html));
  assert.ok(html.includes('<button type="button" lang="en" data-lang="en" aria-pressed="true">EN</button>'));
  assert.ok(html.includes('<button type="button" lang="fr" data-lang="fr" aria-pressed="false">FR</button>'));
  const { en, fr } = JSON.parse(/<script type="application\/json" id="strings">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.strictEqual(en.exported, 'Exported {date}');
  assert.strictEqual(fr.exported, 'Exporté le {date}');
  assert.ok(html.includes('/*I18N-START*/'));
});

test('the export carries the theme switch', () => {
  const html = exported(stopped('topic'));
  assert.ok(/<header>[\s\S]*<div role="group" aria-labelledby="sw-theme">[\s\S]*<\/header>/.test(html));
  assert.ok(html.includes('data-t="light">Light</button>') && html.includes('data-t="dark">Dark</button>'));
  assert.ok(html.includes('/*THEME-START*/'));
});
