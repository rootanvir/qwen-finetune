// Build general MCP tool-use trajectories by calling the real system-cmd server.
// Output: dataset/tools_examples.jsonl (messages with tool_calls -> tool -> final).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SERVER = path.join(ROOT, 'mcp', 'system-cmd', 'server.mjs');
const OUT = path.join(ROOT, 'scripts', 'finetune-source', 'dataset', 'tools_examples.jsonl');
const TOOL_SYSTEM = [
  'You are a precise Windows, Linux, and macOS system administration expert with live MCP tools.',
  'When tools are available, always call the appropriate tool to inspect the machine or execute the requested command instead of telling the user to run it manually.',
  'Prefer read-only tools for diagnostics and use run_command for deeper checks or command execution.',
  'Leave elevated false for normal commands; set elevated true only when Administrator rights are truly required.',
  'Summarize the real tool output in a short practical answer.'
].join(' ');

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
async function callTool(name, args = {}) {
  const res = await rpc('tools/call', { name, arguments: args });
  const text = (res && res.content && res.content[0] && res.content[0].text) || '';
  return String(text);
}

function sanitize(text) {
  let n = 0;
  return String(text || '').replace(/(Password:\s*)([^\r\n]+)/g, (_m, p1) => `${p1}ExampleWiFiPass${++n}`);
}

function short(text, max = 360) {
  const s = String(text || '').replace(/\r/g, '').replace(/\n{2,}/g, '\n').trim();
  return s.length > max ? s.slice(0, max).trimEnd() + ' …' : s;
}

function firstMeaningful(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  return (lines[0] || '').slice(0, 180);
}

function summarize(name, raw, prompt) {
  const text = sanitize(raw);
  if (name === 'get_wifi_profiles') {
    const ssidLine = text.match(/^\s*SSID\s*:\s*(.+?)\s*$/m);
    const ssid = ssidLine ? ssidLine[1].trim() : '';
    let pass = '';
    if (ssid) {
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].trim() === `- ${ssid}`) {
          for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
            const m = lines[j].match(/Password:\s*(.+)/);
            if (m) { pass = m[1].trim(); break; }
          }
          break;
        }
      }
    }
    if (!pass) {
      const m = text.match(/Password:\s*(.+)/);
      if (m) pass = m[1].trim();
    }
    if (ssid) return `Wi-Fi network: ${ssid}\nPassword: ${pass || 'not available'}`;
  }
  return short(text, 360);
}

