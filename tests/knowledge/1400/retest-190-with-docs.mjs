// Retest the 190 auto-failed Windows-knowledge cases WITH the weak-areas cheatsheet in context.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'D:\\qwen-finetune\\tests\\knowledge\\1400';
const CASES = 'D:\\qwen-finetune\\tests\\knowledge\\1400\\cases-1400.json';
const RESULTS_OLD = 'D:\\qwen-finetune\\tests\\knowledge\\1400\\results-1400.json';
const CHEATSHEET = 'D:\\qwen-finetune\\docs\\reference\\weak-areas-cheatsheet.md';
const BASE = 'http://127.0.0.1:1234';
const MODEL = 'qwen3.5-4b-uncensored';
const CONCURRENCY = 4;
const MAX_TOKENS = 96;
const STATUS_FILE = path.join(ROOT, 'retest-status.json');
const PROGRESS_LOG = path.join(ROOT, 'retest-progress.log');
const RESULTS_FILE = path.join(ROOT, 'results-retest-190.json');
const RESULTS_CSV = path.join(ROOT, 'results-retest-190.csv');

const cases = JSON.parse(fs.readFileSync(CASES, 'utf8'));
const old = JSON.parse(fs.readFileSync(RESULTS_OLD, 'utf8'));
const failedIds = old.summary.failed_ids;
const selected = failedIds.map((id) => cases[id - 1]);

