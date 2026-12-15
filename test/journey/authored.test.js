const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { git, record, normalRepo, run, figureSvg, archSvg, techMd, journeyMd, writeJourney } = require('./helpers.js');

const REPO = path.join(__dirname, '..', '..');
const SLUG = 'invoice-dates';
const year = new Date().getUTCFullYear();

// Two members built through the app's own commands: invoices and orders, each a normal clone with one commit.
function subject() {
  const r = normalRepo('invoices', '412-invoice-dates');
  const o = normalRepo('orders', '88-order-totals');
  assert.strictEqual(run('new', [SLUG, 'Invoice due dates'], r.dir).code, 0);
  for (const d of [r.dir, o.dir]) assert.strictEqual(run('add', [SLUG, d, '--confirm'], r.dir).code, 0);
  const folder = path.join(r.dir, '.council', 'journeys', SLUG);
  const stamps = [['invoices', git(r.dir, 'rev-parse', 'HEAD')], ['orders', git(o.dir, 'rev-parse', 'HEAD')]];
  return { r, o, folder, stamps };
}
const check = s => run('check', [SLUG], s.r.dir);
const page = s => {
  const r = run('page', [SLUG], s.r.dir);
  assert.strictEqual(r.code, 0, r.out + r.err);
  return fs.readFileSync(r.lines[0], 'utf8');
};
const panel = (html, k) => new RegExp('<section role="tabpanel" id="panel-' + k + '"[^>]*>([\\s\\S]*?)</section>').exec(html)[1];
const lineOf = (md, needle) => md.split('\n').findIndex(l => l.includes(needle)) + 1;

test('the full source passes check with exit 0 and a stale line', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps));
  const r = check(s);
  assert.strictEqual(r.code, 0, r.out);
  assert.strictEqual(r.out, 'stale: 0 later changes since ' + new Date().toISOString().slice(0, 10));
});

test('check without a journey.md exits 2 naming the folder', () => {
  const s = subject();
  const r = check(s);
  assert.strictEqual(r.code, 2);
  assert.strictEqual(r.out, 'journey.md missing in ' + s.folder);
});

test('E6: a stamp in the current year, then six later commits, heads the Summary and the Diagrams panel', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps, year + '-01-12'));
  for (let i = 0; i < 6; i++) git(s.r.dir, 'commit', '--allow-empty', '-q', '-m', 'later ' + i);
  const html = page(s);
  const stamp = 'Written by an agent on 12 Jan, before 6 later commit(s) on the member branches.';
  const over = panel(html, 'overview');
  assert.ok(over.includes('<p class="stamp" data-t="stampLater" data-v="{&quot;n&quot;:6,&quot;date&quot;:&quot;12 Jan&quot;}" data-d="' + year + '-01-12">' + stamp + '</p>'), 'overview stamp');
  assert.ok(over.indexOf('class="stamp"') < over.indexOf('<h2 data-t="summary">Summary</h2>'), 'stamp above the Summary');
  const dia = panel(html, 'diagrams');
  assert.ok(dia.includes('<p class="stamp" data-t="stampLater" data-v="{&quot;n&quot;:6,&quot;date&quot;:&quot;12 Jan&quot;}" data-d="' + year + '-01-12">' + stamp + '</p>'), 'diagrams stamp');
  assert.match(dia, /<svg[^>]*aria-labelledby="cap-1-d"/);
  assert.ok(dia.includes('<figcaption id="cap-1-d">Swimlane: issue an invoice, invoices to orders</figcaption>'));
  assert.ok(!dia.includes('<?xml'));
  assert.strictEqual(check(s).lines.pop(), 'stale: 6 later changes since ' + year + '-01-12');
});

test('E6: a stamp in a past year shows the year; one later change, and none, read in the singular and as no later change', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps, (year - 1) + '-12-12'));
  assert.ok(panel(page(s), 'overview').includes('Written by an agent on 12 Dec ' + (year - 1) + '; no later change.</p>'));
  git(s.r.dir, 'commit', '--allow-empty', '-q', '-m', 'later');
  assert.ok(panel(page(s), 'overview').includes('Written by an agent on 12 Dec ' + (year - 1) + ', before 1 later commit(s) on the member branches.</p>'));
});