const READ_EXAMPLES = [
  ['get_system_info', {}, 'Show my system info.'],
  ['get_system_info', {}, 'Give me a quick summary of this PC.'],
  ['get_disk_health', {}, 'Check my disk health.'],
  ['get_disk_health', {}, 'Are my drives healthy?'],
  ['list_processes', { count: 8 }, 'Show the top processes by memory.'],
  ['list_processes', { count: 8 }, 'What processes are using the most memory?'],
  ['list_services', { status: 'running', max: 8 }, 'List some running Windows services.'],
  ['list_services', { status: 'running', max: 8 }, 'Which services are running right now?'],
  ['get_event_logs', { count: 5 }, 'Show recent system errors.'],
  ['get_event_logs', { count: 5 }, 'Any recent critical events in the event log?'],
  ['get_network_info', {}, 'Show my network configuration.'],
  ['get_network_info', {}, 'What are my network adapters and IP addresses?'],
  ['get_firewall_rules', {}, 'Show firewall rules.'],
  ['get_firewall_rules', {}, 'Check the Windows Firewall rules.'],
  ['list_installed_apps', {}, 'List some installed applications.'],
  ['list_installed_apps', {}, 'What programs are installed on this PC?'],
  ['list_hotfixes', {}, 'Show installed Windows updates.'],
  ['list_hotfixes', {}, 'Which hotfixes are installed?'],
  ['get_startup_items', {}, 'Show my startup programs.'],
  ['get_startup_items', {}, 'What starts automatically with Windows?'],
  ['get_scheduled_tasks', {}, 'Show scheduled tasks.'],
  ['get_scheduled_tasks', {}, 'List Windows scheduled tasks.'],
  ['search_files', { path: 'D:\\qwen-finetune\\docs', pattern: '*.md' }, 'Find the markdown files in D:\\qwen-finetune\\docs.'],
  ['search_files', { path: 'D:\\qwen-finetune\\docs', pattern: '*.md' }, 'Search for .md files under the docs folder.'],
  ['read_file_text', { path: 'D:\\qwen-finetune\\README.md' }, 'Read the project README.'],
  ['read_file_text', { path: 'D:\\qwen-finetune\\README.md' }, 'Show me D:\\qwen-finetune\\README.md.'],
  ['get_restore_points', {}, 'List System Restore points.'],
  ['get_restore_points', {}, 'Do I have any restore points?'],
  ['get_recent_changes', {}, 'What changed on this PC recently?'],
  ['get_recent_changes', {}, 'Show recently installed apps and updates.'],
  ['get_problem_devices', {}, 'Are there any problem devices?'],
  ['get_problem_devices', {}, 'Check for hardware errors in Device Manager.'],
  ['get_defender_status', {}, 'Is Microsoft Defender active?'],
  ['get_defender_status', {}, 'Check my antivirus status.'],
  ['get_bitlocker_status', {}, 'Check BitLocker status.'],
  ['get_bitlocker_status', {}, 'Are my drives encrypted?'],
  ['get_printers', {}, 'Show my printers.'],
  ['get_printers', {}, 'List printers and print jobs.'],
  ['get_audio_devices', {}, 'Show audio devices.'],
  ['get_audio_devices', {}, 'What sound devices are connected?'],
  ['get_wifi_profiles', {}, 'Tell me the wifi name and its password.'],
  ['get_wifi_profiles', {}, 'Show my saved Wi-Fi profiles and passwords.'],
  ['get_wifi_profiles', {}, 'What Wi-Fi network am I connected to?'],
  ['get_proxy_settings', {}, 'Check proxy settings.'],
  ['get_proxy_settings', {}, 'Is a proxy configured on this PC?'],
  ['get_hosts_file', {}, 'Show the hosts file.'],
  ['get_hosts_file', {}, 'Check my hosts file entries.'],
  ['get_minidumps', {}, 'Are there any BSOD crash dumps?'],
  ['get_minidumps', {}, 'Show Windows minidumps.'],
  ['get_smart_status', {}, 'Check SMART and storage reliability health.'],
  ['get_smart_status', {}, 'Are my disks showing any SMART issues?'],
  ['get_battery_health', {}, 'Check battery health.'],
  ['get_battery_health', {}, 'Show my battery status and health.'],
  ['get_env_summary', {}, 'Show PowerShell environment info.'],
  ['get_env_summary', {}, 'Check my execution policy and PATH.']
];

