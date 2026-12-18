// Builds the subject page from the computed state. Node built-ins only (KS41). Reads the design tokens by path, never requires another skill (K11, KS31).
const fs = require('node:fs');
const path = require('node:path');

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
const word = status => { const m = /^Status: ([A-Za-z]+)/.exec(status || ''); return m ? m[1].toLowerCase() : ''; };
const sha7 = sha => String(sha || '').slice(0, 7);

// The page's labels, by language. `{name}` marks a value `fill` puts in; prompts, paths, titles and the authored text are never translated.
const STRINGS = {
  en: {
    tabOverview: 'Overview', tabDiagrams: 'Diagrams', tabRecords: 'Records', tablist: 'Journey sections',
    computed: 'Computed on {date}', exported: 'Exported {date}', chipGone: 'branch gone', noneYet: 'none yet',
    stampFresh: 'Written by an agent on {date}; no later change.', stampLater: 'Written by an agent on {date}, before {n} later commit(s) on the member branches.',
    summary: 'Summary', expectations: 'Expectations', scenarios: 'Scenarios', choices: 'Choices', insteadOf: 'instead of {x}',
    moreScenario: '1 more scenario on the Diagrams tab.', moreScenarios: '{n} more scenarios on the Diagrams tab.',
    merge: 'Merge order', contracts: 'Contracts', notes: 'Notes', colLink: 'Link', colContract: 'Contract', colChecked: 'Checked', checked: '✓ checked', notChecked: 'not checked',
    noDiagrams: 'No diagrams.', where: 'Where it stands', state: 'State', stateAsOf: 'State as of {date}',
    inProgress: 'In progress', noPlan: '— no plan yet', executed: 'Executed', stoppedIn: 'Stopped in {member}', waitingOnYou: 'Waiting on you in {member}', runStopped: 'Stopped on request in {member}', runBlocked: 'Blocked in {member}', seeNext: 'see next step',
    fromPlan: 'from {plan} · {member}', gone: 'gone', asOf: 'as of {date}', next: 'Next step', derived: 'derived',
    n1: 'A human is needed here, in {member}: {plan} stopped. Read its Execution section, then choose retry, keep or drop.', n1Label: 'If you choose retry, paste:',
    n2: 'Plan the decision, in {member}.', n3Draft: 'Approve {plan} at its gate, in {member}, then execute it.', n3None: 'No next step derived: {plan} has no Status line.',
    n4: 'Execute the plan, in {member}.', n5: 'Execute the review fixes, in {member}.', n6: 'Review {branch} before merge, in {member}.',
    n7: 'If {branch} shows in the app or in what it sends, make its acceptance page, in {member}.',
    n8: 'Every branch is gone. Attach what came after it: replace <code>&lt;path&gt;</code> with its file.',
    n8b: 'Work is in progress in {member}: {plan} is at {x} of {n} checked.', n9: 'A human is needed here: no team skill step is left before the merge, which is yours.',
    paste: 'Paste it in a session opened in {path}', copy: 'Copy prompt', copied: 'Copied', pick: 'Press Ctrl+C (Cmd+C on a Mac) to copy',
    progress: 'Progress', progressAsOf: 'Progress as of {date}', progressNote: 'derived: read from the plan\'s text and git, not confirmed.',
    pBoxes: '{title}: {x} of {n} checked', pUnknown: '{title}: progress unknown (no step list)', pNone: '{title}: {n} steps, none recorded as done',
    pNoStep: '{title}: {n} steps; its Execution section names no step', pDone: '{title}: {x} of {n} steps done',
    mGone: '{member}: branch gone, last commit {sha}, as of {date}', mAt: '{member} · {branch}: at {sha}',
    goneNote: 'gone: the file no longer exists (its worktree was removed or moved); the title and status are from the last read.',
    groups: { decision: 'Decisions', spec: 'Specs', plan: 'Plans', gate: 'Gates', review: 'Reviews', acceptance: 'Acceptance', deck: 'Deck', video: 'Video', explanation: 'Explanations', document: 'Documents', after: 'After merge' },
    emptyGroup: '{name} — none yet', refactorPrefix: 'refactor:', lastRead: 'last read {date}', attached: 'attached {date}',
    tech: 'Technical choices', techFrom: 'from', techMore1: '1 technical choice on the Diagrams tab.', techMoreN: '{n} technical choices on the Diagrams tab.', fromRecords: 'From the decision records', noDLines: 'No decision line in the stored records.',
    language: 'Language', theme: 'Theme', light: 'Light', dark: 'Dark',
  },
  fr: {
    tabOverview: 'Vue d’ensemble', tabDiagrams: 'Schémas', tabRecords: 'Sources', tablist: 'Sections du suivi',
    computed: 'Calculé le {date}', exported: 'Exporté le {date}', chipGone: 'branche supprimée', noneYet: 'rien pour l’instant',
    stampFresh: 'Écrit par un agent le {date} ; aucun changement depuis.', stampLater: 'Écrit par un agent le {date} ; {n} commit(s) depuis sur les branches des dépôts.',
    summary: 'Résumé', expectations: 'Attendus', scenarios: 'Scénarios', choices: 'Choix', insteadOf: 'plutôt que {x}',
    moreScenario: '1 autre scénario dans l’onglet Schémas.', moreScenarios: '{n} autres scénarios dans l’onglet Schémas.',
    merge: 'Ordre de fusion', contracts: 'Contrats', notes: 'Notes', colLink: 'Lien', colContract: 'Contrat', colChecked: 'Vérifié', checked: '✓ vérifié', notChecked: 'non vérifié',
    noDiagrams: 'Aucun schéma.', where: 'Où en est-on', state: 'État', stateAsOf: 'État au {date}',
    inProgress: 'En cours', noPlan: '— pas encore de plan', executed: 'Exécuté', stoppedIn: 'Arrêté dans {member}', waitingOnYou: 'Vous attend dans {member}', runStopped: 'Arrêté à votre demande dans {member}', runBlocked: 'Bloqué dans {member}', seeNext: 'voir la prochaine étape',
    fromPlan: 'd’après {plan} · {member}', gone: 'disparu', asOf: 'au {date}', next: 'Prochaine étape', derived: 'déduit',
    n1: 'Il faut un humain ici, dans {member} : {plan} s’est arrêté. Lisez sa section Execution, puis choisissez retry, keep ou drop.', n1Label: 'Si vous choisissez retry, collez :',
    n2: 'Planifiez la décision, dans {member}.', n3Draft: 'Approuvez {plan} sur sa page de validation, dans {member}, puis exécutez-le.', n3None: 'Aucune prochaine étape déduite : {plan} n’a pas de ligne Status.',
    n4: 'Exécutez le plan, dans {member}.', n5: 'Exécutez les corrections de la revue, dans {member}.', n6: 'Lancez la revue de {branch} avant la fusion, dans {member}.',
    n7: 'Si {branch} se voit dans l’application ou dans ce qu’elle envoie, faites sa page de recette, dans {member}.',
    n8: 'Toutes les branches sont supprimées. Rattachez ce qui est venu après : remplacez <code>&lt;path&gt;</code> par son fichier.',
    n8b: 'Le travail avance dans {member} : {plan} en est à {x} cases cochées sur {n}.', n9: 'Il faut un humain ici : il ne reste aucune étape de team skill avant la fusion, qui vous revient.',
    paste: 'Collez-le dans une session ouverte dans {path}', copy: 'Copier le prompt', copied: 'Copié', pick: 'Appuyez sur Ctrl+C (Cmd+C sur Mac) pour copier',
    progress: 'Avancement', progressAsOf: 'Avancement au {date}', progressNote: 'déduit : lu dans le texte du plan et dans git, non confirmé.',
    pBoxes: '{title} : {x} cases cochées sur {n}', pUnknown: '{title} : avancement inconnu (pas de liste d’étapes)', pNone: '{title} : {n} étapes, aucune notée comme faite',
    pNoStep: '{title} : {n} étapes ; sa section Execution ne nomme aucune étape', pDone: '{title} : {x} étapes faites sur {n}',
    mGone: '{member} : branche supprimée, dernier commit {sha}, au {date}', mAt: '{member} · {branch} : à {sha}',
    goneNote: 'disparu : le fichier n’existe plus (son worktree a été supprimé ou déplacé) ; le titre et le statut sont ceux de la dernière lecture.',
    groups: { decision: 'Décisions', spec: 'Spécifications', plan: 'Plans', gate: 'Validations', review: 'Revues', acceptance: 'Recette', deck: 'Présentation', video: 'Vidéo', explanation: 'Explications', document: 'Documents', after: 'Après la fusion' },
    emptyGroup: '{name} — rien pour l’instant', refactorPrefix: 'refactorisation :', lastRead: 'lu le {date}', attached: 'rattaché le {date}',
    tech: 'Choix techniques', techFrom: 'd’après', techMore1: '1 choix technique dans l’onglet Schémas.', techMoreN: '{n} choix techniques dans l’onglet Schémas.', fromRecords: 'Tirés des décisions', noDLines: 'Aucune ligne de décision dans les documents enregistrés.',
    language: 'Langue', theme: 'Thème', light: 'Clair', dark: 'Sombre',
  },
};
const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
// A key's string: `groups.plan` reads the nested table.
const lookup = (table, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), table);
// The labels that hold markup of their own, put in as HTML.
const RAW = new Set(['n8']);

