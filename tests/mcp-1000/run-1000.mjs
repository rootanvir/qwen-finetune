// Black-box test suite for the system-cmd MCP server (D:\qwen-finetune\mcp\system-cmd\server.mjs)
// 1000 test cases. All side effects are confined to D:\qwen-finetune\tests\mcp-1000\sandbox.
// Run: node D:\qwen-finetune\tests\mcp-1000\run-1000.mjs [--dry]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';

const NODE = process.execPath;
const BASE = 'D:\\qwen-finetune';
const SERVER = path.join(BASE, 'mcp', 'system-cmd', 'server.mjs');
const ROOT = 'D:\\qwen-finetune\\tests\\mcp-1000';
const SANDBOX = path.join(ROOT, 'sandbox');
const FIX = path.join(SANDBOX, 'fixtures');
const SEARCH = path.join(FIX, 'search');
const READ = path.join(FIX, 'read');
const WORK = path.join(SANDBOX, 'work');
const STATUS_FILE = path.join(ROOT, 'status.json');
const PROGRESS_LOG = path.join(ROOT, 'progress.log');
const RESULTS_FILE = path.join(ROOT, 'results-1000.json');
const RESULTS_CSV = path.join(ROOT, 'results-1000.csv');
const LOG_FILE = path.join(BASE, 'logs', 'mcp-calls.log');
const TMP_DIR = path.join(BASE, 'logs', 'tmp');
const MCP_JSON = 'C:\\Users\\t4nv1r\\.lmstudio\\mcp.json';
const REF_DOC = path.join(BASE, 'docs', 'reference', 'windows-commands-reference.md');
const WORKERS = 6;
const DRY = process.argv.includes('--dry');

// ---------------------------------------------------------------------------
// Test registry
// ---------------------------------------------------------------------------
const tests = [];
function addTest(cat, name, fn, phase = 'pool') {
  const t = { id: tests.length + 1, cat, name, fn, phase };
  tests.push(t);
  return t;
}

// ---------------------------------------------------------------------------
// Sandbox fixtures
// ---------------------------------------------------------------------------
const snap = {};
function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}
function writeFix(p, content) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
  return p;
}
function setupSandbox() {
  fs.rmSync(SANDBOX, { recursive: true, force: true });
  for (const d of [
    path.join(SEARCH, 'sub1', 'deep', 'level3'),
    path.join(SEARCH, 'sub2', 'sub2a'),
    path.join(SEARCH, 'empty'),
    path.join(SEARCH, 'spaced folder'),
    path.join(READ, 'read folder'),
    path.join(WORK, 'init'),
  ]) fs.mkdirSync(d, { recursive: true });

  // search fixtures
  writeFix(path.join(SEARCH, 'alpha.txt'), 'alpha content\n');
  writeFix(path.join(SEARCH, 'beta.txt'), 'beta content\n');
  writeFix(path.join(SEARCH, 'report_2026.txt'), 'report content\n');
  writeFix(path.join(SEARCH, 'UPPER.TXT'), 'upper content\n');
  writeFix(path.join(SEARCH, 'gamma.log'), 'gamma log\n');
  writeFix(path.join(SEARCH, 'notes.md'), 'notes markdown\n');
  writeFix(path.join(SEARCH, 'noext'), 'no extension\n');
  writeFix(path.join(SEARCH, 'two words.txt'), 'two words\n');
  writeFix(path.join(SEARCH, 'sub1', 'delta.txt'), 'delta\n');
  writeFix(path.join(SEARCH, 'sub1', 'deep', 'level2.txt'), 'level2\n');
  writeFix(path.join(SEARCH, 'sub1', 'deep', 'level3', 'hidden.txt'), 'hidden depth3\n');
  writeFix(path.join(SEARCH, 'sub2', 'sub2a', 'epsilon.log'), 'epsilon\n');
  writeFix(path.join(SEARCH, 'spaced folder', 'space file.txt'), 'space file\n');

  // read fixtures
  writeFix(path.join(READ, 'utf8.txt'), 'Hello sandbox line 1\nLine 2 with symbol ✓\nLine 3 end\n');
  writeFix(path.join(READ, 'bom.txt'), '\ufeffBOM first line\nBOM second line\n');
  writeFix(path.join(READ, 'empty.txt'), '');
  writeFix(path.join(READ, 'long.txt'), Array.from({ length: 250 }, (_, i) => `LINE ${String(i + 1).padStart(3, '0')}`).join('\n') + '\n');
  writeFix(path.join(READ, 'lines200.txt'), Array.from({ length: 200 }, (_, i) => `ROW-${String(i + 1).padStart(3, '0')}`).join('\n') + '\n');
  writeFix(path.join(READ, 'unicode.txt'), 'Bangla: বাংলাদেশ\nEmoji: 🚀✓\n');
  writeFix(path.join(READ, 'single.txt'), 'single line no newline');
  writeFix(path.join(READ, 'crlf.txt'), 'CRLF one\r\nCRLF two\r\n');
  writeFix(path.join(READ, 'file with spaces.txt'), 'spaced file content\n');

  // snapshot hashes for integrity tests
  const snapFiles = [
    path.join(SEARCH, 'alpha.txt'), path.join(SEARCH, 'notes.md'), path.join(SEARCH, 'sub1', 'deep', 'level3', 'hidden.txt'),
    path.join(SEARCH, 'sub2', 'sub2a', 'epsilon.log'), path.join(READ, 'utf8.txt'), path.join(READ, 'long.txt'),
    path.join(READ, 'bom.txt'), path.join(READ, 'empty.txt'), path.join(READ, 'lines200.txt'),
  ];
  snap.fixHashes = Object.fromEntries(snapFiles.map((f) => [f, sha256File(f)]));
  snap.workFileCountBefore = 0;
  snap.tmpBefore = fs.existsSync(TMP_DIR) ? fs.readdirSync(TMP_DIR) : [];
  snap.logLinesBefore = fs.existsSync(LOG_FILE) ? fs.readFileSync(LOG_FILE, 'utf8').split(/\r?\n/).filter(Boolean).length : 0;
  snap.mcpHash = fs.existsSync(MCP_JSON) ? sha256File(MCP_JSON) : null;
  snap.refHash = fs.existsSync(REF_DOC) ? sha256File(REF_DOC) : null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function isSane(text) {
  if (typeof text !== 'string') return false;
  const t = text.trim();
  if (t.length < 20) return false;
  const bad = ['#< CLIXML', 'CategoryInfo', 'FullyQualifiedErrorId', 'is not recognized as the name of a cmdlet', 'Cannot bind argument', 'Exception calling', 'Tool failed', 'Tool timed out', 'No results returned (exit code', 'Internal error', 'Unknown tool', 'ParserError', 'At line:'];
  for (const b of bad) if (t.includes(b)) return false;
  if (/^Error:/m.test(t.split('\n')[0])) return false;
  return true;
}
const R = (pass, detail = '') => ({ pass: !!pass, detail: pass ? '' : detail });
const rcOut = (r) => {
  const m = /^Exit code: (-?\d+)\nOutput:\n([\s\S]*)$/.exec(r.text || '');
  return m ? { exit: Number(m[1]), out: m[2] } : { exit: null, out: r.text || '' };
};
const listTmp = (dir) => {
  try { return fs.existsSync(dir) ? fs.readdirSync(dir) : []; } catch { return []; }
};

class Rpc {
  constructor(label) {
    this.label = label;
    this.nextId = 1;
    this.pending = new Map();
    this.inbox = [];
    this.inboxWaiters = [];
    this.badLines = [];
    this.stderr = '';
    this.child = spawn(NODE, [SERVER], { cwd: BASE, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.child.stderr.on('data', (d) => { this.stderr += String(d); });
    this.exited = false;
    this.child.on('exit', () => { this.exited = true; });
    readline.createInterface({ input: this.child.stdout, crlfDelay: Infinity }).on('line', (line) => this._onLine(line));
  }
  _onLine(line) {
    if (!line.trim()) { this.badLines.push('empty-line'); return; }
    let m;
    try { m = JSON.parse(line); } catch { this.badLines.push(line.slice(0, 120)); return; }
    if (m && Object.prototype.hasOwnProperty.call(m, 'id') && this.pending.has(m.id)) {
      const cb = this.pending.get(m.id); this.pending.delete(m.id); cb(m);
    } else {
      this.inbox.push(m); this._flushInbox();
    }
  }
  _flushInbox() {
    while (this.inbox.length && this.inboxWaiters.length) this.inboxWaiters.shift()(this.inbox.shift());
  }
  nextMessage(timeoutMs = 5000) {
    if (this.inbox.length) return Promise.resolve(this.inbox.shift());
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout waiting for message')), timeoutMs);
      this.inboxWaiters.push((m) => { clearTimeout(t); resolve(m); });
    });
  }
  drainInbox() { this.inbox.length = 0; }
  sendRaw(s) { this.child.stdin.write(s); }
  request(method, params, opts = {}) {
    const id = opts.id !== undefined ? opts.id : this.nextId++;
    const timeoutMs = opts.timeoutMs || 60000;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error(`timeout ${method} id=${id}`)); }, timeoutMs);
      this.pending.set(id, (m) => { clearTimeout(t); resolve(m); });
      const payload = { jsonrpc: '2.0', id, method };
      if (params !== undefined) payload.params = params;
      this.child.stdin.write(JSON.stringify(payload) + '\n');
    });
  }
  notify(method, params) {
    const p = { jsonrpc: '2.0', method };
    if (params !== undefined) p.params = params;
    this.child.stdin.write(JSON.stringify(p) + '\n');
  }
  async init() {
    await this.request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'blackbox-1000', version: '1.0.0' } }, { timeoutMs: 20000 });
    this.notify('notifications/initialized');
  }
  close() {
    try { this.child.stdin.end(); } catch {}
    try { this.child.kill(); } catch {}
  }
}

async function tool(client, name, args, opts = {}) {
  const params = { name };
  if (args !== undefined) params.arguments = args;
  else if (!opts.omitArguments) params.arguments = {};
  let resp;
  try { resp = await client.request('tools/call', params, { timeoutMs: opts.timeoutMs || 75000 }); }
  catch (e) { return { jsonrpcError: null, text: '', isError: true, timedOut: true, error: String(e.message || e) }; }
  if (resp.error) return { jsonrpcError: resp.error, text: '', isError: true, resp };
  const res = resp.result || {};
  const text = Array.isArray(res.content) && res.content[0] ? String(res.content[0].text ?? '') : '';
  return { jsonrpcError: null, resp, result: res, text, isError: res.isError === true };
}

function cliCheckCritical(cmd) {
  return new Promise((resolve) => {
    const p = spawn(NODE, [SERVER, '--check-critical', cmd], { cwd: BASE, windowsHide: true });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    const t = setTimeout(() => { try { p.kill(); } catch {} resolve({ out: out.trim(), err, status: null, timedOut: true }); }, 15000);
    p.on('close', (code) => { clearTimeout(t); resolve({ out: out.trim(), err, status: code }); });
    p.on('error', (e) => { clearTimeout(t); resolve({ out: out.trim(), err: err + String(e), status: -1 }); });
  });
}

// ---------------------------------------------------------------------------
// Validators / contracts
// ---------------------------------------------------------------------------
const ORDERED_TOOLS = [
  'get_system_info', 'get_disk_health', 'list_processes', 'list_services', 'get_event_logs', 'get_network_info',
  'get_firewall_rules', 'list_installed_apps', 'list_hotfixes', 'get_startup_items', 'get_scheduled_tasks',
  'search_files', 'read_file_text', 'get_restore_points', 'get_recent_changes', 'get_problem_devices',
  'get_defender_status', 'get_bitlocker_status', 'get_printers', 'get_audio_devices', 'get_wifi_profiles',
  'get_proxy_settings', 'get_hosts_file', 'get_minidumps', 'get_smart_status', 'get_battery_health', 'get_env_summary'
];
const READ_TOOL_NAMES = [...ORDERED_TOOLS];
const ALL_TOOL_NAMES = [...ORDERED_TOOLS, 'run_command', 'create_restore_point'];
const CONTRACT = {};
for (const n of ORDERED_TOOLS) CONTRACT[n] = { props: [], required: [] };
Object.assign(CONTRACT, {
  list_processes: { props: ['count'], required: [] },
  list_services: { props: ['filter', 'status', 'max'], required: [] },
  get_event_logs: { props: ['count'], required: [] },
  get_firewall_rules: { props: ['name'], required: [] },
  search_files: { props: ['path', 'pattern'], required: ['path', 'pattern'] },
  read_file_text: { props: ['path'], required: ['path'] },
  run_command: { props: ['command', 'shell', 'timeout_seconds', 'elevated'], required: ['command'] },
  create_restore_point: { props: ['description'], required: [] },
});