// One broken line each: the mutation, the line it must be reported at (computed from the mutated text), the message word.
const RULES = [
  ['a ## Sections heading', md => md.replace('## Notes', '## Sections'), '## Sections', /Sections/],
  ['choices lettered A, C', md => md.replace(/- \*\*B\*\*.*\n/, ''), '**C**', /choice|letter/i],
  ['a merge card naming billing', md => md.replace('2. **orders**', '2. **billing**'), '**billing**', /billing/],
  ['a contracts row that is neither yes nor no', md => md.replace('## Notes', '| a | b | maybe |\n\n## Notes').replace('no |\n\n', 'no |\n'), '| a | b | maybe |', /yes|no/],
];
for (const [name, mutate, needle, msg] of RULES) {
  test('rule: ' + name + ' fails with its line', () => {
    const s = subject();
    const md = mutate(journeyMd(s.stamps));
    writeJourney(s.folder, md);
    const r = check(s);
    assert.strictEqual(r.code, 1, r.out);
    const hit = r.lines.find(l => l.startsWith('journey.md:' + lineOf(md, needle) + ': '));
    assert.ok(hit, 'a failure at line ' + lineOf(md, needle) + ' in:\n' + r.out);
    assert.match(hit, msg);
  });
}

test('rule: a stamp sha never committed fails at line 2', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd([['invoices', 'deadbeefdeadbeef'], s.stamps[1]]));
  const r = check(s);
  assert.strictEqual(r.code, 1);
  assert.ok(r.lines.includes('journey.md:2: stamp: invoices deadbee is not a commit in invoices'), r.out);
});

test('rule: a stamp naming no member fails at line 2', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd([['billing', s.stamps[0][1]]]));
  const r = check(s);
  assert.strictEqual(r.code, 1);
  assert.ok(r.lines.some(l => l.startsWith('journey.md:2: ') && l.includes('billing')), r.out);
});

test('rule: no ## Summary fails', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps).replace(/## Summary[\s\S]*?(?=## Expectations)/, ''));
  const r = check(s);
  assert.strictEqual(r.code, 1);
  assert.match(r.out, /Summary/);
});

const FIGURES = [
  ['a figure 1200 wide', n => figureSvg(n, 'Swimlane: wide').replace('0 0 800 200', '0 0 1200 200'), /1200/],
  ['a figure without xmlns', n => figureSvg(n, 'Swimlane: bare').replace(' xmlns="http://www.w3.org/2000/svg"', ''), /xmlns/],
  ['a figure with <script', n => figureSvg(n, 'Swimlane: script').replace('</svg>', '<script>alert(1)</script></svg>'), /script/i],
  ['a figure with an onload= attribute', n => figureSvg(n, 'Swimlane: load', ' onload="x()"'), /event attribute/],
  ['a figure with <foreignObject', n => figureSvg(n, 'Swimlane: foreign').replace('</svg>', '<foreignObject><p>x</p></foreignObject></svg>'), /foreignObject/i],
  ['a figure with href="https://…"', n => figureSvg(n, 'Swimlane: link').replace('</svg>', '<a href="https://example.com/x"><text x="5" y="5" font-size="12">x</text></a></svg>'), /href/i],
];
for (const [name, make, msg] of FIGURES) {
  test('figure: ' + name + ' fails check at the scenario\'s figure line', () => {
    const s = subject();
    const md = journeyMd(s.stamps);
    writeJourney(s.folder, md, [make(1), figureSvg(2, 'Swimlane: settle an order, orders to invoices')]);
    const r = check(s);
    assert.strictEqual(r.code, 1, r.out);
    const hit = r.lines.find(l => l.startsWith('journey.md:' + lineOf(md, '(figure-1.svg)') + ': '));
    assert.ok(hit, r.out);
    assert.match(hit, /figure-1\.svg/);
    assert.match(hit, msg);
  });
}

test('rule: a missing figure file fails', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps));
  fs.rmSync(path.join(s.folder, 'figure-2.svg'));
  const r = check(s);
  assert.strictEqual(r.code, 1);
  assert.match(r.out, /figure-2\.svg/);
});

