// The project profile's run preferences. Node built-ins only.
const fs = require('node:fs');
const path = require('node:path');

// The value of `- <name>: <value> — <source>` under `## Run preferences` in <root>/.council/project-profile.md
// (the text before the last ` — `), or null when the file or the line is missing.
function pref(root, name) {
  let text;
  try { text = fs.readFileSync(path.join(root, '.council', 'project-profile.md'), 'utf8'); } catch (e) { return null; }
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^## /.test(line)) { inside = line.slice(3).trim() === 'Run preferences'; continue; }
    if (!inside) continue;
    const m = /^- ([^:]+):\s*(.*)$/.exec(line);
    if (!m || m[1].trim() !== name) continue;
    const cut = m[2].lastIndexOf(' — ');
    return (cut < 0 ? m[2] : m[2].slice(0, cut)).trim() || null;
  }
  return null;
}

module.exports = { pref };