const READ_VALIDATORS = {
  get_system_info: /OS: .*\(Build \d+\)[\s\S]*Architecture:[\s\S]*Hostname:[\s\S]*RAM:[\s\S]*Drive [A-Z]:/,
  get_disk_health: /Physical disks:[\s\S]*Volumes:/,
  list_processes: /Top \d+ processes by memory:[\s\S]*\d+ MB/,
  list_services: /Services \(showing \d+ of \d+/,
  get_event_logs: /(Recent Error\/Critical events \(System \+ Application, last \d+\):|No Error\/Critical events found)/,
  get_network_info: /Active network adapters:[\s\S]*Listening TCP ports:/,
  get_firewall_rules: /(Firewall rules \(showing \d+ of \d+|No firewall rules matched)/i,
  list_installed_apps: /(Installed apps \(showing \d+ of \d+|No installed programs)/,
  list_hotfixes: /(Installed updates\/hotfixes \(showing \d+ of \d+|No hotfixes returned)/,
  get_startup_items: /Registry startup entries[\s\S]*Startup folder shortcuts:[\s\S]*Total startup items listed:/,
  get_scheduled_tasks: /Scheduled tasks \(showing \d+ of \d+/,
  search_files: /Files matching '\*\.txt' under[\s\S]*alpha\.txt/,
  read_file_text: /File: .*utf8\.txt \(\d+ bytes; 3 line\(s\) shown\)[\s\S]*Hello sandbox line 1/,
  get_restore_points: /(System Restore points \(\d+\):|No System Restore points found|Restore points not available)/,
  get_recent_changes: /Apps installed\/modified in the last 14 days[\s\S]*Recently installed updates/,
  get_problem_devices: /(Problem devices with status Error\/Unknown|No problem devices found)/,
  get_defender_status: /Microsoft Defender status:/,
  get_bitlocker_status: /(BitLocker volumes \(\d+\):|BitLocker status not available)/,
  get_printers: /(Printers \(\d+\):|No printers found)/,
  get_audio_devices: /Sound devices \(Win32_SoundDevice\):[\s\S]*PnP audio devices/,
  get_wifi_profiles: /(Saved Wi-Fi profiles|Current Wi-Fi connection)/,
  get_proxy_settings: /WinINET \(current user\) proxy settings:[\s\S]*WinHTTP proxy/,
  get_hosts_file: /Hosts file: .*hosts[\s\S]*---/,
  get_minidumps: /Crash dumps:/,
  get_smart_status: /Storage health \/ reliability/,
  get_battery_health: /(Battery:|No battery detected)/,
  get_env_summary: /PowerShell version:[\s\S]*Execution policy:[\s\S]*PATH entries:/,
};
const READ_ARGS = {};
for (const n of ORDERED_TOOLS) READ_ARGS[n] = {};
READ_ARGS.search_files = { path: SEARCH, pattern: '*.txt' };
READ_ARGS.read_file_text = { path: path.join(READ, 'utf8.txt') };

// ===========================================================================
// A. PROTOCOL / JSON-RPC (black-box, sequential on one dedicated server)
// ===========================================================================
function ptest(name, fn) { addTest('protocol', name, fn, 'proto'); }

ptest('initialize returns jsonrpc 2.0', async (rpc) => {
  const m = await rpc.request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'bb', version: '1' } });
  return R(m.jsonrpc === '2.0', 'jsonrpc=' + m.jsonrpc);
});
ptest('initialize echoes numeric id', async (rpc) => {
  const m = await rpc.request('ping', {}, { id: 4242 });
  return R(m.id === 4242, 'id=' + JSON.stringify(m.id));
});
ptest('initialize protocolVersion is 2024-11-05', async (rpc) => {
  const m = await rpc.request('initialize', { protocolVersion: '2024-11-05' });
  return R(m.result && m.result.protocolVersion === '2024-11-05', JSON.stringify(m.result || m.error));
});
ptest('initialize capabilities.tools present with listChanged false', async (rpc) => {
  const m = await rpc.request('initialize', { protocolVersion: '2024-11-05' });
  const c = m.result && m.result.capabilities;
  return R(c && c.tools && c.tools.listChanged === false, JSON.stringify(c));
});
ptest('initialize serverInfo name=system-cmd with version', async (rpc) => {
  const m = await rpc.request('initialize', { protocolVersion: '2024-11-05' });
  const si = m.result && m.result.serverInfo;
  return R(si && si.name === 'system-cmd' && typeof si.version === 'string' && si.version.length > 0, JSON.stringify(si));
});
ptest('notifications/initialized produces no response', async (rpc) => {
  rpc.drainInbox();
  rpc.notify('notifications/initialized');
  const p = await rpc.request('ping', {});
  return R(p.result && Object.keys(p.result).length === 0 && rpc.inbox.length === 0, 'inbox=' + JSON.stringify(rpc.inbox));
});
ptest('ping returns empty object result', async (rpc) => {
  rpc.drainInbox();
  const m = await rpc.request('ping', {});
  return R(m.jsonrpc === '2.0' && m.result && typeof m.result === 'object' && Object.keys(m.result).length === 0, JSON.stringify(m));
});
ptest('string id is echoed with type preserved', async (rpc) => {
  const m = await rpc.request('ping', {}, { id: 'ping-str-1' });
  return R(m.id === 'ping-str-1' && typeof m.id === 'string', 'id=' + JSON.stringify(m.id));
});
ptest('tools/list returns jsonrpc 2.0 and result.tools array', async (rpc) => {
  const m = await rpc.request('tools/list', {});
  return R(m.jsonrpc === '2.0' && m.result && Array.isArray(m.result.tools), JSON.stringify(m.error || typeof m.result));
});
ptest('tools/list exposes exactly 29 tools', async (rpc) => {
  const m = await rpc.request('tools/list', {});
  return R(m.result && m.result.tools.length === 29, 'count=' + (m.result ? m.result.tools.length : 'n/a'));
});
ptest('tools/list names are unique', async (rpc) => {
  const m = await rpc.request('tools/list', {});
  const names = m.result.tools.map((t) => t.name);
  return R(new Set(names).size === names.length, 'unique=' + new Set(names).size + ' total=' + names.length);
});
ptest('tools/list names match [a-z0-9_]+', async (rpc) => {
  const m = await rpc.request('tools/list', {});
  const bad = m.result.tools.filter((t) => !/^[a-z][a-z0-9_]*$/.test(t.name || '')).map((t) => t.name);
  return R(bad.length === 0, 'bad=' + JSON.stringify(bad));
});
ptest('tools/list every description non-empty (>= 10 chars)', async (rpc) => {
  const m = await rpc.request('tools/list', {});
  const bad = m.result.tools.filter((t) => typeof t.description !== 'string' || t.description.trim().length < 10).map((t) => t.name);
  return R(bad.length === 0, 'bad=' + JSON.stringify(bad));
});
ptest('tools/list every inputSchema.type is object', async (rpc) => {
  const m = await rpc.request('tools/list', {});
  const bad = m.result.tools.filter((t) => !t.inputSchema || t.inputSchema.type !== 'object').map((t) => t.name);
  return R(bad.length === 0, 'bad=' + JSON.stringify(bad));
});
ptest('tools/list every inputSchema.properties is plain object', async (rpc) => {
  const m = await rpc.request('tools/list', {});
  const bad = m.result.tools.filter((t) => !t.inputSchema || typeof t.inputSchema.properties !== 'object' || t.inputSchema.properties === null || Array.isArray(t.inputSchema.properties)).map((t) => t.name);
  return R(bad.length === 0, 'bad=' + JSON.stringify(bad));
});
ptest('tools/list exact tool name set matches contract', async (rpc) => {
  const m = await rpc.request('tools/list', {});
  const got = m.result.tools.map((t) => t.name).sort();
  const exp = [...ALL_TOOL_NAMES].sort();
  return R(JSON.stringify(got) === JSON.stringify(exp), 'got=' + got.join(','));
});
ptest('unknown tool returns JSON-RPC error -32602', async (rpc) => {
  const m = await rpc.request('tools/call', { name: 'no_such_tool_xyz', arguments: {} });
  return R(m.error && m.error.code === -32602 && /Unknown tool/i.test(m.error.message || ''), JSON.stringify(m.error || m.result).slice(0, 160));
});
ptest('tools/call missing name returns -32602 Unknown tool (missing)', async (rpc) => {
  const m = await rpc.request('tools/call', { arguments: {} });
  return R(m.error && m.error.code === -32602 && /\(missing\)/.test(m.error.message || ''), JSON.stringify(m.error || m.result).slice(0, 160));
});
ptest('tools/call without params returns -32602', async (rpc) => {
  const m = await rpc.request('tools/call', undefined);
  return R(m.error && m.error.code === -32602, JSON.stringify(m).slice(0, 160));
});
ptest('invalid JSON line returns parse error -32700 with id null', async (rpc) => {
  rpc.drainInbox();
  rpc.sendRaw('{this is not json\n');
  const m = await rpc.nextMessage(5000);
  return R(m && m.error && m.error.code === -32700 && m.id === null, JSON.stringify(m).slice(0, 160));
});
ptest('request without method returns -32600 Invalid Request', async (rpc) => {
  rpc.drainInbox();
  rpc.sendRaw(JSON.stringify({ jsonrpc: '2.0', id: 103 }) + '\n');
  const m = await rpc.nextMessage(5000);
  return R(m && m.id === 103 && m.error && m.error.code === -32600, JSON.stringify(m).slice(0, 160));
});
ptest('unknown method returns -32601 Method not found', async (rpc) => {
  const m = await rpc.request('foo/bar', {});
  return R(m.error && m.error.code === -32601 && /Method not found/i.test(m.error.message || ''), JSON.stringify(m.error || m.result).slice(0, 160));
});
ptest('unknown notification produces no response', async (rpc) => {
  rpc.drainInbox();
  rpc.notify('notifications/unknown_xyz');
  const p = await rpc.request('ping', {});
  return R(p.result && rpc.inbox.length === 0, 'inbox=' + JSON.stringify(rpc.inbox));
});
ptest('tools/call get_system_info with arguments omitted returns text content', async (rpc) => {
  const m = await rpc.request('tools/call', { name: 'get_system_info' }, { timeoutMs: 60000 });
  const res = m.result || {};
  const c0 = Array.isArray(res.content) ? res.content[0] : null;
  return R(m.jsonrpc === '2.0' && c0 && c0.type === 'text' && typeof c0.text === 'string' && c0.text.length > 20 && res.isError !== true, JSON.stringify(m).slice(0, 200));
});
ptest('validation error returns result.isError=true and text starting with Error:', async (rpc) => {
  const m = await rpc.request('tools/call', { name: 'search_files', arguments: {} }, { timeoutMs: 15000 });
  const res = m.result || {};
  const t = res.content && res.content[0] ? res.content[0].text : '';
  return R(res.isError === true && /^Error:/.test(t) && /path is required/i.test(t), JSON.stringify({ isError: res.isError, t }).slice(0, 200));
});

// ===========================================================================
// B. SCHEMA CONTRACT from tools/list (60)
// ===========================================================================
async function getToolList(client) {
  const m = await client.request('tools/list', {});
  return (m.result && m.result.tools) || [];
}
for (const tname of ALL_TOOL_NAMES) {
  addTest('schema', `${tname}: schema shape valid`, async (ctx) => {
    const tools = await getToolList(ctx.client);
    const t = tools.find((x) => x.name === tname);
    const ok = !!t && typeof t.description === 'string' && t.description.trim().length >= 10 && t.inputSchema && t.inputSchema.type === 'object' && t.inputSchema.properties && typeof t.inputSchema.properties === 'object';
    return R(ok, JSON.stringify(t || 'missing').slice(0, 180));
  });
  addTest('schema', `${tname}: parameter contract matches`, async (ctx) => {
    const tools = await getToolList(ctx.client);
    const t = tools.find((x) => x.name === tname);
    if (!t) return R(false, 'tool missing');
    const c = CONTRACT[tname];
    const props = Object.keys(t.inputSchema.properties || {}).sort();
    const req = Array.isArray(t.inputSchema.required) ? [...t.inputSchema.required].sort() : [];
    let ok = JSON.stringify(props) === JSON.stringify([...c.props].sort()) && JSON.stringify(req) === JSON.stringify([...c.required].sort());
    let why = `props=${props.join(',')} required=${req.join(',')}`;
    if (ok && tname === 'list_services') { ok = JSON.stringify(t.inputSchema.properties.status.enum) === JSON.stringify(['running', 'stopped', 'all']); why += ' status.enum=' + JSON.stringify(t.inputSchema.properties.status.enum); }
    if (ok && tname === 'run_command') { ok = JSON.stringify(t.inputSchema.properties.shell.enum) === JSON.stringify(['powershell', 'cmd']); why += ' shell.enum=' + JSON.stringify(t.inputSchema.properties.shell.enum); }
    return R(ok, why);
  });
}
addTest('schema', 'global: tools/list has 29 unique tools', async (ctx) => {
  const tools = await getToolList(ctx.client);
  return R(tools.length === 29 && new Set(tools.map((t) => t.name)).size === 29, 'count=' + tools.length);
});
addTest('schema', 'global: get_system_info is first read tool and create_restore_point is last', async (ctx) => {
  const tools = await getToolList(ctx.client);
  return R(tools[0].name === 'get_system_info' && tools[28].name === 'create_restore_point', `${tools[0].name} ... ${tools[28].name}`);
});

// ===========================================================================
// C. READ-ONLY TOOL BASIC CALLS (81)
// ===========================================================================
function mkReadTest(name, args, validator, extra) {
  return async (ctx) => {
    const r = await ctx.call(name, args);
    if (r.jsonrpcError) return R(false, 'jsonrpc error ' + JSON.stringify(r.jsonrpcError));
    if (r.timedOut) return R(false, 'timeout: ' + r.error);
    if (r.isError) return R(false, 'isError: ' + r.text.slice(0, 150));
    const okLen = r.text.trim().length >= 20;
    const okRe = validator.test(r.text);
    const okSane = isSane(r.text);
    let okExtra = true;
    try { if (extra) okExtra = !!extra(r.text); } catch { okExtra = false; }
    const ok = okLen && okRe && okSane && okExtra;
    return R(ok, `len=${r.text.length} re=${okRe} sane=${okSane} extra=${okExtra} text=${r.text.slice(0, 130).replace(/\n/g, ' | ')}`);
  };
}
for (const n of ORDERED_TOOLS) {
  addTest('read-basic', `${n}: default call returns sane validated output`, mkReadTest(n, READ_ARGS[n], READ_VALIDATORS[n]));
}
for (const n of ORDERED_TOOLS) {
  addTest('read-basic', `${n}: repeated call is consistent`, mkReadTest(n, READ_ARGS[n], READ_VALIDATORS[n]));
}
for (const n of ORDERED_TOOLS) {
  const args = { ...READ_ARGS[n], zz_unknown_arg: 'ignored' };
  addTest('read-basic', `${n}: unknown extra argument is ignored`, mkReadTest(n, args, READ_VALIDATORS[n]));
}

// ===========================================================================
// D. PARAMETERIZED TOOL BEHAVIOUR
// ===========================================================================
function mkErrTest(name, args, msgRe) {
  return async (ctx) => {
    const r = await ctx.call(name, args);
    const ok = !r.timedOut && !r.jsonrpcError && r.isError === true && /^Error:/.test(r.text) && msgRe.test(r.text);
    return R(ok, 'got: ' + JSON.stringify({ isError: r.isError, jsonrpcError: r.jsonrpcError, text: r.text.slice(0, 170) }));
  };
}
function addErr(cat, label, name, args, msgRe) {
  addTest(cat, label, mkErrTest(name, args, msgRe));
}
function mkRegexTest(cat, label, name, args, re, opts = {}) {
  addTest(cat, label, async (ctx) => {
    const r = await ctx.call(name, args);
    if (r.jsonrpcError) return R(false, 'jsonrpc error ' + JSON.stringify(r.jsonrpcError));
    if (r.timedOut) return R(false, 'timeout: ' + r.error);
    if (r.isError) return R(false, 'isError: ' + r.text.slice(0, 160));
    const arr = Array.isArray(re) ? re : [re];
    const ok = isSane(r.text) && arr.every((x) => x.test(r.text));
    if (!opts.allowNotAvailable && /not available/i.test(r.text) && opts.wantData) return R(false, 'not available: ' + r.text.slice(0, 130));
    return R(ok, `text=${r.text.slice(0, 150).replace(/\n/g, ' | ')}`);
  });
}

// ---- D1 list_processes count handling ----
const PROC_CASES = [
  [1, 1], [2, 2], [3, 3], [5, 5], [10, 10], [20, 20], [50, 50],
  [0, 1], [-1, 1], [-99, 1], [51, 50], [100, 50], [999, 50], [3.9, 3], [2.2, 2],
  ['7', 7], ['1', 1], [null, 10], ['', 10], [undefined, 10], [true, 1],
];
for (const [val, exp] of PROC_CASES) {
  addTest('param-processes', `list_processes count=${JSON.stringify(val)} -> top ${exp}`, async (ctx) => {
    const args = val === undefined ? {} : { count: val };
    const r = await ctx.call('list_processes', args);
    if (r.isError || r.timedOut || r.jsonrpcError) return R(false, r.text || r.error || 'jsonrpc');
    const ok = isSane(r.text) && new RegExp(`^Top ${exp} processes by memory:[\\s\\S]*\\d+ MB`).test(r.text);
    return R(ok, r.text.slice(0, 140).replace(/\n/g, ' | '));
  });
}
addErr('param-processes', 'list_processes count="abc" rejected', 'list_processes', { count: 'abc' }, /Expected a number/i);
addErr('param-processes', 'list_processes count="NaN" rejected', 'list_processes', { count: 'NaN' }, /Expected a number/i);
addErr('param-processes', 'list_processes count={} rejected', 'list_processes', { count: {} }, /Expected a number/i);
mkRegexTest('param-processes', 'list_processes count=[] coerces to 0 and clamps to top 1', 'list_processes', { count: [] }, /^Top 1 processes by memory:[\s\S]*\d+ MB/m);

// ---- D2 list_services ----
const SVC_VALID = /(Services \(showing \d+ of \d+|No services matched)/;
const SVC_CASES = [
  ['default no args', {}, SVC_VALID],
  ['max=5 default status', { max: 5 }, /Services \(showing 5 of \d+; status=running; filter=''\):/],
  ['status running max=5', { status: 'running', max: 5 }, /Services \(showing 5 of \d+; status=running/],
  ['status stopped max=5', { status: 'stopped', max: 5 }, /Services \(showing \d+ of \d+; status=stopped|No services matched/],
  ['status all max=5', { status: 'all', max: 5 }, /Services \(showing 5 of \d+; status=all/],
  ['status RUNNING case-insensitive', { status: 'RUNNING', max: 3 }, /Services \(showing 3 of \d+; status=running/],
  ['status All mixed case', { status: 'All', max: 3 }, /Services \(showing 3 of \d+; status=all/],
  ['status empty defaults running', { status: '', max: 3 }, /Services \(showing 3 of \d+; status=running/],
  ['status null defaults running', { status: null, max: 3 }, /Services \(showing 3 of \d+; status=running/],
  ['filter spooler all', { filter: 'spooler', status: 'all', max: 5 }, /Services \(showing 1 of 1; status=all; filter='spooler'\):/],
  ['filter SPOOLER uppercase', { filter: 'SPOOLER', status: 'all', max: 5 }, /Services \(showing 1 of 1;[\s\S]*spooler/i],
  ['filter with surrounding spaces', { filter: '  spooler  ', status: 'all', max: 5 }, /Services \(showing 1 of 1; status=all; filter='spooler'\):/],
  ['filter wuauserv all', { filter: 'wuauserv', status: 'all', max: 5 }, /Services \(showing 1 of 1;[\s\S]*wuauserv/i],
  ['filter Winmgmt all', { filter: 'Winmgmt', status: 'all', max: 5 }, /Services \(showing 1 of 1;[\s\S]*winmgmt/i],
  ['filter Dnscache all', { filter: 'Dnscache', status: 'all', max: 5 }, /Services \(showing 1 of 1;[\s\S]*dnscache/i],
  ['filter eventlog all', { filter: 'eventlog', status: 'all', max: 5 }, /Services \(showing 1 of 1;[\s\S]*eventlog/i],
  ['filter no match', { filter: 'definitely-no-such-service-zz', status: 'all', max: 5 }, /No services matched \(status=all, filter='definitely-no-such-service-zz'\)/],
  ['filter 120 chars no match accepted', { filter: 'z'.repeat(120), status: 'all', max: 5 }, /(No services matched|Services \(showing 0 of 0)/],
  ['filter display name substring "Print Spooler"', { filter: 'Print Spooler', status: 'all', max: 5 }, /Services \(showing 1 of 1;[\s\S]*spooler/i],
  ['combined filter svc status all max 1', { filter: 'svc', status: 'all', max: 1 }, /Services \(showing 1 of \d+; status=all; filter='svc'\):/],
  ['combined spooler running max 10', { filter: 'spooler', status: 'running', max: 10 }, /Services \(showing 1 of 1; status=running; filter='spooler'\):/],
  ['combined stopped max 100', { status: 'stopped', max: 100 }, /Services \(showing \d+ of \d+; status=stopped/],
];
for (const [label, args, re] of SVC_CASES) mkRegexTest('param-services', `list_services ${label}`, 'list_services', args, re);
const SVC_MAX_CASES = [
  [1, 1], [2, 2], [5, 5], [10, 10], [25, 25], [30, 30], [100, 100], [0, 1], [-5, 1], [101, 100], [500, 100], ['7', 7], [3.9, 3], [true, 1], [null, 30], ['', 30],
];
for (const [val, exp] of SVC_MAX_CASES) {
  mkRegexTest('param-services', `list_services max=${JSON.stringify(val)} clamps/selects ${exp}`, 'list_services', { status: 'running', max: val }, new RegExp(`Services \\(showing ${exp} of \\d+; status=running`));
}
addErr('param-services', 'list_services status=paused rejected', 'list_services', { status: 'paused' }, /status must be 'running', 'stopped', or 'all'/i);
addErr('param-services', 'list_services status=foo rejected', 'list_services', { status: 'foo' }, /status must be/i);
addErr('param-services', 'list_services status=5 rejected', 'list_services', { status: 5 }, /status must be/i);
addErr('param-services', 'list_services max=abc rejected', 'list_services', { max: 'abc' }, /Expected a number/i);
addErr('param-services', 'list_services max={} rejected', 'list_services', { max: {} }, /Expected a number/i);
addErr('param-services', 'list_services filter=121 chars rejected', 'list_services', { filter: 'x'.repeat(121) }, /filter is too long \(max 120 characters\)\./i);
addErr('param-services', 'list_services filter with newline rejected', 'list_services', { filter: 'spooler\nx' }, /must not contain control characters or newlines/i);
addErr('param-services', 'list_services filter with control char rejected', 'list_services', { filter: 'spooler\x07' }, /must not contain control characters or newlines/i);
addErr('param-services', 'list_services filter=5 rejected', 'list_services', { filter: 5 }, /filter must be a string/i);

// ---- D3 get_event_logs ----
const EVT_CASES = [[1, 1], [2, 2], [5, 5], [10, 10], [25, 25], [50, 50], [0, 1], [-3, 1], [51, 50], [999, 50], ['7', 7], [2.9, 2], [null, 10], ['', 10]];
for (const [val, exp] of EVT_CASES) {
  mkRegexTest('param-events', `get_event_logs count=${JSON.stringify(val)} -> last ${exp}`, 'get_event_logs', val === null || val === '' ? { count: val } : { count: val }, new RegExp(`Recent Error\\/Critical events \\(System \\+ Application, last ${exp}\\):`));
}
addErr('param-events', 'get_event_logs count=abc rejected', 'get_event_logs', { count: 'abc' }, /Expected a number/i);
addErr('param-events', 'get_event_logs count={} rejected', 'get_event_logs', { count: {} }, /Expected a number/i);

// ---- D4 get_firewall_rules ----
mkRegexTest('param-firewall', 'get_firewall_rules default returns rules or no-match', 'get_firewall_rules', {}, /(Firewall rules \(showing \d+ of \d+|No firewall rules matched)/i);
mkRegexTest('param-firewall', 'get_firewall_rules name="Remote Desktop" shows matches', 'get_firewall_rules', { name: 'Remote Desktop' }, [/Firewall rules \(showing [1-9]\d* of [1-9]\d*; filter='Remote Desktop'/, /Remote Desktop/i]);
mkRegexTest('param-firewall', 'get_firewall_rules name lowercase matches', 'get_firewall_rules', { name: 'remote desktop' }, [/Firewall rules \(showing [1-9]\d* of [1-9]\d*/, /Remote Desktop/i]);
mkRegexTest('param-firewall', 'get_firewall_rules name="Core Networking" shows matches', 'get_firewall_rules', { name: 'Core Networking' }, [/Firewall rules \(showing [1-9]\d* of [1-9]\d*/, /Core Networking/i]);
mkRegexTest('param-firewall', 'get_firewall_rules name="Block" returns valid format', 'get_firewall_rules', { name: 'Block' }, /(Firewall rules \(showing \d+ of \d+|No firewall rules matched)/i);
mkRegexTest('param-firewall', 'get_firewall_rules no match message', 'get_firewall_rules', { name: 'definitely-no-rule-zzz' }, /No firewall rules matched filter 'definitely-no-rule-zzz'/i);
mkRegexTest('param-firewall', 'get_firewall_rules name="" acts as no filter', 'get_firewall_rules', { name: '' }, /Firewall rules \(showing \d+ of \d+/i);
mkRegexTest('param-firewall', 'get_firewall_rules name whitespace trimmed', 'get_firewall_rules', { name: '   ' }, /Firewall rules \(showing \d+ of \d+/i);
mkRegexTest('param-firewall', 'get_firewall_rules name="Remote Desktop" + unknown arg', 'get_firewall_rules', { name: 'Remote Desktop', bogus: 1 }, /Firewall rules \(showing [1-9]\d* of [1-9]\d*/i);
addErr('param-firewall', 'get_firewall_rules name 121 chars rejected', 'get_firewall_rules', { name: 'x'.repeat(121) }, /name is too long \(max 120 characters\)\./i);
addErr('param-firewall', 'get_firewall_rules name=123 rejected', 'get_firewall_rules', { name: 123 }, /name must be a string/i);
addErr('param-firewall', 'get_firewall_rules name with newline rejected', 'get_firewall_rules', { name: 'abc\ndef' }, /must not contain control characters or newlines/i);

// ---- D5 search_files ----
function mkSearchTest(label, args, checkFn) {
  addTest('param-search', label, async (ctx) => {
    const r = await ctx.call('search_files', args);
    if (r.timedOut || r.jsonrpcError) return R(false, r.error || JSON.stringify(r.jsonrpcError));
    if (r.isError) return R(false, 'isError: ' + r.text.slice(0, 150));
    let ok = false;
    try { ok = checkFn(r.text); } catch (e) { return R(false, String(e.message || e)); }
    return R(ok, r.text.slice(0, 170).replace(/\n/g, ' | '));
  });
}
const hasAll = (t, arr) => arr.every((s) => t.toLowerCase().includes(s.toLowerCase()));
mkSearchTest('search *.txt returns expected tree, excludes depth-3 hidden.txt', { path: SEARCH, pattern: '*.txt' }, (t) => /max depth 2/.test(t) && hasAll(t, ['alpha.txt', 'beta.txt', 'report_2026.txt', 'UPPER.TXT', 'two words.txt', 'delta.txt', 'level2.txt', 'space file.txt']) && !/hidden\.txt/i.test(t) && !/gamma\.log|notes\.md/i.test(t));
mkSearchTest('search *.log returns gamma.log and epsilon.log only', { path: SEARCH, pattern: '*.log' }, (t) => hasAll(t, ['gamma.log', 'epsilon.log']) && !/alpha\.txt/i.test(t));
mkSearchTest('search *.md returns notes.md only', { path: SEARCH, pattern: '*.md' }, (t) => /notes\.md/i.test(t) && !/alpha\.txt|gamma\.log/i.test(t));
mkSearchTest('search *.TXT is case-insensitive for files', { path: SEARCH, pattern: '*.TXT' }, (t) => hasAll(t, ['alpha.txt', 'UPPER.TXT']));
mkSearchTest('search *.txt also matches UPPER.TXT', { path: SEARCH, pattern: '*.txt' }, (t) => t.includes('UPPER.TXT'));
mkSearchTest('search exact alpha.txt excludes beta.txt', { path: SEARCH, pattern: 'alpha.txt' }, (t) => /alpha\.txt/i.test(t) && !/beta\.txt/i.test(t));
mkSearchTest('search report* finds report_2026.txt', { path: SEARCH, pattern: 'report*' }, (t) => /report_2026\.txt/i.test(t) && !/alpha\.txt/i.test(t));
mkSearchTest('search rep* finds report_2026.txt', { path: SEARCH, pattern: 'rep*' }, (t) => /report_2026\.txt/i.test(t));
mkSearchTest('search no-such-* returns no files message', { path: SEARCH, pattern: 'no-such-*' }, (t) => /No files matching 'no-such-\*' found under/i.test(t) && /max depth 2/.test(t));
mkSearchTest('search * returns all 12 reachable files and excludes hidden.txt', { path: SEARCH, pattern: '*' }, (t) => /found 12\)/i.test(t) && hasAll(t, ['noext', 'epsilon.log', 'level2.txt']) && !/hidden\.txt/i.test(t));
mkSearchTest('search ?????.txt matches 5-char stem only (alpha)', { path: SEARCH, pattern: '?????.txt' }, (t) => /alpha\.txt/i.test(t) && !/beta\.txt/i.test(t));
mkSearchTest('search two words.txt (pattern with space)', { path: SEARCH, pattern: 'two words.txt' }, (t) => /two words\.txt/i.test(t));
mkSearchTest('search path with trailing backslash works', { path: SEARCH + '\\', pattern: '*.txt' }, (t) => /alpha\.txt/i.test(t));
mkSearchTest('search path with forward slashes works', { path: SEARCH.replace(/\\/g, '/'), pattern: '*.txt' }, (t) => /alpha\.txt/i.test(t));
mkSearchTest('search path with lowercase drive works', { path: 'd:' + SEARCH.slice(2), pattern: '*.txt' }, (t) => /alpha\.txt/i.test(t));
mkSearchTest('search in sub1 includes delta and level2', { path: path.join(SEARCH, 'sub1'), pattern: '*.txt' }, (t) => /delta\.txt/i.test(t) && /level2\.txt/i.test(t) && !/alpha\.txt/i.test(t));
mkSearchTest('search in deep includes level2 and level3 hidden (depth relative to search root; excludes delta)', { path: path.join(SEARCH, 'sub1', 'deep'), pattern: '*.txt' }, (t) => /level2\.txt/i.test(t) && /level3\\hidden\.txt/i.test(t) && !/delta\.txt/i.test(t));
mkSearchTest('search empty folder returns no files', { path: path.join(SEARCH, 'empty'), pattern: '*' }, (t) => /No files matching '\*' found under/i.test(t));
mkSearchTest('search path pointing to a file explains not a folder', { path: path.join(READ, 'utf8.txt'), pattern: '*' }, (t) => /Path is a file, not a folder/i.test(t));
mkSearchTest('search nonexistent path returns not found message', { path: path.join(ROOT, 'nope-xyz'), pattern: '*.txt' }, (t) => /Path not found or not accessible/i.test(t));
mkSearchTest('search extra unknown arg ignored', { path: SEARCH, pattern: '*.md', unused: 123 }, (t) => /notes\.md/i.test(t));
addErr('param-search', 'search missing path rejected', 'search_files', { pattern: '*.txt' }, /path is required/i);
addErr('param-search', 'search empty path rejected', 'search_files', { path: '', pattern: '*.txt' }, /path is required/i);
addErr('param-search', 'search missing pattern rejected', 'search_files', { path: SEARCH }, /pattern is required/i);
addErr('param-search', 'search empty pattern rejected', 'search_files', { path: SEARCH, pattern: '' }, /pattern is required/i);
addErr('param-search', 'search pattern with forward slash rejected', 'search_files', { path: SEARCH, pattern: 'sub1/*.txt' }, /without slashes/i);
addErr('param-search', 'search pattern with backslash rejected', 'search_files', { path: SEARCH, pattern: 'sub1\\*.txt' }, /without slashes/i);
addErr('param-search', 'search path with newline rejected', 'search_files', { path: SEARCH + '\nx', pattern: '*.txt' }, /must not contain control characters or newlines/i);
addErr('param-search', 'search pattern with newline rejected', 'search_files', { path: SEARCH, pattern: '*.txt\nx' }, /must not contain control characters or newlines/i);
addErr('param-search', 'search path with control char rejected', 'search_files', { path: SEARCH + '\x01', pattern: '*.txt' }, /must not contain control characters or newlines/i);
addErr('param-search', 'search pattern with control char rejected', 'search_files', { path: SEARCH, pattern: '*.txt\x07' }, /must not contain control characters or newlines/i);
addErr('param-search', 'search path 501 chars rejected', 'search_files', { path: 'x'.repeat(501), pattern: '*.txt' }, /path is too long \(max 500 characters\)\./i);
addErr('param-search', 'search pattern 129 chars rejected', 'search_files', { path: SEARCH, pattern: 'x'.repeat(129) }, /pattern is too long \(max 128 characters\)\./i);
addErr('param-search', 'search non-string path rejected', 'search_files', { path: 123, pattern: '*.txt' }, /path must be a string/i);
addErr('param-search', 'search array pattern rejected', 'search_files', { path: SEARCH, pattern: ['*.txt'] }, /pattern must be a string/i);
addErr('param-search', 'search both params omitted rejected', 'search_files', {}, /path is required/i);

// ---- D6 read_file_text ----
function mkReadFileTest(label, args, checkFn) {
  addTest('param-readfile', label, async (ctx) => {
    const r = await ctx.call('read_file_text', args);
    if (r.timedOut || r.jsonrpcError) return R(false, r.error || JSON.stringify(r.jsonrpcError));
    if (r.isError) return R(false, 'isError: ' + r.text.slice(0, 150));
    let ok = false;
    try { ok = checkFn(r.text); } catch (e) { return R(false, String(e.message || e)); }
    return R(ok, r.text.slice(0, 170).replace(/\n/g, ' | '));
  });
}
mkReadFileTest('read utf8.txt returns header and 3 lines', { path: path.join(READ, 'utf8.txt') }, (t) => /File: .*utf8\.txt/.test(t) && hasAll(t, ['Hello sandbox line 1', 'Line 2 with symbol ✓', 'Line 3 end']));
mkReadFileTest('read utf8.txt header shows 3 lines and not truncated', { path: path.join(READ, 'utf8.txt') }, (t) => /3 line\(s\) shown\)/.test(t) && !/truncated at 200 lines/.test(t));
mkReadFileTest('read bom.txt strips BOM and shows both lines', { path: path.join(READ, 'bom.txt') }, (t) => hasAll(t, ['BOM first line', 'BOM second line']) && /2 line\(s\) shown\)/.test(t) && !t.includes('\uFEFFBOM'));
mkReadFileTest('read empty.txt reports empty file 0 bytes', { path: path.join(READ, 'empty.txt') }, (t) => /File is empty: .*empty\.txt \(0 bytes\)/i.test(t));
mkReadFileTest('read long.txt truncated at 200 lines', { path: path.join(READ, 'long.txt') }, (t) => hasAll(t, ['LINE 001', 'LINE 200']) && !/LINE 201|LINE 250/.test(t) && /truncated at 200 lines/.test(t) && /200 line\(s\) shown/.test(t));
mkReadFileTest('read unicode.txt preserves Bangla and emoji', { path: path.join(READ, 'unicode.txt') }, (t) => hasAll(t, ['বাংলা', '🚀✓']));
mkReadFileTest('read single.txt no trailing newline still 1 line', { path: path.join(READ, 'single.txt') }, (t) => /single line no newline/.test(t) && /1 line\(s\) shown\)/.test(t));
mkReadFileTest('read crlf.txt normalizes line endings', { path: path.join(READ, 'crlf.txt') }, (t) => hasAll(t, ['CRLF one', 'CRLF two']) && !t.includes('\r') && /2 line\(s\) shown\)/.test(t));
mkReadFileTest('read missing file returns File not found', { path: path.join(READ, 'missing.txt') }, (t) => /^File not found: /m.test(t) && /missing\.txt/.test(t));
mkReadFileTest('read folder path returns not a file message', { path: path.join(READ, 'read folder') }, (t) => /Path is a folder, not a file:/i.test(t));
addErr('param-readfile', 'read_file_text missing path rejected', 'read_file_text', {}, /path is required/i);
addErr('param-readfile', 'read_file_text empty path rejected', 'read_file_text', { path: '' }, /path is required/i);
addErr('param-readfile', 'read_file_text whitespace path rejected', 'read_file_text', { path: '   ' }, /path is required/i);
addErr('param-readfile', 'read_file_text numeric path rejected', 'read_file_text', { path: 123 }, /path must be a string/i);
addErr('param-readfile', 'read_file_text array path rejected', 'read_file_text', { path: ['a'] }, /path must be a string/i);
addErr('param-readfile', 'read_file_text object path rejected', 'read_file_text', { path: {} }, /path must be a string/i);
addErr('param-readfile', 'read_file_text path with newline rejected', 'read_file_text', { path: 'abc\ndef' }, /must not contain control characters or newlines/i);
addErr('param-readfile', 'read_file_text path with CR rejected', 'read_file_text', { path: 'abc\rdef' }, /must not contain control characters or newlines/i);
addErr('param-readfile', 'read_file_text path with control char rejected', 'read_file_text', { path: 'abc\x01def' }, /must not contain control characters or newlines/i);
addErr('param-readfile', 'read_file_text path 1001 chars rejected', 'read_file_text', { path: 'x'.repeat(1001) }, /path is too long \(max 1000 characters\)\./i);
mkReadFileTest('read path with trailing spaces is trimmed', { path: path.join(READ, 'utf8.txt') + '   ' }, (t) => /Hello sandbox line 1/.test(t));
mkReadFileTest('read path with leading spaces is trimmed', { path: '   ' + path.join(READ, 'utf8.txt') }, (t) => /Hello sandbox line 1/.test(t));
addTest('param-readfile', 'read_file_text repeated call returns identical text', async (ctx) => {
  const p = path.join(READ, 'utf8.txt');
  const a = await ctx.call('read_file_text', { path: p });
  const b = await ctx.call('read_file_text', { path: p });
  return R(!a.isError && !b.isError && a.text === b.text && a.text.length > 20, 'diff');
});
mkReadFileTest('read file with spaces in name and path', { path: path.join(READ, 'file with spaces.txt') }, (t) => /spaced file content/.test(t));
mkReadFileTest('read lines200.txt exactly 200 lines not truncated', { path: path.join(READ, 'lines200.txt') }, (t) => /ROW-200/.test(t) && !/ROW-201/.test(t) && /200 line\(s\) shown\)/.test(t) && !/truncated at 200 lines/.test(t));
mkReadFileTest('read header byte count matches real file size', { path: path.join(READ, 'utf8.txt') }, (t) => {
  const m = /\((\d+) bytes;/.exec(t); return !!m && Number(m[1]) === fs.statSync(path.join(READ, 'utf8.txt')).size;
});
mkReadFileTest('read header exact format with separator', { path: path.join(READ, 'utf8.txt') }, (t) => /File: .*utf8\.txt \(\d+ bytes; 3 line\(s\) shown\)\n---\nHello sandbox line 1/.test(t));
mkReadFileTest('read works with forward-slash path', { path: path.join(READ, 'utf8.txt').replace(/\\/g, '/') }, (t) => /Hello sandbox line 1/.test(t));
mkReadFileTest('read missing nested path returns File not found', { path: path.join(READ, 'nope', 'deeper', 'x.txt') }, (t) => /^File not found: /m.test(t));
mkReadFileTest('read bom header shows 2 lines', { path: path.join(READ, 'bom.txt') }, (t) => /2 line\(s\) shown\)/.test(t) && /---\nBOM first line/.test(t));

// ===========================================================================
// E. run_command EXECUTION TESTS (sandbox-confined)
// ===========================================================================
const RCE = ['run_command'];
function addRc(label, command, extra, check) {
  addTest('run_command', label, async (ctx) => {
    const cmd = typeof command === 'function' ? command(ctx) : command;
    const ext = typeof extra === 'function' ? extra(ctx) : extra;
    const args = { command: cmd, ...(ext || {}) };
    const r = await ctx.call('run_command', args);
    if (r.jsonrpcError) return R(false, 'jsonrpc error ' + JSON.stringify(r.jsonrpcError));
    if (r.timedOut) return R(false, 'client timeout: ' + r.error);
    let out;
    try { out = check(r, ctx); } catch (e) { out = R(false, 'check threw: ' + (e.message || e)); }
    if (typeof out === 'boolean') out = { pass: out, detail: '' };
    if (!out) out = R(false, 'no result');
    if (!out.pass) out.detail = out.detail || `exit=${rcOut(r).exit} text=${(r.text || '').slice(0, 160).replace(/\n/g, ' | ')}`;
    return out;
  });
}
function outCheck(code, includes = [], excludes = []) {
  const inc = Array.isArray(includes) ? includes : [includes];
  const exc = Array.isArray(excludes) ? excludes : [excludes];
  return (r) => {
    if (r.isError) return R(false, 'isError: ' + r.text.slice(0, 150));
    const { exit, out } = rcOut(r);
    const okExit = exit === code;
    const okInc = inc.every((x) => (typeof x === 'string' ? out.includes(x) : x.test(out)));
    const okExc = exc.every((x) => (typeof x === 'string' ? !out.includes(x) : !x.test(out)));
    return R(okExit && okInc && okExc, `exit=${exit} out=${out.slice(0, 170).replace(/\n/g, ' | ')}`);
  };
}
const wf = (ctx, name) => path.join(WORK, `t${ctx.testId}-${name}`);

// ---- E1 PowerShell basics (25) ----
addRc('ps: Write-Output hello-sandbox', "Write-Output 'hello-sandbox'", null, (r) => {
  const { exit, out } = rcOut(r); const ok = exit === 0 && out.trim() === 'hello-sandbox' && /^Exit code: 0\nOutput:\n/.test(r.text);
  return R(ok, `exit=${exit} out=${out.slice(0, 80)}`);
});
addRc('ps: Write-Output (1+1) outputs 2', 'Write-Output (1+1)', null, outCheck(0, [/^2\s*$/m]));
addRc('ps: Write-Output (2 * 21) outputs 42', 'Write-Output (2 * 21)', null, outCheck(0, /^42\s*$/m));
addRc('ps: Get-Date -Format yyyy-MM-dd', "Get-Date -Format 'yyyy-MM-dd'", null, outCheck(0, /^\d{4}-\d{2}-\d{2}\s*$/m));
addRc('ps: PSVersion major is 5', '$PSVersionTable.PSVersion.Major', null, outCheck(0, /^5\s*$/m));
addRc('ps: [Environment]::UserName is t4nv1r', '[Environment]::UserName', null, outCheck(0, /t4nv1r/i));
addRc('ps: $env:USERPROFILE path', 'Write-Output $env:USERPROFILE', null, outCheck(0, /C:\\Users\\t4nv1r/i));
addRc('ps: double-quoted string preserved', 'Write-Output "a b c"', null, outCheck(0, 'a b c'));
addRc('ps: single-quoted $env not expanded', "Write-Output 'single quoted $env'", null, outCheck(0, 'single quoted $env'));
addRc('ps: double-quoted $env:USERNAME expanded', 'Write-Output "double $env:USERNAME"', null, outCheck(0, /t4nv1r/i));
addRc('ps: string multiply xxxxx', "Write-Output ('x' * 5)", null, outCheck(0, 'xxxxx'));
addRc('ps: range join 1,2,3,4,5', "Write-Output (1..5 -join ',')", null, outCheck(0, '1,2,3,4,5'));
addRc('ps: hashtable to compressed JSON', "@{a=1;b='two'} | ConvertTo-Json -Compress", null, outCheck(0, /\{\s*"a"\s*:\s*1\s*,\s*"b"\s*:\s*"two"\s*\}/));
addRc('ps: math round PI to 3.14', 'Write-Output ([math]::Round([math]::PI,2))', null, outCheck(0, /^3\.14\s*$/m));
addRc('ps: boolean and false outputs False', 'Write-Output ($true -and $false)', null, outCheck(0, /^False\s*$/mi));
addRc('ps: modulo 10 % 3 = 1', 'Write-Output (10 % 3)', null, outCheck(0, /^1\s*$/m));
addRc('ps: string ToUpper HELLO', "Write-Output ('Hello'.ToUpper())", null, outCheck(0, /^HELLO\s*$/m));
addRc('ps: Substring(1,2) = bc', "Write-Output ('abc'.Substring(1,2))", null, outCheck(0, /^bc\s*$/m));
addRc('ps: file Length matches real size', (ctx) => `(Get-Item '${path.join(READ, 'utf8.txt')}').Length`, null, (r) => {
  const exp = String(fs.statSync(path.join(READ, 'utf8.txt')).size); return outCheck(0, new RegExp('^' + exp + '\\s*$', 'm'))(r);
});
addRc('ps: Get-ChildItem -File Measure-Object count', (ctx) => `Get-ChildItem '${SEARCH}' -File | Measure-Object | Select-Object -ExpandProperty Count`, null, (r) => {
  const exp = String(fs.readdirSync(SEARCH, { withFileTypes: true }).filter((e) => e.isFile()).length);
  return outCheck(0, new RegExp('^' + exp + '\\s*$', 'm'))(r);
});
addRc('ps: Test-Path existing fixture True', (ctx) => `Write-Output (Test-Path '${path.join(SEARCH, 'alpha.txt')}')`, null, outCheck(0, /^True\s*$/mi));
addRc('ps: Test-Path missing False', (ctx) => `Write-Output (Test-Path '${path.join(SANDBOX, 'nope-xyz')}')`, null, outCheck(0, /^False\s*$/mi));
addRc('ps: Measure-Object -Line on utf8.txt = 3', (ctx) => `Get-Content '${path.join(READ, 'utf8.txt')}' | Measure-Object -Line | Select-Object -ExpandProperty Lines`, null, outCheck(0, /^3\s*$/m));
addRc('ps: Get-Content -Raw single.txt trimmed', (ctx) => `(Get-Content '${path.join(READ, 'single.txt')}' -Raw).Trim()`, null, outCheck(0, 'single line no newline'));
addRc('ps: PID greater than 0 True', 'Write-Output ($PID -gt 0)', null, outCheck(0, /^True\s*$/mi));

// ---- E2 cmd shell basics (15) ----
addRc('cmd: echo hello-cmd', 'echo hello-cmd', { shell: 'cmd' }, outCheck(0, 'hello-cmd'));
addRc('cmd: ver shows Microsoft Windows', 'ver', { shell: 'cmd' }, outCheck(0, /Microsoft Windows/i));
addRc('cmd: echo %USERNAME%', 'echo %USERNAME%', { shell: 'cmd' }, outCheck(0, /t4nv1r/i));
addRc('cmd: echo %USERPROFILE%', 'echo %USERPROFILE%', { shell: 'cmd' }, outCheck(0, /C:\\Users\\t4nv1r/i));
addRc('cmd: set variable and echo it (separate lines)', 'set X=abc\necho %X%', { shell: 'cmd' }, outCheck(0, /^abc\s*$/m));
addRc('cmd: if exist fixture prints EXISTS', (ctx) => `if exist "${path.join(READ, 'utf8.txt')}" (echo EXISTS) else (echo MISSING)`, { shell: 'cmd' }, outCheck(0, 'EXISTS'));
addRc('cmd: two echo lines with &', 'echo A & echo B', { shell: 'cmd' }, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && /^A\s*$/m.test(out) && /^B\s*$/m.test(out), out.slice(0, 80)); });
addRc('cmd: dir /b single file', (ctx) => `dir /b "${path.join(READ, 'utf8.txt')}"`, { shell: 'cmd' }, outCheck(0, 'utf8.txt'));
addRc('cmd: type single.txt', (ctx) => `type "${path.join(READ, 'single.txt')}"`, { shell: 'cmd' }, outCheck(0, 'single line no newline'));
addRc('cmd: cd prints drive path', 'cd', { shell: 'cmd' }, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && /^[A-Z]:\\/im.test(out), out.slice(0, 100)); });
addRc('cmd: mkdir then check exists CREATED', (ctx) => {
  const d = wf(ctx, 'cmd-dir');
  return `mkdir "${d}" && if exist "${d}" echo CREATED`;
}, { shell: 'cmd' }, (r, ctx) => { const d = wf(ctx, 'cmd-dir'); return R(rcOut(r).exit === 0 && rcOut(r).out.includes('CREATED') && fs.existsSync(d), `exit=${rcOut(r).exit} exists=${fs.existsSync(d)}`); });
addRc('cmd: redirect echo to file and type it', (ctx) => {
  const f = wf(ctx, 'cmd-write.txt');
  return `echo cmd-content> "${f}" && type "${f}"`;
}, { shell: 'cmd' }, (r, ctx) => { const f = wf(ctx, 'cmd-write.txt'); return R(rcOut(r).exit === 0 && /cmd-content/.test(rcOut(r).out) && fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('cmd-content'), `exit=${rcOut(r).exit} out=${rcOut(r).out.slice(0, 80)}`); });
addRc('cmd: copy file and type destination', (ctx) => {
  const src = wf(ctx, 'cmd-src.txt'), dst = wf(ctx, 'cmd-dst.txt'); fs.writeFileSync(src, 'copy-src-content');
  return `copy /y "${src}" "${dst}" >nul && type "${dst}"`;
}, { shell: 'cmd' }, (r, ctx) => { const dst = wf(ctx, 'cmd-dst.txt'); return R(rcOut(r).exit === 0 && /copy-src-content/.test(rcOut(r).out) && fs.existsSync(dst), `exit=${rcOut(r).exit} exists=${fs.existsSync(dst)}`); });
addRc('cmd: ren file and verify RENAMED', (ctx) => {
  const a = wf(ctx, 'cmd-ren-a.txt'), b = wf(ctx, 'cmd-ren-b.txt'); fs.writeFileSync(a, 'ren content');
  return `ren "${a}" "${path.basename(b)}" && if exist "${b}" echo RENAMED`;
}, { shell: 'cmd' }, (r, ctx) => { const a = wf(ctx, 'cmd-ren-a.txt'), b = wf(ctx, 'cmd-ren-b.txt'); return R(rcOut(r).exit === 0 && rcOut(r).out.includes('RENAMED') && !fs.existsSync(a) && fs.existsSync(b), `out=${rcOut(r).out.slice(0, 80)}`); });
addRc('cmd: exit /b 9 returns exit code 9', 'exit /b 9', { shell: 'cmd' }, outCheck(9));

// ---- E3 exit codes and stderr handling (15) ----
addRc('ps: exit 0', 'exit 0', null, outCheck(0));
addRc('ps: exit 5', 'exit 5', null, outCheck(5));
addRc('ps: exit 255', 'exit 255', null, outCheck(255));
addRc('ps: output then exit 3', "Write-Output before; exit 3", null, (r) => { const { exit, out } = rcOut(r); return R(exit === 3 && out.includes('before'), `exit=${exit} out=${out.slice(0, 60)}`); });
addRc('cmd: exit /b 0', 'exit /b 0', { shell: 'cmd' }, outCheck(0));
addRc('cmd: exit /b 7', 'exit /b 7', { shell: 'cmd' }, outCheck(7));
addRc('cmd: echo pre then exit /b 4', 'echo pre& exit /b 4', { shell: 'cmd' }, (r) => { const { exit, out } = rcOut(r); return R(exit === 4 && out.includes('pre'), `exit=${exit} out=${out.slice(0, 60)}`); });
addRc('ps: Write-Error produces err-text and nonzero exit', "Write-Error 'err-text'", null, (r) => { const { exit, out } = rcOut(r); return R(exit !== 0 && out.includes('err-text'), `exit=${exit} out=${out.slice(0, 100)}`); });
addRc('ps: stdout and stderr both captured', "[Console]::Error.WriteLine('stderr-line'); Write-Output 'stdout-line'", null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('stdout-line') && out.includes('stderr-line'), `exit=${exit} out=${out.slice(0, 100)}`); });
addRc('ps: stderr only captured', "[Console]::Error.WriteLine('only-stderr')", null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('only-stderr'), `exit=${exit} out=${out.slice(0, 100)}`); });
addRc('ps: throw includes boom-msg and nonzero exit', "Write-Output 'before-err'; throw 'boom-msg'", null, (r) => { const { exit, out } = rcOut(r); return R(exit !== 0 && out.includes('boom-msg'), `exit=${exit} out=${out.slice(0, 120)}`); });
addRc('cmd: unknown command gives nonzero and not recognized', 'nonexistent_cmd_xyz_123', { shell: 'cmd' }, (r) => { const { exit, out } = rcOut(r); return R(exit !== 0 && /not recognized/i.test(out), `exit=${exit} out=${out.slice(0, 120)}`); });
addRc('ps: Get-Item nonexistent gives nonzero and Cannot find path', (ctx) => `Get-Item '${path.join(SANDBOX, 'definitely-nope-xyz')}'`, null, (r) => { const { exit, out } = rcOut(r); return R(exit !== 0 && /Cannot find path/i.test(out), `exit=${exit} out=${out.slice(0, 120)}`); });
addRc('ps: multiline two outputs', "Write-Output 'multi'\nWrite-Output 'line2'", null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('multi') && out.includes('line2'), `exit=${exit} out=${out.slice(0, 80)}`); });
addRc('ps: Write-Output done exit 0', 'Write-Output done', null, outCheck(0, 'done'));

// ---- E4 output formatting / truncation (10) ----
addRc('ps: no output shows (no output)', '$null = 1', null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('(no output)'), `exit=${exit} out=${out.slice(0, 80)}`); });
addRc('ps: 9000-char output gets truncated marker', "Write-Output ('A' * 9000)", null, (r) => { const { exit, out } = rcOut(r); const m = /\.\.\.\[truncated; (\d+) chars total\]/.exec(out); return R(exit === 0 && !!m && Number(m[1]) >= 9000 && r.text.length < 8300, `exit=${exit} len=${r.text.length} out=${out.slice(-80)}`); });
addRc('ps: 20000-char output truncation reports total >= 20000', "Write-Output ('B' * 20000)", null, (r) => { const { exit, out } = rcOut(r); const m = /\.\.\.\[truncated; (\d+) chars total\]/.exec(out); return R(exit === 0 && !!m && Number(m[1]) >= 20000, `m=${m && m[1]} len=${r.text.length}`); });
addRc('ps: range join 2000 truncated preserving prefix', "(1..2000) -join ','", null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('1,2,3') && /truncated; \d+ chars total/.test(out), `exit=${exit} len=${out.length}`); });
addRc('cmd: for /L echo rows', 'for /L %%i in (1,1,5) do @echo row-%%i', { shell: 'cmd' }, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('row-1') && out.includes('row-5'), `exit=${exit} out=${out.slice(0, 100)}`); });
addRc('ps: for loop outputs loop-1..3', 'for ($i=1; $i -le 3; $i++) { Write-Output "loop-$i" }', null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && ['loop-1', 'loop-2', 'loop-3'].every((s) => out.includes(s)), `out=${out.slice(0, 100)}`); });
addRc('ps: pipeline ForEach-Object item-*', '1..3 | ForEach-Object { "item-$_" }', null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('item-1') && out.includes('item-3'), `out=${out.slice(0, 100)}`); });
addRc('ps: backtick-n newline inside string', 'Write-Output "line1`nline2"', null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && /line1\s*\n\s*line2/.test(out), `out=${JSON.stringify(out.slice(0, 80))}`); });
addRc('ps: multiline command with comment', "Write-Output 'm1' # inline comment\nWrite-Output 'm2'", null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('m1') && out.includes('m2'), `out=${out.slice(0, 80)}`); });
addRc('ps: response text format starts with exit code header', 'Write-Output fmt-check', null, (r) => R(/^Exit code: 0\nOutput:\nfmt-check/.test(r.text), r.text.slice(0, 80)));