// `12 Dec` (`12 déc.` in French), plus the year when it is not this year's.
// An export carries the year on every date (`computed.always`).
const withYear = (iso, computed) => !!computed.always || String(iso).slice(0, 4) !== String(computed.today).slice(0, 4);
function fmtDate(iso, computed) {
  const opts = { day: 'numeric', month: 'short', timeZone: 'UTC' };
  if (withYear(iso, computed)) opts.year = 'numeric';
  return new Date(iso + 'T00:00:00Z').toLocaleDateString(computed.lang === 'fr' ? 'fr-FR' : 'en-GB', opts);
}

// The label writer of one render. `t(spec, key, vars, iso)` gives `<spec data-t="key">text</tag>`, the text in the page language;
// `data-v` holds the params, a param `{ t: key }` being another label, and `iso` is the date put in `{date}` (`data-d`, `data-y` when the year shows).
// The page's script re-fills each one when the reader switches language (page.html § I18N). `t.used` lists the keys the page needs.
function labels(T, computed) {
  const used = new Set();
  const t = (spec, key, vars, iso) => {
    used.add(key);
    const v = { ...(vars || {}) };
    if (iso) v.date = fmtDate(iso, computed);
    const shown = {};
    for (const k of Object.keys(v)) {
      const ref = v[k] !== null && typeof v[k] === 'object';
      if (ref) used.add(v[k].t);
      shown[k] = ref ? lookup(T, v[k].t) : v[k];
    }
    const s = fill(lookup(T, key), shown);
    const attrs = ' data-t="' + key + '"' + (Object.keys(v).length ? ' data-v="' + esc(JSON.stringify(v)) + '"' : '')
      + (iso ? ' data-d="' + esc(iso) + '"' + (withYear(iso, computed) ? ' data-y' : '') : '') + (RAW.has(key) ? ' data-raw' : '');
    return '<' + spec + attrs + '>' + (RAW.has(key) ? s : esc(s)) + '</' + spec.split(' ')[0] + '>';
  };
  t.text = key => { used.add(key); return lookup(T, key); };
  t.used = used;
  return t;
}

