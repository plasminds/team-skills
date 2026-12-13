const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const SKILLS = path.join(ROOT, 'skills');
const HOST = path.join(SKILLS, 'team-protocol', 'host-codex.md');
const ISSUES = 'https://github.com/plasminds/team-skills/issues';
const TERMS = ['AskUserQuestion', 'SendMessage', 'ListAgents', 'claude -p', '/clear', 'Skill tool', 'Agent tool',
  'run_in_background', '.claude/', 'CLAUDE.md', '<base directory>', 'WebSearch'];
const BANNED = /\b(worked|succeeded|success|ok|fine)\b/i;

const read = f => fs.readFileSync(f, 'utf8');
const host = () => read(HOST);
const section = (text, heading) => {
  const start = text.indexOf(`## ${heading}`);
  assert.ok(start >= 0, `section ${heading}`);
  const next = text.indexOf('\n## ', start + 1);
  return text.slice(start, next < 0 ? undefined : next);
};
// Table rows with their cells; the header and the separator line are left out.
const rows = text => text.split('\n').filter(l => l.startsWith('|') && !/^\|[\s|:-]+\|?\s*$/.test(l) && !/^\|\s*capability\s*\|/.test(l))
  .map(l => ({ line: l, cells: l.replace(/^\||\|\s*$/g, '').split('|').map(c => c.trim()) }));
const skillFiles = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? skillFiles(p) : [p];
});

test('first line states the check date and that nothing ran', () => {
  assert.equal(host().split('\n')[0], 'checked against Codex docs on 2026-12-05, not run');
});

test('every table row has a non-empty fallback cell', () => {
  const all = rows(host());
  assert.ok(all.length > 10, 'the file has table rows');
  for (const r of all) {
    assert.equal(r.cells.length, 3, `three cells: ${r.line}`);
    assert.ok(r.cells[2].length > 0, `fallback cell filled: ${r.line}`);
  }
});

test('every Codex-column cell of the Rows table is marked unverified', () => {
  for (const r of rows(section(host(), 'Rows'))) assert.match(r.cells[1], /unverified/, r.line);
});

test('each term still used under skills/ has a row naming it', () => {
  const others = skillFiles(SKILLS).filter(f => f !== HOST).map(read).join('\n');
  const table = rows(host());
  for (const term of TERMS) {
    if (!others.includes(term)) continue;
    assert.ok(table.some(r => r.line.includes(term)), `a row names ${term}`);
  }
});

test('the file says unverified and names host-report.md', () => {
  assert.match(host(), /unverified/);
  assert.ok(host().includes('host-report.md'));
});

test('key phrases of the probe and the fallbacks are present', () => {
  const t = host();
  for (const p of ['read in place', 'role files: read in place', 'serve: paste used', 'no page opened',
    'ask tool: numbered choices used', 'seats: general-purpose used', 'launch: treated as paste',
    'Reply with a number, or type your own answer.', 'Q1/3.', '(Recommended)', '--host=Codex', 'clean-tree check'])
    assert.ok(t.includes(p), p);
});

test('the issues URL is in the probe and in the report', () => {
  const t = host();
  assert.ok(section(t, 'Probe').includes(ISSUES), 'probe');
  assert.ok(section(t, 'Host report').includes(ISSUES), 'report');
});

test('the report section never says a capability worked', () => {
  assert.doesNotMatch(section(host(), 'Host report'), BANNED);
});

test('every skill has valid agentskills frontmatter', () => {
  let total = 0;
  for (const dir of fs.readdirSync(SKILLS)) {
    const file = path.join(SKILLS, dir, 'SKILL.md');
    if (!fs.existsSync(file)) continue;
    const fm = read(file).match(/^---\n([\s\S]*?)\n---/);
    assert.ok(fm, `${dir} has frontmatter`);
    const name = fm[1].match(/^name:\s*(.+)$/m);
    assert.ok(name, `${dir} has a name`);
    assert.equal(name[1].trim(), dir, `${dir}: name equals folder`);
    assert.match(dir, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${dir}: lowercase-hyphen`);
    assert.ok(dir.length <= 64, `${dir}: name length`);
    const d = fm[1].match(/^description:\s*([\s\S]*?)(?=\n[a-z-]+:|$)/m);
    assert.ok(d && d[1].trim().length > 0, `${dir} has a description`);
    assert.ok(d[1].trim().length <= 1024, `${dir}: description length`);
    total += d[1].trim().length;
  }
  assert.ok(total < 8000, `combined descriptions ${total}`);
});

const PROTOCOL = path.join(SKILLS, 'team-protocol');
const protocol = () => read(path.join(PROTOCOL, 'SKILL.md'));
const launch = () => read(path.join(PROTOCOL, 'launch.md'));

test('SKILL.md points to host-codex.md, a file that exists', () => {
  const line = protocol().split('\n').find(l => l.startsWith('Not Claude Code, or a tool named here is missing'));
  assert.ok(line, 'pointer line');
  const name = line.match(/`([^`]+\.md)`/)[1];
  assert.ok(fs.existsSync(path.join(PROTOCOL, name)), name);
});

test('the cp line lists host-codex.md and launch.md', () => {
  const line = protocol().split('\n').find(l => l.includes('Skill files go into the run folder first'));
  const braces = line.match(/team-protocol\/\{([^}]*)\}/)[1].split(',');
  assert.ok(braces.includes('host-codex.md'));
  assert.ok(braces.includes('launch.md'));
  for (const f of braces) assert.ok(fs.existsSync(path.join(PROTOCOL, f)), f);
});

test('the launch.md read precedes deleting the run folder and mentions paste', () => {
  const handoff = section(protocol(), 'Handoff');
  const at = handoff.indexOf('launch.md');
  assert.ok(at >= 0, 'launch.md named in Handoff');
  assert.ok(at < handoff.indexOf('delete the run folder'), 'before the delete');
  const sentence = handoff.slice(handoff.lastIndexOf('.', at), handoff.indexOf('.', at + 10));
  assert.match(sentence, /paste/);
});

test('launch.md holds the launch text, SKILL.md no longer holds setsid', () => {
  const t = launch();
  for (const p of ['setsid -f claude -p', 'nohup', '<L>', 'Denied or failed', 'The handoff block ends the message'])
    assert.ok(t.includes(p), p);
  assert.ok(!protocol().includes('setsid'));
});

test('team-view/SKILL.md names --host and the no-page chat line', () => {
  const t = read(path.join(SKILLS, 'team-view', 'SKILL.md'));
  assert.ok(t.includes('--host'));
  assert.ok(t.includes('No page opened'));
});

test('team-lessons tells a Codex host to paste the rule into AGENTS.md', () => {
  const t = read(path.join(SKILLS, 'team-lessons', 'SKILL.md'));
  assert.match(t, /paste the rule into AGENTS\.md/i);
});

test('README has a Codex (experimental) section marked unverified, with no support claim', () => {
  const t = read(path.join(ROOT, 'README.md'));
  const start = t.indexOf('### Codex (experimental)');
  assert.ok(start >= 0, 'heading');
  const next = t.indexOf('\n## ', start);
  const sec = t.slice(start, next < 0 ? undefined : next);
  assert.ok(sec.includes('unverified'));
  assert.doesNotMatch(sec, /\b(supported|works|compatible)\b/i);
});