test('K12: choices, merge cards and contracts render as a list, a strip and a table; KS3 and figures.md hold', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps));
  const html = page(s);
  const dia = panel(html, 'diagrams');
  const choices = /<ul class="choices">([\s\S]*?)<\/ul>/.exec(dia)[1];
  assert.strictEqual(choices.match(/<li>/g).length, 3);
  assert.ok(choices.includes('instead of'));
  assert.strictEqual(/<ol class="merge">([\s\S]*?)<\/ol>/.exec(dia)[1].match(/<li>/g).length, 3);
  assert.strictEqual(html.match(/<table>/g).length, 1);
  assert.strictEqual(/<tbody>([\s\S]*?)<\/tbody>/.exec(html)[1].match(/<tr>/g).length, 2);
  assert.ok(html.includes('✓ checked') && html.includes('not checked'));
  assert.ok(!/url\((?!#)/.test(html));
  const ids = html.match(/\bid="([^"]+)"/g);
  assert.strictEqual(new Set(ids).size, ids.length, 'no id repeats');
  assert.ok(html.includes('id="ah-1-d"') && html.includes('id="ah-2-d"'));
  const unchanged = spawnSync('git', ['-C', REPO, 'diff', '--quiet', '--', 'skills/team-view/figures.md']);
  assert.strictEqual(unchanged.status, 0);
});

test('Overview opens on the story: stamp, Summary, Expectations, first scenario, Choices, then Where it stands; the rest stays in Diagrams', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps));
  const html = page(s);
  const over = panel(html, 'overview');
  const at = ['class="stamp"', '<h2 data-t="summary">Summary</h2>', '<h2 data-t="expectations">Expectations</h2>', '<h2>Issue an invoice</h2>', '<figure>', '<p class="muted" data-t="moreScenario">1 more scenario on the Diagrams tab.</p>', '<h2 data-t="choices">Choices</h2>', '<h2 data-t="where">Where it stands</h2>', '<h3 data-t="state">State</h3>', '<h3 id="next-step" data-t="next">Next step</h3>', '<h3><span data-t="progress">Progress'].map(n => over.indexOf(n));
  assert.ok(at.every(i => i >= 0), JSON.stringify(at));
  assert.deepStrictEqual(at, [...at].sort((x, y) => x - y));
  ['Settle an order', 'Merge order', 'Contracts'].forEach(n => assert.ok(!over.includes(n), n + ' stays out of Overview'));
  const dia = panel(html, 'diagrams');
  ['<h3>Issue an invoice</h3>', '<h3>Settle an order</h3>', '<h2 data-t="merge">Merge order</h2>', '<h2 data-t="contracts">Contracts</h2>'].forEach(n => assert.ok(dia.includes(n), n));
  assert.ok(html.includes('id="ah-1-o"') && html.includes('id="ah-1-d"') && html.includes('url(#ah-1-o)') && html.includes('url(#ah-1-d)'));
  const ids = html.match(/\bid="([^"]+)"/g);
  assert.strictEqual(new Set(ids).size, ids.length, 'no id repeats');
});

test('the more-scenarios line reads for one, two and three scenarios', () => {
  const one = subject();
  writeJourney(one.folder, journeyMd(one.stamps).replace(/### Settle an order\n.*\n.*\n\n/, ''), [figureSvg(1, 'Swimlane: issue an invoice, invoices to orders')]);
  assert.ok(!panel(page(one), 'overview').includes('more scenario'));
  const three = subject();
  const md = journeyMd(three.stamps).replace('## Choices', '### Close the month\nThe month is closed.\n![Swimlane: close the month, orders to invoices](figure-3.svg)\n\n## Choices');
  writeJourney(three.folder, md, [1, 2, 3].map(n => figureSvg(n, 'Swimlane: figure ' + n)));
  assert.ok(panel(page(three), 'overview').includes('<p class="muted" data-t="moreScenarios" data-v="{&quot;n&quot;:2}">2 more scenarios on the Diagrams tab.</p>'));
});

test('each figure root has one role img, an aria-labelledby naming its figcaption, and no aria-label, in both tabs', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps));
  const html = page(s);
  [['overview', 'o'], ['diagrams', 'd']].forEach(([k, suf]) => {
    const p = panel(html, k);
    const root = /<svg\b[^>]*>/.exec(p)[0];
    assert.strictEqual(root.match(/role="img"/g).length, 1, root);
    assert.ok(!root.includes('aria-label='), root);
    const cap = /aria-labelledby="([^"]+)"/.exec(root)[1];
    assert.strictEqual(cap, 'cap-1-' + suf);
    assert.ok(p.includes('<figcaption id="' + cap + '">Swimlane: issue an invoice, invoices to orders</figcaption>'));
    const names = root.match(/\s([a-z:-]+)=/g);
    assert.strictEqual(new Set(names).size, names.length, 'no attribute twice: ' + root);
  });
});