// The tables cut to the keys the page uses, nested as in STRINGS.
function pick(table, keys) {
  const out = {};
  for (const key of keys) {
    const parts = key.split('.');
    let o = out;
    parts.slice(0, -1).forEach(p => { o = o[p] = o[p] || {}; });
    o[parts[parts.length - 1]] = lookup(table, key);
  }
  return out;
}

// A member's current plan: plans by the date in the file name, `.council/` first on a tie; the first not complete, else the last.
const planDate = r => (/\d{4}-\d{2}-\d{2}/.exec(path.basename(r.path)) || [''])[0];
const planRank = r => (r.path.startsWith('.council/') ? 0 : 1);
const isComplete = r => word(r.status) === 'executed' || (!r.status && !!r.progress && !!r.progress.boxes && r.progress.boxes.checked === r.progress.boxes.total);
function currentPlans(subject) {
  return subject.members.map(m => {
    const plans = m.records.filter(r => r.kind === 'plan').sort((a, b) => (planDate(a) < planDate(b) ? -1 : planDate(a) > planDate(b) ? 1 : planRank(a) - planRank(b) || (a.path < b.path ? -1 : 1)));
    return plans.length ? { member: m, plan: plans.find(r => !isComplete(r)) || plans[plans.length - 1] } : null;
  }).filter(Boolean);
}

