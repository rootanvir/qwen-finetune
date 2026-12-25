import fs from 'node:fs';
const file = 'D:\\qwen-finetune\\tests\\mcp-1000\\status.json';
const dur = Number(process.argv[2] || 90) * 1000;
const every = Number(process.argv[3] || 8) * 1000;
const start = Date.now();
function line() {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    const active = (s.active && s.active.length) ? ' | active: ' + s.active.slice(0, 3).join(', ') : '';
    return `[${new Date().toLocaleTimeString()}] phase=${s.phase} ${s.completed}/${s.total} (${s.percent}%) | PASS ${s.pass} FAIL ${s.fail} | ${s.elapsed_s}s elapsed | ETA ~${s.eta_s}s | rate ${s.rate_per_s}/s${active}`;
  } catch (e) { return `[${new Date().toLocaleTimeString()}] no status yet (${e.message})`; }
}
console.log('MONITOR start (dur=' + (dur / 1000) + 's, interval=' + (every / 1000) + 's)');
while (Date.now() - start < dur) {
  console.log(line());
  await new Promise((r) => setTimeout(r, every));
  try { const s = JSON.parse(fs.readFileSync(file, 'utf8')); if (s.phase === 'done') { console.log(line()); console.log('MONITOR done'); break; } } catch {}
}