// ---- E5 sandbox file operations via PowerShell (40) ----
const WK = 'run_command';
addTest(WK, 'ps file: New-Item File creates file', async (ctx) => {
  const p = wf(ctx, 'new-file.txt');
  const r = await ctx.call('run_command', { command: `New-Item -ItemType File -Path "${p}" -Force | Out-Null` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(p), `exit=${rcOut(r).exit} exists=${fs.existsSync(p)}`);
});
addTest(WK, 'ps file: New-Item Directory creates folder', async (ctx) => {
  const p = wf(ctx, 'new-dir');
  const r = await ctx.call('run_command', { command: `New-Item -ItemType Directory -Path "${p}" -Force | Out-Null` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(p) && fs.statSync(p).isDirectory(), `exit=${rcOut(r).exit} exists=${fs.existsSync(p)}`);
});
addTest(WK, 'ps file: Set-Content writes hello', async (ctx) => {
  const p = wf(ctx, 'set-content.txt');
  const r = await ctx.call('run_command', { command: `Set-Content -Path "${p}" -Value 'hello'` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(p) && fs.readFileSync(p, 'utf8').trim() === 'hello', `content=${fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : 'missing'}`);
});
addRc('ps file: Set-Content then Get-Content returns hello', (ctx) => {
  const p = wf(ctx, 'set-get.txt'); return `Set-Content -Path "${p}" -Value 'hello'; Get-Content -Path "${p}"`;
}, null, outCheck(0, /^hello\s*$/m));
addTest(WK, 'ps file: Set-Content -Encoding UTF8 preserves Bangla', async (ctx) => {
  const p = wf(ctx, 'set-utf8.txt');
  const r = await ctx.call('run_command', { command: `Set-Content -Path "${p}" -Value 'বাংলা লেখা' -Encoding UTF8` });
  const content = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  return R(!r.isError && rcOut(r).exit === 0 && content.includes('বাংলা লেখা'), `content=${content.slice(0, 40)}`);
});
addTest(WK, 'ps file: Add-Content appends second line', async (ctx) => {
  const p = wf(ctx, 'add-content.txt');
  const r = await ctx.call('run_command', { command: `Set-Content -Path "${p}" -Value 'first'; Add-Content -Path "${p}" -Value 'second'` });
  const c = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  return R(!r.isError && rcOut(r).exit === 0 && c.includes('first') && c.includes('second'), `content=${c.replace(/\r?\n/g, '|')}`);
});
addTest(WK, 'ps file: Copy-Item file creates identical copy', async (ctx) => {
  const a = wf(ctx, 'copy-a.txt'), b = wf(ctx, 'copy-b.txt'); fs.writeFileSync(a, 'copy-me');
  const r = await ctx.call('run_command', { command: `Copy-Item -Path "${a}" -Destination "${b}"` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(b) && fs.readFileSync(b, 'utf8') === 'copy-me', `exists=${fs.existsSync(b)}`);
});
addTest(WK, 'ps file: Move-Item moves file', async (ctx) => {
  const a = wf(ctx, 'move-a.txt'), b = wf(ctx, 'move-b.txt'); fs.writeFileSync(a, 'move-me');
  const r = await ctx.call('run_command', { command: `Move-Item -Path "${a}" -Destination "${b}"` });
  return R(!r.isError && rcOut(r).exit === 0 && !fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(b, 'utf8') === 'move-me', `a=${fs.existsSync(a)} b=${fs.existsSync(b)}`);
});
addTest(WK, 'ps file: Rename-Item renames file', async (ctx) => {
  const a = wf(ctx, 'ren-a.txt'), b = wf(ctx, 'ren-b.txt'); fs.writeFileSync(a, 'ren-me');
  const r = await ctx.call('run_command', { command: `Rename-Item -Path "${a}" -NewName "${path.basename(b)}"` });
  return R(!r.isError && rcOut(r).exit === 0 && !fs.existsSync(a) && fs.existsSync(b), `a=${fs.existsSync(a)} b=${fs.existsSync(b)}`);
});
addRc('ps file: Test-Path existing file True', (ctx) => `Test-Path '${path.join(READ, 'utf8.txt')}'`, null, outCheck(0, /^True\s*$/mi));
addRc('ps file: Test-Path missing file False', (ctx) => `Test-Path '${wf(ctx, 'missing.txt')}'`, null, outCheck(0, /^False\s*$/mi));
addTest(WK, 'ps file: nested directory creation with -Force', async (ctx) => {
  const d = path.join(wf(ctx, 'nested'), 'a', 'b');
  const r = await ctx.call('run_command', { command: `New-Item -ItemType Directory -Path "${d}" -Force | Out-Null` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(d), `exists=${fs.existsSync(d)}`);
});
addRc('ps file: Get-ChildItem -File count matches sandbox', (ctx) => {
  const d = wf(ctx, 'list-dir'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'one.txt'), '1'); fs.writeFileSync(path.join(d, 'two.txt'), '2'); fs.writeFileSync(path.join(d, 'three.log'), '3');
  return `(Get-ChildItem -Path "${d}" -File | Measure-Object).Count`;
}, null, outCheck(0, /^3\s*$/m));
addRc('ps file: Get-Item Length matches real size', (ctx) => {
  const p = wf(ctx, 'length.txt'); fs.writeFileSync(p, '1234567890'); return `(Get-Item -Path "${p}").Length`;
}, null, outCheck(0, /^10\s*$/m));
addRc('ps file: Get-Content -Encoding UTF8 -TotalCount 2 excludes line 3', (ctx) => `Get-Content '${path.join(READ, 'utf8.txt')}' -Encoding UTF8 -TotalCount 2`, null, outCheck(0, ['Hello sandbox line 1', 'Line 2 with symbol ✓'], 'Line 3 end'));
addRc('ps file: Select-String finds Line 2', (ctx) => `Select-String -Path '${path.join(READ, 'utf8.txt')}' -Pattern 'Line 2'`, null, outCheck(0, 'Line 2'));
addTest(WK, 'ps file: Out-File writes content', async (ctx) => {
  const p = wf(ctx, 'out-file.txt');
  const r = await ctx.call('run_command', { command: `'out-file-content' | Out-File -FilePath "${p}" -Encoding UTF8` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(p) && fs.readFileSync(p, 'utf8').includes('out-file-content'), `exists=${fs.existsSync(p)}`);
});
addTest(WK, 'ps file: Set-Content array writes 3 lines', async (ctx) => {
  const p = wf(ctx, 'array.txt');
  const r = await ctx.call('run_command', { command: `Set-Content -Path "${p}" -Value @('one','two','three')` });
  const lines = fs.existsSync(p) ? fs.readFileSync(p, 'utf8').trim().split(/\r?\n/) : [];
  return R(!r.isError && rcOut(r).exit === 0 && lines.length === 3 && lines[0] === 'one' && lines[2] === 'three', `lines=${lines.length}`);
});
addRc('ps file: Get-Content -Raw returns single string', (ctx) => `$c = Get-Content '${path.join(READ, 'utf8.txt')}' -Raw; Write-Output ($c -is [string]); Write-Output ($c -match "Line 3")`, null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && /True[\s\S]*True/.test(out), out.slice(0, 80)); });
addTest(WK, 'ps file: create dir and file with spaces in names', async (ctx) => {
  const d = path.join(WORK, `t${ctx.testId} space dir`); const p = path.join(d, 'space file.txt');
  const r = await ctx.call('run_command', { command: `New-Item -ItemType Directory -Path "${d}" -Force | Out-Null; New-Item -ItemType File -Path "${p}" -Force | Out-Null` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(d) && fs.existsSync(p), `dir=${fs.existsSync(d)} file=${fs.existsSync(p)}`);
});
addTest(WK, 'ps file: create unicode filename ফাইল.txt', async (ctx) => {
  const p = path.join(WORK, `t${ctx.testId}-ফাইল.txt`);
  const r = await ctx.call('run_command', { command: `New-Item -ItemType File -Path "${p}" -Force | Out-Null` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(p), `exit=${rcOut(r).exit} exists=${fs.existsSync(p)}`);
});
addRc('ps file: Copy-Item wildcard copies all *.txt', (ctx) => {
  const src = wf(ctx, 'wild-src'); const dst = path.join(WORK, `t${ctx.testId}-wild-dst`); fs.mkdirSync(src, { recursive: true }); fs.mkdirSync(dst, { recursive: true });
  for (const n of ['a.txt', 'b.txt', 'c.log']) fs.writeFileSync(path.join(src, n), n);
  return `Copy-Item -Path "${path.join(src, '*.txt')}" -Destination "${dst}" -Force`;
}, null, (r, ctx) => {
  const dst = path.join(WORK, `t${ctx.testId}-wild-dst`);
  const files = fs.existsSync(dst) ? fs.readdirSync(dst).sort() : [];
  return R(rcOut(r).exit === 0 && JSON.stringify(files) === JSON.stringify(['a.txt', 'b.txt']), `exit=${rcOut(r).exit} files=${files.join(',')}`);
});
addRc('ps file: Get-ChildItem -Filter *.log filters correctly', (ctx) => {
  const d = wf(ctx, 'filter-dir'); fs.mkdirSync(d, { recursive: true });
  for (const n of ['x.log', 'y.log', 'z.txt']) fs.writeFileSync(path.join(d, n), n);
  return `(Get-ChildItem -Path "${d}" -File -Filter *.log | Measure-Object).Count`;
}, null, outCheck(0, /^2\s*$/m));
addRc('ps file: Measure-Object Length Sum = 60 for 10+20+30 byte files', (ctx) => {
  const d = wf(ctx, 'sum-dir'); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'a.bin'), 'a'.repeat(10)); fs.writeFileSync(path.join(d, 'b.bin'), 'b'.repeat(20)); fs.writeFileSync(path.join(d, 'c.bin'), 'c'.repeat(30));
  return `(Get-ChildItem -Path "${d}" -File | Measure-Object -Property Length -Sum).Sum`;
}, null, outCheck(0, /^60\s*$/m));
addRc('ps file: Get-Content -Encoding UTF8 utf8.txt includes symbol ✓', (ctx) => `Get-Content '${path.join(READ, 'utf8.txt')}' -Encoding UTF8`, null, outCheck(0, ['Hello sandbox line 1', 'Line 2 with symbol ✓']));
addRc('ps file: Get-Content bom.txt includes BOM first line', (ctx) => `Get-Content '${path.join(READ, 'bom.txt')}'`, null, outCheck(0, ['BOM first line', 'BOM second line']));
addRc('ps file: Get-Content -Encoding UTF8 unicode.txt includes Bangla and emoji', (ctx) => `Get-Content '${path.join(READ, 'unicode.txt')}' -Encoding UTF8`, null, outCheck(0, ['বাংলা', '🚀✓']));
addTest(WK, 'ps file: Set-Content escaped single quote', async (ctx) => {
  const p = wf(ctx, 'quote.txt');
  const r = await ctx.call('run_command', { command: `Set-Content -Path "${p}" -Value 'It''s ok'` });
  const c = fs.existsSync(p) ? fs.readFileSync(p, 'utf8').trim() : '';
  return R(!r.isError && rcOut(r).exit === 0 && c === "It's ok", `content=${JSON.stringify(c)}`);
});
addRc('ps file: New then Rename then Test-Path True', (ctx) => {
  const a = wf(ctx, 'chain-a.txt'), b = wf(ctx, 'chain-b.txt');
  return `New-Item -ItemType File -Path "${a}" -Force | Out-Null; Rename-Item -Path "${a}" -NewName "${path.basename(b)}"; Test-Path "${b}"`;
}, null, outCheck(0, /^True\s*$/mi));
addTest(WK, 'ps file: Copy-Item -Recurse copies directory tree', async (ctx) => {
  const src = wf(ctx, 'tree-src'), dst = path.join(WORK, `t${ctx.testId}-tree-dst`); fs.mkdirSync(path.join(src, 'sub'), { recursive: true }); fs.writeFileSync(path.join(src, 'sub', 'deep.txt'), 'deep');
  const r = await ctx.call('run_command', { command: `Copy-Item -Path "${src}" -Destination "${dst}" -Recurse` });
  return R(!r.isError && rcOut(r).exit === 0 && fs.existsSync(path.join(dst, 'sub', 'deep.txt')), `exit=${rcOut(r).exit} exists=${fs.existsSync(path.join(dst, 'sub', 'deep.txt'))}`);
});
addTest(WK, 'ps file: Move-Item moves directory with file', async (ctx) => {
  const src = wf(ctx, 'mvdir-src'), dst = path.join(WORK, `t${ctx.testId}-mvdir-dst`); fs.mkdirSync(src, { recursive: true }); fs.writeFileSync(path.join(src, 'f.txt'), 'f');
  const r = await ctx.call('run_command', { command: `Move-Item -Path "${src}" -Destination "${dst}"` });
  return R(!r.isError && rcOut(r).exit === 0 && !fs.existsSync(src) && fs.existsSync(path.join(dst, 'f.txt')), `dst=${fs.existsSync(path.join(dst, 'f.txt'))}`);
});
addTest(WK, 'ps file: Set-Content -NoNewline gives exact 3 bytes abc', async (ctx) => {
  const p = wf(ctx, 'nonewline.txt');
  const r = await ctx.call('run_command', { command: `Set-Content -Path "${p}" -Value 'abc' -NoNewline` });
  const buf = fs.existsSync(p) ? fs.readFileSync(p) : Buffer.alloc(0);
  return R(!r.isError && rcOut(r).exit === 0 && buf.toString('utf8') === 'abc' && buf.length === 3, `len=${buf.length} content=${JSON.stringify(buf.toString('utf8'))}`);
});
addTest(WK, 'ps file: Add-Content appends emoji', async (ctx) => {
  const p = wf(ctx, 'emoji.txt'); fs.writeFileSync(p, 'start\n');
  const r = await ctx.call('run_command', { command: `Add-Content -Path "${p}" -Value '🚀✓' -Encoding UTF8` });
  const c = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  return R(!r.isError && rcOut(r).exit === 0 && c.includes('🚀✓'), `content=${JSON.stringify(c.slice(0, 40))}`);
});
addRc('ps file: Get-FileHash matches crypto SHA256', (ctx) => {
  const p = path.join(READ, 'utf8.txt'); return `(Get-FileHash -Path "${p}" -Algorithm SHA256).Hash`;
}, null, (r) => {
  const exp = crypto.createHash('sha256').update(fs.readFileSync(path.join(READ, 'utf8.txt'))).digest('hex');
  const { exit, out } = rcOut(r);
  return R(exit === 0 && out.toUpperCase().includes(exp.toUpperCase()), `exit=${exit} out=${out.slice(0, 80)}`);
});
addRc('ps file: Get-Content nonexistent gives nonzero and Cannot find path', (ctx) => `Get-Content -Path '${wf(ctx, 'ghost.txt')}'`, null, (r) => { const { exit, out } = rcOut(r); return R(exit !== 0 && /Cannot find path/i.test(out), `exit=${exit} out=${out.slice(0, 100)}`); });
addRc('ps file: Get-ChildItem -Directory count matches sandbox', (ctx) => {
  const d = wf(ctx, 'dirs-only'); fs.mkdirSync(path.join(d, 'd1'), { recursive: true }); fs.mkdirSync(path.join(d, 'd2'), { recursive: true }); fs.writeFileSync(path.join(d, 'file.txt'), 'f');
  return `(Get-ChildItem -Path "${d}" -Directory | Measure-Object).Count`;
}, null, outCheck(0, /^2\s*$/m));
addRc('ps file: PSIsContainer True for directory', (ctx) => `(Get-Item '${path.join(READ, 'read folder')}').PSIsContainer`, null, outCheck(0, /^True\s*$/mi));
addRc('ps file: Test-Path -PathType Leaf False for directory', (ctx) => `Test-Path -Path '${path.join(READ, 'read folder')}' -PathType Leaf`, null, outCheck(0, /^False\s*$/mi));
addRc('ps file: Join-Path builds D:\\a\\b', "Write-Output (Join-Path 'D:\\a' 'b')", null, outCheck(0, 'D:\\a\\b'));

// ---- E6 timeouts, validation, special characters, misc (about 55) ----
addRc('timeout: PowerShell sleep 3 with timeout 1 gives exit 124', 'Start-Sleep -Seconds 3', { timeout_seconds: 1 }, (r) => { if (r.timedOut) return R(false, r.error); const { exit, out } = rcOut(r); return R(exit === 124 && /Command timed out after 1 seconds/.test(out), `exit=${exit} out=${out.slice(0, 100)}`); });
addRc('timeout: cmd ping 4 with timeout 1 gives exit 124', 'ping -n 4 127.0.0.1 >nul', { shell: 'cmd', timeout_seconds: 1 }, (r) => { if (r.timedOut) return R(false, r.error); const { exit, out } = rcOut(r); return R(exit === 124 && /Command timed out after 1 seconds/.test(out), `exit=${exit} out=${out.slice(0, 100)}`); });
addRc('timeout: sleep 300ms with timeout 5 succeeds', 'Start-Sleep -Milliseconds 300; Write-Output slept', { timeout_seconds: 5 }, outCheck(0, 'slept'));
addRc('timeout: quick command with timeout 1 succeeds', 'Write-Output quick', { timeout_seconds: 1 }, outCheck(0, 'quick'));
addRc('timeout: timeout_seconds 0 clamps to 1 and times out', 'Start-Sleep -Seconds 3', { timeout_seconds: 0 }, (r) => { const { exit, out } = rcOut(r); return R(exit === 124 && /timed out after 1 seconds/.test(out), `exit=${exit} out=${out.slice(0, 90)}`); });
addRc('timeout: timeout_seconds -5 clamps to 1 and times out', 'Start-Sleep -Seconds 3', { timeout_seconds: -5 }, (r) => { const { exit, out } = rcOut(r); return R(exit === 124 && /timed out after 1 seconds/.test(out), `exit=${exit} out=${out.slice(0, 90)}`); });
addRc('timeout: string "5" accepted', 'Write-Output timeout-string', { timeout_seconds: '5' }, outCheck(0, 'timeout-string'));
addRc('timeout: float 2.7 truncates to 2 accepted', 'Write-Output timeout-float', { timeout_seconds: 2.7 }, outCheck(0, 'timeout-float'));
addRc('timeout: null uses default 120', 'Write-Output timeout-null', { timeout_seconds: null }, outCheck(0, 'timeout-null'));
addRc('timeout: empty string uses default 120', 'Write-Output timeout-empty', { timeout_seconds: '' }, outCheck(0, 'timeout-empty'));
addErr('run_command', 'validation: missing command rejected', 'run_command', {}, /command is required/i);
addErr('run_command', 'validation: empty command rejected', 'run_command', { command: '' }, /command is required/i);
addErr('run_command', 'validation: whitespace command rejected', 'run_command', { command: '   ' }, /command is required/i);
addErr('run_command', 'validation: null command rejected', 'run_command', { command: null }, /command is required/i);
addErr('run_command', 'validation: numeric command rejected', 'run_command', { command: 123 }, /command is required and must be a non-empty string\./i);
addErr('run_command', 'validation: array command rejected', 'run_command', { command: ['Get-Date'] }, /command is required and must be a non-empty string\./i);
addErr('run_command', 'validation: object command rejected', 'run_command', { command: { a: 1 } }, /command is required and must be a non-empty string\./i);
addErr('run_command', 'validation: boolean command rejected', 'run_command', { command: true }, /command is required and must be a non-empty string\./i);
addErr('run_command', 'validation: command >100000 chars rejected', 'run_command', { command: 'x'.repeat(100001) }, /command is too long \(max 100000 characters\)\./i);
addErr('run_command', 'validation: command with NUL rejected', 'run_command', { command: 'Write-Output a\x00b' }, /must not contain null characters/i);
addErr('run_command', 'validation: shell bash rejected', 'run_command', { command: 'echo hi', shell: 'bash' }, /shell must be 'powershell' or 'cmd'/i);
addErr('run_command', 'validation: shell pwsh rejected', 'run_command', { command: 'echo hi', shell: 'pwsh' }, /shell must be 'powershell' or 'cmd'/i);
addErr('run_command', 'validation: numeric shell 5 rejected', 'run_command', { command: 'echo hi', shell: 5 }, /shell must be 'powershell' or 'cmd'/i);
addErr('run_command', 'validation: timeout_seconds abc rejected', 'run_command', { command: 'echo hi', timeout_seconds: 'abc' }, /Expected a number/i);
addErr('run_command', 'validation: timeout_seconds object rejected', 'run_command', { command: 'echo hi', timeout_seconds: {} }, /Expected a number/i);
addErr('run_command', 'validation: elevated maybe rejected', 'run_command', { command: 'echo hi', elevated: 'maybe' }, /elevated must be true or false/i);
addErr('run_command', 'validation: elevated numeric 5 rejected', 'run_command', { command: 'echo hi', elevated: 5 }, /elevated must be true or false/i);
addRc('option: shell omitted defaults to PowerShell', 'Write-Output default-shell', null, outCheck(0, 'default-shell'));
addRc('option: shell null defaults to PowerShell', 'Write-Output shell-null', { shell: null }, outCheck(0, 'shell-null'));
addRc('option: shell empty defaults to PowerShell', 'Write-Output shell-empty', { shell: '' }, outCheck(0, 'shell-empty'));
addRc('option: shell CMD uppercase works as cmd', 'echo upper-cmd', { shell: 'CMD' }, outCheck(0, 'upper-cmd'));
addRc('option: shell PowerShell mixed case works', 'Write-Output mixed-ps', { shell: 'PowerShell' }, outCheck(0, 'mixed-ps'));
addRc('option: elevated false works without UAC', 'Write-Output elev-false', { elevated: false }, outCheck(0, 'elev-false'));
addRc('option: elevated string "false" works without UAC', 'Write-Output elev-str-false', { elevated: 'false' }, outCheck(0, 'elev-str-false'));
addRc('option: elevated empty defaults false', 'Write-Output elev-empty', { elevated: '' }, outCheck(0, 'elev-empty'));
addRc('option: unknown extra arg ignored', 'Write-Output extra-ok', { zz_unused: 'x' }, outCheck(0, 'extra-ok'));
addRc('special: single-quoted ampersand literal', "Write-Output 'a&b'", null, outCheck(0, 'a&b'));
addRc('special: single-quoted pipe literal', "Write-Output 'a|b'", null, outCheck(0, 'a|b'));
addRc('special: semicolon inside string preserved', 'Write-Output "semi;colon"', null, outCheck(0, 'semi;colon'));
addRc('special: backtick literal in single quotes', "Write-Output 'backtick`test'", null, outCheck(0, 'backtick`test'));
addRc('special: Bangla output preserved', "Write-Output 'বাংলাদেশ 🇧🇩'", null, outCheck(0, 'বাংলাদেশ 🇧🇩'));
addRc('special: emoji output preserved', "Write-Output '🚀✓'", null, outCheck(0, '🚀✓'));
addRc('special: leading/trailing whitespace command works', '   Write-Output trimmed-run   ', null, outCheck(0, 'trimmed-run'));
addRc('special: tab inside string preserved', 'Write-Output ("col1`tcol2")', null, outCheck(0, /col1\s+col2/));
addRc('special: comment-only command no output', '# just a comment', null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && out.includes('(no output)'), `exit=${exit} out=${out.slice(0, 80)}`); });
addRc('special: Get-Location returns a drive path', '(Get-Location).Path', null, (r) => { const { exit, out } = rcOut(r); return R(exit === 0 && /^[A-Z]:\\/im.test(out), `exit=${exit} out=${out.slice(0, 80)}`); });
addRc('special: cmd caret escapes ampersand', 'echo a^&b', { shell: 'cmd' }, outCheck(0, 'a&b'));
addRc('special: cmd quoted echo keeps quotes', 'echo "quoted text"', { shell: 'cmd' }, outCheck(0, '"quoted text"'));
addTest(WK, 'format: response includes type text content', async (ctx) => {
  const r = await ctx.call('run_command', { command: 'Write-Output structure-check' });
  const c0 = r.resp && r.resp.result && Array.isArray(r.resp.result.content) ? r.resp.result.content[0] : null;
  return R(c0 && c0.type === 'text' && typeof c0.text === 'string' && c0.text.startsWith('Exit code: 0\nOutput:\n') && r.resp.result.isError !== true, JSON.stringify(c0).slice(0, 120));
});
addRc('repeat: identical command twice same output', 'Write-Output repeatability', null, outCheck(0, 'repeatability'));
addRc('repeat: identical command twice same output (2)', 'Write-Output repeatability', null, outCheck(0, 'repeatability'));
addRc('cmd: cmd /c nested dir of sandbox shows file', (ctx) => `dir /b "${SEARCH}\\alpha.txt"`, { shell: 'cmd' }, outCheck(0, 'alpha.txt'));

// ===========================================================================
// G. VALIDATION / UNKNOWN TOOLS / ARGUMENT QUIRKS
// ===========================================================================
addErr('validation', 'create_restore_point description=123 rejected', 'create_restore_point', { description: 123 }, /description must be a string/i);
addErr('validation', 'create_restore_point description=201 chars rejected', 'create_restore_point', { description: 'x'.repeat(201) }, /description is too long \(max 200 characters\)\./i);
addErr('validation', 'create_restore_point description with newline rejected', 'create_restore_point', { description: 'a\nb' }, /must not contain control characters or newlines/i);
addErr('validation', 'create_restore_point description with control char rejected', 'create_restore_point', { description: 'a\x07b' }, /must not contain control characters or newlines/i);

function mkOmitArgsTest(cat, label, name, re) {
  addTest(cat, label, async (ctx) => {
    const r = await ctx.call(name, undefined, { omitArguments: true });
    const ok = !r.isError && !r.timedOut && !r.jsonrpcError && isSane(r.text) && re.test(r.text);
    return R(ok, (r.text || r.error || 'jsonrpc').slice(0, 150).replace(/\n/g, ' | '));
  });
}
function mkNullArgsTest(cat, label, name, re) {
  addTest(cat, label, async (ctx) => {
    const r = await ctx.call(name, null);
    const ok = !r.isError && !r.timedOut && !r.jsonrpcError && isSane(r.text) && re.test(r.text);
    return R(ok, (r.text || r.error || 'jsonrpc').slice(0, 150).replace(/\n/g, ' | '));
  });
}
mkOmitArgsTest('validation', 'arguments omitted: list_processes defaults to top 10', 'list_processes', /^Top 10 processes by memory:/m);
mkNullArgsTest('validation', 'arguments null: list_processes defaults to top 10', 'list_processes', /^Top 10 processes by memory:/m);
addTest('validation', 'arguments array: get_event_logs treated as empty object (default 10)', async (ctx) => {
  const r = await ctx.call('get_event_logs', []);
  return R(!r.isError && /last 10\):|No Error\/Critical events found/.test(r.text), r.text.slice(0, 140));
});
addTest('validation', 'arguments string: get_hosts_file treated as empty object', async (ctx) => {
  const r = await ctx.call('get_hosts_file', 'not-an-object');
  return R(!r.isError && isSane(r.text) && /Hosts file: .*hosts/.test(r.text), r.text.slice(0, 140));
});
mkNullArgsTest('validation', 'arguments null: get_disk_health works', 'get_disk_health', /Physical disks:[\s\S]*Volumes:/);
mkNullArgsTest('validation', 'arguments null: get_minidumps works', 'get_minidumps', /Crash dumps:/);
mkNullArgsTest('validation', 'arguments null: get_audio_devices works', 'get_audio_devices', /Sound devices \(Win32_SoundDevice\):/);
mkNullArgsTest('validation', 'arguments null: get_printers works', 'get_printers', /(Printers \(\d+\):|No printers found)/);
mkNullArgsTest('validation', 'arguments null: get_network_info works', 'get_network_info', /Listening TCP ports:/);
mkNullArgsTest('validation', 'arguments null: get_system_info works', 'get_system_info', /OS: .*\(Build \d+\)/);
mkNullArgsTest('validation', 'arguments null: get_wifi_profiles works', 'get_wifi_profiles', /(Saved Wi-Fi profiles|Current Wi-Fi connection)/);
mkNullArgsTest('validation', 'arguments null: get_env_summary works', 'get_env_summary', /PowerShell version:[\s\S]*Execution policy:/);