// The ordered next-step rows, N1-N9: `when` returns the hit ({ member, plan, ... }) or null; `line` the label key and its params.
const ROWS = [
  { id: 'N1',
    when: c => c.latest.find(l => word(l.plan.status) === 'stopped') || null,
    line: h => ['n1', { member: h.member.name, plan: h.plan.title }],
    label: 'n1Label',
    prompt: h => 'execute ' + h.plan.path + ' with team-plan' },
  { id: 'N2',
    when: c => {
      for (const m of c.subject.members) {
        const plans = m.records.filter(r => r.kind === 'plan');
        const dec = m.records.find(d => d.kind === 'decision' && !d.gone && !plans.some(p => (p.namedBy || []).includes(d.path) || path.basename(p.path) === path.basename(d.path)));
        if (dec) return { member: m, decision: dec };
      }
      return null;
    },
    line: h => ['n2', { member: h.member.name }],
    prompt: h => 'run team-plan on ' + h.decision.path },
  { id: 'N3',
    when: c => c.latest.find(l => word(l.plan.status) === 'draft' || (!l.plan.status && !(l.plan.progress && l.plan.progress.boxes))) || null,
    line: h => [h.plan.status ? 'n3Draft' : 'n3None', { plan: h.plan.title, member: h.member.name }] },
  { id: 'N4',
    when: c => c.latest.find(l => word(l.plan.status) === 'approved') || null,
    line: h => ['n4', { member: h.member.name }],
    prompt: h => 'execute ' + h.plan.path + ' with team-plan' },
  { id: 'N5',
    when: c => {
      for (const m of c.subject.members) {
        const review = m.records.find(r => r.kind === 'review' && (r.status || '').startsWith('Status: approved, not executed'));
        if (review) return { member: m, review };
      }
      return null;
    },
    line: h => ['n5', { member: h.member.name }],
    prompt: h => 'execute the review fixes in ' + h.review.path.replace(/\.md$/, '') + '.exec.md' },
  { id: 'N6',
    when: c => c.latest.find(l => word(l.plan.status) === 'executed' && !l.member.branchGone && !l.member.records.some(r => r.kind === 'review')) || null,
    line: h => ['n6', { branch: h.member.branch, member: h.member.name }],
    prompt: h => 'team-review ' + h.member.branch },
  { id: 'N7',
    when: c => {
      const hit = c.latest.find(l => word(l.plan.status) === 'executed' && !l.member.branchGone && l.member.records.some(r => r.kind === 'review') && !l.member.records.some(r => r.kind === 'acceptance'));
      return hit ? { member: hit.member } : null;
    },
    line: h => ['n7', { branch: h.member.branch, member: h.member.name }],
    prompt: h => 'run team-acceptance on ' + h.member.branch },
  { id: 'N8',
    when: c => (c.subject.members.length && c.subject.members.every(m => m.branchGone) ? {} : null),
    line: () => ['n8'],
    prompt: (h, c) => 'run team-journey attach ' + c.subject.slug + ' <path>' },
  { id: 'N8b',
    when: c => c.latest.find(l => !l.plan.status && l.plan.progress && l.plan.progress.boxes && l.plan.progress.boxes.checked < l.plan.progress.boxes.total) || null,
    line: h => ['n8b', { member: h.member.name, plan: h.plan.title, x: h.plan.progress.boxes.checked, n: h.plan.progress.boxes.total }] },
  { id: 'N9',
    when: () => ({}),
    line: () => ['n9'] },
];

function nextStep(subject) {
  const c = { subject, latest: currentPlans(subject) };
  for (const row of ROWS) {
    const hit = row.when(c);
    if (hit) return { row, hit, c };
  }
  return null;
}

// The state beside the raw Status: line (Ruling): Stopped, Executed or In progress, and the plan that decides it.
const RUN_NAMES_SET = new Set(['waitingOnYou', 'runBlocked', 'runStopped']);
const RUN_NAMES = { 'waiting-on-you': 'waitingOnYou', blocked: 'runBlocked', stopped: 'runStopped' };
function stateOf(latest) {
  const stopped = latest.find(l => word(l.plan.status) === 'stopped');
  if (stopped) return { name: 'stopped', deciding: stopped };
  const live = latest.find(l => word(l.plan.status) !== 'executed' && l.plan.run && RUN_NAMES[l.plan.run.state]);
  if (live) return { name: RUN_NAMES[live.plan.run.state], deciding: live };
  if (latest.length && latest.every(l => word(l.plan.status) === 'executed')) return { name: 'executed', deciding: latest[0] };
  return { name: 'inProgress', deciding: latest.find(l => word(l.plan.status) !== 'executed') || latest[0] || null };
}

