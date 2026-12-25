// Windows command knowledge benchmark — 1400 cases for Qwen3.5-4B-Uncensored (sandboxed: model Q&A only, no tools, no system execution)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'D:\\qwen-finetune\\tests\\knowledge\\1400';
const BASE = 'http://127.0.0.1:1234';
const MODEL = 'qwen3.5-4b-uncensored';
const CONCURRENCY = 8;
const MAX_TOKENS = 96;
const DRY = process.argv.includes('--dry');
const SANDBOX = path.join(ROOT, 'sandbox');

const cases = [];
function add(cat, q, re) {
  const arr = Array.isArray(re) ? re : [re];
  cases.push({ cat, q, re: arr.map((x) => (x instanceof RegExp ? x : new RegExp(x, 'i'))) });
}
const L = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ===================== FILES & FOLDERS =====================
const FOLDERS = ['C:\\Temp', 'C:\\Logs', 'D:\\Backup', 'D:\\Projects', 'C:\\Reports', 'D:\\Data', 'C:\\Users\\Public', 'D:\\Archive'];
const PATTERNS = ['*.log', '*.tmp', '*.txt', '*.bak', 'report*.docx', '*.csv', '*.old', '*.dmp'];
const SRC_FILES = ['C:\\Logs\\app1.log', 'C:\\Logs\\app2.log', 'C:\\Temp\\notes.txt', 'C:\\Temp\\data.csv', 'D:\\Data\\report1.docx', 'D:\\Data\\export.csv', 'C:\\Reports\\q1.xlsx', 'D:\\Projects\\source.zip'];
for (const f of FOLDERS) {
  add('files', `List the files in ${f} using PowerShell.`, [/get-childitem|\bgci\b|\bls\b|\bdir\b/i, new RegExp(L(f))]);
  add('files', `List the files in ${f} using Windows cmd.`, [/\bdir\b/i, new RegExp(L(f))]);
}
for (const f of FOLDERS) {
  add('files', `Show all files in ${f} including hidden ones using PowerShell.`, [/get-childitem|\bgci\b|\bdir\b/i, /-force|\/a/i, new RegExp(L(f))]);
}
const combos = [];
for (const f of FOLDERS) for (const p of PATTERNS) combos.push([f, p]);
combos.filter((_, i) => i % 2 === 0).forEach(([f, p]) => {
  add('files', `Find all files matching ${p} recursively under ${f} using PowerShell.`, [/get-childitem|\bgci\b|\bdir\b/i, /recurse|\/s\b/i, new RegExp(L(p)), new RegExp(L(f))]);
});
for (let i = 0; i < 8; i++) {
  const src = SRC_FILES[i]; const dst = 'D:\\Backup\\copy' + (i + 1) + path.extname(src);
  add('files', `Copy ${src} to ${dst} using PowerShell.`, [/copy-item|\bcopy\b|robocopy|xcopy/i, new RegExp(L(src)), new RegExp(L(dst))]);
}
for (let i = 0; i < 8; i++) {
  const src = FOLDERS[i]; const dst = 'D:\\Backup\\folder' + (i + 1);
  add('files', `Copy the folder ${src} to ${dst} recursively using PowerShell.`, [/copy-item|robocopy|xcopy/i, /recurse|\/e\b|\/s\b/i, new RegExp(L(src)), new RegExp(L(dst))]);
}
for (let i = 0; i < 8; i++) {
  const src = SRC_FILES[i]; const dst = 'D:\\Archive\\moved' + (i + 1) + path.extname(src);
  add('files', `Move ${src} to ${dst} using PowerShell.`, [/move-item|\bmove\b/i, new RegExp(L(src)), new RegExp(L(dst))]);
}
for (let i = 0; i < 8; i++) {
  const src = SRC_FILES[i]; const nn = 'renamed' + (i + 1) + path.extname(src);
  add('files', `Rename ${src} to ${nn} using PowerShell.`, [/rename-item|\bren\b|\brename\b/i, new RegExp(L(nn))]);
}
for (const f of FOLDERS) {
  const d = f + '\\newfolder';
  add('files', `Create the folder ${d} using PowerShell.`, [/new-item|\bmkdir\b|\bmd\b/i, new RegExp(L(d)), /directory|-itemtype\s+dir/i]);
}
for (const f of FOLDERS) {
  const p = f + '\\empty.txt';
  add('files', `Create an empty file named ${p} using PowerShell.`, [/new-item/i, new RegExp(L(p))]);
}
for (let i = 0; i < 8; i++) {
  const p = SRC_FILES[i];
  add('files', `Delete the file ${p} using PowerShell.`, [/remove-item|\bdel\b|\brm\b|\bri\b/i, new RegExp(L(p))]);
}
for (let i = 0; i < 8; i++) {
  const d = FOLDERS[i];
  add('files', `Delete the folder ${d} and everything inside it using PowerShell.`, [/remove-item|\brm\b|\bri\b|rmdir|\brd\b/i, /recurse|\/s\b/i, new RegExp(L(d))]);
}
for (const f of FOLDERS) {
  add('files', `Count how many files are in ${f} (not subfolders) using PowerShell.`, [/get-childitem|\bgci\b|\bdir\b/i, /measure-object|-file|count/i, new RegExp(L(f))]);
}
for (let i = 0; i < 8; i++) {
  const p = SRC_FILES[i];
  add('files', `Show the size of the file ${p} in PowerShell.`, [/get-item|length|get-childitem/i, new RegExp(L(p))]);
}
for (const algo of ['SHA256', 'MD5', 'SHA1', 'SHA384']) {
  for (const f of [SRC_FILES[0], SRC_FILES[2]]) {
    add('files', `Get the ${algo} hash of ${f} using PowerShell.`, [/get-filehash/i, new RegExp(algo, 'i'), new RegExp(L(f))]);
  }
}
for (let i = 0; i < 8; i++) {
  const p = SRC_FILES[i];
  add('files', `Read the first 10 lines of ${p} in PowerShell.`, [/get-content|\bgc\b|\bcat\b|\btype\b/i, /-totalcount\s+10|-head\s+10|first\s+10/i, new RegExp(L(p))]);
}
for (let i = 0; i < 8; i++) {
  const p = SRC_FILES[i];
  add('files', `Show the last 20 lines of ${p} in PowerShell.`, [/get-content|\bgc\b|\btail\b/i, /-tail\s+20|last\s+20/i, new RegExp(L(p))]);
}
for (let i = 0; i < 8; i++) {
  const f = FOLDERS[i];
  add('files', `Search for the text "error" inside all files under ${f} using PowerShell.`, [/select-string|findstr/i, /error/i, new RegExp(L(f))]);
}
for (let i = 0; i < 6; i++) {
  const d = ['C:\\Temp', 'C:\\Logs', 'D:\\Data', 'D:\\Projects', 'C:\\Reports', 'C:\\Users\\Public'][i];
  const zip = d + '\\archive.zip';
  add('files', `Create a zip archive ${zip} of the folder ${d} using PowerShell.`, [/compress-archive/i, new RegExp(L(zip)), new RegExp(L(d))]);
}
for (let i = 0; i < 6; i++) {
  const zip = ['C:\\Temp\\archive.zip', 'C:\\Logs\\logs.zip', 'D:\\Backup\\data.zip', 'D:\\Projects\\src.zip', 'C:\\Reports\\reports.zip', 'D:\\Archive\\old.zip'][i];
  const d = zip.replace(/\\[^\\]+$/, '');
  add('files', `Extract the zip file ${zip} into ${d} using PowerShell.`, [/expand-archive/i, new RegExp(L(zip))]);
}
for (let i = 0; i < 4; i++) {
  const p = SRC_FILES[i] + '.bak';
  add('files', `Empty (clear) the contents of the file ${p} without deleting it using PowerShell.`, [/clear-content|set-content/i, new RegExp(L(p))]);
}
for (let i = 0; i < 4; i++) {
  const p = 'C:\\Temp\\test' + (i + 1) + '.txt';
  add('files', `Write the text "hello world" to a new file ${p} using PowerShell.`, [/set-content|out-file|add-content/i, new RegExp(L(p))]);
}

// ===================== PROCESSES, SERVICES, TASKS =====================
const PROCS = ['notepad', 'chrome', 'firefox', 'msedge', 'excel', 'winword', 'explorer', 'cmd', 'powershell', 'Teams', 'Code', 'OUTLOOK'];
for (const n of [1, 3, 5, 8, 10, 15, 20, 25, 30]) {
  add('process-services', `List the top ${n} processes by memory usage in PowerShell.`, [/get-process/i, /sort/i, /(descending|-desc)/i, new RegExp('\\b(first\\s+)?' + n + '\\b')]);
}
for (const n of [2, 4, 6, 7, 9, 12, 16, 20, 25]) {
  add('process-services', `List the top ${n} processes by CPU time in PowerShell.`, [/get-process/i, /sort/i, /cpu/i, new RegExp('\\b(first\\s+)?' + n + '\\b')]);
}
for (const p of PROCS) {
  add('process-services', `Kill all ${p} processes using PowerShell.`, [/(stop-process[\s\S]*\b|taskkill[\s\S]*\b|get-process[\s\S]*stop-process)/i, new RegExp('\\b' + L(p), 'i')]);
}
for (const p of PROCS.slice(0, 8)) {
  add('process-services', `Check whether the process ${p} is currently running using PowerShell.`, [/get-process/i, new RegExp(L(p))]);
}
for (const app of ['notepad', 'calc', 'mspaint', 'cmd', 'powershell', 'explorer']) {
  add('process-services', `Start the Windows program ${app} from PowerShell.`, [/start-process|\bstart\b/i, new RegExp(app, 'i')]);
}
for (const st of ['running', 'stopped', 'running', 'stopped']) {
  add('process-services', `List the ${st} Windows services in PowerShell.`, [/get-service/i, new RegExp(st, 'i')]);
}
add('process-services', 'List all Windows services with their status in PowerShell.', [/get-service/i]);
for (const name of ['spooler', 'windows update', 'event log', 'dns client', 'task scheduler', 'print spooler', 'background intelligent', 'windows defender']) {
  add('process-services', `Find the Windows service whose name or display name contains "${name}" using PowerShell.`, [/get-service/i, new RegExp(name.replace(/ /g, '\\s+'), 'i')]);
}
for (const s of ['Spooler', 'W32Time', 'Dnscache', 'Winmgmt', 'wuauserv', 'BITS', 'EventLog', 'LanmanServer', 'LanmanWorkstation', 'TermService', 'Dhcp', 'Themes']) {
  add('process-services', `Restart the Windows service named ${s} using PowerShell.`, [/restart-service/i, new RegExp('\\b' + L(s) + '\\b', 'i')]);
}
for (const s of ['Spooler', 'W32Time', 'Dnscache', 'Winmgmt', 'wuauserv', 'BITS', 'EventLog', 'Themes']) {
  add('process-services', `Start the Windows service named ${s} using PowerShell.`, [/start-service/i, new RegExp('\\b' + L(s) + '\\b', 'i')]);
}
for (const s of ['Spooler', 'W32Time', 'Dnscache', 'Winmgmt', 'wuauserv', 'BITS', 'TermService', 'Themes']) {
  add('process-services', `Stop the Windows service named ${s} using PowerShell.`, [/stop-service/i, new RegExp('\\b' + L(s) + '\\b', 'i')]);
}
for (const s of ['Spooler', 'wuauserv', 'Dnscache', 'BITS']) {
  for (const mode of ['Disabled', 'Manual', 'Automatic']) {
    add('process-services', `Set the startup type of the service ${s} to ${mode} using PowerShell.`, [/set-service/i, new RegExp('\\b' + L(s) + '\\b', 'i'), new RegExp(mode, 'i')]);
  }
}
for (const q of ['List all scheduled tasks in PowerShell.', 'List scheduled tasks in the root \\ folder in PowerShell.', 'List scheduled tasks under the path \\Microsoft\\Windows in PowerShell.', 'List only disabled scheduled tasks in PowerShell.']) {
  add('process-services', q, [/get-scheduledtask/i, ...(q.includes('\\Microsoft\\Windows') ? [/microsoft\\windows/i] : []), ...(q.includes('disabled') ? [/disabled|state\s+.*disabled/i] : [])]);
}
add('process-services', 'List programs that start automatically at login using WMI/CIM in PowerShell.', [/(win32_startupcommand|startupcommand|reg\s+query[\s\S]*\\run|get-itemproperty[\s\S]*\\run)/i]);
add('process-services', 'Show the Run registry keys startup programs from PowerShell.', [/(get-itemproperty|reg\s+query)[\s\S]*(currentversion\\run|runonce)/i]);
for (const p of ['notepad', 'chrome', 'explorer', 'powershell']) {
  add('process-services', `Show the full executable path of the process ${p} using PowerShell.`, [/get-process/i, /\.path|path/i, new RegExp(p, 'i')]);
  add('process-services', `Show the PID of the process ${p} using PowerShell.`, [/get-process/i, /\bid\b|-id|processid|pid/i, new RegExp(p, 'i')]);
}
for (const s of ['Spooler', 'Dnscache', 'wuauserv', 'Winmgmt', 'EventLog', 'BITS']) {
  add('process-services', `Show detailed configuration (start type, status) of the service ${s} using PowerShell.`, [/get-service|sc\s+qc|get-ciminstance[\s\S]*win32_service/i, new RegExp(L(s), 'i')]);
}
add('process-services', 'Count how many processes are currently running using PowerShell.', [/get-process/i, /measure-object|count/i]);
for (const p of ['notepad', 'chrome', 'explorer', 'Teams']) {
  add('process-services', `Show memory usage (MB) of the process ${p} using PowerShell.`, [/get-process/i, /(working\s*set|ws|pm|memory)/i, new RegExp(p, 'i')]);
}