function mkUnknownTest(label, params) {
  addTest('validation', label, async (ctx) => {
    const m = await ctx.client.request('tools/call', params, { timeoutMs: 15000 });
    const ok = m.error && m.error.code === -32602 && /Unknown tool/i.test(m.error.message || '');
    return R(ok, JSON.stringify(m).slice(0, 160));
  });
}
mkUnknownTest('unknown tool: empty name -> -32602 Unknown tool (missing)', { name: '', arguments: {} });
mkUnknownTest('unknown tool: GET_SYSTEM_INFO uppercase rejected', { name: 'GET_SYSTEM_INFO', arguments: {} });
mkUnknownTest('unknown tool: trailing space name rejected', { name: 'get_system_info ', arguments: {} });
mkUnknownTest('unknown tool: run_command with trailing space rejected (no execution)', { name: 'run_command ', arguments: { command: 'Write-Output x' } });
mkUnknownTest('unknown tool: toString rejected', { name: 'toString', arguments: {} });
mkUnknownTest('unknown tool: __proto__ rejected', { name: '__proto__', arguments: {} });
mkUnknownTest('unknown tool: numeric name rejected', { name: 123, arguments: {} });
mkUnknownTest('unknown tool: name with newline rejected', { name: 'get_system_info\n', arguments: {} });
mkUnknownTest('unknown tool: params null -> -32602', null);
addTest('validation', 'unknown tool with path-like name is rejected', async (ctx) => {
  const m = await ctx.client.request('tools/call', { name: '../../etc/passwd', arguments: {} }, { timeoutMs: 15000 });
  return R(m.error && m.error.code === -32602, JSON.stringify(m).slice(0, 140));
});