function stateBlock(subject, computed, opts, t) {
  const title = opts.export ? t('h3', 'stateAsOf', null, computed.today) : t('h3', 'state');
  const s = stateOf(currentPlans(subject));
  if (!s.deciding) return title + '\n<p>' + t('strong', 'inProgress') + ' ' + t('span', 'noPlan') + '</p>';
  const { member, plan } = s.deciding;
  const head = s.name === 'stopped' ? t('strong', 'stoppedIn', { member: member.name }) + (opts.export ? '' : ' — ' + t('a href="#next-step"', 'seeNext')) : RUN_NAMES_SET.has(s.name) ? t('strong', s.name, { member: member.name }) : t('strong', s.name);
  const raw = plan.status ? ' <code>' + esc(plan.status) + '</code>' : '';
  const gone = plan.gone ? ' ' + t('span class="mark gone"', 'gone') + ' ' + t('span', 'asOf', null, plan.seen) : '';
  return title + '\n<p>' + head + raw + '</p>\n<p>' + t('span', 'fromPlan', { plan: plan.title, member: member.name }) + gone + '</p>';
}

function nextBlock(subject, t) {
  const n = nextStep(subject);
  const [key, vars] = n.row.line(n.hit);
  let out = t('h3 id="next-step"', 'next') + '\n<p>' + t('span', key, vars) + ' ' + t('span class="mark"', 'derived') + '</p>';
  if (n.row.prompt) {
    if (n.row.label) out += '\n' + t('p', n.row.label);
    out += '\n<pre><code id="prompt">' + esc(n.row.prompt(n.hit, n.c)) + '</code></pre>';
    if (n.hit.member) out += '\n' + t('p', 'paste', { path: n.hit.member.worktree });
    out += '\n' + t('button type="button" id="copy" hidden', 'copy') + ' <span id="copied" role="status" aria-live="polite" data-done="' + esc(t.text('copied')) + '" data-pick="' + esc(t.text('pick')) + '"></span>';
  }
  return out;
}

function progressBlock(subject, computed, opts, t) {
  const items = [];
  for (const m of subject.members) {
    for (const r of m.records.filter(x => x.kind === 'plan')) {
      const p = r.progress || { total: null, done: [], execution: false };
      let line;
      const v = { title: r.title, n: p.total };
      if (!r.status && r.progress && r.progress.boxes) line = ['pBoxes', { title: r.title, x: r.progress.boxes.checked, n: r.progress.boxes.total }];
      else if (!p.total) line = ['pUnknown', { title: r.title }];
      else if (!p.execution) line = ['pNone', v];
      else if (!p.done.length) line = ['pNoStep', v];
      else line = ['pDone', { ...v, x: p.done.length }];
      items.push(line);
    }
  }
  for (const m of subject.members) {
    items.push(m.branchGone
      ? ['mGone', { member: m.name, sha: sha7(m.lastSha) }, m.seen]
      : ['mAt', { member: m.name, branch: m.branch, sha: sha7(m.lastSha) }]);
  }
  return '<h3>' + (opts.export ? t('span', 'progressAsOf', null, computed.today) : t('span', 'progress')) + ' ' + t('span class="mark"', 'derived') + '</h3>\n' + t('p', 'progressNote')
    + '\n<ul>\n' + items.map(([k, v, d]) => t('li', k, v, d)).join('\n') + '\n</ul>';
}

const KINDS = [
  ['decision', ['decision']], ['spec', ['spec']], ['plan', ['plan']], ['gate', ['gate']], ['review', ['review', 'refactor']], ['acceptance', ['acceptance']],
  ['deck', ['deck']], ['video', ['video']], ['explanation', ['explanation']], ['document', ['document']],
];