test('Bad source: page exits 1, prints the check lines on stdout, writes no page; check still exits 1', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps).replace(/## Summary[\s\S]*?(?=## Expectations)/, ''));
  const r = run('page', [SLUG], s.r.dir);
  assert.strictEqual(r.code, 1);
  assert.match(r.lines[0], /^journey\.md:\d+: /);
  assert.ok(!fs.existsSync(path.join(s.folder, SLUG + '.html')));
  assert.strictEqual(check(s).code, 1);
});

test('a fresh and a stale stamp carry no ask to the human; the stamp ends with a full stop', () => {
  const s = subject();
  writeJourney(s.folder, journeyMd(s.stamps));
  const fresh = page(s);
  const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  assert.ok(fresh.includes('<p class="stamp" data-t="stampFresh" data-v="{&quot;date&quot;:&quot;' + day + '&quot;}" data-d="' + new Date().toISOString().slice(0, 10) + '">Written by an agent on ' + day + '; no later change.</p>'));
  assert.ok(!fresh.includes('Ask team-journey') && !fresh.includes('Nothing written yet'));
  git(s.r.dir, 'commit', '--allow-empty', '-q', '-m', 'later');
  assert.ok(!page(s).includes('Ask team-journey'));
});

// Step 3: technical choices. The decision and a plan reach the subject through `add --confirm`.
const DEC = '.council/decisions/2026-12-09-invoice-dates.md';
const PLAN = '.council/plans/2026-12-09-p.md';
const decText = '# Decision — dates\nStatus: decided 2026-12-09\n\n## Decisions\n- D1: Store the due date on the invoice.\n- D2: Round totals to whole cents.\n- Scope: both apply.\n';
function techSubject(lang) {
  const s = subject();
  record(s.r.dir, DEC, decText);
  record(s.r.dir, PLAN, '# Plan — p\nStatus: approved\n\n### Step 1 — a\n');
  if (lang) record(s.r.dir, '.council/project-profile.md', '## Run preferences\n- Publication language: ' + lang + ' — the user, 2026-12-09\n');
  assert.strictEqual(run('add', [SLUG, s.r.dir, '--confirm', DEC, PLAN], s.r.dir).code, 0);
  return s;
}
const withTech = (s, mutate, svg) => {
  const md = (mutate || (x => x))(journeyMd(s.stamps).replace('## Merge order', techMd(DEC) + '\n## Merge order'));
  writeJourney(s.folder, md, [figureSvg(1, 'Swimlane: issue an invoice, invoices to orders'), figureSvg(2, 'Swimlane: settle an order, orders to invoices'), svg || archSvg(3, ['T1', 'T2'])]);
  return md;
};

test('Step 3: a source with technical choices passes check with stale 0', () => {
  const s = techSubject();
  withTech(s);
  const r = check(s);
  assert.strictEqual(r.code, 0, r.out);
  assert.strictEqual(r.out, 'stale: 0 later changes since ' + new Date().toISOString().slice(0, 10));
});