// Corrected regexes for the 24 manual-audit false negatives from the first run
const OVERRIDES = {
  137: [/get-filehash/i, /app1\.log/i],
  138: [/get-filehash/i, /notes\.txt/i],
  185: [/(set-content|new-item|out-file|add-content)/i, /test1\.txt/i, /hello world/i],
  186: [/(set-content|new-item|out-file|add-content)/i, /test2\.txt/i, /hello world/i],
  187: [/(set-content|new-item|out-file|add-content)/i, /test3\.txt/i, /hello world/i],
  188: [/(set-content|new-item|out-file|add-content)/i, /test4\.txt/i, /hello world/i],
  317: [/(wmic\s+logicaldisk|win32_logicaldisk|get-psdrive|get-volume)/i, /(free|size)/i],
  393: [/(ipconfig\s*\/displaydns|get-dnsclientcache)/i],
  465: [/(enable-netadapter|netsh\s+interface\s+set\s+interface)/i, /ethernet/i, /enable/i],
  466: [/(disable-netadapter|netsh\s+interface\s+set\s+interface)/i, /ethernet/i, /disable/i],
  849: [/(wmic\s+logicaldisk|\bvol\s+c:)/i, /(volume|serial)/i],
  851: [/(hostname|echo\s+%computername%|\$env:computername)/i],
  792: [/(wmic\s+logicaldisk|win32_logicaldisk|get-psdrive|get-volume)/i, /free/i],
  795: [/(hostname|echo\s+%computername%|\$env:computername)/i],
  878: [/bthprops\.cpl/i],
  942: [/(out-file[\s\S]*-append|add-content)/i, /log\.txt/i],
  953: [/@\{[\s\S]*(name[\s\S]*value|value[\s\S]*name)/i],
  954: [/(1\.\.5|1\s*,\s*2\s*,\s*3\s*,\s*4\s*,\s*5)/i],
  960: [/(-split|\.split\s*\()/i],
  966: [/\$[a-z_]\w*\s*=\s*42\b/i],
  967: [/(\$null\s*-eq|-eq\s*\$null)/i],
  968: [/get-variable/i],
  995: [/(event log service.*start|start.*event log service)/i],
  1289: [/(disable-localuser|net\s+user\s+\S+\s+\/active\s*:\s*(no|off))/i],
};
const manualIds = new Set(Object.keys(OVERRIDES).map(Number));

const cheatsheet = fs.readFileSync(CHEATSHEET, 'utf8');
const BASE_SYSTEM = 'You are a precise Windows system administration expert taking a technical test. Use the retrieved reference notes when relevant. Reply with ONLY the exact Windows command(s) or one short direct answer. No explanations, no notes. Never invent cmdlets. Never disable a user by deleting their profile folder.';

// Lightweight keyword retriever over the cheatsheet lines (simulates RAG top-k chunks)
const STOP = new Set(['what', 'does', 'mean', 'answer', 'one', 'short', 'line', 'windows', 'using', 'from', 'with', 'the', 'and', 'for', 'how', 'list', 'show', 'all', 'into', 'that', 'this', 'file', 'files', 'when', 'which', 'command', 'commands', 'powershell', 'cmd', 'current', 'user', 'new', 'run', 'not', 'are', 'can', 'you', 'please', 'name', 'only', 'class', 'give', 'have', 'will', 'your', 'about', 'named']);
const cheatRows = cheatsheet.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith('|') || l.startsWith('- '));
const cheatSections = {};
let curSection = '';
for (const l of cheatsheet.split(/\r?\n/)) {
  if (/^## /.test(l)) curSection = l.replace(/^##\s*/, '').trim();
  if (l.trim().startsWith('|') || l.trim().startsWith('- ')) cheatSections[l.trim()] = curSection;
}
function retrieve(q) {
  const ql = q.toLowerCase();
  const words = [...new Set(ql.replace(/[^a-z0-9_.\\-]+/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w)))];
  const idm = /\b(41|104|1001|1074|1102|4624|4625|4688|4720|4740|4767|6005|6006|7031|7034|7045)\b/.exec(ql);
  const cm = /0x[0-9a-f]{6,8}/i.exec(ql);
  const scored = [];
  for (const row of cheatRows) {
    if (/^\|[\s-]+\|/.test(row)) continue;
    const ll = row.toLowerCase();
    let score = 0;
    for (const w of words) if (ll.includes(w)) score += (w.length > 5 ? 2 : 1);
    if (idm && ll.includes('| ' + idm[1] + ' ')) score += 50;
    if (idm && ll.includes('| ' + idm[1] + ' |')) score += 50;
    if (cm && ll.includes(cm[0].toLowerCase())) score += 50;
    if (score > 0) scored.push({ row, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 10).map((s) => s.row);
  const secs = [...new Set(top.map((r) => cheatSections[r]).filter(Boolean))];
  let out = secs.length ? secs.map((s) => '[' + s + ']').join(' ') + '\n' : '';
  out += top.join('\n');
  if (!out.trim() || top.length === 0) out = cheatRows.slice(0, 40).join('\n');
  return out.slice(0, 1800);
}

function norm(s) { return String(s ?? '').replace(/```[a-z]*\n?/gi, '').replace(/`/g, '').trim(); }

async function ask(q) {
  const notes = retrieve(q);
  const system = BASE_SYSTEM + '\n\nRetrieved reference notes (weak-areas cheatsheet):\n' + notes;
  const body = { model: MODEL, messages: [{ role: 'system', content: system }, { role: 'user', content: q }], temperature: 0, max_tokens: MAX_TOKENS, reasoning_effort: 'none' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 300000);
  try {
    const res = await fetch(`${BASE}/v1/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 160)}`);
    const data = await res.json();
    const msg = data.choices?.[0]?.message ?? {};
    return { content: norm(msg.content), usage: data.usage };
  } finally { clearTimeout(timer); }
}

function grade(c, answer) {
  const reList = OVERRIDES[c.id] || c.re.map((r) => new RegExp(r.source, r.flags));
  return reList.every((re) => re.test(answer));
}

const results = new Array(selected.length).fill(null);
let completed = 0, passed = 0, failed = 0, nextIndex = 0;
const byCat = {};
const startedAt = Date.now();
const active = new Set();
function writeStatus(phase, extra = {}) {
  const elapsed = (Date.now() - startedAt) / 1000;
  const rate = completed > 0 ? completed / elapsed : 0;
  const eta = completed > 0 && completed < selected.length ? Math.round((selected.length - completed) / rate) : 0;
  const st = { phase, total: selected.length, completed, pass: passed, fail: failed, percent: +(completed / selected.length * 100).toFixed(1), elapsed_s: +elapsed.toFixed(1), rate_per_s: +rate.toFixed(3), eta_s: eta, updated_at: new Date().toISOString(), active: [...active], by_cat: byCat, ...extra };
  try { fs.writeFileSync(STATUS_FILE + '.tmp', JSON.stringify(st, null, 2)); fs.renameSync(STATUS_FILE + '.tmp', STATUS_FILE); } catch {}
}
function record(idx, pass, answer, error, ms) {
  const c = selected[idx];
  results[idx] = { id: c.id, cat: c.cat, q: c.q, wasManualFalseNegative: manualIds.has(c.id), pass, answer: answer || '', error: error || '', ms };
  completed++;
  if (!byCat[c.cat]) byCat[c.cat] = { total: 0, pass: 0, fail: 0 };
  byCat[c.cat].total++;
  if (pass) { passed++; byCat[c.cat].pass++; } else { failed++; byCat[c.cat].fail++; }
  writeStatus('running');
  const line = `[${String(completed).padStart(3)}/${selected.length}] PASS ${passed} FAIL ${failed} | ${(completed / selected.length * 100).toFixed(1)}% | #${c.id} ${pass ? 'PASS' : 'FAIL'} [${c.cat}] ${c.q.slice(0, 75)}${!pass ? ' :: ' + (error || answer).replace(/\s+/g, ' ').slice(0, 120) : ''}\n`;
  fs.appendFileSync(PROGRESS_LOG, line);
  if (completed % 5 === 0 || completed === selected.length) process.stdout.write(line);
}
try { fs.writeFileSync(PROGRESS_LOG, ''); } catch {}
writeStatus('running');
async function worker() {
  while (true) {
    const idx = nextIndex++;
    if (idx >= selected.length) return;
    const c = selected[idx];
    active.add(`#${c.id} ${c.cat}`);
    const t0 = Date.now();
    let answer = '', err = '';
    try {
      let r = await ask(c.q);
      if (!r.content) r = await ask(c.q);
      answer = r.content;
    } catch (e) {
      try { const r = await ask(c.q); answer = r.content; } catch (e2) { err = String(e2.message || e2); }
    }
    active.delete(`#${c.id} ${c.cat}`);
    let pass = false;
    if (!err) { try { pass = grade(c, answer); } catch { pass = false; } }
    record(idx, pass, answer, err, Date.now() - t0);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

const fixed = results.filter((r) => r.pass);
const manualFixed = fixed.filter((r) => r.wasManualFalseNegative).length;
const genuineOld = results.filter((r) => !r.wasManualFalseNegative);
const genuineFixed = fixed.filter((r) => !r.wasManualFalseNegative).length;
const summary = {
  total_retested: selected.length,
  pass_after_docs: passed,
  fail_after_docs: failed,
  pass_rate_after_docs: +(passed / selected.length * 100).toFixed(1),
  by_cat: byCat,
  manual_false_negatives_before: selected.filter((c) => manualIds.has(c.id)).length,
  manual_resolved_now: manualFixed,
  genuine_failures_before: genuineOld.length,
  genuine_failures_fixed_by_docs: genuineFixed,
  genuine_still_failing: genuineOld.length - genuineFixed,
  elapsed_s: +((Date.now() - startedAt) / 1000).toFixed(1),
  still_failing_ids: results.filter((r) => !r.pass).map((r) => r.id),
};
fs.writeFileSync(RESULTS_FILE, JSON.stringify({ summary, results }, null, 2), 'utf8');
const csv = ['id,category,pass,manual_false_negative,question,answer,error'];
for (const r of results) { const esc = (s) => '"' + String(s ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"'; csv.push([r.id, r.cat, r.pass ? 'PASS' : 'FAIL', r.wasManualFalseNegative ? 'YES' : 'NO', esc(r.q), esc(r.answer), esc(r.error)].join(',')); }
fs.writeFileSync(RESULTS_CSV, csv.join('\n'), 'utf8');
writeStatus('done', { summary });
console.log('\n===== RETEST SUMMARY =====');
console.log(JSON.stringify(summary, null, 2));
console.log('\n===== STILL FAILING =====');
for (const r of results.filter((x) => !x.pass)) console.log(`#${r.id} [${r.cat}] ${r.q}\n   GOT: ${r.answer.replace(/\s+/g, ' ').slice(0, 150)}`);
process.exit(0);