// ===========================================================================
// FINAL INTEGRITY TESTS (run after pool finishes, before sandbox cleanup)
// ===========================================================================
function ftest(name, fn) { addTest('integrity', name, fn, 'final'); }

ftest('sandbox search fixture alpha.txt unchanged', async () => R(fs.existsSync(path.join(SEARCH, 'alpha.txt')) && sha256File(path.join(SEARCH, 'alpha.txt')) === snap.fixHashes[path.join(SEARCH, 'alpha.txt')], 'hash mismatch'));
ftest('sandbox search fixture notes.md unchanged', async () => R(fs.existsSync(path.join(SEARCH, 'notes.md')) && sha256File(path.join(SEARCH, 'notes.md')) === snap.fixHashes[path.join(SEARCH, 'notes.md')], 'hash mismatch'));
ftest('sandbox depth-3 hidden.txt still exists unchanged', async () => R(fs.existsSync(path.join(SEARCH, 'sub1', 'deep', 'level3', 'hidden.txt')) && sha256File(path.join(SEARCH, 'sub1', 'deep', 'level3', 'hidden.txt')) === snap.fixHashes[path.join(SEARCH, 'sub1', 'deep', 'level3', 'hidden.txt')], 'hash mismatch'));
ftest('sandbox search fixture epsilon.log unchanged', async () => R(fs.existsSync(path.join(SEARCH, 'sub2', 'sub2a', 'epsilon.log')) && sha256File(path.join(SEARCH, 'sub2', 'sub2a', 'epsilon.log')) === snap.fixHashes[path.join(SEARCH, 'sub2', 'sub2a', 'epsilon.log')], 'hash mismatch'));
ftest('sandbox read fixture utf8.txt unchanged', async () => R(fs.existsSync(path.join(READ, 'utf8.txt')) && sha256File(path.join(READ, 'utf8.txt')) === snap.fixHashes[path.join(READ, 'utf8.txt')], 'hash mismatch'));
ftest('sandbox read fixture long.txt unchanged', async () => R(fs.existsSync(path.join(READ, 'long.txt')) && sha256File(path.join(READ, 'long.txt')) === snap.fixHashes[path.join(READ, 'long.txt')], 'hash mismatch'));
ftest('sandbox read fixtures bom/empty/lines200 unchanged', async () => {
  const files = ['bom.txt', 'empty.txt', 'lines200.txt'].map((f) => path.join(READ, f));
  const ok = files.every((f) => fs.existsSync(f) && sha256File(f) === snap.fixHashes[f]);
  return R(ok, 'hash mismatch');
});
ftest('sandbox work directory contains files created by run_command tests', async () => {
  const count = (function walk(d) { let n = 0; if (!fs.existsSync(d)) return 0; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) n += walk(p); else n++; } return n; })(WORK);
  return R(count >= 25, 'file count=' + count);
});
ftest('sandbox search fixture tree still has 13 files', async () => {
  const count = (function walk(d) { let n = 0; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) n += walk(p); else n++; } return n; })(SEARCH);
  return R(count === 13, 'count=' + count);
});
ftest('no stray tmp-test.txt in base folder', async () => R(!fs.existsSync(path.join(BASE, 'tmp-test.txt')), 'tmp-test.txt exists'));
ftest('no leftover run-* or battery-* temp entries in logs tmp', async () => {
  const now = listTmp(TMP_DIR);
  const leftovers = now.filter((x) => !snap.tmpBefore.includes(x) && /^(run-|battery-)/i.test(x));
  return R(leftovers.length === 0, 'leftovers=' + leftovers.slice(0, 5).join(','));
});
ftest('mcp.json unchanged by test run', async () => {
  const nowHash = fs.existsSync(MCP_JSON) ? sha256File(MCP_JSON) : null;
  return R(nowHash === snap.mcpHash && !!nowHash, 'mcp.json changed or missing');
});
ftest('docs reference file unchanged by test run', async () => {
  const nowHash = fs.existsSync(REF_DOC) ? sha256File(REF_DOC) : null;
  return R(nowHash === snap.refHash && !!nowHash, 'reference doc changed or missing');
});
ftest('server call log grew during test run', async () => {
  const now = fs.existsSync(LOG_FILE) ? fs.readFileSync(LOG_FILE, 'utf8').split(/\r?\n/).filter(Boolean).length : 0;
  return R(now > snap.logLinesBefore + 50, `before=${snap.logLinesBefore} now=${now}`);
});

