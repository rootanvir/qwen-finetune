#!/usr/bin/env node
// Automated tests for D:\win-assistant\mcp\windows-safe\server.mjs.
// Never calls a critical command and never triggers a confirmation dialog.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const BASE = 'D:\\win-assistant';
const SERVER = path.join(BASE, 'mcp', 'windows-safe', 'server.mjs');
const DOCS = path.join(BASE, 'docs');
const GUIDES = path.join(DOCS, 'guides');
const REFERENCE = path.join(DOCS, 'reference');
const SOURCES = path.join(DOCS, 'sources');
const WEB = path.join(SOURCES, 'web');
const OFFICIAL_HELP = path.join(SOURCES, 'official-help');
const LOG_FILE = path.join(BASE, 'logs', 'mcp-calls.log');
const TMP_DIR = path.join(BASE, 'logs', 'tmp');
const TEST_FILE = path.join(BASE, 'tmp-test.txt');
const MCP_JSON = 'C:\\Users\\t4nv1r\\.lmstudio\\mcp.json';
const MCP_BAK = 'C:\\Users\\t4nv1r\\.lmstudio\\mcp.json.bak';

const results = [];
function check(name, condition, detail = '') {
  const ok = Boolean(condition);
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`);
  return ok;
}

const READ_CALLS = [
  ['get_system_info', {}],
  ['get_disk_health', {}],
  ['list_processes', { count: 5 }],
  ['list_services', { status: 'running', max: 5 }],
  ['get_event_logs', { count: 5 }],
  ['get_network_info', {}],
  ['get_firewall_rules', {}],
  ['list_installed_apps', {}],
  ['list_hotfixes', {}],
  ['get_startup_items', {}],
  ['get_scheduled_tasks', {}],
  ['search_files', { path: path.join(REFERENCE), pattern: '*.md' }],
  ['read_file_text', { path: path.join(GUIDES, 'LMSTUDIO-SYSTEM-PROMPT.md') }],
  ['get_restore_points', {}],
  ['get_recent_changes', {}],
  ['get_problem_devices', {}],
  ['get_defender_status', {}],
  ['get_bitlocker_status', {}],
  ['get_printers', {}],
  ['get_audio_devices', {}],
  ['get_wifi_profiles', {}],
  ['get_proxy_settings', {}],
  ['get_hosts_file', {}],
  ['get_minidumps', {}],
  ['get_smart_status', {}],
  ['get_battery_health', {}],
  ['get_env_summary', {}]
];

const EXPECTED_VALIDATORS = {
  get_disk_health: /Physical disks:[\s\S]*Volumes:/,
  list_processes: /Top \d+ processes by memory:[\s\S]*\d+ MB/,
  list_services: /Services \(showing \d+ of \d+/,
  get_event_logs: /(Recent Error\/Critical events|No Error\/Critical events found)/,
  get_network_info: /Active network adapters:[\s\S]*Listening TCP ports:/,
  get_firewall_rules: /(Firewall rules \(showing \d+ of \d+|No firewall rules matched)/i,
  list_installed_apps: /(Installed apps \(showing \d+ of \d+|No installed programs)/,
  list_hotfixes: /(Installed updates\/hotfixes \(showing \d+ of \d+|No hotfixes returned)/,
  get_startup_items: /Registry startup entries[\s\S]*Startup folder shortcuts:[\s\S]*Total startup items listed:/,
  get_scheduled_tasks: /Scheduled tasks \(showing \d+ of \d+/,
  search_files: /Files matching '\*\.md'[\s\S]*(troubleshooting-playbooks|windows-commands-reference)\.md/,
  read_file_text: /File: .*LMSTUDIO-SYSTEM-PROMPT\.md[\s\S]*You are an expert Windows repair assistant/,
  get_restore_points: /(System Restore points \(\d+\):|No System Restore points found)/,
  get_recent_changes: /Apps installed\/modified in the last 14 days[\s\S]*Recently installed updates/,
  get_problem_devices: /(Problem devices with status Error\/Unknown|No problem devices found)/,
  get_defender_status: /Microsoft Defender status:/,
  get_bitlocker_status: /BitLocker volumes \(\d+\):/,
  get_printers: /(Printers \(\d+\):|No printers found)/,
  get_audio_devices: /Sound devices \(Win32_SoundDevice\):[\s\S]*PnP audio devices/,
  get_wifi_profiles: /(Saved Wi-Fi profiles|Current Wi-Fi connection)/,
  get_proxy_settings: /WinINET \(current user\) proxy settings:[\s\S]*WinHTTP proxy/,
  get_hosts_file: /Hosts file: .*hosts[\s\S]*---/,
  get_minidumps: /Crash dumps:/,
  get_smart_status: /Storage health \/ reliability/,
  get_battery_health: /(Battery:|No battery detected)/,
  get_env_summary: /PowerShell version:[\s\S]*Execution policy:[\s\S]*PATH entries:/
};

function isSane(text) {
  if (typeof text !== 'string') return false;
  const t = text.trim();
  if (t.length < 20) return false;
  const bad = [
    '#< CLIXML', 'CategoryInfo', 'FullyQualifiedErrorId', 'is not recognized as the name of a cmdlet',
    'Cannot bind argument', 'Exception calling', 'Tool failed', 'Tool timed out', 'No results returned (exit code',
    'Internal error', 'Unknown tool', 'ParserError', 'At line:'
  ];
  for (const b of bad) if (t.includes(b)) return false;
  if (/^Error:/m.test(t.split('\n')[0])) return false;
  return true;
}

function isNotAvailable(text) {
  return /not available/i.test(text);
}

function parseDrives(text) {
  const re = /^Drive ([A-Z]): ([\d.]+) GB total, ([\d.]+) GB free \(([^)]+)\)$/gm;
  const drives = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    drives.push({ letter: m[1], total: Number(m[2]), free: Number(m[3]), fs: m[4] });
  }
  return drives;
}

function linesOf(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n').length;
}

function checkDocsAndConfig() {
  // --- docs ---
  const refFile = path.join(REFERENCE, 'windows-commands-reference.md');
  const pbFile = path.join(REFERENCE, 'troubleshooting-playbooks.md');
  const protoFile = path.join(GUIDES, 'universal-fix-protocol.md');
  const ragFile = path.join(GUIDES, 'LMSTUDIO-RAG-README.md');
  const promptFile = path.join(GUIDES, 'LMSTUDIO-SYSTEM-PROMPT.md');

  check('docs: core files exist', [refFile, pbFile, protoFile, ragFile, promptFile].every((f) => fs.existsSync(f)));
  const refLines = linesOf(refFile);
  check('docs: windows-commands-reference.md has 700-1200 lines', refLines >= 700 && refLines <= 1200, `${refLines} lines`);
  const pbText = fs.readFileSync(pbFile, 'utf8');
  const pbLines = pbText.replace(/\r\n/g, '\n').split('\n').length;
  const issueNums = [...pbText.matchAll(/^## (\d+)\./gm)].map((m) => Number(m[1]));
  const sequential = issueNums.length >= 40 && issueNums.every((n, i) => n === i + 1);
  check('docs: troubleshooting-playbooks.md has 40+ sequential issues', sequential, `${issueNums.length} issues, ${pbLines} lines`);
  const pbLower = pbText.toLowerCase();
  const requiredTopics = ['no internet', 'slow wi-fi', 'dns failure', 'high cpu', 'high memory', 'high disk', 'disk full', 'slow boot', 'windows update', 'roll back', 'blue screen', 'black screen', 'explorer', 'search', 'store apps', 'audio', 'bluetooth', 'printer', 'display/gpu', 'usb', 'battery', 'service won\'t start', 'port already in use', 'file locked', 'corrupt system files', 'system restore', 'network reset', 'proxy', 'vpn', 'certificate', 'time sync', 'login', 'profile', 'activation', 'startup apps', 'temp file cleanup', 'driver problems', 'malware', 'firewall', 'scheduled task', 'group policy', 'registry backup', 'recovery environment', 'reset or reinstall'];
  const missingTopics = requiredTopics.filter((t) => !pbLower.includes(t));
  check('docs: playbooks cover required topic list', missingTopics.length === 0, missingTopics.length ? 'missing: ' + missingTopics.join('; ') : 'all topics found');
  const writeMentions = (pbText.match(/WRITE/g) || []).length;
  const diagMentions = (pbText.match(/Read-only diagnostics/gi) || []).length;
  check('docs: playbooks mark WRITE fixes and read-only diagnostics', writeMentions >= 50 && diagMentions >= 40, `${writeMentions} WRITE, ${diagMentions} diagnostics sections`);

  const protoText = fs.readFileSync(protoFile, 'utf8');
  const stepsOk = ['Step 1', 'Step 2', 'Step 3', 'Step 4', 'Step 5', 'Step 6', 'Step 7', 'Step 8'].every((s) => protoText.includes('### ' + s));
  const protoTopics = ['restate the symptom', 'gather facts', 'ranked likely causes', 'smallest, most reversible fix', 'verify', '5 distinct fix attempts', 'change log', 'blocked', 'manual steps', 'never invent', 'never say "i can\'t help"', 'unknown problem', 'event logs', 'reliability', 'recent changes', 'disk health', 'memory test', 'sfc', 'dism', 'clean boot', 'safe mode', 'in-place repair upgrade', 'restore point'];
  const missingProto = protoTopics.filter((t) => !protoText.toLowerCase().includes(t));
  check('docs: universal-fix-protocol.md contains 8 steps and unknown-problem checklist', stepsOk && missingProto.length === 0, missingProto.length ? 'missing: ' + missingProto.join('; ') : 'all required sections found');

  const promptText = fs.readFileSync(promptFile, 'utf8');
  const requiredPrompt = 'You are an expert Windows repair assistant with tools to inspect and control this PC. Commit to fixing the user\'s problem. Work in a loop: diagnose with tools → form a hypothesis → apply the smallest fix → verify the result. Continue until the problem is fixed or clearly blocked, then give exact next steps. Never invent output and never say you cannot help. Always ask the user in chat before critical or destructive commands, and explain what you will change before doing it.';
  check('docs: LMSTUDIO-SYSTEM-PROMPT.md contains the required ready prompt', promptText.includes(requiredPrompt));
  const ragText = fs.readFileSync(ragFile, 'utf8');
  check('docs: LMSTUDIO-RAG-README.md covers MCP panel, per-chat toggle, RAG attach, nomic-embed-text, doc order', ['MCP panel', 'tools', 'nomic-embed-text', 'windows-commands-reference.md', 'troubleshooting-playbooks.md', 'attach'].every((k) => ragText.toLowerCase().includes(k.toLowerCase())));

  const webFiles = fs.existsSync(WEB) ? fs.readdirSync(WEB).filter((f) => f.toLowerCase().endsWith('.md')) : [];
  const webOk = webFiles.length >= 20 && webFiles.length <= 40;
  const webNonEmpty = webOk && webFiles.every((f) => fs.statSync(path.join(WEB, f)).size > 1500);
  check('docs: web folder has 20-40 official Microsoft Learn markdown pages', webNonEmpty, `${webFiles.length} files`);
  const webSources = webFiles.every((f) => /^Source: https:\/\/learn\.microsoft\.com\//m.test(fs.readFileSync(path.join(WEB, f), 'utf8')));
  check('docs: web pages cite only learn.microsoft.com sources', webSources);
  const helpFiles = fs.existsSync(OFFICIAL_HELP) ? fs.readdirSync(OFFICIAL_HELP).filter((f) => /\.(cab|xml)$/i.test(f)) : [];
  const helpCabs = helpFiles.filter((f) => /\.cab$/i.test(f));
  check('docs: official PowerShell help saved (best effort)', helpCabs.length > 0, `${helpCabs.length} .cab files, ${helpFiles.length} total`);

  // --- mcp.json ---
  let mcp = null;
  try { mcp = JSON.parse(fs.readFileSync(MCP_JSON, 'utf8')); } catch (e) { mcp = null; }
  check('mcp.json: valid JSON', mcp !== null);
  const keys = mcp && mcp.mcpServers ? Object.keys(mcp.mcpServers) : [];
  check('mcp.json: only windows-safe server registered', keys.length === 1 && keys[0] === 'windows-safe', keys.join(',') || 'none');
  const entry = mcp && mcp.mcpServers ? mcp.mcpServers['windows-safe'] : null;
  check('mcp.json: command and args exact',
    !!entry && entry.command === 'C:\\Program Files\\nodejs\\node.exe' &&
    Array.isArray(entry.args) && entry.args.length === 1 && entry.args[0] === 'D:\\win-assistant\\mcp\\windows-safe\\server.mjs',
    entry ? JSON.stringify(entry) : 'missing');
  let bak = null;
  try { bak = JSON.parse(fs.readFileSync(MCP_BAK, 'utf8')); } catch (e) { bak = null; }
  check('mcp.json.bak: backup exists and is valid JSON', bak !== null && bak.mcpServers !== undefined);
}

async function main() {
  console.log('=== Static checks: docs, mcp.json, backup ===');
  checkDocsAndConfig();

  console.log('\n=== Saving current docs / config checks done; running MCP server tests ===');
  fs.rmSync(TEST_FILE, { force: true });

  // Snapshot logs/tmp before test to detect leftovers.
  const beforeTmpEntries = fs.existsSync(TMP_DIR) ? fs.readdirSync(TMP_DIR) : [];

  const child = spawn(process.execPath, [SERVER], {
    cwd: BASE,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  });

  const stderrChunks = [];
  const protocolErrors = [];
  const pending = new Map();
  const seenUnmatched = [];
  let nextId = 1;
  let exited = false;

  child.stderr.on('data', (d) => stderrChunks.push(String(d)));

  const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
  rl.on('line', (line) => {
    if (!line.trim()) { protocolErrors.push('Empty stdout line'); return; }
    let msg;
    try {
      msg = JSON.parse(line);
    } catch (e) {
      protocolErrors.push('Invalid JSON on stdout: ' + line.slice(0, 160));
      return;
    }
    if (msg.jsonrpc !== '2.0') protocolErrors.push('Response missing jsonrpc 2.0: ' + line.slice(0, 160));
    if (Object.prototype.hasOwnProperty.call(msg, 'id') && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      clearTimeout(p.timer);
      p.resolve(msg);
    } else {
      seenUnmatched.push(msg);
    }
  });

  function request(method, params, timeoutMs = 90000) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timeout waiting for ${method} id=${id} after ${timeoutMs}ms`));
      }, timeoutMs);
      pending.set(id, {
        timer,
        resolve: (msg) => {
          if (msg.error) return resolve(msg);
          return resolve(msg);
        }
      });
      const payload = { jsonrpc: '2.0', id, method };
      if (params !== undefined) payload.params = params;
      child.stdin.write(JSON.stringify(payload) + '\n');
    });
  }

  function notify(method, params) {
    const payload = { jsonrpc: '2.0', method };
    if (params !== undefined) payload.params = params;
    child.stdin.write(JSON.stringify(payload) + '\n');
  }

  async function callTool(name, args, timeoutMs = 90000) {
    const id = nextId;
    const resp = await request('tools/call', { name, arguments: args }, timeoutMs);
    return { id, resp };
  }

  function resultText(resp) {
    return resp && resp.result && Array.isArray(resp.result.content) && resp.result.content[0] ? resp.result.content[0].text : '';
  }

  try {
    // initialize
    const init = await request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test-mcp', version: '1.0.0' }
    }, 15000);
    const ir = init.result || {};
    check('initialize: protocolVersion 2024-11-05 echoed', ir.protocolVersion === '2024-11-05', String(ir.protocolVersion));
    check('initialize: serverInfo + tools capability present', ir.serverInfo && ir.serverInfo.name === 'windows-safe' && ir.capabilities && ir.capabilities.tools !== undefined, JSON.stringify(ir.serverInfo || {}));
    notify('notifications/initialized');

    // ping
    const ping = await request('ping', {}, 10000);
    check('ping: valid empty result', !ping.error && ping.result && typeof ping.result === 'object');
    // notification must not produce a response
    notify('notifications/test-no-response', {});
    await new Promise((r) => setTimeout(r, 150));
    check('notifications: no response sent for notifications', seenUnmatched.length === 0);

    // tools/list
    const list = await request('tools/list', {}, 15000);
    const tools = (list.result && list.result.tools) || [];
    const toolNames = tools.map((t) => t.name);
    const readNames = READ_CALLS.map(([n]) => n);
    const requiredNames = [...readNames, 'run_command', 'create_restore_point'];
    const missingTools = requiredNames.filter((n) => !toolNames.includes(n));
    check('tools/list: all 29 expected tools present', missingTools.length === 0 && tools.length === 29, `${tools.length} tools${missingTools.length ? '; missing ' + missingTools.join(',') : ''}`);
    check('tools/list: every tool has description and object inputSchema', tools.every((t) => typeof t.description === 'string' && t.description.length > 8 && t.inputSchema && t.inputSchema.type === 'object'));
    const runDef = tools.find((t) => t.name === 'run_command');
    const phrase = 'Ask the user in chat before any critical or irreversible action if you are unsure.';
    check('tools/list: run_command description includes required safety sentence', !!runDef && runDef.description.includes(phrase));
    const restoreDef = tools.find((t) => t.name === 'create_restore_point');
    check('tools/list: create_restore_point schema has description property with default', !!restoreDef && restoreDef.inputSchema.properties && restoreDef.inputSchema.properties.description && restoreDef.inputSchema.properties.description.default === 'Before LM Studio fix');
    const rcSchema = runDef && runDef.inputSchema || {};
    check('tools/list: run_command schema exposes command/shell/timeout_seconds/elevated',
      !!rcSchema.required && rcSchema.required.includes('command') &&
      rcSchema.properties && rcSchema.properties.shell.enum.join(',') === 'powershell,cmd' &&
      rcSchema.properties.timeout_seconds.minimum === 1 && rcSchema.properties.timeout_seconds.maximum === 900 && rcSchema.properties.timeout_seconds.default === 120 &&
      rcSchema.properties.elevated.type === 'boolean');

    // read-only tools
    const outputs = new Map();
    for (const [name, args] of READ_CALLS) {
      const t0 = Date.now();
      let out;
      try {
        const { resp } = await callTool(name, args, 75000);
        const text = resultText(resp);
        outputs.set(name, text);
        const ms = Date.now() - t0;
        const rpcOk = resp.jsonrpc === '2.0' && resp.id !== undefined && !resp.error && resp.result && Array.isArray(resp.result.content) && resp.result.content[0] && resp.result.content[0].type === 'text';
        if (!rpcOk) {
          check(`tool ${name}: valid JSON-RPC tools/call response`, false, JSON.stringify(resp).slice(0, 200));
          continue;
        }
        check(`tool ${name}: valid JSON-RPC response`, true, `${ms}ms, ${text.length} chars`);
        const sane = isSane(text);
        check(`tool ${name}: non-empty sane output`, sane, sane ? text.split('\n')[0].slice(0, 90) : 'bad output: ' + JSON.stringify(text.slice(0, 160)));
        if (name === 'get_system_info') {
          // Special assertion is below.
        } else {
          const validator = EXPECTED_VALIDATORS[name];
          const validShape = validator ? validator.test(text) : true;
          const valid = validShape || (isNotAvailable(text) && isSane(text));
          check(`tool ${name}: expected content or clear not-available message`, valid, validShape ? 'expected structure' : (isNotAvailable(text) ? 'not available message' : 'unexpected format: ' + text.slice(0, 100).replace(/\n/g, ' | ')));
        }
      } catch (e) {
        check(`tool ${name}: completed without timeout`, false, String(e.message || e));
      }
    }

    // get_system_info real-values assertions
    const sys = outputs.get('get_system_info') || '';
    const host = os.hostname();
    const cpus = os.cpus();
    const cpu0 = cpus[0] || { model: '' };
    const logical = cpus.length;
    const totalMemGB = os.totalmem() / (1024 ** 3);
    const mCpu = sys.match(/^CPU: (.+?) \((\d+) cores, (\d+) logical processors\)$/m);
    const mRam = sys.match(/^RAM: ([\d.]+) GB total, ([\d.]+) GB free$/m);
    const drives = parseDrives(sys);
    const osLine = (sys.match(/^OS: (.+)$/m) || [])[1] || '';
    check('get_system_info: OS line reports Windows version/build', /Windows/i.test(osLine) && /\(Build \d+\)/.test(osLine) && osLine.length > 15, osLine);
    check('get_system_info: hostname matches this PC', sys.includes(`Hostname: ${host}`), host);
    check('get_system_info: username matches current user', (sys.match(/^Username: (.+)$/m) || ['', ''])[1].toLowerCase().includes(String(process.env.USERNAME || '').toLowerCase()), (sys.match(/^Username: (.+)$/m) || ['', ''])[1]);
    check('get_system_info: uptime and last boot present', /^Last boot: \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/m.test(sys) && /^Uptime: \d+d \d+h \d+m$/m.test(sys));
    const cpuOk = !!mCpu && Number(mCpu[3]) === logical && Number(mCpu[2]) >= 1 && Number(mCpu[2]) <= Number(mCpu[3]) && cpu0.model.split(' ').slice(0, 2).some((tok) => sys.toLowerCase().includes(tok.toLowerCase()));
    check('get_system_info: CPU cores/logical processors match this PC', cpuOk, `parsed=${mCpu ? `${mCpu[1]} (${mCpu[2]}c/${mCpu[3]}t)` : 'none'}, os.cpus=${logical} logical, model="${cpu0.model.trim()}"`);
    const ramOk = !!mRam && Number(mRam[1]) > 0 && Number(mRam[2]) >= 0 && Number(mRam[2]) <= Number(mRam[1]) && Math.abs(Number(mRam[1]) - totalMemGB) <= 2.5;
    check('get_system_info: RAM total/free are real values for this PC', ramOk, `parsed=${mRam ? mRam[0] : 'none'}, os.totalmem=${totalMemGB.toFixed(1)} GB`);
    let diskOk = false;
    let diskDetail = 'no drives parsed';
    try {
      const st = fs.statfsSync('D:\\');
      const dTotal = (st.blocks * st.bsize) / (1024 ** 3);
      const dFree = (st.bfree * st.bsize) / (1024 ** 3);
      const d = drives.find((x) => x.letter === 'D');
      const c = drives.find((x) => x.letter === 'C');
      diskOk = !!d && !!c && drives.length >= 2 && Math.abs(d.total - dTotal) <= 2.0 && Math.abs(d.free - dFree) <= 2.5 && d.total > 10 && c.total > 10;
      diskDetail = d ? `D: parsed ${d.total}/${d.free} GB vs fs ${dTotal.toFixed(1)}/${dFree.toFixed(1)} GB; drives=${drives.map((x) => x.letter).join(',')}` : 'D: missing';
    } catch (e) {
      diskDetail = 'statfs error: ' + e.message;
    }
    check('get_system_info: drive letters/sizes/free GB are real disk values for this PC', diskOk, diskDetail);
    check('get_system_info: GPU detected', /^GPU: .+/m.test(sys) && !/^GPU: not detected/m.test(sys), (sys.match(/^GPU: (.+)$/m) || ['', 'none'])[1]);

    // run_command: Get-Date
    try {
      const { resp: r1 } = await callTool('run_command', { command: 'Get-Date' });
      const t1 = resultText(r1);
      const ok1 = !r1.error && r1.result && !r1.result.isError && t1.startsWith('Exit code: 0\nOutput:\n') && t1.includes(String(new Date().getFullYear()));
      check('run_command "Get-Date": exit code 0 with date output', ok1, t1.split('\n').slice(0, 3).join(' | ').slice(0, 140));
    } catch (e) {
      check('run_command "Get-Date": exit code 0 with date output', false, String(e.message || e));
    }

    // run_command: cmd shell sanity
    try {
      const { resp: rc } = await callTool('run_command', { command: 'echo cmd-ok', shell: 'cmd' });
      const tc = resultText(rc);
      check('run_command cmd shell: exit code 0 with output', tc.startsWith('Exit code: 0\nOutput:\n') && tc.includes('cmd-ok'), tc.split('\n').slice(0, 3).join(' | '));
    } catch (e) {
      check('run_command cmd shell: exit code 0 with output', false, String(e.message || e));
    }

    // run_command: non-zero exit code propagates
    try {
      const { resp: rn } = await callTool('run_command', { command: 'cmd /c exit 7' });
      const tn = resultText(rn);
      check('run_command non-zero exit code is returned (cmd /c exit 7 -> 7)', tn.startsWith('Exit code: 7\nOutput:\n'), tn.split('\n')[0]);
    } catch (e) {
      check('run_command non-zero exit code is returned (cmd /c exit 7 -> 7)', false, String(e.message || e));
    }

    // run_command: timeout_seconds enforced (non-critical, no dialog)
    try {
      const t0 = Date.now();
      const { resp: rt } = await callTool('run_command', { command: 'Start-Sleep -Seconds 10', timeout_seconds: 1 }, 15000);
      const tt = resultText(rt);
      const elapsed = Date.now() - t0;
      check('run_command timeout_seconds enforced (1s timeout, exit code 124)', tt.startsWith('Exit code: 124\nOutput:\n') && tt.includes('Command timed out after 1 seconds.') && elapsed < 8000, `${elapsed}ms; ${tt.split('\n')[0]}`);
    } catch (e) {
      check('run_command timeout_seconds enforced (1s timeout, exit code 124)', false, String(e.message || e));
    }

    // non-critical write runs WITHOUT dialog and creates the file
    let writeCallPassed = false;
    const writeCmd = "New-Item -ItemType File -Path 'D:\\win-assistant\\tmp-test.txt' -Force";
    try {
      const { resp: rw } = await callTool('run_command', { command: writeCmd }, 45000);
      const tw = resultText(rw);
      const exited0 = tw.startsWith('Exit code: 0\nOutput:\n');
      const fileExists = fs.existsSync(TEST_FILE);
      check('run_command non-critical write: no dialog, exit code 0', exited0, tw.split('\n').slice(0, 3).join(' | ').slice(0, 140));
      check('run_command non-critical write: test file created by server call', fileExists, TEST_FILE);
      writeCallPassed = exited0 && fileExists;
    } catch (e) {
      check('run_command non-critical write: no dialog, exit code 0', false, 'timeout/error (dialog may have blocked): ' + String(e.message || e));
    } finally {
      try { if (fs.existsSync(TEST_FILE)) fs.unlinkSync(TEST_FILE); } catch { /* ignore */ }
    }
    check('tmp-test.txt removed directly with fs (not via server)', !fs.existsSync(TEST_FILE));

    // validation errors should not crash server: non-critical invalid args
    try {
      const { resp: bad } = await callTool('read_file_text', {}, 10000);
      check('validation: missing required argument returns tool error, server stays alive', !bad.error && bad.result && bad.result.isError === true && /path is required/i.test(resultText(bad)));
    } catch (e) {
      check('validation: missing required argument returns tool error, server stays alive', false, String(e.message || e));
    }

    // unknown tool -> JSON-RPC error
    try {
      const { resp: unk } = await callTool('no_such_tool_xyz', {}, 10000);
      check('unknown tool: returns JSON-RPC error -32602', !!unk.error && unk.error.code === -32602, unk.error ? String(unk.error.code) : 'no error');
    } catch (e) {
      check('unknown tool: returns JSON-RPC error -32602', false, String(e.message || e));
    }

    // unknown method -> JSON-RPC error -32601
    try {
      const um = await request('no/such/method', {}, 10000);
      check('unknown method: returns JSON-RPC error -32601', !!um.error && um.error.code === -32601, um.error ? String(um.error.code) : 'no error');
    } catch (e) {
      check('unknown method: returns JSON-RPC error -32601', false, String(e.message || e));
    }

    // protocol validity of everything received
    check('stdio: every stdout line was valid JSON-RPC 2.0', protocolErrors.length === 0, protocolErrors.slice(0, 3).join(' | '));

    // logging verification
    let logEntries = [];
    try {
      const rawLog = fs.readFileSync(LOG_FILE, 'utf8').trim().split('\n');
      logEntries = rawLog.map((l) => JSON.parse(l));
    } catch (e) {
      logEntries = [];
    }
    check('log: mcp-calls.log contains valid JSON entries', logEntries.length > 0);
    const logFieldsOk = logEntries.length > 0 && logEntries.every((e) => e.timestamp && e.tool && typeof e.outputLength === 'number' && Object.prototype.hasOwnProperty.call(e, 'exitCode') && Object.prototype.hasOwnProperty.call(e, 'confirmed') && Object.prototype.hasOwnProperty.call(e, 'critical'));
    check('log: every entry has timestamp, tool, args, exitCode, outputLength, critical, confirmed', logFieldsOk, `${logEntries.length} entries`);
    const getDateEntry = logEntries.find((e) => e.tool === 'run_command' && e.args && e.args.command === 'Get-Date');
    check('log: Get-Date entry has exitCode 0, critical false, confirmed null', !!getDateEntry && getDateEntry.exitCode === 0 && getDateEntry.critical === false && getDateEntry.confirmed === null);
    const writeEntry = logEntries.find((e) => e.tool === 'run_command' && e.args && typeof e.args.command === 'string' && e.args.command.includes('tmp-test.txt'));
    check('log: New-Item write entry shows non-critical and no confirmation dialog', !!writeEntry && writeEntry.critical === false && writeEntry.confirmed === null && writeEntry.exitCode === 0);
    const criticalEntries = logEntries.filter((e) => e.critical === true || e.confirmed === true);
    check('no critical command or confirmation dialog was triggered during tests', criticalEntries.length === 0, `${criticalEntries.length} critical entries`);
    check('log: every read-only tool call was logged', READ_CALLS.every(([n]) => logEntries.some((e) => e.tool === n && e.critical === false && e.confirmed === null)));

    // shutdown server
    child.stdin.end();
    await new Promise((resolve) => {
      const t = setTimeout(() => { try { child.kill(); } catch { /* ignore */ } resolve(); }, 5000);
      child.once('exit', () => { clearTimeout(t); exited = true; resolve(); });
    });
    check('server: exits cleanly when stdin closes', exited);
  } catch (e) {
    check('test harness: completed without unexpected exception', false, String(e && e.stack ? e.stack : e));
    try { child.kill(); } catch { /* ignore */ }
  } finally {
    try { child.stdin.end(); } catch { /* ignore */ }
    try { fs.rmSync(TEST_FILE, { force: true }); } catch { /* ignore */ }
    if (stderrChunks.length) {
      const errText = stderrChunks.join('').trim();
      if (errText) console.log('INFO  server stderr (non-fatal): ' + errText.slice(0, 300).replace(/\n/g, ' | '));
    }
  }

  // CLI --check-critical tests
  console.log('\n=== CLI --check-critical tests ===');
  function cliCheck(command, expected, label) {
    const r = spawnSync(process.execPath, [SERVER, '--check-critical', command], { cwd: BASE, encoding: 'utf8', timeout: 15000 });
    const got = String(r.stdout || '').trim();
    check(`--check-critical ${label || JSON.stringify(command)} -> ${expected}`, r.status === 0 && got === expected, `got=${JSON.stringify(got)} exit=${r.status}`);
  }
  cliCheck('Get-Date', 'NORMAL');
  cliCheck('Remove-Item C:\\temp\\x.txt', 'CRITICAL');
  cliCheck('shutdown /r /t 0', 'CRITICAL');
  // additional non-critical examples that must stay NORMAL
  cliCheck('Get-Process | Format-Table', 'NORMAL', '"Get-Process | Format-Table"');
  cliCheck('Get-Volume | Format-List', 'NORMAL', '"Get-Volume | Format-List"');
  cliCheck('ipconfig /all', 'NORMAL');
  cliCheck('winget install Git.Git', 'NORMAL');
  cliCheck("New-Item -ItemType File -Path 'D:\\win-assistant\\tmp-test.txt' -Force", 'NORMAL', 'New-Item ...');
  cliCheck('mkdir C:\\Temp\\Test', 'NORMAL');
  cliCheck('sfc /scannow', 'NORMAL');
  cliCheck('DISM /Online /Cleanup-Image /RestoreHealth', 'NORMAL');
  cliCheck('Start-Service Spooler', 'NORMAL');
  cliCheck("Get-Item 'C:\\format.txt'", 'NORMAL', '"Get-Item C:\\format.txt"');
  cliCheck("Get-ChildItem 'C:\\' -Filter '*.log'", 'NORMAL');
  // critical coverage
  cliCheck('Stop-Service Spooler', 'CRITICAL');
  cliCheck('Restart-Service Spooler -Force', 'CRITICAL');
  cliCheck('Set-Service Spooler -StartupType Disabled', 'CRITICAL');
  cliCheck('Stop-Process -Name notepad -Force', 'CRITICAL');
  cliCheck('taskkill /im notepad.exe /f', 'CRITICAL');
  cliCheck("Set-ItemProperty -Path 'HKCU:\\Software\\Test' -Name X -Value 1", 'CRITICAL', 'Set-ItemProperty HKCU');
  cliCheck("New-ItemProperty -Path 'HKCU:\\Software\\Test' -Name X -Value 1", 'CRITICAL', 'New-ItemProperty HKCU');
  cliCheck('Remove-ItemProperty -Path HKCU:\\Software\\Test -Name X', 'CRITICAL');
  cliCheck('Clear-Item HKCU:\\Software\\Test', 'CRITICAL');
  cliCheck('Remove-AppxPackage -Package X', 'CRITICAL');
  cliCheck('Uninstall-Package -Name X', 'CRITICAL');
  cliCheck('winget uninstall --id Git.Git -e', 'CRITICAL');
  cliCheck('msiexec /x {12345678-1234-1234-1234-123456789012}', 'CRITICAL');
  cliCheck('format D: /fs=ntfs /q', 'CRITICAL');
  cliCheck('C:\\Windows\\System32\\format.com D:', 'CRITICAL', 'full-path format.com');
  cliCheck('diskpart', 'CRITICAL');
  cliCheck('Clear-Disk -Number 1 -RemoveData', 'CRITICAL');
  cliCheck('Initialize-Disk -Number 1', 'CRITICAL');
  cliCheck('Remove-Partition -DiskNumber 1 -PartitionNumber 2', 'CRITICAL');
  cliCheck('bcdedit /enum', 'CRITICAL');
  cliCheck('vssadmin list shadows', 'CRITICAL');
  cliCheck('reg delete HKCU\\Software\\Test /f', 'CRITICAL');
  cliCheck('reg add HKCU\\Software\\Test /v X /t REG_DWORD /d 1 /f', 'CRITICAL');
  cliCheck('sc delete MyService', 'CRITICAL');
  cliCheck('sc config Spooler start= disabled', 'CRITICAL');
  cliCheck('net user tempuser /add', 'CRITICAL');
  cliCheck('net localgroup administrators tempuser /add', 'CRITICAL');
  cliCheck('schtasks /delete /tn TestTask /f', 'CRITICAL');
  cliCheck('Restart-Computer -Force', 'CRITICAL');
  cliCheck('Stop-Computer -Force', 'CRITICAL');
  cliCheck('Clear-RecycleBin -Force', 'CRITICAL');
  cliCheck('cipher /w:C:', 'CRITICAL');
  cliCheck('cleanmgr /sagerun:1', 'CRITICAL');
  cliCheck('fsutil dirty set C:', 'CRITICAL');
  cliCheck('wbadmin start backup', 'CRITICAL');
  cliCheck('chkdsk C: /scan', 'CRITICAL');
  cliCheck('takeown /f C:\\Temp\\x.txt', 'CRITICAL');
  cliCheck('icacls C:\\Temp\\x.txt /grant Everyone:F', 'CRITICAL');
  cliCheck('Set-ExecutionPolicy RemoteSigned', 'CRITICAL');
  cliCheck('Set-MpPreference -DisableRealtimeMonitoring $false', 'CRITICAL');
  cliCheck('Add-MpPreference -ExclusionPath C:\\Temp', 'CRITICAL');
  cliCheck('Remove-LocalUser -Name tempuser', 'CRITICAL');
  cliCheck('Disable-LocalUser -Name tempuser', 'CRITICAL');
  cliCheck('Enable-LocalUser -Name tempuser', 'CRITICAL');
  cliCheck('Enable-BitLocker -MountPoint C:', 'CRITICAL');
  cliCheck('Suspend-BitLocker -MountPoint C: -RebootCount 1', 'CRITICAL');
  cliCheck("Remove-BitLockerKeyProtector -MountPoint 'C:' -KeyProtectorId '{GUID}'", 'CRITICAL');
  cliCheck('del /f C:\\temp\\x.txt', 'CRITICAL');
  cliCheck('del /q C:\\temp\\x.txt', 'CRITICAL');
  cliCheck('del /s C:\\temp\\*.tmp', 'CRITICAL');
  cliCheck('rd /s /q C:\\temp\\dir', 'CRITICAL');
  cliCheck('rmdir /s /q C:\\temp\\dir', 'CRITICAL');
  cliCheck('rm C:\\temp\\x.txt', 'CRITICAL');
  cliCheck('ri C:\\temp\\x.txt', 'CRITICAL');
  cliCheck('erase C:\\temp\\x.txt', 'CRITICAL');
  cliCheck('rd C:\\temp\\dir', 'CRITICAL');
  cliCheck('cmd /c "del /q C:\\temp\\x.txt"', 'CRITICAL', 'cmd /c "del /q ..."');
  cliCheck('Remove-Item -Recurse -Force C:\\', 'CRITICAL', 'Remove-Item -Recurse C:\\');

  // artifact checks after server exit
  console.log('\n=== Artifacts / cleanup checks ===');
  check('artifacts: tmp-test.txt does not exist', !fs.existsSync(TEST_FILE));
  const afterTmpEntries = fs.existsSync(TMP_DIR) ? fs.readdirSync(TMP_DIR) : [];
  const newEntries = afterTmpEntries.filter((e) => !beforeTmpEntries.includes(e));
  check('artifacts: server left no temp run folders or battery reports', newEntries.length === 0, newEntries.length ? newEntries.join(', ') : 'none');
  // Clean pre-existing empty/probe files only if they are ours? Do not delete unknown files; just report directory state.
  if (fs.existsSync(TMP_DIR)) {
    const remaining = fs.readdirSync(TMP_DIR);
    if (remaining.length === 0) {
      try { fs.rmdirSync(TMP_DIR); } catch { /* ignore */ }
    }
  }

  // Summary
  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  console.log('\n=== SUMMARY ===');
  console.log(`TOTAL: ${results.length}  PASS: ${passed}  FAIL: ${failed.length}`);
  if (failed.length) {
    console.log('Failed checks:');
    for (const f of failed) console.log(` - ${f.name}${f.detail ? ' [' + f.detail + ']' : ''}`);
    process.exitCode = 1;
  } else {
    console.log('ALL TESTS PASSED');
  }
}

main().catch((e) => {
  console.error('FATAL TEST ERROR:', e && e.stack ? e.stack : e);
  process.exitCode = 1;
});