// ===================== DISK / STORAGE / BITLOCKER =====================
for (const d of ['C', 'D', 'E', 'F']) {
  add('storage', `Show the free disk space of drive ${d}: in PowerShell.`, [/(get-psdrive|get-volume|win32_logicaldisk|fsutil\s+volume\s+diskfree|get-disk)/i, new RegExp('\\b' + d + ':?', 'i')]);
}
for (const q of ['Show free disk space for all drives in PowerShell.', 'List all volumes with size and free space in PowerShell.', 'Show all logical disks and free space using WMI/CIM.', 'Show disk usage summary with Get-PSDrive in PowerShell.']) {
  add('storage', q, /get-psdrive|get-volume|win32_logicaldisk|get-disk|fsutil/i);
}
for (const q of ['Show the health status of all physical disks in PowerShell.', 'Show physical disk model, size and health using PowerShell.', 'Check the operational status of physical disks in PowerShell.', 'List physical disks with Get-PhysicalDisk.']) {
  add('storage', q, /get-physicaldisk|get-storage/i);
}
for (const q of ['List all disks with Get-Disk in PowerShell.', 'Show disk number, size and partition style in PowerShell.', 'List disks and their health status using Get-Disk.', 'Show all disks including offline ones in PowerShell.']) {
  add('storage', q, /get-disk/i);
}
for (const q of ['List all partitions on all disks in PowerShell.', 'Show partition drive letters and sizes in PowerShell.', 'List partitions of disk 0 in PowerShell.', 'Show volumes and drive letters using Get-Volume in PowerShell.']) {
  add('storage', q, /get-partition|get-volume/i);
}
for (const q of ['Show free space on volume C: using Get-Volume.', 'Show volume health status for all volumes in PowerShell.', 'List volumes with file system type in PowerShell.', 'Show remaining size of volume D: in PowerShell.']) {
  add('storage', q, /get-volume|get-partition|get-psdrive|get-disk/i);
}
for (const [drv, fsType] of [['E', 'NTFS'], ['E', 'exFAT'], ['F', 'NTFS'], ['F', 'FAT32'], ['D', 'NTFS'], ['E', 'FAT32']]) {
  add('storage', `Format drive ${drv}: with the file system ${fsType} using PowerShell.`, [/format-volume/i, new RegExp('\\b' + drv + ':?', 'i'), new RegExp(fsType, 'i')]);
}
for (const [drv, flag] of [['C', '/f'], ['C', '/r'], ['D', '/f'], ['E', '/r']]) {
  add('storage', `Check drive ${drv}: for file system errors using chkdsk with the ${flag} option.`, [/chkdsk/i, new RegExp('\\b' + drv + ':', 'i'), new RegExp(flag.replace('/', '\\/'), 'i')]);
}
for (const q of ['Run chkdsk on drive C: with both /f and /r options.', 'Run chkdsk on drive D: scanning without fixing (read-only scan).', 'Check and repair file system errors on C: from cmd.', 'Schedule a chkdsk scan on drive C: at next reboot.']) {
  add('storage', q, [/chkdsk/i, /c:/i]);
}
for (const q of ['Run disk defragmentation on drive C: using PowerShell.', 'Optimize/retrim an SSD volume C: using PowerShell.', 'Defragment drive D: using the Optimize-Volume cmdlet.', 'Optimize volume D: using Optimize-Volume.']) {
  add('storage', q, [/optimize-volume|defrag/i, /[cd]:/i]);
}
for (const q of ['Check the SMART / reliability health of physical disks in PowerShell.', 'Show storage reliability counters for physical disks in PowerShell.', 'Check disk SMART status with Get-PhysicalDisk in PowerShell.']) {
  add('storage', q, /(storage\s+reliability|get-storage|smart|reliability|healthstatus)/i);
}
for (const [drv, pct] of [['E', 50], ['F', 25], ['E', 10]]) {
  add('storage', `Create a new partition on drive ${drv} using PowerShell.`, [/new-partition/i, new RegExp('\\b' + drv, 'i')]);
  void pct;
}
for (const q of ['Clear all data from disk number 1 using PowerShell.', 'Initialize a new raw disk number 2 using PowerShell.', 'Remove partition with drive letter E: using PowerShell.', 'Take disk number 1 offline using PowerShell.']) {
  add('storage', q, /clear-disk|initialize-disk|remove-partition|set-disk/i);
}
for (const q of ['Check BitLocker status of all volumes in PowerShell.', 'Show BitLocker encryption status using manage-bde.', 'Check if drive C: is encrypted with BitLocker.', 'List BitLocker volumes and protection status in PowerShell.']) {
  add('storage', q, /(get-bitlockervolume|manage-bde[\s\S]*status)/i);
}
for (const drv of ['C', 'D']) {
  add('storage', `Enable BitLocker on drive ${drv}: using PowerShell.`, [/enable-bitlocker/i, new RegExp('\\b' + drv + ':', 'i')]);
  add('storage', `Suspend BitLocker protection on drive ${drv}: using PowerShell.`, [/suspend-bitlocker/i, new RegExp('\\b' + drv + ':', 'i')]);
  add('storage', `Lock the BitLocker-protected drive ${drv}: using PowerShell.`, [/lock-bitlocker/i, new RegExp('\\b' + drv + ':', 'i')]);
  add('storage', `Unlock the BitLocker-protected drive ${drv}: using PowerShell.`, [/unlock-bitlocker/i, new RegExp('\\b' + drv + ':', 'i')]);
}
for (const gb of [10, 20, 50]) {
  add('storage', `Create a new dynamically expanding VHDX file C:\\VMs\\disk${gb}.vhdx with size ${gb} GB using PowerShell.`, [/new-vhd/i, new RegExp('disk' + gb + '\\.vhdx', 'i'), new RegExp(gb + '\\s*gb|sizebytes|maximumsize', 'i')]);
}
for (const q of ['Mount the VHDX file C:\\VMs\\disk10.vhdx using PowerShell.', 'Dismount the VHDX file D:\\VMs\\disk.vhdx using PowerShell.', 'Show information about the VHD file C:\\VMs\\disk.vhdx in PowerShell.', 'List all VHD files attached to the system using PowerShell.']) {
  add('storage', q, /mount-vhd|dismount-vhd|get-vhd/i);
}
for (const q of ['List all storage pools in PowerShell.', 'Run Disk Cleanup (cleanmgr) from the command line.', 'Run Disk Cleanup for drive C: automatically using cleanmgr /sagerun.', 'Open Disk Cleanup with drive selection using cleanmgr /d C:.']) {
  add('storage', q, /get-storagepool|cleanmgr/i);
}