const RUN_EXAMPLES = [
  ['What is the current date and time?', "Get-Date -Format 'yyyy-MM-dd HH:mm:ss'"],
  ['What is my username?', 'whoami'],
  ['What is this PC hostname?', 'hostname'],
  ['Show free space on all drives.', "Get-PSDrive -PSProvider FileSystem | Select-Object Name, @{n='UsedGB';e={[math]::Round($_.Used/1GB,1)}}, @{n='FreeGB';e={[math]::Round($_.Free/1GB,1)}} | Format-Table -AutoSize"],
  ['How many folders are directly inside D:\\qwen-finetune?', "(Get-ChildItem 'D:\\qwen-finetune' -Directory -Force).Count"],
  ['Show the largest 5 files under D:\\qwen-finetune\\scripts.', "Get-ChildItem 'D:\\qwen-finetune\\scripts' -Recurse -File | Sort-Object Length -Descending | Select-Object -First 5 FullName, @{n='KB';e={[math]::Round($_.Length/1KB,1)}} | Format-Table -AutoSize"],
  ['Show running processes sorted by CPU.', "Get-Process | Sort-Object CPU -Descending | Select-Object -First 8 ProcessName, Id, @{n='CPU';e={[math]::Round($_.CPU,1)}}, @{n='MemMB';e={[math]::Round($_.WorkingSet64/1MB,1)}} | Format-Table -AutoSize"],
  ['What is listening on TCP port 8080?', "Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, OwningProcess | Format-Table -AutoSize"],
  ['Show active established TCP connections.', "Get-NetTCPConnection -State Established -ErrorAction SilentlyContinue | Select-Object -First 10 LocalAddress, LocalPort, RemoteAddress, RemotePort, OwningProcess | Format-Table -AutoSize"],
  ['Check whether the Spooler service is running.', "Get-Service Spooler | Select-Object Name, Status, StartType | Format-List"],
  ['Test TCP connectivity to example.com on port 443.', "Test-NetConnection example.com -Port 443 | Select-Object ComputerName, RemotePort, TcpTestSucceeded | Format-List"],
  ['Show the last 10 System event log errors.', "Get-WinEvent -FilterHashtable @{LogName='System'; Level=2} -MaxEvents 10 | Select-Object TimeCreated, Id, ProviderName | Format-Table -AutoSize"],
  ['How long has this PC been running?', "$os = Get-CimInstance Win32_OperatingSystem; [pscustomobject]@{LastBoot=$os.LastBootUpTime; UptimeHours=[math]::Round(((Get-Date)-$os.LastBootUpTime).TotalHours,2)} | Format-List"],
  ['Show my CPU name and number of cores.', "Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors | Format-List"],
  ['Show total and free physical memory.', "Get-CimInstance Win32_OperatingSystem | Select-Object @{n='TotalGB';e={[math]::Round($_.TotalVisibleMemorySize/1MB,2)}}, @{n='FreeGB';e={[math]::Round($_.FreePhysicalMemory/1MB,2)}} | Format-List"],
  ['What GPU is installed?', "Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion | Format-List"],
  ['Show the first 20 lines of the project README.', "Get-Content 'D:\\qwen-finetune\\README.md' -TotalCount 20"],
  ['Search docs for the word MCP.', "Select-String -Path 'D:\\qwen-finetune\\docs\\*.md' -Pattern 'MCP' | Select-Object -First 10 Path, LineNumber, Line | Format-Table -AutoSize"],
  ['Show the current Windows version and build.', "Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber | Format-List"],
  ['Show listening TCP ports with process names.', "Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Select-Object -First 15 LocalAddress, LocalPort, OwningProcess, @{n='Process';e={(Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName}} | Format-Table -AutoSize"],
  ['Resolve example.com and ping the resulting IP in one command.', "Resolve-DnsName example.com -Type A | Select-Object -First 1 -ExpandProperty IPAddress | ForEach-Object { ping $_ -Count 1 }"],
  ['Show Wi-Fi interface details.', 'netsh wlan show interfaces'],
  ['Show my IP configuration summary.', "Get-NetIPConfiguration | Select-Object InterfaceAlias, IPv4Address, IPv4DefaultGateway, DNSServer | Format-List"],
  ['Show enabled local user accounts.', "Get-LocalUser | Where-Object Enabled | Select-Object Name, Enabled, LastLogon | Format-Table -AutoSize"],
  ['Show configured DNS servers for all interfaces.', "Get-DnsClientServerAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, ServerAddresses | Format-Table -AutoSize"],
  ['Show the top 5 largest folders under D:\\qwen-finetune.', "Get-ChildItem 'D:\\qwen-finetune' -Directory | ForEach-Object { $s=(Get-ChildItem $_.FullName -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum; [pscustomobject]@{Folder=$_.Name; MB=[math]::Round($s/1MB,1)} } | Sort-Object MB -Descending | Select-Object -First 5 | Format-Table -AutoSize"],
  ['Show network adapter link speed and status.', "Get-NetAdapter | Select-Object Name, InterfaceDescription, Status, LinkSpeed | Format-Table -AutoSize"],
  ['Show the last 10 installed updates with dates.', "Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10 HotFixID, Description, InstalledOn | Format-Table -AutoSize"],
  ['List environment variables starting with PATH.', "Get-ChildItem Env: | Where-Object Name -match 'PATH|TEMP|USERPROFILE' | Format-Table -AutoSize"],
  ['Check whether a reboot is pending.', "Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired'; Test-Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\PendingFileRenameOperations'"]
];

