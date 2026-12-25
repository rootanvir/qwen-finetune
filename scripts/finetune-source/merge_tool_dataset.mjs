// Merge plain cross-OS QA data with general MCP tool-use trajectories.
// Keeps the original plain train/val as plain_*.jsonl backups for reproducible rebuilds.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join(import.meta.dirname, 'dataset');
const F = (name) => path.join(DIR, name);
const readJsonl = (p) => fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
const writeJsonl = (p, rows) => fs.writeFileSync(p, rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');

for (const name of ['train', 'val', 'all']) {
  const plain = F(`plain_${name}.jsonl`);
  if (!fs.existsSync(plain)) fs.copyFileSync(F(`${name}.jsonl`), plain);
}
if (!fs.existsSync(F('stats_plain.json'))) fs.copyFileSync(F('stats.json'), F('stats_plain.json'));

const plainTrain = readJsonl(F('plain_train.jsonl'));
const plainVal = readJsonl(F('plain_val.jsonl'));
const plainAll = readJsonl(F('plain_all.jsonl'));
const plainStats = JSON.parse(fs.readFileSync(F('stats_plain.json'), 'utf8'));
const toolAll = readJsonl(F('tools_examples.jsonl'));

function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n).replace(/\s+$/, '') + ' …' : s; }
function trimToolExample(row) {
  const kind = (row._meta && row._meta.kind) || 'read';
  const msgs = row.messages.map((m) => {
    if (m.role === 'tool') {
      const lim = m.name === 'get_wifi_profiles' ? (kind === 'multi' ? 650 : 1400) : (kind === 'multi' ? 240 : 650);
      return { ...m, content: clip(m.content, lim) };
    }
    if (m.role === 'assistant' && m.content) return { ...m, content: clip(m.content, 340) };
    return m;
  });
  return { messages: msgs };
}

// Deterministic shuffle
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const toolsClean = toolAll.map(trimToolExample);
const toolTrain = shuffle([...toolsClean, ...toolsClean, ...toolsClean]); // 3x emphasis on tool-use behavior
const train = shuffle([...plainTrain, ...toolTrain]);
const val = [...plainVal];
const all = shuffle([...train, ...val]);

writeJsonl(F('train.jsonl'), train);
writeJsonl(F('val.jsonl'), val);
writeJsonl(F('all.jsonl'), all);

const stats = {
  ...plainStats,
  total: all.length,
  train: train.length,
  val: val.length,
  tool_use_unique: toolsClean.length,
  tool_use_train_rows: toolTrain.length,
  tool_use_examples: toolAll.length,
  sha256_train: crypto.createHash('sha256').update(fs.readFileSync(F('train.jsonl'))).digest('hex')
};
fs.writeFileSync(F('stats.json'), JSON.stringify(stats, null, 2), 'utf8');
console.log(JSON.stringify(stats, null, 2));
const maxChars = Math.max(...train.map((r) => r.messages.reduce((a, m) => a + String(m.content || '').length + String(m.tool_calls || '').length, 0)));
console.log('train max raw chars:', maxChars);