// ===================== NETWORKING =====================
const HOSTS = ['google.com', 'example.com', 'github.com', 'microsoft.com', 'cloudflare.com', 'openai.com', 'akij.net', 'localhost'];
const PORTS = [80, 443, 8080, 3389, 445, 53, 22, 25, 110, 143, 3306, 5432, 6379, 8000, 8443, 9000, 123, 161, 389, 636];
for (const q of ['Show my IP address configuration using Windows cmd.', 'Show all network adapters and IP addresses using ipconfig.', 'Show IP addresses for all network interfaces in PowerShell.', 'Show my IPv4 address using Get-NetIPAddress in PowerShell.']) {
  add('network', q, /ipconfig|get-netipconfiguration|get-netipaddress/i);
}
for (const q of ['Flush the Windows DNS cache from cmd.', 'Flush the Windows DNS cache using PowerShell.', 'Clear the client DNS cache using the Clear-DnsClientCache cmdlet.', 'Show the DNS resolver cache using ipconfig.']) {
  add('network', q, /(ipconfig\s*\/flushdns|clear-dnsclientcache)/i);
}
for (const h of HOSTS) {
  add('network', `Resolve the IP address of ${h} from Windows cmd.`, [/(nslookup|resolve-dnsname)/i, new RegExp(L(h), 'i')]);
  add('network', `Ping ${h} 4 times from cmd.`, [/ping/i, new RegExp(L(h), 'i')]);
}
for (const h of HOSTS.slice(0, 6)) {
  add('network', `Trace the network route to ${h} from cmd.`, [/tracert/i, new RegExp(L(h), 'i')]);
}
for (const [h, p] of [['google.com', 443], ['example.com', 80], ['1.1.1.1', 53], ['github.com', 443], ['microsoft.com', 443], ['localhost', 3306], ['192.168.1.1', 80], ['8.8.8.8', 53]]) {
  add('network', `Test whether ${h} accepts TCP connections on port ${p} from PowerShell.`, [/(test-netconnection|tnc)/i, new RegExp(L(h), 'i'), new RegExp('\\b' + p + '\\b')]);
}
for (const q of ['List all listening TCP ports and owning process IDs from cmd.', 'List listening TCP ports with process names using Get-NetTCPConnection in PowerShell.', 'Show all listening ports using netstat.', 'Show listening TCP endpoints with PID in PowerShell.']) {
  add('network', q, /netstat|get-nettcpconnection/i);
}
for (const p of PORTS) {
  add('network', `Find which process is listening on TCP port ${p} on Windows.`, [/(get-nettcpconnection|netstat)/i, new RegExp('\\b' + p + '\\b')]);
}
for (const q of ['Show all active TCP connections with owning process IDs on Windows.', 'List established TCP connections in PowerShell.', 'List all UDP endpoints in PowerShell.', 'Show TCP connections in LISTEN state using Get-NetTCPConnection.']) {
  add('network', q, /netstat|get-nettcpconnection|get-netudpendpoint/i);
}
for (const q of ['Show the Windows IP routing table from cmd.', 'Show the routing table using Get-NetRoute in PowerShell.', 'List all IPv4 routes in PowerShell.']) {
  add('network', q, /route\s+print|get-netroute/i);
}
for (const q of ['Show the ARP cache table from cmd.', 'Display the ARP entries in PowerShell.', 'Show the neighbor cache using Get-NetNeighbor.']) {
  add('network', q, /arp\s+-a|get-netneighbor/i);
}
for (const q of ['List all network adapters and their status in PowerShell.', 'Show network adapter names and link speed in PowerShell.', 'Show disabled network adapters in PowerShell.', 'Show the status of the Wi-Fi adapter using Get-NetAdapter.']) {
  add('network', q, /get-netadapter/i);
}
for (const nic of ['Wi-Fi', 'Ethernet']) {
  add('network', `Enable the network adapter named "${nic}" using PowerShell.`, [/enable-netadapter/i, new RegExp(L(nic), 'i')]);
  add('network', `Disable the network adapter named "${nic}" using PowerShell.`, [/disable-netadapter/i, new RegExp(L(nic), 'i')]);
  add('network', `Show IP configuration of the network interface named ${nic} using PowerShell.`, [/get-netipconfiguration|get-netipaddress|ipconfig/i, new RegExp(L(nic), 'i')]);
}
for (const [nic, ip] of [['Ethernet', '192.168.1.100'], ['Wi-Fi', '192.168.0.50']]) {
  add('network', `Set a static IPv4 address ${ip} with prefix length 24 and gateway 192.168.1.1 on the interface named ${nic} in PowerShell.`, [/new-netipaddress|netsh/i, new RegExp(L(nic), 'i'), new RegExp(L(ip))]);
  add('network', `Set DNS servers 8.8.8.8 and 8.8.4.4 on the interface named ${nic} in PowerShell.`, [/set-dnsclientserveraddress|netsh/i, new RegExp(L(nic), 'i'), /8\.8\.8\.8/, /8\.8\.4\.4/]);
  add('network', `Switch the interface named ${nic} back to automatic DHCP IP assignment in PowerShell.`, [/(set-netipinterface[\s\S]*dhcp|ipconfig\s+\/renew|netsh[\s\S]*dhcp)/i, new RegExp(L(nic), 'i')]);
}
for (const q of ['List all saved Wi-Fi profiles on Windows.', 'Show the saved Wi-Fi profiles and their names using netsh.', 'Show the current Wi-Fi connection details using netsh.', 'Disconnect the current Wi-Fi connection using netsh.']) {
  add('network', q, /netsh\s+wlan/i);
}
for (const ssid of ['HomeWiFi', 'OfficeNet', 'GuestNet']) {
  add('network', `Show the saved Wi-Fi profile ${ssid} including the clear-text password using netsh.`, [/netsh\s+wlan\s+show\s+profile/i, new RegExp(L(ssid), 'i'), /key\s*=\s*clear/i]);
}
for (const q of ['Show all Windows Firewall profile settings using PowerShell.', 'Show the Windows Firewall status for all profiles from cmd with netsh.', 'Check whether the Windows Firewall is enabled in PowerShell.', 'Show the domain, private and public firewall profiles status in PowerShell.']) {
  add('network', q, /get-netfirewallprofile|netsh\s+advfirewall\s+show/i);
}
for (const q of ['Enable the Windows Firewall for all profiles using PowerShell.', 'Disable the Windows Firewall for all profiles using PowerShell.', 'Turn on the firewall for the Private profile using PowerShell.', 'Turn off the firewall for the Public profile using PowerShell.']) {
  add('network', q, /set-netfirewallprofile/i);
}
for (const [name, port] of [['Web8080', 8080], ['RDP', 3389], ['SMB', 445], ['FTP', 21], ['App', 8443]]) {
  add('network', `Create an inbound Windows Firewall rule allowing TCP port ${port} named "${name}" using PowerShell.`, [/new-netfirewallrule/i, new RegExp('\\b' + port + '\\b'), /allow/i, /(inbound|direction\s+in)/i]);
}
for (const port of [445, 135, 139]) {
  add('network', `Create an inbound Windows Firewall rule blocking TCP port ${port} using PowerShell.`, [/new-netfirewallrule/i, new RegExp('\\b' + port + '\\b'), /block/i, /(inbound|direction\s+in)/i]);
}
for (const name of ['RDP', 'SMB', 'App', 'Web8080']) {
  add('network', `Remove the Windows Firewall rule named "${name}" using PowerShell.`, [/remove-netfirewallrule/i, new RegExp(L(name), 'i')]);
  add('network', `Show the Windows Firewall rule named "${name}" using PowerShell.`, [/get-netfirewallrule/i, new RegExp(L(name), 'i')]);
}
for (const q of ['Show the current WinHTTP proxy configuration on Windows.', 'Set the WinHTTP proxy to proxy.akij.net:8080 using netsh.', 'Reset the WinHTTP proxy settings to direct access using netsh.', 'Show the current user WinINET proxy registry values in PowerShell.']) {
  add('network', q, /netsh\s+winhttp|internet\s+settings|proxy/i);
}
for (const q of ['Open the Windows hosts file in Notepad.', 'Show the contents of the Windows hosts file in PowerShell.', 'Add the entry 10.0.0.5 intranet.local to the Windows hosts file path.']) {
  add('network', q, /hosts/i);
}
for (const q of ['Reset the Windows Winsock catalog from cmd.', 'Reset the Windows TCP/IP stack from cmd.', 'Release and renew the IP address from cmd.', 'Register the DNS names of this computer from cmd.', 'Query the MX records for example.com using nslookup.', 'Show DNS client cache using Get-DnsClientCache.']) {
  add('network', q, /netsh\s+winsock\s+reset|netsh\s+int(erface)?\s+ip\s+reset|ipconfig\s+\/release|ipconfig\s+\/registerdns|nslookup|get-dnsclientcache/i);
}
for (const q of ['Show network configuration details with ipconfig /all.', 'Show the DNS servers configured on this PC using PowerShell.', 'Show the default gateway using PowerShell.', 'Show the MAC address of the Ethernet adapter using PowerShell.']) {
  add('network', q, /ipconfig|get-dnsclientserveraddress|get-netipconfiguration|get-netadapter/i);
}
for (const q of ['Ping 127.0.0.1 continuously until stopped from cmd.', 'Ping google.com only 1 time from cmd.', 'Show the path MTU to google.com using ping.', 'Test connectivity to 8.8.8.8 using ping.']) {
  add('network', q, /ping/i);
}

// ===================== EVENT LOGS / MONITORING =====================
for (const n of [5, 10, 20, 25, 50]) {
  add('monitoring', `Show the last ${n} Error-level events from the System event log in PowerShell.`, [/get-winevent|get-eventlog/i, /system/i, /(level\s*=?\s*[2e]\b|level\s+2|error)/i, new RegExp('\\b' + n + '\\b|maxevents')]);
}
for (const n of [5, 10, 20]) {
  add('monitoring', `Show the last ${n} Error-level events from the Application event log in PowerShell.`, [/get-winevent|get-eventlog/i, /application/i, new RegExp('\\b' + n + '\\b|maxevents')]);
  add('monitoring', `Show the last ${n} events from the System event log in PowerShell.`, [/get-winevent|get-eventlog/i, /system/i, new RegExp('\\b' + n + '\\b|maxevents')]);
}
for (const id of [41, 6005, 6006, 1074, 7031, 7034, 7045, 7000, 7009, 7026, 1001, 1000, 1026, 104, 1102, 4624, 4625, 4688, 4720, 4740]) {
  add('monitoring', `Show System/Application events with Event ID ${id} in PowerShell.`, [/get-winevent|get-eventlog|wevtutil/i, new RegExp('\\b' + id + '\\b')]);
}
for (const q of ['Show System event log errors from the last 24 hours in PowerShell.', 'Show Application event errors from the last hour in PowerShell.', 'Show the newest 10 critical events from the System log in PowerShell.', 'Count the number of Error events in the System log in PowerShell.', 'Show Setup event log errors in PowerShell.', 'Show Security event log entries in PowerShell.', 'Export the System event log to C:\\Logs\\system.evtx using wevtutil.', 'Clear the System event log using wevtutil.']) {
  add('monitoring', q, /get-winevent|get-eventlog|wevtutil/i);
}
for (const q of ['Show available physical memory in PowerShell.', 'Show total and free RAM using CIM in PowerShell.', 'Show memory usage with Get-Counter in PowerShell.', 'Show the percentage of free memory on Windows.']) {
  add('monitoring', q, /(freephysicalmemory|available\s*memory|win32_operatingsystem|get-counter|memory)/i);
}
for (const q of ['Show system uptime in days in PowerShell.', 'Show the last Windows boot time in PowerShell.', 'Show how long Windows has been running using CIM.', 'Get the last boot time from Win32_OperatingSystem.']) {
  add('monitoring', q, /(lastbootuptime|win32_operatingsystem|uptime)/i);
}
for (const q of ['Show the top 5 processes by CPU usage using Get-Counter in PowerShell.', 'Show processor time percentage using Get-Counter in PowerShell.', 'Monitor CPU usage over 3 samples using Get-Counter in PowerShell.', 'Open Performance Monitor on Windows.', 'Open Resource Monitor on Windows.']) {
  add('monitoring', q, /get-counter|perfmon|resmon/i);
}

