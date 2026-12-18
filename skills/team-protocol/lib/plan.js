// The batches and steps of an exec brief. Node built-ins only; pure functions.
const ID = /^[A-Za-z0-9_.-]+$/;

// Ids by batch, or null when a group is empty or holds a token that is no step id.
const groups = list => (list.length && list.every(g => g.length && g.every(id => ID.test(id))) ? list : null);

// `1,2/3/4,5` (`/` between batches, `,` between ids) → [['1', '2'], ['3'], ['4', '5']], or null.
const parseBatches = spec => groups(String(spec).split('/').map(b => b.split(',').map(s => s.trim()).filter(Boolean)));

// Under `## Execution economy`, `- Batches: [1, 2], [3]` (prose after the groups ignored). Under `## Steps`, the
// numbered lines `N. … — Size: S|M|L[, design-heavy: …][, needs-human: <what>]`; `###` sections are not read.
// → { batches: [[id]] | null, steps: [{ id, size, designHeavy, needsHuman }] }
function readBrief(text) {
  let section = '';
  let batches = null;
  const steps = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (/^#{3,} /.test(line)) { section = ''; continue; }
    if (/^## /.test(line)) { section = line.slice(3).trim(); continue; }
    if (section === 'Execution economy' && batches === null) {
      const m = /^- Batches:\s*((?:\[[^\]]*\]\s*,?\s*)+)/.exec(line);
      if (m) batches = groups([...m[1].matchAll(/\[([^\]]*)\]/g)].map(g => g[1].split(',').map(s => s.trim()).filter(Boolean)));
    }
    if (section === 'Steps') {
      const m = /^(\d+)\.\s.*?—\s*Size:\s*([SML])\b(.*)$/.exec(line);
      if (!m) continue;
      const human = /\bneeds-human:\s*(.+?)(?:,\s*(?:design-heavy|one-way):|\.?\s*$)/.exec(m[3]);
      steps.push({ id: m[1], size: m[2], designHeavy: /\bdesign-heavy\b/.test(m[3]), needsHuman: human ? human[1] : null });
    }
  }
  return { batches, steps };
}

// `opus` when one of the batch's steps is design-heavy, else `sonnet`.
const modelFor = (ids, steps) => (steps.some(s => s.designHeavy && ids.includes(s.id)) ? 'opus' : 'sonnet');

module.exports = { readBrief, parseBatches, modelFor };