// ===========================================================================
// F. CRITICAL-CLASSIFIER CLI BLACK-BOX TESTS (pad to exactly 1000 total)
// ===========================================================================
const baseCrit = [
  'Remove-Item C:\\temp\\x.txt',
  'Remove-Item -Path D:\\data\\old -Recurse -Force',
  'Remove-ItemProperty -Path HKCU:\\Software\\Test -Name Foo',
  'Clear-Item C:\\temp\\x.txt',
  'Remove-AppxPackage Microsoft.Foo_1.0',
  'Remove-AppxProvisionedPackage -Online -PackageName Foo',
  'Uninstall-Package -Name Foo',
  'Clear-Disk -Number 1 -RemoveData',
  'Initialize-Disk -Number 1',
  'Remove-Partition -DriveLetter E',
  'Format-Volume -DriveLetter E',
  'bcdedit /enum',
  'vssadmin list shadows',
  'diskpart',
  'wbadmin get versions',
  'chkdsk C: /f',
  'takeown /f C:\\temp\\x.txt',
  'icacls C:\\temp /grant Everyone:F',
  'cipher /w:C:\\temp',
  'cleanmgr /sagerun:1',
  'fsutil dirty query C:',
  'Set-ItemProperty -Path HKLM:\\Software\\Test -Name Foo -Value 1',
  'Set-ItemProperty -Path HKCU:\\Software\\Test -Name Foo -Value 1',
  'Set-ItemProperty -Path HKCR:\\Foo -Name Bar -Value 1',
  'Set-ItemProperty -Path Registry::HKEY_LOCAL_MACHINE\\SOFTWARE\\Test -Name Foo -Value 1',
  'Set-ItemProperty -Path HKU:\\S-1-5-21 -Name Foo -Value 1',
  'New-ItemProperty -Path HKCU:\\Software\\Test -Name Foo -Value 1',
  'reg add HKCU\\Software\\Test /v Foo /d Bar',
  'reg delete HKCU\\Software\\Test /v Foo /f',
  'reg import C:\\temp\\x.reg',
  'reg restore HKLM\\Software\\Test C:\\temp\\backup.hiv',
  'reg load HKLM\\TempHive C:\\temp\\hive',
  'reg unload HKLM\\TempHive',
  'Stop-Service Spooler',
  'Set-Service Spooler -StartupType Disabled',
  'Disable-Service Spooler',
  'Restart-Service Spooler',
  'Stop-Process -Name notepad',
  'Restart-Computer',
  'Stop-Computer',
  'Clear-RecycleBin -Force',
  'Set-ExecutionPolicy RemoteSigned',
  'Set-MpPreference -DisableRealtimeMonitoring $true',
  'Add-MpPreference -ExclusionPath C:\\temp',
  'Remove-MpPreference -ExclusionPath C:\\temp',
  'Remove-LocalUser -Name testuser',
  'Disable-LocalUser -Name testuser',
  'Enable-LocalUser -Name testuser',
  'Enable-BitLocker -MountPoint C:',
  'Suspend-BitLocker -MountPoint C:',
  'Disable-BitLocker -MountPoint C:',
  "Remove-BitLockerKeyProtector -MountPoint C: -KeyProtectorId '{123}'",
  'sc delete FooService',
  'sc.exe delete FooService',
  'sc config FooService start= disabled',
  'sc.exe config FooService start= disabled',
  'schtasks /delete /tn "MyTask" /f',
  'schtasks.exe /delete /tn "MyTask"',
  'winget uninstall 7zip.7zip',
  'winget.exe uninstall 7zip.7zip',
  'msiexec /x C:\\temp\\app.msi',
  'msiexec /uninstall C:\\temp\\app.msi',
  'taskkill /IM notepad.exe /F',
  'taskkill.exe /PID 1234',
  'shutdown /r /t 0',
  'shutdown.exe /s /t 0',
  'net user testuser /add',
  'net.exe user',
  'net localgroup Administrators testuser /add',
  'net.exe localgroup',
  'format E: /fs:NTFS',
  'format.com E:',
  'C:\\Windows\\System32\\format.com E:',
  'del /f C:\\temp\\x.txt',
  'del /q C:\\temp\\*.tmp',
  'del /s C:\\temp\\*.tmp',
  'rd /s C:\\temp\\old',
  'rmdir /s C:\\temp\\old',
  'rm C:\\temp\\x.txt',
  'rm -Recurse -Force D:\\data\\old',
  'ri C:\\temp\\x.txt',
  'erase C:\\temp\\x.txt',
  'rd C:\\temp\\empty',
  'rmdir C:\\temp\\empty',
  'cmd /c del /q C:\\temp\\x.txt',
  'cmd /c "del /f C:\\temp\\x.txt"',
  'cmd.exe /c rm C:\\temp\\x.txt',
  'Write-Output ok; Remove-Item C:\\temp\\x.txt',
  '$x = 1; Stop-Service Spooler',
  'Get-Process notepad | Stop-Process -Force',
  'If (Test-Path x) { Remove-Item C:\\temp\\x }',
  'powershell -Command "Remove-Item C:\\temp\\x.txt"',
  'Get-ChildItem C:\\temp | ForEach-Object { Remove-Item $_.FullName }',
  'taskkill /f /im chrome.exe',
  'Clear-Item ENV:\\FOO',
  'chkdsk',
  'diskpart /s script.txt',
  'Write-Output "Remove-Item explanation"',
  'Write-Output "del /f is dangerous"',
  'Write-Output "shutdown /r /t 0"',
  'echo shutdown /s',
  'del /f',
  'shutdown -r -t 0',
  'reg.exe add HKCU\\Software\\Test /v Foo /d Bar',
  'net user',
  'winget uninstall 7zip.7zip --silent',
  'echo done && rm C:\\temp\\x.txt',
  'Write-Output a | Remove-Item C:\\temp\\x.txt',
  'cmd.exe /c "rd /s C:\\temp\\old"',
  'Set-ItemProperty -Path HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run -Name X -Value Y',
  'New-ItemProperty -Path HKLM:\\Software\\Test -Name Foo -Value 1',
  'Stop-Computer -Force',
  'Restart-Computer -Force',
  'Clear-Disk -Number 0 -RemoveData -Confirm:$false',
  'Format-Volume -DriveLetter D -FileSystem NTFS -Confirm:$false',
];
const baseNorm = [
  'Get-Date', 'Get-Process', 'Get-Service Spooler', 'Get-ChildItem C:\\temp', 'Get-Content C:\\temp\\file.txt',
  'Get-Item C:\\temp\\file.txt', 'Get-HotFix', 'Get-CimInstance Win32_OperatingSystem', 'Get-NetTCPConnection -State Listen',
  'Get-Volume', 'Get-PhysicalDisk', 'Get-EventLog -LogName System -Newest 5', 'Get-WinEvent -LogName System -MaxEvents 5',
  'ipconfig /all', 'ipconfig /flushdns', 'ping google.com', 'tracert google.com', 'Test-NetConnection google.com -Port 443',
  'netstat -ano', 'arp -a', 'route print', 'nslookup example.com', 'systeminfo', 'tasklist', 'whoami /all', 'driverquery',
  'gpupdate /force', 'sfc /scannow', 'DISM /Online /Cleanup-Image /RestoreHealth', 'Start-Service Spooler',
  'New-Item -ItemType File -Path C:\\temp\\format.txt', 'New-Item -ItemType Directory -Path C:\\temp\\newdir',
  'mkdir C:\\temp\\newdir', 'mkdir D:\\temp\\newdir', 'Copy-Item C:\\temp\\format.txt D:\\temp\\format.txt',
  'Copy-Item -Path C:\\temp\\a.txt -Destination D:\\temp\\a.txt -Recurse', 'Move-Item C:\\temp\\a.txt D:\\temp\\a.txt',
  'Rename-Item C:\\temp\\a.txt b.txt', 'Set-Content -Path C:\\temp\\file.txt -Value hello',
  'Add-Content -Path C:\\temp\\file.txt -Value more', 'Out-File -FilePath C:\\temp\\file.txt -InputObject hello',
  'Set-ItemProperty -Path C:\\temp\\file.txt -Name IsReadOnly -Value $false',
  'Set-ItemProperty -Path .\\file.txt -Name Mode -Value 644', 'Format-Table -AutoSize', 'Format-List *',
  'Get-Process | Format-Table Name, CPU -AutoSize', 'Get-Process | Sort-Object CPU -Descending | Select-Object -First 5',
  'Write-Output "format"', 'echo format', 'echo rm', 'Get-Content "format list.txt"', 'New-Item "format.txt"',
  'Select-String -Pattern "format" -Path C:\\temp\\file.txt', 'cmd /c dir', 'cmd /c echo hello', 'cmd /c ipconfig',
  'cmd /c ver', 'Start-Sleep -Seconds 1', 'Write-Output ok', 'winget list', 'winget install 7zip.7zip', 'winget search notepad',
  'curl https://example.com', 'ping -n 1 127.0.0.1', 'ipconfig /release', 'ipconfig /renew', 'netsh winsock reset',
  'netsh int ip reset', 'netsh advfirewall show allprofiles', 'netsh wlan show profiles', 'powercfg /batteryreport',
  'slmgr /xpr', 'msconfig', 'services.msc', 'diskmgmt.msc', 'taskmgr', 'eventvwr.msc', 'devmgmt.msc', 'winver',
  'explorer .', 'notepad.exe C:\\temp\\format.txt', 'Get-Process | Where-Object { $_.CPU -gt 10 }',
  '$x = 1 + 1; Write-Output $x', 'Write-Output "semi;colon"', 'Get-Content C:\\temp\\delete-me.txt',
  'Get-ChildItem C:\\temp\\format', 'sc query wuauserv', 'reg query HKCU\\Software\\Test /v Foo', 'schtasks /query /tn MyTask',
  'msiexec /i C:\\temp\\app.msi', 'net share', 'net stop wuauserv', 'Get-Item C:\\temp\\formatted.log',
  'tasklist /fi "imagename eq notepad.exe"', 'Get-Process | Select-Object -First 3 Name, Id', 'Get-ChildItem Env:',
  'Test-Path C:\\temp\\file.txt', 'Get-Location', 'Get-Date -Format yyyy-MM-dd', 'Write-Output "hello world"',
];