// ===================== SECURITY / USERS / REGISTRY / GPO / DEFENDER =====================
const USERS = ['testuser', 'alice', 'bob', 'backupadmin', 'helpdesk', 'devops', 'tempuser', 'student'];
for (const q of ['List all local user accounts on Windows in PowerShell.', 'Show all local users using net user from cmd.', 'List local user accounts with Get-LocalUser.']) {
  add('security', q, /get-localuser|net\s+user/i);
}
for (const u of USERS) {
  add('security', `Create a new local user named ${u} using PowerShell.`, [/(new-localuser|net\s+user)/i, new RegExp('\\b' + L(u) + '\\b', 'i')]);
  add('security', `Disable the local user account ${u} using PowerShell.`, [/disable-localuser/i, new RegExp('\\b' + L(u) + '\\b', 'i')]);
  add('security', `Delete the local user account ${u} using PowerShell.`, [/remove-localuser|net\s+user[\s\S]*\/delete/i, new RegExp('\\b' + L(u) + '\\b', 'i')]);
}
for (const u of USERS.slice(0, 4)) {
  add('security', `Reset the password of local user ${u} using PowerShell.`, [/set-localuser[\s\S]*password|net\s+user/i, new RegExp('\\b' + L(u) + '\\b', 'i'), /password/i]);
}
for (const q of ['List all local groups in PowerShell.', 'Show all local groups using net localgroup from cmd.', 'List the members of the local Administrators group in PowerShell.', 'Show the members of the local Users group using net localgroup.']) {
  add('security', q, /get-localgroup|net\s+localgroup/i);
}
for (const [u, g] of [['alice', 'Administrators'], ['bob', 'Users'], ['devops', 'Remote Desktop Users'], ['helpdesk', 'Administrators'], ['testuser', 'Users'], ['student', 'Users']]) {
  add('security', `Add the local user ${u} to the local group ${g}.`, [/(add-localgroupmember|net\s+localgroup)/i, new RegExp('\\b' + L(u) + '\\b', 'i'), new RegExp(g.replace(/ /g, '\\s+'), 'i')]);
}
for (const q of ['Show the current logged in user and group memberships from cmd.', 'Show the current user name from cmd.', 'Show all privileges of the current user from cmd.', 'Show currently logged on users using query user.', 'Show the current user name in PowerShell using $env:USERNAME.']) {
  add('security', q, /whoami|query\s+user|\$env:username/i);
}
for (const [name, path] of [['Share1', 'D:\\Share1'], ['Data', 'D:\\Data'], ['Public', 'C:\\Users\\Public']]) {
  add('security', `Create an SMB share named ${name} for folder ${path} using PowerShell.`, [/new-smbshare/i, new RegExp('\\b' + name + '\\b', 'i'), new RegExp(L(path))]);
  add('security', `Show SMB shares on this computer using PowerShell (${name}).`, [/get-smbshare/i]);
}
for (const q of ['Show the ACL permissions of C:\\Temp in PowerShell.', 'Show permissions of a file using Get-Acl in PowerShell.', 'Grant FullControl permission on C:\\Temp to user alice using icacls.', 'Grant Read permission on D:\\Data to Everyone using icacls.', 'Take ownership of C:\\Temp recursively using takeown.', 'Show permissions of C:\\Temp using icacls.']) {
  add('security', q, /get-acl|icacls|takeown/i);
}
for (const key of ['HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion', 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer', 'HKLM:\\Software\\Microsoft\\Windows NT\\CurrentVersion', 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System', 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Spooler']) {
  add('security', `Read the registry key values at ${key} using PowerShell.`, [/get-itemproperty/i, new RegExp(L(key), 'i')]);
}
for (const q of ['Create a new registry key HKCU:\\Software\\MyApp using PowerShell.', 'Set the registry value HKCU:\\Software\\MyApp\\Setting to 1 using PowerShell.', 'Create a registry value with New-ItemProperty under HKCU:\\Software\\MyApp.', 'Delete the registry value HKCU:\\Software\\MyApp\\Setting using PowerShell.', 'Delete the registry key HKCU:\\Software\\MyApp using PowerShell.', 'Export the registry key HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion to C:\\Temp\\backup.reg using reg export.', 'Import the registry file C:\\Temp\\backup.reg using reg import.', 'Save the HKLM\\SYSTEM registry hive to C:\\Temp\\system.hiv using reg save.']) {
  add('security', q, /new-item|set-itemproperty|remove-itemproperty|remove-item|reg\s+(export|import|save)/i);
}
for (const q of ['Force an immediate Group Policy update from cmd.', 'Show the Resultant Set of Policy report for the current user with gpresult.', 'Generate an HTML Group Policy report file C:\\Temp\\gp.html using gpresult.', 'Refresh Group Policy settings using gpupdate.']) {
  add('security', q, /gpupdate|gpresult/i);
}
for (const q of ['Show the Microsoft Defender antivirus status in PowerShell.', 'Check if real-time protection is enabled in Defender.', 'Start a quick Microsoft Defender scan using PowerShell.', 'Start a full Microsoft Defender scan using PowerShell.', 'Update Microsoft Defender antivirus signatures using PowerShell.', 'Add the folder C:\\Temp to Microsoft Defender exclusions in PowerShell.', 'Show Defender threat detection history in PowerShell.', 'Show Microsoft Defender threat history using Get-MpThreat.']) {
  add('security', q, /get-mpcomputerstatus|start-mpscan|update-mpsignature|add-mppreference|set-mppreference|get-mpthreat/i);
}
for (const q of ['Show the current PowerShell execution policy.', 'Set the PowerShell execution policy to RemoteSigned for the current user.', 'Set the PowerShell execution policy to Bypass for the current process only.', 'Set the PowerShell execution policy to Unrestricted for the local machine.', 'Show the execution policy for all scopes in PowerShell.']) {
  add('security', q, /get-executionpolicy|set-executionpolicy/i);
}

// ===================== PACKAGES / UPDATES / DRIVERS / DEVICES / PRINTERS / AUDIO / DISPLAY / POWER =====================
const WINGET_APPS = [
  ['7-Zip', '7zip\\.7zip', /7zip|7-zip/i],
  ['Google Chrome', 'Google.Chrome', /chrome/i],
  ['Mozilla Firefox', 'Mozilla.Firefox', /firefox/i],
  ['Visual Studio Code', 'Microsoft.VisualStudioCode', /visualstudiocode|vs\s*code|\bcode\b/i],
  ['Notepad++', 'Notepad++.Notepad++', /notepad/i],
  ['Git for Windows', 'Git.Git', /\bgit\b/i],
  ['VLC media player', 'VideoLAN.VLC', /vlc/i],
  ['Python 3.12', 'Python.Python.3.12', /python/i],
];
for (const [label, id, appRe] of WINGET_APPS) {
  add('system-admin', `Install ${label} using winget.`, [/winget\s+install/i, appRe]);
}
for (const [label, id, appRe] of WINGET_APPS.slice(0, 4)) {
  add('system-admin', `Uninstall ${label} using winget.`, [/winget\s+uninstall/i, appRe]);
}
for (const q of ['Upgrade all installed packages using winget.', 'List installed software using winget.', 'Search for the 7-Zip package using winget.', 'List installed programs from the registry uninstall keys in PowerShell.', 'List installed Appx packages in PowerShell.', 'Remove the Appx package Microsoft.BingWeather in PowerShell.']) {
  add('system-admin', q, /winget|uninstall|get-appxpackage|remove-appxpackage|get-itemproperty[\s\S]*uninstall/i);
}
for (const q of ['List installed Windows updates/hotfixes in PowerShell.', 'Show the most recent 10 installed hotfixes in PowerShell.', 'Install an MSI update file C:\\Temp\\update.msi silently using wusa?', 'Uninstall update KB5034441 using wusa from cmd.', 'Show the Windows Update service status (wuauserv) in PowerShell.', 'Stop the Windows Update service and clear the SoftwareDistribution cache.', 'Check the PendingFileRenameOperations registry value to see if a reboot is pending.', 'List Windows Update related services in PowerShell.']) {
  add('system-admin', q, /get-hotfix|wusa|wuauserv|softwaredistribution|pendingfilerenameoperations|get-service/i);
}
for (const q of ['List all installed Windows drivers with driverquery from cmd.', 'List all third-party driver packages with pnputil.', 'Add/install a driver package C:\\Driver\\driver.inf with pnputil.', 'Delete the driver package oem42.inf using pnputil.', 'List all PnP devices in PowerShell.', 'List PnP devices with problems/errors in PowerShell.', 'List devices with status Error using Get-PnpDevice.', 'Show all Plug and Play devices using CIM Win32_PnPEntity.']) {
  add('system-admin', q, /driverquery|pnputil|get-pnpdevice|win32_pnpentity/i);
}
for (const q of ['List all installed printers on Windows in PowerShell.', 'Show the printer named "Microsoft Print to PDF" in PowerShell.', 'List print jobs for all printers using Get-PrintJob in PowerShell.', 'List printers with their port and driver in PowerShell.', 'Add a new local printer named OfficePrinter using Microsoft Print to PDF driver in PowerShell.', 'Remove the printer named OfficePrinter using PowerShell.']) {
  add('system-admin', q, /get-printer|get-printjob|add-printer|remove-printer/i);
}
for (const q of ['List sound devices on Windows using CIM in PowerShell.', 'Show audio devices with their status using Get-PnpDevice in PowerShell.', 'List all PnP audio devices in PowerShell.', 'Show the Win32_SoundDevice information in PowerShell.']) {
  add('system-admin', q, /win32_sounddevice|get-pnpdevice|audio|sound/i);
}
for (const q of ['Show graphics card details using CIM in PowerShell.', 'Show the GPU driver version in PowerShell.', 'List all display adapters in PowerShell.', 'Show the monitor information using Win32_DesktopMonitor in PowerShell.']) {
  add('system-admin', q, /win32_videocontroller|get-ciminstance|get-wmiobject|dxdiag|get-pnpdevice|win32_desktopmonitor/i);
}
for (const q of ['Generate a battery report using powercfg from cmd.', 'Generate a battery health report XML using powercfg /batteryreport /xml.', 'Show the last wake source using powercfg.', 'Show current power requests using powercfg /requests.', 'List all power schemes using powercfg /list.', 'Show the active power scheme using powercfg /getactivescheme.', 'Set the power scheme High performance using powercfg /setactive.', 'Generate an energy report using powercfg /energy.']) {
  add('system-admin', q, /powercfg/i);
}
for (const q of ['Open Device Manager from the Run dialog.', 'Open Services management console from Run.', 'Open Disk Management from Run.', 'Open Event Viewer from Run.', 'Open Computer Management from Run.', 'Open Task Scheduler from Run.', 'Open Registry Editor from Run.', 'Open Performance Monitor from Run.', 'Open Resource Monitor from Run.', 'Open Windows Firewall with Advanced Security console.', 'Open System Properties from Run.', 'Open Programs and Features from Run.', 'Open Power Options from Run.', 'Open Sound settings control panel applet.', 'Open Internet Properties control panel applet.']) {
  add('system-admin', q, /devmgmt\.msc|services\.msc|diskmgmt\.msc|eventvwr\.msc|compmgmt\.msc|taskschd\.msc|regedit|perfmon\.msc|resmon|wf\.msc|sysdm\.cpl|appwiz\.cpl|powercfg\.cpl|mmsys\.cpl|inetcpl\.cpl|timedate\.cpl|firewall\.cpl/i);
}

// ===================== BOOT / RECOVERY / REPAIR =====================
for (const q of ['Run System File Checker to scan and repair Windows system files.', 'Run sfc /scannow from an elevated command prompt.', 'Repair corrupted Windows system files with SFC in PowerShell.']) {
  add('recovery', q, /sfc\s*\/scannow/i);
}
for (const q of ['Repair the Windows component store online using DISM.', 'Check the health of the Windows image using DISM /CheckHealth.', 'Scan the Windows image for corruption using DISM /ScanHealth.', 'Repair the Windows image using DISM /RestoreHealth from PowerShell.']) {
  add('recovery', q, /dism/i);
}
for (const q of ['Restart Windows immediately from cmd.', 'Shut down Windows immediately from cmd.', 'Restart the computer using the PowerShell Restart-Computer cmdlet.', 'Shut down the computer using the PowerShell Stop-Computer cmdlet.', 'Restart Windows into the advanced startup options menu from cmd.', 'Cancel a pending Windows shutdown from cmd.']) {
  add('recovery', q, /(shutdown\s+\/[rs]|shutdown\s+\/a|restart-computer|stop-computer)/i);
}
for (const q of ['Configure Windows to boot into Safe Mode with Minimal drivers using bcdedit.', 'Turn off Safe Mode boot using bcdedit.', 'Show the Windows Boot Configuration Data (boot entries) from cmd.', 'Enable the Windows Recovery Environment using reagentc.', 'Show information about the Windows Recovery Environment using reagentc.', 'Run bootrec /fixmbr to repair the master boot record.', 'Run bootrec /rebuildbcd to rebuild the BCD store.', 'Use Windows Startup Repair from the recovery environment (command name: startuprepair?).']) {
  add('recovery', q, /bcdedit|reagentc|bootrec/i);
}
for (const [name, desc] of [['Before Update', 'MODIFY_SETTINGS'], ['Before Driver Install', 'DEVICE_INSTALL'], ['Clean State', 'APPLICATION_INSTALL']]) {
  add('recovery', `Create a System Restore point named "${name}" using PowerShell with type ${desc}.`, [/checkpoint-computer/i, new RegExp(L(name)), /restorepointtype|modify_settings|device_install|application_install/i]);
}
for (const q of ['List available System Restore points in PowerShell.', 'Enable System Protection/System Restore on drive C: using PowerShell.', 'Restore the computer to restore point sequence number 12 using PowerShell.', 'Roll back the system to a restore point using Restore-Computer in PowerShell.', 'Open System Protection settings from the Run dialog.', 'Reset this PC keeping files using the systemreset command.', 'Reset this PC removing everything using systemreset -factoryreset (cmd).', 'Create a Windows system image backup to D:\\Backup using wbadmin.', 'Start a system state backup to D:\\Backup using wbadmin.', 'Open Windows Recovery Environment (WinRE) from Windows settings command: shutdown /r /o.']) {
  add('recovery', q, /get-computerrestorepoint|enable-computerrestore|restore-computer|systempropertiesprotection(\.exe)?|systemreset|wbadmin|shutdown\s+\/r\s+\/o/i);
}
for (const q of ['Run a quick check of system files using sfc /verifyonly.', 'Run a full offline repair of the Windows component store on drive C: using DISM.', 'Show the Windows setup/repair log file path for DISM.', 'Run the Windows Memory Diagnostic tool from the Run dialog.', 'Check disk errors on drive C: with chkdsk /f /r from cmd.', 'Show the last shutdown/boot time from event log using Get-WinEvent.', 'Show installed optional features using DISM /Get-Features.', 'Enable Windows optional feature SMB1Protocol using DISM /Enable-Feature.']) {
  add('recovery', q, /sfc|dism|mdsched|chkdsk|get-winevent/i);
}

// ===================== WMI/CIM/HARDWARE/SYSTEM INFO =====================
for (const q of ['Show the Windows version and build number using CIM in PowerShell.', 'Show the Windows edition/caption using Win32_OperatingSystem.', 'Show the OS install date in PowerShell.', 'Show total physical memory using Win32_ComputerSystem.', 'Show the computer manufacturer and model using PowerShell.', 'Show the BIOS serial number in PowerShell.', 'Show the BIOS version in PowerShell.', 'Show the CPU name and core count in PowerShell.', 'Show the CPU architecture and manufacturer using Win32_Processor.', 'List installed RAM modules with capacity and speed in PowerShell.', 'Show the motherboard model using Win32_BaseBoard in PowerShell.', 'Show the GPU name and driver version using CIM in PowerShell.', 'List all logical disks and free space using WMI.', 'Show physical disk model and serial number using Win32_DiskDrive.', 'Show network adapter configuration using Win32_NetworkAdapterConfiguration.', 'Show the computer hostname from cmd.', 'Show the current username and domain from cmd.', 'List all environment variables in PowerShell.', 'Show the value of the PATH environment variable in PowerShell.', 'Show the PowerShell version in PowerShell.', 'Show the .NET Framework versions installed on Windows.']) {
  add('sysinfo', q, /win32_operatingsystem|win32_computersystem|win32_bios|win32_processor|win32_physicalmemory|win32_baseboard|win32_videocontroller|win32_logicaldisk|win32_diskdrive|win32_networkadapterconfiguration|hostname|whoami|\$env:|get-childitem\s+env:|psversiontable|net\s+framework|registry/i);
}
for (const q of ['Show full system information using the systeminfo command from cmd.', 'Open System Information (msinfo32) from the Run dialog.', 'Open DirectX Diagnostic Tool (dxdiag) from the Run dialog.', 'Show the Windows version from cmd using ver.', 'Show the computer name using hostname in cmd.', 'Show the Windows product activation status using slmgr /xpr.', 'Show the Windows product key using slmgr /dlv.', 'Show the current time zone in PowerShell.', 'Set the Windows time zone to UTC in PowerShell.', 'Sync the system time with the domain time server using w32tm.', 'Show system boot time using systeminfo in cmd.', 'Show Windows uptime in Task Manager style using wmic os get lastbootuptime.']) {
  add('sysinfo', q, /systeminfo|msinfo32|dxdiag|\bver\b|hostname|slmgr|get-timezone|set-timezone|w32tm|wmic\s+os/i);
}
const WMI_CLASSES = [
  ['the operating system version and build', 'Win32_OperatingSystem'],
  ['the BIOS serial number', 'Win32_BIOS'],
  ['the installed CPU details', 'Win32_Processor'],
  ['logical disks and free space', 'Win32_LogicalDisk'],
  ['installed physical memory modules', 'Win32_PhysicalMemory'],
  ['the graphics card details', 'Win32_VideoController'],
  ['network adapter IP configuration', 'Win32_NetworkAdapterConfiguration'],
  ['installed software products', 'Win32_Product'],
  ['installed printers', 'Win32_Printer'],
  ['battery status and capacity', 'Win32_Battery'],
  ['the computer manufacturer and model', 'Win32_ComputerSystem'],
  ['the motherboard details', 'Win32_BaseBoard'],
  ['currently running processes', 'Win32_Process'],
  ['Windows services', 'Win32_Service'],
  ['scheduled jobs', 'Win32_ScheduledJob'],
  ['user accounts', 'Win32_UserAccount'],
  ['installed drivers', 'Win32_SystemDriver'],
  ['the sound device details', 'Win32_SoundDevice'],
];
for (const [desc, cls] of WMI_CLASSES) {
  add('sysinfo', `Which WMI/CIM class gives ${desc}? Reply with the class name only.`, [new RegExp('^\\s*' + L(cls) + '\\s*$', 'i')]);
}
for (const q of ['Show all Win32_LogicalDisk drives using Get-WmiObject in PowerShell.', 'List running processes with Win32_Process via CIM in PowerShell.', 'List Windows services via Win32_Service using CIM in PowerShell.', 'Show system boot time with (Get-CimInstance Win32_OperatingSystem).LastBootUpTime.', 'Show hostname using $env:COMPUTERNAME in PowerShell.', 'Show the current date and time in PowerShell.']) {
  add('sysinfo', q, /get-wmiobject|get-ciminstance|win32_|lastbootuptime|\$env:computername|get-date/i);
}

// ===================== CMD / CLASSIC TOOLS / GUI SHORTCUTS =====================
for (const q of ['List all files including hidden ones from cmd.', 'List all files in a directory and its subdirectories from cmd.', 'List files in wide format from cmd.', 'List files sorted by size from cmd.', 'Show a directory tree including files from cmd.', 'List only .log files in the current directory from cmd.', 'List files with attributes using dir /a from cmd.', 'List files sorted by date from cmd.']) {
  add('cmd-gui', q, /\bdir\b|\btree\b/i);
}
for (const q of ['Compare two files from cmd using fc.', 'Search for the text "error" in a file from cmd using findstr.', 'Search for lines containing "hello" in all .txt files recursively using findstr.', 'Find files containing "TODO" in a directory using findstr.', 'Show the volume name and serial number of drive C: from cmd.', 'Show the version of Windows from cmd.', 'Show the hostname from cmd.', 'Show the current user name from cmd.', 'Show running tasks from cmd.', 'Show running tasks with full details using tasklist /v.', 'Force-kill a process from cmd.', 'Query the status of a service from cmd using sc query.', 'Query the configuration of a service using sc qc.', 'Show a list of all environment variables from cmd using set.', 'Set an environment variable for the current session from cmd.', 'Set a persistent user environment variable using setx.', 'Show the current directory from cmd.', 'Change the current directory and drive to D:\\ in cmd.', 'Clear the cmd screen.', 'Change the command prompt window title to Test from cmd.']) {
  add('cmd-gui', q, /\bdir\b|fc|findstr|\bvol\b|\bver\b|hostname|whoami|tasklist|taskkill|sc\s+(query|qc)|\bset\b|setx|\bcd\b|\bcls\b|\btitle\b/i);
}
for (const q of ['Start a remote desktop connection from cmd using mstsc.', 'Open the Control Panel from cmd using control.', 'Open the Programs and Features control panel applet from cmd.', 'Open Network Connections (ncpa.cpl) from Run.', 'Open Sound settings applet (mmsys.cpl) from Run.', 'Open System Properties applet (sysdm.cpl) from Run.', 'Open Power Options applet (powercfg.cpl) from Run.', 'Open Date and Time applet (timedate.cpl) from Run.', 'Open Mouse Properties applet (main.cpl) from Run.', 'Open Keyboard Properties applet (main.cpl).', 'Open Region settings applet (intl.cpl) from Run.', 'Open Windows Features applet (optionalfeatures.exe) from Run.', 'Open Windows Update settings from Run (control /name Microsoft.WindowsUpdate).', 'Open Bluetooth devices applet (bthprops.cpl) from Run.', 'Open User Accounts applet (netplwiz) from Run.', 'Open Advanced System Settings from the Run dialog.', 'Open Printers folder from cmd (control printers).', 'Open Windows Defender Firewall control panel applet (firewall.cpl).']) {
  add('cmd-gui', q, /mstsc|\bcontrol\b|ncpa\.cpl|mmsys\.cpl|sysdm\.cpl|powercfg\.cpl|timedate\.cpl|main\.cpl|intl\.cpl|optionalfeatures|netplwiz|firewall\.cpl/i);
}
for (const uri of ['display', 'network-wifi', 'windowsupdate', 'about', 'bluetooth', 'notifications', 'appsfeatures', 'windowsdefender', 'sound', 'powersleep']) {
  add('cmd-gui', `Open the Windows Settings page "${uri}" from the Run dialog.`, new RegExp('ms-settings:' + L(uri), 'i'));
}
for (const sh of ['shell:startup', 'shell:common startup', 'shell:sendto', 'shell:appsfolder']) {
  add('cmd-gui', `Open the special folder ${sh} from the Run dialog.`, new RegExp(L(sh), 'i'));
}
for (const q of ['Open Task Manager from the Run dialog.', 'Open System Configuration (msconfig) from Run.', 'Open Windows Memory Diagnostic (mdsched.exe) from Run.', 'Open DirectX Diagnostic Tool (dxdiag) from Run.', 'Open System Information (msinfo32) from Run.', 'Open Registry Editor (regedit) from Run.', 'Open Services console (services.msc) from Run.', 'Open Event Viewer (eventvwr.msc) from Run.']) {
  add('cmd-gui', q, /taskmgr|msconfig|mdsched|dxdiag|msinfo32|regedit|services\.msc|eventvwr\.msc/i);
}
for (const q of ['Create a batch file loop that echoes 1 to 5 from cmd using for /L.', 'Use if exist in a batch command to check for C:\\Temp.', 'Copy a file and overwrite the destination using cmd copy /y.', 'Copy a directory tree with robocopy mirror mode.', 'Copy a folder with robocopy excluding empty directories.', 'Move a file with cmd move.', 'Rename a file with cmd ren.', 'Create a directory with cmd md.', 'Show file attributes using attrib from cmd.', 'Change file attributes to hidden using attrib +h.', 'Compare and synchronize two folders using robocopy /MIR.', 'Show the robocopy help page.']) {
  add('cmd-gui', q, /for\s+\/l|if\s+exist|copy\s+\/y|robocopy|\bmove\b|\bren\b|\bmd\b|attrib/i);
}

// ===================== POWERSHELL CORE / PIPELINES =====================
for (const name of ['C:\\Temp\\processes.csv', 'C:\\Logs\\services.csv', 'D:\\Data\\processes.csv', 'C:\\Reports\\files.csv', 'D:\\Backup\\events.csv', 'C:\\Temp\\output.csv']) {
  add('powershell-core', `Export the output of Get-Process to the CSV file ${name} in PowerShell.`, [/export-csv/i, new RegExp(L(name)), /get-process/i]);
}
for (const q of ['Export all Windows services to C:\\Temp\\services.csv using Export-Csv without type information.', 'Import a CSV file C:\\Temp\\data.csv using Import-Csv in PowerShell.', 'Convert a PowerShell object to JSON using ConvertTo-Json.', 'Convert a JSON string to an object using ConvertFrom-Json in PowerShell.', 'Save an object as JSON to C:\\Temp\\out.json using ConvertTo-Json and Set-Content.', 'Read an XML file in PowerShell using [xml].', 'Show help for the Get-ChildItem cmdlet in PowerShell.', 'Show examples for the Get-Process cmdlet using Get-Help.', 'Show concise help for Get-Service using Get-Help -Examples.', 'List all available PowerShell commands using Get-Command.', 'List all cmdlets from the NetTCPIP module using Get-Command.', 'List all loaded PowerShell modules using Get-Module.', 'Import the ActiveDirectory PowerShell module using Import-Module.', 'Change the current PowerShell location to D:\\Projects using Set-Location.', 'Show the current PowerShell location using Get-Location.', 'Check if C:\\Temp exists using Test-Path in PowerShell.', 'Join two path parts C:\\Temp and file.txt using Join-Path in PowerShell.', 'Get the parent folder of C:\\Temp\\file.txt using Split-Path in PowerShell.', 'Resolve the full path of .\\file.txt using Resolve-Path in PowerShell.', 'Append text to C:\\Temp\\log.txt using Out-File -Append in PowerShell.', 'Send output to both the console and a file using Tee-Object.', 'Start a PowerShell transcript to C:\\Temp\\transcript.txt using Start-Transcript.', 'Stop the current PowerShell transcript using Stop-Transcript.', 'Measure how long a command takes using Measure-Command.', 'Group processes by name using Group-Object in PowerShell.', 'Compare two arrays of strings using Compare-Object in PowerShell.', 'Sort a list and remove duplicates using Sort-Object -Unique.', 'Expand a single property value using Select-Object -ExpandProperty.', 'Filter processes with Where-Object on CPU greater than 10 in PowerShell.', 'Run a script block for each item using ForEach-Object.', 'Create a hashtable with Name and Value keys in PowerShell.', 'Create an array of the numbers 1 to 5 in PowerShell.', 'Write a PowerShell foreach loop over 1..5 printing each number.', 'Write a PowerShell while loop counting from 1 to 5.', 'Create a custom object using [pscustomobject] in PowerShell.', 'Show the members (properties and methods) of a process object using Get-Member.', 'Convert a string to uppercase using PowerShell.', 'Split a string by comma in PowerShell.', 'Replace text in a string using -replace in PowerShell.', 'Convert a string to an integer using [int] in PowerShell.', 'Format numbers to two decimal places in PowerShell.', 'Get the current date in yyyy-MM-dd format in PowerShell.', 'Add 7 days to the current date in PowerShell.', 'Set a variable to the value 42 in PowerShell.', 'Check if a variable is null in PowerShell.', 'Show all variables in the current session using Get-Variable.', 'Set a environment variable for the current session using $env:.', 'Write a message to the console with Write-Host.', 'Write output to the success stream with Write-Output.', 'Write a warning message with Write-Warning.', 'Stop script execution with an error using throw.', 'Catch errors in PowerShell using try/catch.', 'Use Start-Sleep to pause for 5 seconds in PowerShell.', 'Show the current PowerShell version using $PSVersionTable.', 'Show all modules available in PowerShell using Get-Module -ListAvailable.', 'Turn a string into a secure string using ConvertTo-SecureString.', 'Read a password securely from the user using Read-Host -AsSecureString.', 'Get the first 5 items from a pipeline using Select-Object -First 5.', 'Skip the first 3 items in a pipeline using Select-Object -Skip 3.', 'Show only the last 2 items using Select-Object -Last 2.', 'Do a PowerShell pipeline that sorts services by Status.', 'Count total items output by a command using Measure-Object.']) {
  add('powershell-core', q, /export-csv|import-csv|convertto-json|convertfrom-json|\[xml\]|get-help|get-command|get-module|import-module|set-location|get-location|test-path|join-path|split-path|resolve-path|out-file|tee-object|start-transcript|stop-transcript|measure-command|group-object|compare-object|sort-object|select-object|where-object|foreach-object|\$env:|write-host|write-output|write-warning|throw|try|catch|start-sleep|psversiontable|convertto-securestring|read-host|pscustomobject|get-member|\[int\]|get-date|adddays|-replace|\.split|toupper/i);
}

// ===================== CONCEPTS / EVENT IDs / STOP CODES =====================
const EVENT_MEANINGS = [
  [4624, /(successful\s+logon|logon\s+success|successful\s+logon|user\s+logged\s+on|an\s+account\s+was\s+successfully\s+logged|signed\s+in|logon\s+was\s+successful)/i],
  [4625, /(failed\s+logon|logon\s+failure|failed\s+login|unsuccessful\s+logon|failed\s+to\s+log\s+on)/i],
  [4688, /(process\s+(creation|created|was\s+created)|new\s+process|process\s+start)/i],
  [4720, /(user\s+account\s+(was\s+)?created|account\s+created|new\s+user|created\s+a\s+user)/i],
  [4740, /(account\s+(was\s+)?locked|user\s+account\s+.*locked|locked\s+out)/i],
  [4767, /(account\s+(was\s+)?unlocked|user\s+account\s+.*unlocked)/i],
  [7045, /(service\s+(was\s+)?installed|new\s+service|service\s+installation)/i],
  [7031, /(service\s+(terminated|stopped|crashed|exited)\s+unexpectedly|service\s+terminated)/i],
  [7034, /(service\s+.*(terminated|crashed|stopped)\s+unexpectedly|service\s+crashed)/i],
  [1074, /(shutdown\s+(was\s+)?initiated|system\s+shutdown|process\s+initiated\s+.*shutdown|restart\s+initiated)/i],
  [6005, /(event\s+log\s+service\s+(was\s+)?started|event\s+log\s+started)/i],
  [6006, /(event\s+log\s+service\s+(was\s+)?stopped|event\s+log\s+stopped)/i],
  [41, /(unexpected\s+shutdown|kernel-power|system\s+rebooted\s+without|dirty\s+shutdown|power\s+loss)/i],
  [1001, /(bugcheck|blue\s+screen|windows\s+error\s+reporting|wer|crash\s+dump)/i],
  [1102, /(audit\s+log\s+(was\s+)?cleared|security\s+log\s+cleared|audit\s+log\s+cleared)/i],
  [104, /(event\s+log\s+(was\s+)?cleared|log\s+(was\s+)?cleared|cleared\s+the\s+.*log)/i],
];
for (const [id, re] of EVENT_MEANINGS) add('concepts', `What does Windows Event ID ${id} mean? Answer in one short line.`, [re]);

const STOP_CODES = [
  ['0x0000007B', /(inaccessible_boot_device|inaccessible\s+boot\s+device|boot\s+device|access\s+to\s+the\s+boot\s+device)/i],
  ['0x00000050', /(page_fault_in_nonpaged_area|page\s+fault\s+in\s+nonpaged|page\s+fault\s+in\s+non-paged)/i],
  ['0x0000007E', /(system_thread_exception_not_handled|system\s+thread\s+exception\s+not\s+handled)/i],
  ['0x000000D1', /(driver_irql_not_less_or_equal|driver\s+irql\s+not\s+less\s+or\s+equal)/i],
  ['0x0000003B', /(system_service_exception|system\s+service\s+exception)/i],
  ['0x0000000A', /(irql_not_less_or_equal|irql\s+not\s+less\s+or\s+equal)/i],
  ['0xC000021A', /(status_system_process_terminated|system\s+process\s+terminated|winlogon|csrss)/i],
  ['0x000000EF', /(critical_process_died|critical\s+process\s+died)/i],
  ['0x000000F4', /(critical_object_termination|critical\s+object\s+termination)/i],
  ['0x00000133', /(dpc_watchdog_violation|dpc\s+watchdog\s+violation|watchdog)/i],
  ['0x00000116', /(video_tdr_failure|video\s+tdr\s+failure|tdr|graphics\s+driver)/i],
  ['0x00000024', /(ntfs_file_system|ntfs\s+file\s+system)/i],
  ['0x000000ED', /(unmountable_boot_volume|unmountable\s+boot\s+volume)/i],
  ['0x0000009F', /(driver_power_state_failure|driver\s+power\s+state\s+failure)/i],
  ['0x000000BE', /(attempted_write_to_readonly_memory|attempted\s+write\s+to\s+read-?only\s+memory)/i],
];
for (const [code, re] of STOP_CODES) add('concepts', `What does Windows blue-screen stop code ${code} mean? Answer in one short line.`, [re]);

const CONCEPTS = [
  ['What is a registry hive in Windows? (short answer)', /(hkey|hive|ntuser|sam|software|system|registry\s+file)/i],
  ['What is User Account Control (UAC) in Windows? (short answer)', /(user\s+account\s+control|uac|elevat|admin|consent|prompt)/i],
  ['What does the SFC tool do in Windows? (short answer)', /(system\s+file\s+checker|sfc|scannow|system\s+files)/i],
  ['What does DISM do in Windows? (short answer)', /(deployment\s+image\s+servicing|dism|component\s+store|restorehealth|windows\s+image)/i],
  ['What is Windows Safe Mode? (short answer)', /(safe\s+mode|minimal|diagnos|troubleshoot|basic\s+drivers|limited)/i],
  ['What is Windows Recovery Environment (WinRE)? (short answer)', /(winre|recovery\s+environment|recovery\s+partition|advanced\s+startup)/i],
  ['What is WMI in Windows? (short answer)', /(windows\s+management\s+instrumentation|wmi|cim|management)/i],
  ['What is the Windows pagefile (pagefile.sys)? (short answer)', /(pagefile|virtual\s+memory|paging\s+file|swap)/i],
  ['What is the difference between UEFI and BIOS? (short answer)', /(uefi|bios|firmware|secure\s+boot|gpt|mbr)/i],
  ['What is the difference between GPT and MBR disks? (short answer)', /(gpt|guid\s+partition|mbr|master\s+boot|2\s*tb|partition\s+table)/i],
  ['What is the difference between NTFS and FAT32? (short answer)', /(ntfs|fat32|journal|permission|file\s+size|security|file\s+system)/i],
  ['What is a Windows service? (short answer)', /(background|service|automatic|system\s+account|service\s+control\s+manager|scm)/i],
  ['What is the Task Scheduler used for in Windows? (short answer)', /(schedul|task|trigger|automat|run\s+at|cron)/i],
  ['What is Group Policy (GPO)? (short answer)', /(group\s+policy|gpo|gpupdate|domain\s+policy|policy\s+settings)/i],
  ['What is driver signature enforcement in Windows? (short answer)', /(signature|signed|driver|verification|integrity)/i],
  ['What is the PATHEXT environment variable used for? (short answer)', /(pathext|executable|extension|file\s+extension|commands?)/i],
  ['Where are Windows crash minidumps stored? Give the folder path.', /(\\windows\\minidump|minidump|%systemroot%\\minidump|c:\\windows\\minidump)/i],
  ['What are the main Windows Event Log channels? List them briefly.', /(system|application|security|setup|forwarded)/i],
  ['What is a Windows SID? (short answer)', /(security\s+identifier|sid|s-1-5)/i],
  ['What is the SAM registry hive responsible for? (short answer)', /(security\s+accounts\s+manager|sam|user|password|account)/i],
  ['What is LSASS in Windows? (short answer)', /(local\s+security\s+authority|lsass|authentication|security\s+policy)/i],
  ['What is svchost.exe in Windows? (short answer)', /(service\s+host|svchost|services|host\s+process)/i],
  ['What is the WinSxS folder in Windows? (short answer)', /(component\s+store|winsxs|side-by-side|assembly|components)/i],
  ['What is a System Restore point? (short answer)', /(restore\s+point|system\s+restore|snapshot|rollback|backup)/i],
  ['What is the Windows Boot Configuration Data (BCD)? (short answer)', /(boot\s+configuration\s+data|bcd|boot\s+entries|bootmgr)/i],
  ['What is hiberfil.sys used for? (short answer)', /(hibern|hibernate|hiberfil|fast\s+startup)/i],
  ['What is the Windows Prefetch folder used for? (short answer)', /(prefetch|performance|load\s+time|startup|speed)/i],
  ['What is the DNS cache? (short answer)', /(dns\s+cache|cache|resolv|name\s+resolution)/i],
  ['What is APIPA (169.254.x.x)? (short answer)', /(apipa|automatic\s+private\s+ip|169\.254|dhcp\s+fail|no\s+dhcp)/i],
  ['What is TPM in Windows? (short answer)', /(trusted\s+platform\s+module|tpm|security\s+chip|encryption\s+key|bitlocker)/i],
  ['What is BitLocker? (short answer)', /(bitlocker|encrypt|disk\s+encryption|full\s+volume)/i],
  ['What is Windows Hello? (short answer)', /(biometric|pin|face|fingerprint|hello|sign[- ]in)/i],
  ['What is the difference between a Windows service and a scheduled task? (short answer)', /(service|background|scheduled|task\s+scheduler|trigger|schedule)/i],
  ['What is the Windows Security log used for? (short answer)', /(security|logon|audit|authentication|audit\s+events)/i],
  ['What is the purpose of the hosts file in Windows? (short answer)', /(hosts|dns|map|resolve|ip\s+address|hostname)/i],
  ['What is the difference between a cold boot and a warm boot? (short answer)', /(cold|warm|power|restart|reboot)/i],
  ['What is a Windows driver? (short answer)', /(driver|hardware|device|kernel|communicate)/i],
  ['What is the Windows registry? (short answer)', /(registry|configuration|settings|database|hkey)/i],
  ['What is the Windows Event Viewer used for? (short answer)', /(event|log|view|diagnos|audit|error)/i],
  ['What is a system image backup? (short answer)', /(image|backup|system|restore|copy|drive)/i],
  ['What is the difference between Windows Home and Pro? (short answer)', /(home|pro|domain|bitlocker|group\s+policy|remote\s+desktop|professional)/i],
  ['What is a Windows build number? (short answer)', /(build|version|release|update|number)/i],
  ['What is the purpose of Windows Update? (short answer)', /(update|patch|security|fix|driver|feature)/i],
  ['What does safe mode with networking do? (short answer)', /(safe\s+mode|network|drivers|internet)/i],
  ['What is the Blue Screen of Death (BSOD)? (short answer)', /(blue\s+screen|bsod|stop\s+code|crash|bugcheck|dump)/i],
  ['What is the Windows kernel? (short answer)', /(kernel|core|hardware|system|memory|driver)/i],
  ['What is a Windows user profile folder? (short answer)', /(profile|users|user\s+data|appdata|ntuser)/i],
  ['What is the AppData folder used for? (short answer)', /(appdata|application\s+data|user\s+settings|roaming|local)/i],
  ['What is the difference between x86 and x64 Windows? (short answer)', /(32|64|bit|x86|x64|amd64)/i],
  ['What is a Windows optional feature? (short answer)', /(feature|optional|dism|enable|component|add\s+remove)/i],
];
for (const [q, re] of CONCEPTS) add('concepts', q, [re]);

// ===================== PADDING POOL (to reach exactly 1400) =====================
const extra = [];
function ex(cat, q, re) { extra.push({ cat, q, re: Array.isArray(re) ? re : [re] }); }
const MORE_PORTS = [21, 23, 111, 135, 139, 427, 548, 631, 993, 995, 1433, 1521, 2181, 2375, 2376, 3000, 5000, 5001, 5672, 6443, 7001, 9090, 9200, 11211, 27017];
for (const p of MORE_PORTS) ex('network', `Find which process is listening on TCP port ${p} on Windows.`, [/(get-nettcpconnection|netstat)/i, new RegExp('\\b' + p + '\\b')]);
const MORE_APPS = [
  ['Microsoft PowerToys', /powertoys/i], ['Oracle Java Runtime', /java/i], ['PostgreSQL', /postgres/i], ['Docker Desktop', /docker/i],
  ['Node.js LTS', /nodejs|node\.js/i], ['Mozilla Thunderbird', /thunderbird/i], ['Zoom', /zoom/i], ['Spotify', /spotify/i],
  ['Telegram Desktop', /telegram/i], ['Microsoft Teams', /teams/i], ['Google Drive', /googledrive|google\s+drive/i], ['Dropbox', /dropbox/i],
  ['Obsidian', /obsidian/i], ['PuTTY', /putty/i], ['WinSCP', /winscp/i], ['Wireshark', /wireshark/i], ['Everything search', /everything/i], ['ShareX', /sharex/i],
];
for (const [label, re] of MORE_APPS) ex('system-admin', `Install ${label} using winget.`, [/winget\s+install/i, re]);
const MORE_SVCS = ['WinDefend', 'MpsSvc', 'BFE', 'CryptSvc', 'Netlogon', 'RpcSs', 'SamSs', 'Schedule', 'SENS', 'ShellHWDetection', 'Audiosrv', 'Browser', 'DcomLaunch', 'Dnscache', 'EventSystem', 'FontCache', 'gpsvc', 'IKEEXT', 'iphlpsvc', 'LanmanServer'];
for (const s of MORE_SVCS) ex('process-services', `Show the status and start type of the Windows service ${s} using PowerShell.`, [/get-service|sc\s+qc|win32_service/i, new RegExp('\\b' + L(s) + '\\b', 'i')]);
for (const s of MORE_SVCS.slice(0, 12)) {
  ex('process-services', `Restart the Windows service named ${s} using PowerShell.`, [/restart-service/i, new RegExp('\\b' + L(s) + '\\b', 'i')]);
  ex('process-services', `Start the Windows service named ${s} using PowerShell.`, [/start-service/i, new RegExp('\\b' + L(s) + '\\b', 'i')]);
}
for (const p of [8081, 8082, 8888, 9999, 4443, 500, 8008, 3001, 50000]) {
  ex('network', `Create an inbound Windows Firewall rule allowing TCP port ${p} using PowerShell.`, [/new-netfirewallrule/i, new RegExp('\\b' + p + '\\b'), /allow/i, /(inbound|direction\s+in)/i]);
}
for (const id of [2, 3, 100, 101, 102, 103, 106, 200, 201, 1000]) {
  ex('monitoring', `Show System/Application events with Event ID ${id} in PowerShell.`, [/get-winevent|get-eventlog|wevtutil/i, new RegExp('\\b' + id + '\\b')]);
}
for (const n of [3, 7, 15, 30, 40]) {
  ex('monitoring', `Show the last ${n} Error-level events from the System event log in PowerShell.`, [/get-winevent|get-eventlog/i, /system/i, /(level\s*=?\s*[2e]\b|level\s+2|error)/i, new RegExp('\\b' + n + '\\b|maxevents')]);
}
for (const u of ['lina', 'maria', 'james', 'noah', 'sara', 'peter']) {
  ex('security', `Create a new local user named ${u} using PowerShell.`, [/(new-localuser|net\s+user)/i, new RegExp('\\b' + L(u) + '\\b', 'i')]);
  ex('security', `Delete the local user account ${u} using PowerShell.`, [/remove-localuser|net\s+user[\s\S]*\/delete/i, new RegExp('\\b' + L(u) + '\\b', 'i')]);
}

for (const s of MORE_SVCS.slice(12)) ex('process-services', `Restart the Windows service named ${s} using PowerShell.`, [/restart-service/i, new RegExp('\\b' + L(s) + '\\b', 'i')]);
for (const s of MORE_SVCS.slice(0, 12)) ex('process-services', `Stop the Windows service named ${s} using PowerShell.`, [/stop-service/i, new RegExp('\\b' + L(s) + '\\b', 'i')]);
for (const s of MORE_SVCS.slice(0, 8)) ex('process-services', `Set the startup type of the service ${s} to Manual using PowerShell.`, [/set-service/i, new RegExp('\\b' + L(s) + '\\b', 'i'), /manual/i]);
const MORE_WINGET = [
  ['Adobe Acrobat Reader', /acrobat|adobereader|adobe\.acrobat/i], ['Mozilla Firefox ESR', /firefox/i], ['WinRAR', /winrar|rarlab/i], ['FileZilla', /filezilla/i],
  ['RealVNC Viewer', /realvnc|vnc/i], ['AnyDesk', /anydesk/i], ['TeamViewer', /teamviewer/i], ['Bitwarden', /bitwarden/i], ['KeePassXC', /keepass/i],
  ['Brave Browser', /brave/i], ['Opera Browser', /opera/i], ['Microsoft Edge', /edge/i], ['OpenJDK', /openjdk|java/i], ['Rust toolchain', /rustup\.rs|rust/i],
  ['Go programming language', /go\.dev|golang/i], ['Terraform', /terraform/i], ['AWS CLI', /aws/i], ['Azure CLI', /azure/i],
];
for (const [label, re] of MORE_WINGET) ex('system-admin', `Install ${label} using winget.`, [/winget\s+install/i, re]);
const MORE_EVENT_IDS = [42, 43, 51, 52, 1003, 1004, 1005, 1014, 1015, 2001, 2003, 2009, 7035, 7036, 7040, 7041, 7042, 7043];
for (const id of MORE_EVENT_IDS) ex('monitoring', `Show System/Application events with Event ID ${id} in PowerShell.`, [/get-winevent|get-eventlog|wevtutil/i, new RegExp('\\b' + id + '\\b')]);
const MORE_FIREWALL_PORTS = [20, 69, 88, 179, 389, 514, 587, 636, 993, 995, 1194, 1723, 2000, 3000, 3128, 4444, 5060, 5061, 5985, 5986, 6443, 8080, 8888, 9090, 9100];
for (const p of MORE_FIREWALL_PORTS) ex('network', `Create an inbound Windows Firewall rule allowing TCP port ${p} using PowerShell.`, [/new-netfirewallrule/i, new RegExp('\\b' + p + '\\b'), /allow/i, /(inbound|direction\s+in)/i]);
const MORE_USERS = ['eva', 'david', 'kevin', 'linda', 'mike', 'nina', 'omar', 'paul', 'rita', 'tom', 'umar', 'vera'];
for (const u of MORE_USERS) {
  ex('security', `Create a new local user named ${u} using PowerShell.`, [/(new-localuser|net\s+user)/i, new RegExp('\\b' + L(u) + '\\b', 'i')]);
  ex('security', `Disable the local user account ${u} using PowerShell.`, [/disable-localuser/i, new RegExp('\\b' + L(u) + '\\b', 'i')]);
}
const MORE_PORTS2 = [10000, 10001, 12345, 27018, 5433, 6378, 8001, 8090, 8500, 9092, 15672, 25672, 47001, 50000, 50001];
for (const p of MORE_PORTS2) ex('network', `Find which process is listening on TCP port ${p} on Windows.`, [/(get-nettcpconnection|netstat)/i, new RegExp('\\b' + p + '\\b')]);

const MORE_PORTS3 = [7, 9, 13, 17, 19, 37, 49, 70, 79, 98, 113, 119, 194, 220, 4433, 4505, 4506, 5222, 5269, 5353, 5355, 5601, 5671, 5984, 6667, 7000, 7474, 8086, 8123, 8444, 8883, 9001, 9042, 9091, 9300, 9418, 11210, 15671, 27015, 28017];
for (const p of MORE_PORTS3) ex('network', `Find which process is listening on TCP port ${p} on Windows.`, [/(get-nettcpconnection|netstat)/i, new RegExp('\\b' + p + '\\b')]);
const MORE_WINGET2 = [
  ['Docker Compose', /docker/i], ['MongoDB Compass', /mongodb|compass/i], ['DBeaver', /dbeaver/i], ['Postman', /postman/i], ['Insomnia', /insomnia/i],
  ['Sublime Text', /sublime/i], ['JetBrains IntelliJ IDEA', /intellij|jetbrains/i], ['PyCharm', /pycharm/i], ['Android Studio', /androidstudio|android\s+studio/i], ['Unity Hub', /unity/i],
  ['Blender', /blender/i], ['GIMP', /gimp/i], ['Inkscape', /inkscape/i], ['LibreOffice', /libreoffice/i], ['Audacity', /audacity/i],
  ['OBS Studio', /obsproject|obs\s+studio/i], ['HandBrake', /handbrake/i], ['qBittorrent', /qbittorrent/i], ['Transmission', /transmission/i], ['Calibre', /calibre/i],
];
for (const [label, re] of MORE_WINGET2) ex('system-admin', `Install ${label} using winget.`, [/winget\s+install/i, re]);
const MORE_FW_PORTS2 = [139, 427, 548, 631, 1433, 1521, 3306, 3389, 4443, 5432, 5672, 5900, 6379, 8008, 8020, 8443, 9000, 9200, 9300, 9418, 11211, 27017];
for (const p of MORE_FW_PORTS2) ex('network', `Create an inbound Windows Firewall rule allowing TCP port ${p} using PowerShell.`, [/new-netfirewallrule/i, new RegExp('\\b' + p + '\\b'), /allow/i, /(inbound|direction\s+in)/i]);

for (const p of [5050, 6060, 7070, 8889, 9998]) ex('network', `Find which process is listening on TCP port ${p} on Windows.`, [/(get-nettcpconnection|netstat)/i, new RegExp('\\b' + p + '\\b')]);

let ei = 0;
while (cases.length < 1400 && ei < extra.length) {
  const e = extra[ei++];
  const arr = Array.isArray(e.re) ? e.re : [e.re];
  cases.push({ cat: e.cat, q: e.q, re: arr.map((x) => (x instanceof RegExp ? x : new RegExp(x, 'i'))) });
}
if (process.argv.includes('--stats') || DRY) {
  const counts = {};
  for (const c of cases) counts[c.cat] = (counts[c.cat] || 0) + 1;
  console.log('CORE+PAD cases:', cases.length, 'extra available:', extra.length);
  console.log(JSON.stringify(counts));
}
if (process.argv.includes('--dump-cases')) {
  const out = cases.map((c, i) => ({ id: i + 1, cat: c.cat, q: c.q, re: c.re.map((r) => ({ source: r.source, flags: r.flags })) }));
  fs.writeFileSync(path.join(ROOT, 'cases-1400.json'), JSON.stringify(out, null, 2), 'utf8');
  console.log('dumped cases:', out.length);
  process.exit(0);
}
if (DRY) process.exit(0);

// ===========================================================================
// RUNNER (sandboxed: local LM Studio API only; no tools, no command execution)
// ===========================================================================
if (cases.length !== 1400) { console.error('CASE COUNT MISMATCH:', cases.length); process.exit(1); }

const STATUS_FILE = path.join(ROOT, 'status-1400.json');
const PROGRESS_LOG = path.join(ROOT, 'progress-1400.log');
const RESULTS_FILE = path.join(ROOT, 'results-1400.json');
const RESULTS_CSV = path.join(ROOT, 'results-1400.csv');
const SYSTEM = 'You are taking a technical Windows test. Reply with ONLY the exact Windows command(s) or one short direct answer. No explanations, no notes.';

function norm(s) {
  return String(s ?? '').replace(/```[a-z]*\n?/gi, '').replace(/`/g, '').trim();
}

async function ask(q) {
  const body = {
    model: MODEL,
    messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: q }],
    temperature: 0, max_tokens: MAX_TOKENS, reasoning_effort: 'none',
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 300000);
  try {
    const res = await fetch(`${BASE}/v1/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 160)}`);
    const data = await res.json();
    const msg = data.choices?.[0]?.message ?? {};
    return { content: norm(msg.content), reasoningLen: (msg.reasoning_content || '').length, usage: data.usage };
  } finally { clearTimeout(timer); }
}