function row(r, member, computed, attached, opts, t) {
  const label = (r.kind === 'refactor' ? t('span', 'refactorPrefix') + ' ' : '') + esc(r.title);
  const abs = path.join(member ? member.worktree : '', r.path);
  const link = r.gone || opts.export ? '<code>' + esc(r.path) + '</code>' : '<a href="file://' + esc(encodeURI(abs)) + '">' + esc(r.path) + '</a>';
  const gone = r.gone ? ' ' + t('span class="mark gone"', 'gone') + ' · ' + t('span', 'lastRead', null, r.seen || r.date) : '';
  return '<li>' + label + gone + ' · ' + link + ' · ' + esc(member ? member.name : '?') + (attached ? ' · ' + t('span', 'attached', null, r.date) : '') + '</li>';
}

function recordsBlock(subject, computed, opts, t) {
  const anyGone = subject.members.some(m => m.records.some(r => r.gone)) || subject.attached.some(a => a.gone);
  let out = anyGone ? t('p class="note"', 'goneNote') + '\n' : '';
  const section = (key, rows) => (rows.length
    ? '<details><summary>' + t('span', key) + ' (' + rows.length + ')</summary><ul>\n' + rows.join('\n') + '\n</ul></details>'
    : t('p class="empty"', 'emptyGroup', { name: { t: key } }));
  for (const [key, kinds] of KINDS) {
    const rows = [];
    for (const m of subject.members) for (const r of m.records) if (kinds.includes(r.kind)) rows.push(row(r, m, computed, false, opts, t));
    out += section('groups.' + key, rows) + '\n';
  }
  const after = subject.attached.map(a => row(a, subject.members.find(m => m.name === a.member), computed, true, opts, t));
  return out + section('groups.after', after);
}

// The reader's controls: the page language, pressed on the language the page was written in, and the theme, pressed by the script. Hidden until the script runs.
function switches(lang, t) {
  const langs = ['en', 'fr'].map(l => '<button type="button" lang="' + l + '" data-lang="' + l + '" aria-pressed="' + (l === lang) + '">' + l.toUpperCase() + '</button>').join('');
  const themes = ['light', 'dark'].map(v => t('button type="button" data-theme="' + v + '" aria-pressed="false"', v)).join('');
  return '<div class="switches" hidden>\n<div role="group" aria-labelledby="sw-lang">' + t('span id="sw-lang" class="sw-label"', 'language') + ' <span class="seg">' + langs + '</span></div>\n'
    + '<div role="group" aria-labelledby="sw-theme">' + t('span id="sw-theme" class="sw-label"', 'theme') + ' <span class="seg">' + themes + '</span></div>\n</div>';
}

function header(subject, computed, opts, t) {
  const chips = subject.members.map(m => '<li>' + esc(m.name) + ' · <code>' + esc(m.branch) + '</code>'
    + (m.branchGone ? ' · ' + t('span', 'chipGone') : '') + (m.ticket ? ' · ' + esc(m.ticket) : '') + (m.records.length ? '' : ' · ' + t('span', 'noneYet')) + '</li>');
  return '<header>\n<div class="top">\n<h1>' + esc(subject.title) + '</h1>\n' + switches(computed.lang === 'fr' ? 'fr' : 'en', t) + '\n</div>\n<ul class="chips">\n' + chips.join('\n') + '\n</ul>\n'
    + t('p class="meta"', opts.export ? 'exported' : 'computed', null, computed.today) + '\n</header>';
}

// Inline text: `code` and **bold** only; everything else stays escaped text (KS3).
const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const list = (items, cls) => '<ul' + (cls ? ' class="' + cls + '"' : '') + '>\n' + items.map(i => '<li>' + i + '</li>').join('\n') + '\n</ul>';

// E6: the date and the count of later commits, in words.
function stampLine(a, computed, t) {
  return t('p class="stamp"', a.later ? 'stampLater' : 'stampFresh', a.later ? { n: a.later } : null, a.doc.date);
}

// A figure and its figcaption `cap`. A figure shown in two tabs carries its own ids (`-<suffix>`).
function figureBlock(a, file, alt, cap, suffix) {
  let svg = (a.svgs[file] || '').replace(/^\s*<\?xml[\s\S]*?\?>\s*/, '').trim();
  for (const id of new Set([...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))) {
    svg = svg.split('id="' + id + '"').join('id="' + id + '-' + suffix + '"').split('url(#' + id + ')').join('url(#' + id + '-' + suffix + ')').split('href="#' + id + '"').join('href="#' + id + '-' + suffix + '"');
  }
  svg = svg.replace(/<svg\b[^>]*>/, root => {
    const bare = root.replace(/\s+aria-label(ledby)?="[^"]*"/g, '');
    return bare.replace(/\s*\/?>$/, m => (/role="img"/.test(bare) ? '' : ' role="img"') + ' aria-labelledby="' + cap + '"' + m);
  });
  return '<figure>\n' + svg + '\n<figcaption id="' + cap + '">' + esc(alt) + '</figcaption>\n</figure>';
}