const TECH_RULES = [
  ['T2 renamed T3', md => md.replace('**T2**', '**T3**'), '**T3**', /T1, T2, T3 in order: found T3, expected T2/, null],
  ['D2 renamed D9', md => md.replace('md` D2', 'md` D9'), '**T2**', /cites D9, which .* does not have under ## Decisions/, null],
  ['a path no record stores', md => md.replace(DEC + '` D1', '.council/decisions/nope.md` D1'), '**T1**', /not a stored record/, null],
  ['a heading the record lacks', md => md.replace('md` D1', 'md` § Due dates'), '**T1**', /has no heading for/, null],
  ['a marker without a line', md => md, 'figure-3.svg)', /marker T3 has no technical choice line/, archSvg(3, ['T1', 'T2', 'T3'])],
  ['a line without a marker', md => md, '**T2**', /T2 has no marker in figure-3\.svg/, archSvg(3, ['T1'])],
  ['a figure cited twice', md => md.replace('(figure-3.svg)', '(figure-1.svg)'), 'Architecture: invoices', /figure-1\.svg is cited twice/, null],
  ['a line without its source', md => md.replace(' — from `' + DEC + '` D1', ''), '**T1**', /technical choice must read/, null],
  ['the section above Choices', md => { const t = techMd(DEC); return md.replace(t + '\n', '').replace('## Choices', t + '\n## Choices'); }, '## Choices', /out of order/, null],
  ['a D-id on a plan', md => md.replace(DEC + '` D1', PLAN + '` D1'), '**T1**', /not a decision record/, null],
];
for (const [name, mutate, needle, msg, svg] of TECH_RULES) {
  test('Step 3 rule: ' + name + ' fails at its line', () => {
    const s = techSubject();
    const md = withTech(s, mutate, svg);
    const r = check(s);
    assert.strictEqual(r.code, 1, r.out);
    const hit = r.lines.find(l => l.startsWith('journey.md:' + lineOf(md, needle) + ': ') && msg.test(l));
    assert.ok(hit, 'a failure at line ' + lineOf(md, needle) + ' in:\n' + r.out);
  });
}

test('Step 3: the Diagrams tab holds the figure and the choices between Choices and Merge order; Overview holds a pointer', () => {
  const s = techSubject();
  withTech(s);
  const html = page(s);
  const dia = panel(html, 'diagrams');
  const at = (key, h) => dia.indexOf('<h2 data-t="' + key + '">' + h + '</h2>');
  assert.ok(at('choices', 'Choices') >= 0 && at('choices', 'Choices') < at('tech', 'Technical choices') && at('tech', 'Technical choices') < at('merge', 'Merge order'));
  assert.strictEqual((dia.match(/<ul class="choices tech">[\s\S]*?<\/ul>/)[0].match(/<li id="tc-/g) || []).length, 2);
  assert.ok(dia.includes('<a href="#dl-1-D1">D1</a>') && dia.includes('id="ah-3-d"'));
  assert.ok(dia.includes('aria-labelledby="cap-t-d"') && dia.includes('<figcaption id="cap-t-d">Architecture: invoices and orders</figcaption>'));
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.strictEqual(new Set(ids).size, ids.length, 'ids unique');
  const over = panel(html, 'overview');
  assert.ok(over.includes('<p class="muted" data-t="techMoreN" data-v="{&quot;n&quot;:2}">2 technical choices on the Diagrams tab.</p>') && !over.includes('tc-'));
});

test('Step 3: one technical choice reads in the singular', () => {
  const s = techSubject();
  withTech(s, md => md.replace(/- \*\*T2\*\*.*\n/, ''), archSvg(3, ['T1']));
  assert.ok(panel(page(s), 'overview').includes('1 technical choice on the Diagrams tab.'));
});

test('Step 3: Publication language fr labels the technical choices in French', () => {
  const s = techSubject('fr');
  withTech(s);
  const html = page(s);
  assert.ok(panel(html, 'diagrams').includes('<span data-t="insteadOf" data-v="{&quot;x&quot;:&quot;computing it from the order&quot;}">plutôt que computing it from the order</span>') && panel(html, 'diagrams').includes('d’après</span> <code>'));
  assert.ok(panel(html, 'overview').includes('2 choix techniques dans l’onglet Schémas.'));
});

test('Step 3: authored technical choices with no stored D-line leave no "No diagrams." and say so', () => {
  const s = subject();
  record(s.r.dir, PLAN, '# Plan — p\nStatus: approved\n\n### Step 1 — a\n');
  assert.strictEqual(run('add', [SLUG, s.r.dir, '--confirm', PLAN], s.r.dir).code, 0);
  const md = journeyMd(s.stamps).split('\n').slice(0, 3).join('\n') + '\n## Summary\nInvoices now carry a due date.\n\n## Technical choices\n'
    + '- **T1** Store the due date on the invoice — instead of computing it from the order — from `' + PLAN + '` § Step 1 — a\n';
  writeJourney(s.folder, md, []);
  const r = check(s);
  assert.strictEqual(r.code, 0, r.out);
  const dia = panel(page(s), 'diagrams');
  assert.ok(!dia.includes('No diagrams.'));
  assert.ok(dia.includes('<p class="empty" data-t="noDLines">No decision line in the stored records.</p>'));
});