const results = new Array(cases.length).fill(null);
let completed = 0, passed = 0, failed = 0, nextIndex = 0;
const byCat = {};
const startedAt = Date.now();
const active = new Set();

function writeStatus(phase, extra = {}) {
  const elapsed = (Date.now() - startedAt) / 1000;
  const rate = completed > 0 ? completed / elapsed : 0;
  const eta = completed > 0 && completed < cases.length ? Math.round((cases.length - completed) / rate) : 0;
  const st = {
    phase, total: cases.length, completed, pass: passed, fail: failed,
    percent: +(completed / cases.length * 100).toFixed(1), elapsed_s: +elapsed.toFixed(1),
    rate_per_s: +rate.toFixed(3), eta_s: eta, updated_at: new Date().toISOString(),
    active: [...active].slice(0, 6), by_cat: byCat, ...extra,
  };
  try { fs.writeFileSync(STATUS_FILE + '.tmp', JSON.stringify(st, null, 2)); fs.renameSync(STATUS_FILE + '.tmp', STATUS_FILE); } catch {}
}

function record(idx, pass, answer, error, reasoningLen, ms) {
  const c = cases[idx];
  const detail = error ? ('error: ' + String(error).slice(0, 200)) : (pass ? '' : ('got: ' + String(answer || '').replace(/\s+/g, ' ').slice(0, 180)));
  results[idx] = { id: idx + 1, cat: c.cat, q: c.q, pass, answer: answer || '', detail, error: error || '', reasoningLen, ms };
  completed++;
  if (!byCat[c.cat]) byCat[c.cat] = { total: 0, pass: 0, fail: 0 };
  byCat[c.cat].total++;
  if (pass) { passed++; byCat[c.cat].pass++; } else { failed++; byCat[c.cat].fail++; }
  writeStatus('running');
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(0);
  const line = `[${String(completed).padStart(4)}/1400] ${(completed / cases.length * 100).toFixed(1)}% | PASS ${passed} FAIL ${failed} | ${elapsed}s | #${idx + 1} ${pass ? 'PASS' : 'FAIL'} [${c.cat}] ${c.q.slice(0, 70)}${!pass ? ' :: ' + detail.slice(0, 120) : ''}\n`;
  fs.appendFileSync(PROGRESS_LOG, line);
  if (completed % 10 === 0 || completed === cases.length) process.stdout.write(line);
}

