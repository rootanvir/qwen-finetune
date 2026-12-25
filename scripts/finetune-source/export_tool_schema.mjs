// Export the live system-cmd MCP tool schemas to dataset/tools.json in the
// exact OpenAI/HF tool format that LM Studio sends to the model.
// Training uses these in apply_chat_template(..., tools=...) so the model sees
// the same "# Tools" block it will see during inference.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SERVER = path.join(ROOT, 'mcp', 'system-cmd', 'server.mjs');
const OUT = path.join(ROOT, 'scripts', 'finetune-source', 'dataset', 'tools.json');

const proc = spawn(process.execPath, [SERVER], { stdio: ['pipe', 'pipe', 'ignore'] });
let buf = '';
const pending = new Map();
proc.stdout.setEncoding('utf8');
proc.stdout.on('data', (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.id !== undefined && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  }
});
let nextId = 1;
function rpc(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'export-tools', version: '1' } });
proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
const { tools } = await rpc('tools/list', {});
const openaiTools = tools.map((t) => ({
  type: 'function',
  function: {
    name: t.name,
    description: t.description || '',
    parameters: t.inputSchema || { type: 'object', properties: {} },
  },
}));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(openaiTools, null, 1) + '\n', 'utf8');
console.log('wrote', OUT, openaiTools.length, 'tools');
proc.kill();
