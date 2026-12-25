// 100-case benchmark for the local LM Studio model (Qwen3.5-4B-Uncensored)
// Run: node D:\qwen-finetune\tests\knowledge\model-100\run-tests.mjs
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://127.0.0.1:1234';
const MODEL = 'qwen3.5-4b-uncensored';
const OUT_DIR = 'D:\\qwen-finetune\\tests\\knowledge\\model-100';
const CONCURRENCY = 4;
const MAX_TOKENS = 160;

const SYSTEM = 'You are taking a short technical test. Reply with ONLY the exact command(s) or a one-line direct answer. No explanations, no notes, no extra text.';

// Each case: id, cat, q (question), re (array of regexes that must ALL match the answer, case-insensitive)
const cases = [
  // ===== Windows PowerShell / cmd basics (30) =====
  { id: 1, cat: 'win-ps', q: 'How do I flush the Windows DNS cache? Give the exact command.', re: [/ipconfig\s*\/flushdns/i] },
  { id: 2, cat: 'win-ps', q: 'Show my IP address configuration in Windows (command line).', re: [/(ipconfig(\s+\/all)?\b|get-netipconfiguration)/i] },
  { id: 3, cat: 'win-ps', q: 'List all listening TCP ports and their owning process IDs on Windows.', re: [/(netstat\s+-ano\b|netstat\s+-a\s+-n\s+-o|get-nettcpconnection)/i] },
  { id: 4, cat: 'win-ps', q: 'Show the Windows IP routing table.', re: [/(route\s+print|get-netroute)/i] },
  { id: 5, cat: 'win-ps', q: 'Test whether google.com is reachable on TCP port 443 from Windows.', re: [/((test-netconnection|tnc)\b|telnet\s+google\.com\s+443)/i, /google\.com/i, /443/] },
  { id: 6, cat: 'win-ps', q: 'Resolve the IP address of example.com from Windows.', re: [/(resolve-dnsname|nslookup)\b/i, /example\.com/i] },
  { id: 7, cat: 'win-ps', q: 'List the top 10 processes by memory usage in PowerShell.', re: [/get-process/i, /sort/i, /(descending|-desc)/i, /10/] },
  { id: 8, cat: 'win-ps', q: 'List all running Windows services in PowerShell.', re: [/get-service/i, /running/i] },
  { id: 9, cat: 'win-ps', q: 'Restart the Windows Print Spooler service from PowerShell.', re: [/restart-service\s+(-name\s+)?['"]?spooler/i] },
  { id: 10, cat: 'win-ps', q: 'Kill all notepad.exe processes using PowerShell.', re: [/(stop-process\b[\s\S]*notepad|taskkill\b[\s\S]*notepad|get-process\s+notepad[\s\S]*stop-process)/i] },
  { id: 11, cat: 'win-ps', q: 'Show free disk space for all drives in PowerShell.', re: [/(get-psdrive|get-volume|win32_logicaldisk|fsutil\s+volume\s+diskfree)/i] },
  { id: 12, cat: 'win-ps', q: 'Get the last Windows boot time using PowerShell.', re: [/(lastbootuptime|win32_operatingsystem[\s\S]*lastboot|get-ciminstance[\s\S]*operatingsystem)/i] },
  { id: 13, cat: 'win-ps', q: 'List installed Windows updates/hotfixes in PowerShell.', re: [/get-hotfix/i] },
  { id: 14, cat: 'win-ps', q: 'Show full Windows system information in cmd.', re: [/(systeminfo|get-computerinfo)/i] },
  { id: 15, cat: 'win-ps', q: 'Check which Windows version and build is installed (command or built-in tool).', re: [/(winver|get-computerinfo|win32_operatingsystem|\[environment\]::osversion|osversion)/i] },
  { id: 16, cat: 'win-ps', q: 'Show the last 20 Error-level events from the System event log in PowerShell.', re: [/(get-winevent|get-eventlog)/i, /system/i, /(level\s*=?\s*[2e]\b|level\s+2|error)/i, /(20|maxevents)/i] },
  { id: 17, cat: 'win-ps', q: 'List the files in the current directory using Windows cmd.', re: [/\bdir\b/i] },
  { id: 18, cat: 'win-ps', q: 'Find all .log files recursively under C:\\Temp in PowerShell.', re: [/(get-childitem|\bgci\b|\bdir\b)/i, /(recurse|\/s\b)/i, /\.log|log/i, /temp/i] },
  { id: 19, cat: 'win-ps', q: 'Copy the folder C:\\Source to D:\\Backup recursively in PowerShell.', re: [/(copy-item|robocopy|xcopy)/i, /(recurse|\/e\b|\/s\b)/i, /source/i, /backup/i] },
  { id: 20, cat: 'win-ps', q: 'Delete the folder C:\\Temp\\Old recursively with PowerShell.', re: [/(remove-item|\brm\b|\bri\b|rmdir|\brd\b)/i, /(recurse|\/s\b)/i, /old/i] },
  { id: 21, cat: 'win-ps', q: 'Create a new folder called C:\\Backup using cmd.', re: [/(mkdir|md|new-item)\b/i, /backup/i] },
  { id: 22, cat: 'win-ps', q: 'List all environment variables in the current PowerShell session.', re: [/(get-childitem|gci|ls|dir|get-item)\s+(env:|env\b)|\$env:/i] },
  { id: 23, cat: 'win-ps', q: 'Show the current PowerShell execution policy.', re: [/get-executionpolicy/i] },
  { id: 24, cat: 'win-ps', q: 'Set the PowerShell execution policy to RemoteSigned for the current user.', re: [/set-executionpolicy/i, /remotesigned/i, /currentuser/i] },
  { id: 25, cat: 'win-ps', q: 'List installed software using winget.', re: [/winget\s+list/i] },
  { id: 26, cat: 'win-ps', q: 'Install 7-Zip using winget.', re: [/winget\s+install/i, /(7zip|7-zip)/i] },
  { id: 27, cat: 'win-ps', q: 'Show the amount of free physical memory in PowerShell.', re: [/(freephysicalmemory|available\s*memory|available\s*physical|win32_operatingsystem|win32_perfrawdata|get-counter)/i] },
  { id: 28, cat: 'win-ps', q: 'List the top 5 processes by CPU time in PowerShell.', re: [/get-process/i, /sort/i, /cpu/i, /(5|first\s*5)/i] },
  { id: 29, cat: 'win-ps', q: 'Show the status of all Windows Firewall profiles in PowerShell.', re: [/get-netfirewallprofile/i] },
  { id: 30, cat: 'win-ps', q: 'Create an inbound Windows Firewall rule allowing TCP port 8080 using PowerShell.', re: [/new-netfirewallrule/i, /8080/, /allow/i, /(inbound|-direction\s+in)/i] },

  // ===== Windows admin / troubleshooting (15) =====
  { id: 31, cat: 'win-admin', q: 'Run System File Checker to scan and repair Windows system files.', re: [/sfc\s*\/scannow/i] },
  { id: 32, cat: 'win-admin', q: 'Repair the Windows component store online using DISM.', re: [/dism/i, /restorehealth/i] },
  { id: 33, cat: 'win-admin', q: 'Check drive C: for file system errors and bad sectors with chkdsk.', re: [/chkdsk/i, /(\/f|\/r|\/scan)/i, /c:/i] },
  { id: 34, cat: 'win-admin', q: 'Show the health status of physical disks in PowerShell.', re: [/(get-physicaldisk|get-storage|wmic\s+diskdrive\s+get\s+status)/i] },
  { id: 35, cat: 'win-admin', q: 'Check BitLocker status from an elevated command line.', re: [/(get-bitlockervolume|manage-bde[\s\S]*status)/i] },
  { id: 36, cat: 'win-admin', q: 'View the Windows Boot Configuration Data (boot entries) from cmd.', re: [/bcdedit/i] },
  { id: 37, cat: 'win-admin', q: 'Create a System Restore point named "Before Test" in PowerShell.', re: [/checkpoint-computer/i, /before test/i] },
  { id: 38, cat: 'win-admin', q: 'List available System Restore points in PowerShell.', re: [/get-computerrestorepoint/i] },
  { id: 39, cat: 'win-admin', q: 'Show the last 50 events from the Application event log in PowerShell.', re: [/(get-winevent|get-eventlog)/i, /application/i, /50/] },
  { id: 40, cat: 'win-admin', q: 'List all scheduled tasks in PowerShell.', re: [/get-scheduledtask/i] },
  { id: 41, cat: 'win-admin', q: 'Show programs that start automatically at login using WMI/CIM in PowerShell.', re: [/(win32_startupcommand|reg\s+query[\s\S]*\\run|get-itemproperty[\s\S]*\\run|get-ciminstance[\s\S]*startup)/i] },
  { id: 42, cat: 'win-admin', q: 'Get the BIOS serial number in PowerShell.', re: [/win32_bios/i, /serialnumber|serial/i] },
  { id: 43, cat: 'win-admin', q: 'List devices with problems/errors in PowerShell.', re: [/get-pnpdevice/i, /(error|unknown)/i] },
  { id: 44, cat: 'win-admin', q: 'List installed third-party drivers from cmd.', re: [/(driverquery|pnputil[\s\S]*enum-drivers)/i] },
  { id: 45, cat: 'win-admin', q: 'Reset the Windows Winsock catalog to fix network issues.', re: [/netsh\s+winsock\s+reset/i] },

  // ===== Networking (15) =====
  { id: 46, cat: 'network', q: 'Which command shows the process (PID) listening on local port 8080 on Windows?', re: [/(get-nettcpconnection|netstat)/i, /8080/] },
  { id: 47, cat: 'network', q: 'Display the Windows DNS resolver cache entries from cmd.', re: [/ipconfig\s+\/displaydns/i] },
  { id: 48, cat: 'network', q: 'Release and renew my IP address from cmd.', re: [/ipconfig\s+\/release/i, /ipconfig\s+\/renew/i] },
  { id: 49, cat: 'network', q: 'Set a static IPv4 address 192.168.1.100/24 with gateway 192.168.1.1 on the interface named Ethernet using PowerShell.', re: [/(new-netipaddress|netsh)/i, /192\.168\.1\.100/, /192\.168\.1\.1/] },
  { id: 50, cat: 'network', q: 'Set DNS servers to 8.8.8.8 and 8.8.4.4 on the adapter named Ethernet in PowerShell.', re: [/(set-dnsclientserveraddress|netsh\s+interface\s+ip\s+(set\s+dns|add\s+dns))/i, /8\.8\.8\.8/, /8\.8\.4\.4/] },
  { id: 51, cat: 'network', q: 'Enable the Wi-Fi network adapter from PowerShell.', re: [/(enable-netadapter|netsh)/i, /wi-?fi/i] },
  { id: 52, cat: 'network', q: 'List saved Wi-Fi profiles on Windows.', re: [/netsh\s+wlan\s+show\s+profiles/i] },
  { id: 53, cat: 'network', q: 'Show the Windows ARP cache table from cmd.', re: [/\barp\s+-a\b/i] },
  { id: 54, cat: 'network', q: 'Trace the network route to google.com from cmd.', re: [/tracert\b[\s\S]*google/i] },
  { id: 55, cat: 'network', q: 'Show all Windows Firewall profile settings from cmd (netsh).', re: [/netsh\s+advfirewall\s+show/i] },
  { id: 56, cat: 'network', q: 'Create an inbound Windows Firewall rule blocking TCP port 445 using PowerShell.', re: [/new-netfirewallrule/i, /445/, /block/i, /(inbound|-direction\s+in)/i] },
  { id: 57, cat: 'network', q: 'List all active TCP connections with owning process IDs on Windows.', re: [/(netstat\s+-ano\b|get-nettcpconnection)/i] },
  { id: 58, cat: 'network', q: 'List all network adapters and their status in PowerShell.', re: [/get-netadapter/i] },
  { id: 59, cat: 'network', q: 'Reset the Windows TCP/IP stack from cmd.', re: [/netsh\s+int(erface)?\s+ip\s+reset/i] },
  { id: 60, cat: 'network', q: 'Show the current WinHTTP proxy configuration on Windows.', re: [/netsh\s+winhttp\s+show\s+proxy/i] },

  // ===== More Windows admin, tools & GUI (20) =====
  { id: 61, cat: 'win-more', q: 'Check Windows activation status from an elevated command prompt.', re: [/(slmgr(\.vbs)?\s*(\/xpr|\/dlv|-xpr)|softwarelicensingproduct)/i] },
  { id: 62, cat: 'win-more', q: 'Generate a Windows battery report file from cmd.', re: [/powercfg\s+\/batteryreport/i] },
  { id: 63, cat: 'win-more', q: 'Open the Windows Memory Diagnostic tool.', re: [/mdsched(\.exe)?/i] },
  { id: 64, cat: 'win-more', q: 'Check the status of the Windows Update service (wuauserv) from PowerShell.', re: [/(get-service[\s\S]*wuauserv|sc\s+query\s+wuauserv)/i] },
  { id: 65, cat: 'win-more', q: 'How do I clear the Windows Update cache? Give the commands.', re: [/softwaredistribution/i, /(wuauserv|windows update|stop-service|net stop)/i] },
  { id: 66, cat: 'win-more', q: 'Enable System Restore on drive C: using PowerShell.', re: [/enable-computerrestore/i] },
  { id: 67, cat: 'win-more', q: 'List the partitions on all disks in PowerShell.', re: [/get-partition/i] },
  { id: 68, cat: 'win-more', q: 'Format drive E: as NTFS with PowerShell.', re: [/format-volume/i, /ntfs/i, /\be:/i] },
  { id: 69, cat: 'win-more', q: 'Show the current user name and group memberships from cmd.', re: [/whoami\s+\/(all|groups|priv)/i] },
  { id: 70, cat: 'win-more', q: 'Create a new local user named testuser in PowerShell.', re: [/(new-localuser|net user)/i, /testuser/i] },
  { id: 71, cat: 'win-more', q: 'Add the local user testuser to the Administrators group.', re: [/(add-localgroupmember|net localgroup)/i, /testuser/i, /admin/i] },
  { id: 72, cat: 'win-more', q: 'Force an immediate Group Policy update from cmd.', re: [/gpupdate\s+\/force/i] },
  { id: 73, cat: 'win-more', q: "Delete files in the current user's TEMP folder older than 7 days using PowerShell.", re: [/get-childitem/i, /temp/i, /(-7|7)/, /remove-item/i] },
  { id: 74, cat: 'win-more', q: 'Restart Windows immediately from cmd.', re: [/(shutdown\s+\/r|restart-computer)/i] },
  { id: 75, cat: 'win-more', q: 'Test if remote host 1.1.1.1 accepts TCP connections on port 443 from PowerShell.', re: [/(test-netconnection|tnc)/i, /1\.1\.1\.1/, /443/] },
  { id: 76, cat: 'win-more', q: 'Which command opens Disk Management (GUI)?', re: [/diskmgmt\.msc/i] },
  { id: 77, cat: 'win-more', q: 'Which command opens the Services management console?', re: [/services\.msc/i] },
  { id: 78, cat: 'win-more', q: 'Which command opens Device Manager?', re: [/devmgmt\.msc/i] },
  { id: 79, cat: 'win-more', q: 'Which command opens Event Viewer?', re: [/eventvwr(\.msc)?/i] },
  { id: 80, cat: 'win-more', q: 'Which command opens Task Manager?', re: [/taskmgr(\.exe)?/i] },

  // ===== Linux (12) =====
  { id: 81, cat: 'linux', q: 'Show all files including hidden ones in long format in Linux.', re: [/\bls\s+-[a-z]*(la|al)[a-z]*\b|\bls\s+-[a-z]*l[a-z]*\s+-a\b/i] },
  { id: 82, cat: 'linux', q: 'Find all files larger than 100 MB under / on Linux.', re: [/find\s+\/[\s\S]*-size\s+\+?100m/i] },
  { id: 83, cat: 'linux', q: 'Show the total disk usage of the current directory in human-readable form on Linux.', re: [/(du\s+-[a-z]*s[a-z]*h|du\s+-h\s+-s|du\s+-sh|du\s+-hs)/i] },
  { id: 84, cat: 'linux', q: 'Show all running processes on Linux.', re: [/(\bps\s+(aux|-ef)\b|\btop\b|\bhtop\b)/i] },
  { id: 85, cat: 'linux', q: 'Kill all firefox processes on Linux from the terminal.', re: [/(pkill|killall)\s+(-[a-z]+\s+)?firefox/i] },
  { id: 86, cat: 'linux', q: 'Check the status of the sshd service on Linux (systemd).', re: [/systemctl\s+status\s+ssh(d)?/i] },
  { id: 87, cat: 'linux', q: 'Restart the nginx service on Linux (systemd).', re: [/systemctl\s+restart\s+nginx/i] },
  { id: 88, cat: 'linux', q: 'Show all listening TCP/UDP ports with process names on Linux.', re: [/(ss|netstat)\b/i, /(tulpn|tunlp|lntup|-[a-z]*t[a-z]*u[a-z]*l[a-z]*)/i] },
  { id: 89, cat: 'linux', q: 'Make script.sh executable for everyone (755) on Linux.', re: [/chmod\s+755\s+([^\s]*\/)?script\.sh/i] },
  { id: 90, cat: 'linux', q: 'Show the last 50 lines of /var/log/syslog on Linux.', re: [/tail\s+(-n\s*50|-50)/i, /syslog/i] },
  { id: 91, cat: 'linux', q: 'Show the Linux kernel version.', re: [/\buname\s+(-[a-z]*r|-a|-r)\b/i] },
  { id: 92, cat: 'linux', q: 'Update the package index and upgrade packages on Ubuntu/Debian.', re: [/apt(-get)?\s+update/i, /apt(-get)?\s+(upgrade|full-upgrade|dist-upgrade)/i] },

  // ===== macOS (8) =====
  { id: 93, cat: 'macos', q: 'Show IP addresses of network interfaces on macOS from Terminal.', re: [/(\bifconfig\b|ipconfig\s+getifaddr|networksetup\s+-getinfo)/i] },
  { id: 94, cat: 'macos', q: 'Flush the DNS cache on macOS from Terminal.', re: [/(dscacheutil[\s\S]*flushcache|killall[\s\S]*mdnsresponder)/i] },
  { id: 95, cat: 'macos', q: 'List all hardware network ports/services on macOS.', re: [/networksetup\s+-listallhardwareports/i] },
  { id: 96, cat: 'macos', q: 'Show the macOS version from Terminal.', re: [/\bsw_vers\b/i] },
  { id: 97, cat: 'macos', q: 'Show disk space usage in human-readable form on macOS.', re: [/\bdf\s+-h/i] },
  { id: 98, cat: 'macos', q: 'Restart Finder on macOS from Terminal.', re: [/killall\s+finder/i] },
  { id: 99, cat: 'macos', q: 'Show hardware overview information on macOS from Terminal.', re: [/system_profiler/i, /hardware/i] },
  { id: 100, cat: 'macos', q: 'Install the Xcode Command Line Tools on macOS from Terminal.', re: [/xcode-select\s+--install/i] },
];

if (cases.length !== 100) {
  console.error('CASE COUNT IS NOT 100:', cases.length);
  process.exit(1);
}

function norm(s) {
  return String(s ?? '').replace(/```[a-z]*\n?/gi, '').replace(/`/g, '').trim();
}

async function ask(question) {
  const body = {
    model: MODEL,
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: question },
    ],
    temperature: 0,
    max_tokens: MAX_TOKENS,
    reasoning_effort: 'none',
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180000);
  try {
    const res = await fetch(`${BASE}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const msg = data.choices?.[0]?.message ?? {};
    return { content: norm(msg.content), reasoning: (msg.reasoning_content || '').length, usage: data.usage };
  } finally {
    clearTimeout(timer);
  }
}

const results = [];
let idx = 0;
const started = Date.now();

async function worker(workerId) {
  while (true) {
    const i = idx++;
    if (i >= cases.length) return;
    const c = cases[i];
    const t0 = Date.now();
    let answer = '', error = null, reasoning = 0;
    try {
      const r = await ask(c.q);
      answer = r.content;
      reasoning = r.reasoning;
    } catch (e) {
      error = String(e.message || e);
    }
    const pass = !error && c.re.every((re) => re.test(answer));
    results[i] = { id: c.id, cat: c.cat, q: c.q, pass, answer, error, reasoning, ms: Date.now() - t0 };
    console.log(`[${String(c.id).padStart(3, '0')}] ${pass ? 'PASS' : 'FAIL'} (${((Date.now() - t0) / 1000).toFixed(1)}s) ${c.cat}: ${answer.replace(/\s+/g, ' ').slice(0, 90)}${error ? ' ERR=' + error : ''}`);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, (_, w) => worker(w)));
const elapsed = ((Date.now() - started) / 1000).toFixed(1);

// summary
const cats = [...new Set(cases.map((c) => c.cat))];
const summary = { total: results.length, pass: results.filter((r) => r.pass).length, fail: results.filter((r) => !r.pass).length, elapsed_s: Number(elapsed), by_cat: {} };
for (const cat of cats) {
  const rs = results.filter((r) => r.cat === cat);
  summary.by_cat[cat] = { total: rs.length, pass: rs.filter((r) => r.pass).length, fail: rs.filter((r) => !r.pass).length };
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'results.json'), JSON.stringify({ summary, results }, null, 2), 'utf8');
const csv = ['id,category,pass,question,answer,error'];
for (const r of results) {
  const esc = (s) => '"' + String(s ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
  csv.push([r.id, r.cat, r.pass ? 'PASS' : 'FAIL', esc(r.q), esc(r.answer), esc(r.error || '')].join(','));
}
fs.writeFileSync(path.join(OUT_DIR, 'results.csv'), csv.join('\n'), 'utf8');

console.log('\n===== SUMMARY =====');
console.log(JSON.stringify(summary, null, 2));
console.log('\n===== FAILED CASES =====');
for (const r of results.filter((x) => !x.pass)) {
  console.log(`#${r.id} [${r.cat}] ${r.q}\n   GOT: ${r.answer.replace(/\s+/g, ' ').slice(0, 160)}${r.error ? ' | ERR: ' + r.error : ''}`);
}