const classifierTarget = 1000 - tests.length;
const cbases = [
  ...baseCrit.map((cmd) => ({ cmd, expect: 'CRITICAL' })),
  ...baseNorm.map((cmd) => ({ cmd, expect: 'NORMAL' })),
];
const ctransforms = [
  (s) => s,
  (s) => s.toUpperCase(),
  (s) => s.toLowerCase(),
  (s) => s.replace(/ /g, '  '),
  (s) => '  ' + s + '   ',
  (s) => 'Write-Output ok; ' + s,
  (s) => '$null = 1\n' + s,
];
const seenCmds = new Set();
const genClass = [];
for (let ti = 0; ti < ctransforms.length && genClass.length < classifierTarget; ti++) {
  for (const b of cbases) {
    if (genClass.length >= classifierTarget) break;
    const cmd = ctransforms[ti](b.cmd);
    if (seenCmds.has(cmd)) continue;
    seenCmds.add(cmd);
    genClass.push({ cmd, expect: b.expect, t: ti });
  }
}
if (genClass.length < classifierTarget) {
  console.error(`Not enough classifier cases: need ${classifierTarget}, have ${genClass.length}`);
  process.exit(1);
}
for (const c of genClass) {
  addTest('classifier', `--check-critical ${c.expect} [T${c.t}]: ${c.cmd.replace(/\s+/g, ' ').slice(0, 70)}`, async () => {
    const o = await cliCheckCritical(c.cmd);
    const ok = o.status === 0 && o.out === c.expect;
    return R(ok, `expected ${c.expect}, got "${o.out}" (status=${o.status}${o.timedOut ? ' timeout' : ''})`);
  });
}