// One scenario: its name at `level`, caption, figure and figcaption.
function scenarioBlock(a, s, n, level, suffix) {
  return '<h' + level + '>' + esc(s.name) + '</h' + level + '>\n<p>' + inline(s.caption) + '</p>\n' + figureBlock(a, s.file, s.alt, 'cap-' + n + '-' + suffix, suffix);
}

function choicesBlock(d, t) {
  return t('h2', 'choices') + '\n' + list(d.choices.map(c => '<span class="letter">' + esc(c.letter) + '</span> <strong>' + esc(c.chosen) + '</strong> ' + t('span', 'insteadOf', { x: c.instead })), 'choices');
}

// The D-lines of every stored decision record, one folded list per record; `k` numbers the records that have any.
function dLineGroups(subject) {
  const groups = [];
  for (const m of subject.members) for (const r of m.records) if (r.kind === 'decision' && !r.gone && r.decisions && r.decisions.length) groups.push({ r, m });
  return groups;
}

// The authored half: caption, figure and one line per choice, linking to its D-lines when the record is shown below.
function authoredTech(a, groups, t) {
  const tech = a.doc.tech;
  if (!tech) return '';
  const src = c => {
    const k = groups.findIndex(g => g.r.path === c.path) + 1;
    const ids = c.dids.map(d => (k ? '<a href="#dl-' + k + '-' + d + '">' + d + '</a>' : esc(d))).join(', ');
    return t('span', 'techFrom') + ' <code>' + esc(c.path) + '</code>' + (ids ? ' ' + ids : '') + (c.heading ? ' § ' + esc(c.heading) : '');
  };
  return (tech.caption ? '\n<p>' + inline(tech.caption) + '</p>' : '') + (tech.figure ? '\n' + figureBlock(a, tech.figure.file, tech.figure.alt, 'cap-t-d', 'd') : '')
    + '\n' + '<ul class="choices tech">\n' + tech.choices.map(c => '<li id="tc-' + c.n + '"><span class="letter">' + c.id + '</span> <strong>' + esc(c.chosen) + '</strong> ' + t('span', 'insteadOf', { x: c.instead }) + ' <span class="src">' + src(c) + '</span></li>').join('\n') + '\n</ul>';
}

function techBlock(a, subject, t) {
  const groups = dLineGroups(subject);
  if (!groups.length && !(a.doc.tech)) return '';
  let out = t('h2', 'tech') + authoredTech(a, groups, t);
  if (!groups.length) return out + '\n' + t('p class="empty"', 'noDLines');
  out += '\n<h3>' + t('span', 'fromRecords') + ' ' + t('span class="mark"', 'derived') + '</h3>';
  groups.forEach(({ r, m }, i) => {
    out += '\n<details><summary>' + esc(r.title) + ' · ' + esc(m.name) + ' (' + r.decisions.length + ')</summary><ul class="dlines">\n'
      + r.decisions.map(d => '<li id="dl-' + (i + 1) + '-' + d.id + '"><span class="letter">' + d.id + '</span> ' + inline(d.text) + '</li>').join('\n') + '\n</ul></details>';
  });
  return out;
}

function overviewAuthored(a, subject, computed, opts, t) {
  const d = a.doc;
  const out = [stampLine(a, computed, t), t('h2', 'summary') + '\n' + d.summary.map(p => '<p>' + inline(p) + '</p>').join('\n')];
  if (d.expectations.length) out.push(t('h2', 'expectations') + '\n' + list(d.expectations.map(inline)));
  if (d.scenarios.length) {
    out.push(scenarioBlock(a, d.scenarios[0], 1, 2, 'o'));
    const more = d.scenarios.length - 1;
    if (more) out.push(t('p class="muted"', more > 1 ? 'moreScenarios' : 'moreScenario', more > 1 ? { n: more } : null));
  }
  if (d.choices.length) out.push(choicesBlock(d, t));
  if (d.tech) out.push(t('p class="muted"', d.tech.choices.length > 1 ? 'techMoreN' : 'techMore1', d.tech.choices.length > 1 ? { n: d.tech.choices.length } : null));
  return out.join('\n');
}