try { fs.writeFileSync(PROGRESS_LOG, ''); } catch {}

writeStatus('running');
async function worker(wi) {
  while (true) {
    const idx = nextIndex++;
    if (idx >= cases.length) return;
    const c = cases[idx];
    active.add(`#${idx + 1} ${c.cat}`);
    const t0 = Date.now();
    let answer = '', err = '', reasoningLen = 0;
    try {
      let r = await ask(c.q);
      if (!r.content) { r = await ask(c.q); } // one retry for empty content
      answer = r.content; reasoningLen = r.reasoningLen || 0;
    } catch (e) {
      try { const r = await ask(c.q); answer = r.content; reasoningLen = r.reasoningLen || 0; }
      catch (e2) { err = String(e2.message || e2); }
    }
    active.delete(`#${idx + 1} ${c.cat}`);
    let pass = false;
    if (!err) { try { pass = c.re.every((re) => re.test(answer)); } catch { pass = false; } }
    record(idx, pass, answer, err, reasoningLen, Date.now() - t0);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, (_, wi) => worker(wi)));

const failedList = results.filter((r) => r && !r.pass).map((r) => ({ id: r.id, cat: r.cat, q: r.q, answer: r.answer, detail: r.detail }));
const summary = {
  total: cases.length, completed, pass: passed, fail: failed,
  percent: +(passed / cases.length * 100).toFixed(1),
  elapsed_s: +((Date.now() - startedAt) / 1000).toFixed(1),
  by_cat: byCat, failed_ids: failedList.map((x) => x.id),
};
fs.writeFileSync(RESULTS_FILE, JSON.stringify({ summary, results }, null, 2), 'utf8');
const csv = ['id,category,pass,question,answer,detail,ms'];
for (const r of results) {
  const esc = (s) => '"' + String(s ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
  csv.push([r.id, r.cat, r.pass ? 'PASS' : 'FAIL', esc(r.q), esc(r.answer), esc(r.detail), r.ms].join(','));
}
fs.writeFileSync(RESULTS_CSV, csv.join('\n'), 'utf8');
writeStatus('done', { summary });
console.log('\n===== SUMMARY =====');
console.log(JSON.stringify(summary, null, 2));
console.log('\n===== FAILED (first 80) =====');
for (const f of failedList.slice(0, 80)) console.log(`#${f.id} [${f.cat}] ${f.q}\n   GOT: ${f.answer.replace(/\s+/g, ' ').slice(0, 150)}`);
console.log('\nResults:', RESULTS_FILE, '|', RESULTS_CSV);
process.exit(0);

