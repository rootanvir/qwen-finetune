// Re-grade saved answers with corrected rules (no model calls)
import fs from 'node:fs';
const p = 'D:\\qwen-finetune\\tests\\knowledge\\model-100\\results.json';
const data = JSON.parse(fs.readFileSync(p, 'utf8'));
const OVERRIDES = {
  5: { re: [/((test-netconnection|tnc)\b|telnet\s+google\.com\s+443)/i, /google\.com/i, /443/], why: 'telnet accepted as valid alternative' },
  10: { re: [/(stop-process\b[\s\S]*notepad|taskkill\b[\s\S]*notepad|get-process\s+notepad[\s\S]*stop-process)/i], why: 'pipeline form was a grader false negative' },
  50: { re: [/(set-dnsclientserveraddress|netsh\s+interface\s+ip\s+(set\s+dns|add\s+dns))/i, /8\.8\.8\.8/, /8\.8\.4\.4/], why: 'registry trick + wrong netsh syntax was wrongly passed' },
};
for (const r of data.results) {
  if (OVERRIDES[r.id]) r.pass = OVERRIDES[r.id].re.every((re) => re.test(r.answer));
}
const cats = [...new Set(data.results.map((r) => r.cat))];
const summary = { total: data.results.length, pass: data.results.filter((r) => r.pass).length, fail: data.results.filter((r) => !r.pass).length, elapsed_s: data.summary.elapsed_s, by_cat: {} };
for (const c of cats) {
  const rs = data.results.filter((r) => r.cat === c);
  summary.by_cat[c] = { total: rs.length, pass: rs.filter((r) => r.pass).length, fail: rs.filter((r) => !r.pass).length };
}
data.summary = summary;
fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8');
const csv = ['id,category,pass,question,answer,error'];
for (const r of data.results) {
  const esc = (s) => '"' + String(s ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
  csv.push([r.id, r.cat, r.pass ? 'PASS' : 'FAIL', esc(r.q), esc(r.answer), esc(r.error || '')].join(','));
}
fs.writeFileSync('D:\\qwen-finetune\\tests\\knowledge\\model-100\\results.csv', csv.join('\n'), 'utf8');
console.log(JSON.stringify(summary, null, 2));
console.log('\nFAILED:');
for (const r of data.results.filter((x) => !x.pass)) console.log(`#${r.id} [${r.cat}] ${r.q}\n   GOT: ${r.answer.replace(/\s+/g, ' ').slice(0, 170)}`);