function diagramsAuthored(a, subject, computed, opts, t) {
  const d = a.doc;
  const out = [stampLine(a, computed, t)];
  if (!d.scenarios.length && !d.choices.length && !d.merge.cards.length && !d.contracts.length && !d.notes.length && !d.tech && !dLineGroups(subject).length) {
    out.push(t('p class="empty"', 'noDiagrams'));
  }
  if (d.scenarios.length) {
    out.push(t('h2', 'scenarios'));
    d.scenarios.forEach((s, i) => out.push(scenarioBlock(a, s, i + 1, 3, 'd')));
  }
  if (d.choices.length) out.push(choicesBlock(d, t));
  const tech = techBlock(a, subject, t);
  if (tech) out.push(tech);
  if (d.merge.cards.length) {
    out.push(t('h2', 'merge') + '\n<ol class="merge">\n' + d.merge.cards.map(c => '<li>' + c.n + ' · <strong>' + esc(c.name) + '</strong> <code>' + esc(c.ref) + '</code> ' + inline(c.text) + '</li>').join('\n') + '\n</ol>'
      + (d.merge.caption ? '\n<p>' + inline(d.merge.caption) + '</p>' : ''));
  }
  if (d.contracts.length) {
    out.push(t('h2', 'contracts') + '\n<table>\n<thead><tr>' + t('th scope="col"', 'colLink') + t('th scope="col"', 'colContract') + t('th scope="col"', 'colChecked') + '</tr></thead>\n<tbody>\n'
      + d.contracts.map(c => '<tr><td>' + inline(c.link) + '</td><td>' + inline(c.contract) + '</td>' + t('td', c.checked ? 'checked' : 'notChecked') + '</tr>').join('\n') + '\n</tbody>\n</table>');
  }
  if (d.notes.length) out.push(t('h2', 'notes') + '\n' + list(d.notes.map(inline)));
  return out.join('\n');
}

const TABS = [['overview', 'tabOverview'], ['diagrams', 'tabDiagrams'], ['records', 'tabRecords']];

function render(subject, computed0, authored, opts) {
  const computed = opts.export ? { ...computed0, always: true } : computed0;
  const lang = computed.lang === 'fr' ? 'fr' : 'en';
  const t = labels(STRINGS[lang], computed);
  const panels = {
    overview: [overviewAuthored(authored, subject, computed, opts, t), t('h2', 'where'), stateBlock(subject, computed, opts, t), opts.export ? '' : nextBlock(subject, t), progressBlock(subject, computed, opts, t)].filter(Boolean).join('\n'),
    diagrams: diagramsAuthored(authored, subject, computed, opts, t),
    records: recordsBlock(subject, computed, opts, t),
  };
  const bar = '<div role="tablist" aria-label="' + esc(t.text('tablist')) + '" hidden>\n' + TABS.map(([k, label], i) => t('button type="button" role="tab" id="tab-' + k
    + '" aria-controls="panel-' + k + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '"', label)).join('\n') + '\n</div>';
  const sections = TABS.map(([k]) => '<section role="tabpanel" id="panel-' + k + '" aria-labelledby="tab-' + k + '" tabindex="0">\n' + panels[k] + '\n</section>').join('\n');
  const body = '<main>\n' + header(subject, computed, opts, t) + '\n' + bar + '\n' + sections + '\n</main>';
  const keys = [...t.used].sort();
  // Both tables, cut to the page's keys; `<` escaped so the JSON cannot close its script element.
  const strings = JSON.stringify({ en: pick(STRINGS.en, keys), fr: pick(STRINGS.fr, keys) }).replace(/</g, '\\u003c');
  const tokens = fs.readFileSync(path.join(__dirname, '../team-view/tokens.css'), 'utf8');
  return fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8')
    .replace('/*TOKENS*/', () => tokens).replace('<!--LANG-->', () => lang).replace('<!--TITLE-->', () => esc(subject.title))
    .replace('<!--STRINGS-->', () => strings).replace('<!--BODY-->', () => body);
}

module.exports = { render };