const MULTI_EXAMPLES = [
  {
    prompt: 'My PC is running slow. Diagnose likely causes.',
    calls: [
      ['get_system_info', {}],
      ['list_processes', { count: 8 }],
      ['get_disk_health', {}],
      ['get_event_logs', { count: 5 }]
    ]
  },
  {
    prompt: 'My Wi-Fi seems slow. Check network, adapters, Wi-Fi profile and proxy.',
    calls: [
      ['get_network_info', {}],
      ['get_wifi_profiles', {}],
      ['get_proxy_settings', {}],
      ['get_hosts_file', {}]
    ]
  },
  {
    prompt: 'Check if my disks and hardware are healthy.',
    calls: [
      ['get_disk_health', {}],
      ['get_smart_status', {}],
      ['get_problem_devices', {}]
    ]
  },
  {
    prompt: 'Is my security protection healthy?',
    calls: [
      ['get_defender_status', {}],
      ['get_firewall_rules', {}],
      ['get_proxy_settings', {}]
    ]
  },
  {
    prompt: 'Check battery, audio and printer status.',
    calls: [
      ['get_battery_health', {}],
      ['get_audio_devices', {}],
      ['get_printers', {}]
    ]
  },
  {
    prompt: 'Find the README in docs and read it.',
    calls: [
      ['search_files', { path: 'D:\\qwen-finetune\\docs', pattern: 'README.md' }],
      ['read_file_text', { path: 'D:\\qwen-finetune\\docs\\README.md' }]
    ]
  },
  {
    prompt: 'Check Windows update state, recent changes and startup items.',
    calls: [
      ['list_hotfixes', {}],
      ['get_recent_changes', {}],
      ['get_startup_items', {}]
    ]
  },
  {
    prompt: 'Check for crash dumps, problem devices and available restore points.',
    calls: [
      ['get_minidumps', {}],
      ['get_problem_devices', {}],
      ['get_restore_points', {}]
    ]
  },
  {
    prompt: 'Show my system info and the top 10 processes by memory.',
    calls: [
      ['get_system_info', {}],
      ['list_processes', { count: 10 }]
    ]
  },
  {
    prompt: 'Show running services and scheduled tasks.',
    calls: [
      ['list_services', { status: 'running', max: 8 }],
      ['get_scheduled_tasks', {}]
    ]
  }
];

function systemMsg() { return { role: 'system', content: TOOL_SYSTEM }; }
function toolCallMsg(name, args) {
  return {
    role: 'assistant',
    content: '',
    tool_calls: [{ type: 'function', function: { name, arguments: args } }]
  };
}
function toolMsg(name, content) {
  return { role: 'tool', name, content };
}

const examples = [];
function pushExample(messages, meta) {
  examples.push({ messages, _meta: meta });
}

// Single read-only tool examples
for (const [name, args, prompt] of READ_EXAMPLES) {
  const raw = await callTool(name, args);
  const content = name === 'get_wifi_profiles' ? sanitize(raw).slice(0, 2400) : short(sanitize(raw), 1200);
  const final = summarize(name, raw, prompt);
  pushExample([
    systemMsg(),
    { role: 'user', content: prompt },
    toolCallMsg(name, args),
    toolMsg(name, content),
    { role: 'assistant', content: final }
  ], { kind: 'read', tool: name, prompt });
  console.log('read', name, '| out', raw.length, '|', prompt);
}

// Single run_command examples
for (const [prompt, command] of RUN_EXAMPLES) {
  const raw = await callTool('run_command', { command });
  const content = short(sanitize(raw), 1200);
  const final = short(sanitize(raw), 360);
  pushExample([
    systemMsg(),
    { role: 'user', content: prompt },
    toolCallMsg('run_command', { command }),
    toolMsg('run_command', content),
    { role: 'assistant', content: final }
  ], { kind: 'run', tool: 'run_command', prompt });
  console.log('run', prompt.slice(0, 60), '| out', raw.length);
}

// Multi-tool diagnostic examples
for (const ex of MULTI_EXAMPLES) {
  const msgs = [systemMsg(), { role: 'user', content: ex.prompt }];
  const notes = [];
  for (const [name, args] of ex.calls) {
    const raw = await callTool(name, args);
    const out = name === 'get_wifi_profiles' ? sanitize(raw).slice(0, 1800) : short(sanitize(raw), 700);
    msgs.push(toolCallMsg(name, args));
    msgs.push(toolMsg(name, out));
    notes.push(`${name}: ${firstMeaningful(sanitize(raw))}`);
  }
  const final = `Summary:\n${notes.map((n) => '- ' + n).join('\n')}`;
  msgs.push({ role: 'assistant', content: final });
  pushExample(msgs, { kind: 'multi', prompt: ex.prompt });
  console.log('multi', ex.prompt.slice(0, 60));
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, examples.map((e) => JSON.stringify(e)).join('\n') + '\n', 'utf8');
console.log('wrote', OUT, examples.length, 'examples');
proc.kill();