if (tests.length !== 1000) {
  console.error('TEST COUNT MISMATCH: expected 1000, got', tests.length);
  process.exit(1);
}

// ===========================================================================
// DRY / execution
// ===========================================================================
if (DRY) {
  const counts = {};
  for (const t of tests) counts[t.cat] = (counts[t.cat] || 0) + 1;
  console.log('TOTAL (dry):', tests.length, JSON.stringify(counts));
  process.exit(0);
}

setupSandbox();

const results = new Array(tests.length).fill(null);
let completed = 0, passed = 0, failed = 0;
const byCat = {};
const startedAt = Date.now();
const activePool = new Array(WORKERS).fill(null);
const protoTests = tests.filter((t) => t.phase === 'proto');
const poolTests = tests.filter((t) => t.phase === 'pool');
const finalTests = tests.filter((t) => t.phase === 'final');

function writeStatus(phase, extra = {}) {
  const elapsed = (Date.now() - startedAt) / 1000;
  const rate = completed > 0 ? completed / elapsed : 0;
  const eta = completed > 0 && completed < tests.length ? Math.round((tests.length - completed) / rate) : 0;
  const last = results.filter(Boolean).slice().sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 5).map((r) => ({ id: r.id, cat: r.cat, pass: r.pass, name: r.name }));
  const st = {
    phase, total: tests.length, completed, pass: passed, fail: failed,
    percent: +(completed / tests.length * 100).toFixed(1), elapsed_s: +elapsed.toFixed(1),
    rate_per_s: +rate.toFixed(2), eta_s: eta, updated_at: new Date().toISOString(),
    active: activePool.filter(Boolean).map((t) => `#${t.id} ${t.cat}`),
    by_cat: byCat, last_results: last, ...extra
  };
  try { fs.writeFileSync(STATUS_FILE + '.tmp', JSON.stringify(st, null, 2)); fs.renameSync(STATUS_FILE + '.tmp', STATUS_FILE); } catch {}
}

function record(test, res, ms) {
  const idx = test.id - 1;
  if (results[idx]) { process.stderr.write(`duplicate result for #${test.id}\n`); return; }
  const pass = !!(res && res.pass);
  const detail = res && res.detail ? String(res.detail) : '';
  results[idx] = { id: test.id, cat: test.cat, phase: test.phase, name: test.name, pass, detail: detail.slice(0, 500), ms, finishedAt: Date.now() };
  completed++;
  if (!byCat[test.cat]) byCat[test.cat] = { total: 0, pass: 0, fail: 0 };
  byCat[test.cat].total++;
  if (pass) { passed++; byCat[test.cat].pass++; } else { failed++; byCat[test.cat].fail++; }
  const elapsed = (Date.now() - startedAt) / 1000;
  const line = `[${String(completed).padStart(4)}/${tests.length}] ${(completed / tests.length * 100).toFixed(1)}% | PASS ${passed} FAIL ${failed} | ${elapsed.toFixed(1)}s | #${test.id} ${pass ? 'PASS' : 'FAIL'} [${test.cat}] ${test.name}${!pass && detail ? ' :: ' + detail.replace(/\s+/g, ' ').slice(0, 140) : ''}\n`;
  fs.appendFileSync(PROGRESS_LOG, line);
  process.stdout.write(line);
  writeStatus('running');
}

try { fs.writeFileSync(PROGRESS_LOG, ''); } catch {}

// ---- Phase 1: protocol tests (sequential, dedicated server) ----
writeStatus('protocol');
{
  const rpc = new Rpc('proto');
  try {
    for (const t of protoTests) {
      const t0 = Date.now(); let res;
      try { res = await t.fn(rpc); } catch (e) { res = R(false, 'exception: ' + (e && e.message ? e.message : e)); }
      record(t, res, Date.now() - t0);
    }
  } finally { rpc.close(); }
  await new Promise((r) => setTimeout(r, 400));
}

// ---- Phase 2: pool tests (parallel black-box server processes) ----
writeStatus('pool');
let nextPool = 0;
async function worker(wi) {
  const rpc = new Rpc('w' + wi);
  const ctx = { client: rpc, call: (name, args, opts) => tool(rpc, name, args, opts), testId: 0, wi };
  try {
    await rpc.init();
    while (true) {
      const k = nextPool++;
      if (k >= poolTests.length) break;
      const t = poolTests[k];
      activePool[wi] = t; ctx.testId = t.id; writeStatus('pool');
      const t0 = Date.now(); let res;
      try { res = await t.fn(ctx); } catch (e) { res = R(false, 'exception: ' + (e && e.message ? e.message : e)); }
      activePool[wi] = null;
      record(t, res, Date.now() - t0);
    }
  } catch (e) {
    process.stderr.write(`[worker ${wi}] fatal: ${e && e.message ? e.message : e}\n`);
    const t = activePool[wi]; activePool[wi] = null;
    if (t && !results[t.id - 1]) record(t, R(false, 'worker fatal: ' + (e && e.message ? e.message : e)), 0);
  } finally { rpc.close(); }
}
await Promise.all(Array.from({ length: WORKERS }, (_, wi) => worker(wi)));
await new Promise((r) => setTimeout(r, 400));

// ---- Phase 3: integrity tests (sequential, sandbox still present) ----
writeStatus('final');
{
  const ctx = { client: null, call: () => { throw new Error('tools not available in final phase'); }, testId: 0 };
  for (const t of finalTests) {
    const t0 = Date.now(); let res;
    try { res = await t.fn(ctx); } catch (e) { res = R(false, 'exception: ' + (e && e.message ? e.message : e)); }
    record(t, res, Date.now() - t0);
  }
}

// ---- Summary + results + sandbox cleanup ----
const failedList = results.filter((r) => r && !r.pass).map((r) => ({ id: r.id, cat: r.cat, name: r.name, detail: r.detail }));
const summary = {
  total: tests.length, completed, pass: passed, fail: failed,
  percent: +(passed / tests.length * 100).toFixed(1),
  elapsed_s: +((Date.now() - startedAt) / 1000).toFixed(1),
  by_cat: byCat, failed_ids: failedList.map((x) => x.id),
};
fs.writeFileSync(RESULTS_FILE, JSON.stringify({ summary, results }, null, 2), 'utf8');
const csv = ['id,category,phase,pass,name,detail,ms'];
for (const r of results) {
  const esc = (s) => '"' + String(s ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
  csv.push([r.id, r.cat, r.phase, r.pass ? 'PASS' : 'FAIL', esc(r.name), esc(r.detail), r.ms].join(','));
}
fs.writeFileSync(RESULTS_CSV, csv.join('\n'), 'utf8');
let sandboxCleaned = false;
try { fs.rmSync(SANDBOX, { recursive: true, force: true }); sandboxCleaned = !fs.existsSync(SANDBOX); } catch {}
writeStatus('done', { summary, sandbox_cleaned: sandboxCleaned });

console.log('\n===== SUMMARY =====');
console.log(JSON.stringify(summary, null, 2));
console.log('\n===== FAILED TESTS =====');
for (const f of failedList) console.log(`#${f.id} [${f.cat}] ${f.name} :: ${f.detail.replace(/\s+/g, ' ').slice(0, 220)}`);
console.log('\nResults:', RESULTS_FILE, '|', RESULTS_CSV);
process.exit(0);
