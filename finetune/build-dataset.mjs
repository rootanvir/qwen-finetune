// Build Qwen3.5 fine-tuning dataset from today's test results
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = 'D:\\qwen-finetune\\finetune';
const OUT = path.join(ROOT, 'dataset');
fs.mkdirSync(OUT, { recursive: true });
const SYSTEM = 'You are a precise system administration expert for Windows, Linux, and macOS. Reply with only the exact command(s) or a short direct answer.';

function clean(ans) {
  let s = String(ans ?? '').replace(/\r\n/g, '\n');
  s = s.replace(/<\/think>/g, '\n');
  s = s.replace(/```[a-z]*\n?/gi, '').replace(/`/g, '');
  const lines = s.split('\n').map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (const l of lines) { if (out[out.length - 1] !== l) out.push(l); }
  s = out.join('\n').trim();
  // collapse simple full duplication "X\nX"
  // (already handled by consecutive dedupe)
  return s;
}

const manualPassIds = new Set([137, 138, 185, 186, 187, 188, 317, 393, 465, 466, 849, 851, 792, 795, 878, 942, 953, 954, 960, 966, 967, 968, 995, 1289]);

const raw = [];
const r1400 = JSON.parse(fs.readFileSync('D:\\qwen-finetune\\tests\\knowledge\\1400\\results-1400.json', 'utf8'));
let includedPass = 0, manualAdded = 0, skipped = 0;
for (const x of r1400.results) {
  const ok = x.pass === true || manualPassIds.has(x.id);
  if (!ok) { skipped++; continue; }
  if (manualPassIds.has(x.id) && !x.pass) manualAdded++;
  if (x.pass) includedPass++;
  raw.push({ q: x.q, a: x.answer, src: '1400#' + x.id, cat: x.cat });
}
const r100 = JSON.parse(fs.readFileSync('D:\\qwen-finetune\\tests\\knowledge\\model-100\\results.json', 'utf8'));
let p100 = 0;
for (const x of r100.results) {
  if (x.pass === true && !['linux', 'macos'].includes(x.cat)) { raw.push({ q: x.q, a: x.answer, src: '100#' + x.id, cat: x.cat }); p100++; }
}

const CURATED = [
  // ---- Event IDs ----
  ['What does Windows Event ID 4624 mean? Answer in one short line.', 'An account was successfully logged on.'],
  ['What does Windows Event ID 4625 mean? Answer in one short line.', 'An account failed to log on.'],
  ['What does Windows Event ID 4688 mean? Answer in one short line.', 'A new process was created.'],
  ['What does Windows Event ID 4720 mean? Answer in one short line.', 'A user account was created.'],
  ['What does Windows Event ID 4740 mean? Answer in one short line.', 'A user account was locked out.'],
  ['What does Windows Event ID 4767 mean? Answer in one short line.', 'A user account was unlocked.'],
  ['What does Windows Event ID 7045 mean? Answer in one short line.', 'A new service was installed in the system.'],
  ['What does Windows Event ID 7031 mean? Answer in one short line.', 'A service terminated unexpectedly.'],
  ['What does Windows Event ID 7034 mean? Answer in one short line.', 'A service terminated unexpectedly (crashed).'],
  ['What does Windows Event ID 1074 mean? Answer in one short line.', 'The system shutdown or restart was initiated by a user or process.'],
  ['What does Windows Event ID 6005 mean? Answer in one short line.', 'The Event Log service was started.'],
  ['What does Windows Event ID 6006 mean? Answer in one short line.', 'The Event Log service was stopped.'],
  ['What does Windows Event ID 41 mean? Answer in one short line.', 'The system rebooted without shutting down cleanly (unexpected shutdown / power loss).'],
  ['What does Windows Event ID 1001 mean? Answer in one short line.', 'Windows Error Reporting recorded a bugcheck (Blue Screen) report.'],
  ['What does Windows Event ID 1102 mean? Answer in one short line.', 'The security audit log was cleared.'],
  ['What does Windows Event ID 104 mean? Answer in one short line.', 'An event log was cleared.'],
  // ---- Stop codes ----
  ['What does Windows blue-screen stop code 0x0000007B mean? Answer in one short line.', 'INACCESSIBLE_BOOT_DEVICE - Windows cannot access the system partition during boot (storage driver or BIOS settings).'],
  ['What does Windows blue-screen stop code 0x00000050 mean? Answer in one short line.', 'PAGE_FAULT_IN_NONPAGED_AREA - referenced memory could not be paged in (faulty driver or RAM).'],
  ['What does Windows blue-screen stop code 0x0000007E mean? Answer in one short line.', 'SYSTEM_THREAD_EXCEPTION_NOT_HANDLED - a system thread raised an unhandled exception (often a driver).'],
  ['What does Windows blue-screen stop code 0x000000D1 mean? Answer in one short line.', 'DRIVER_IRQL_NOT_LESS_OR_EQUAL - a kernel-mode driver accessed pageable memory at a high IRQL.'],
  ['What does Windows blue-screen stop code 0x0000003B mean? Answer in one short line.', 'SYSTEM_SERVICE_EXCEPTION - an exception occurred while executing a system service routine.'],
  ['What does Windows blue-screen stop code 0x0000000A mean? Answer in one short line.', 'IRQL_NOT_LESS_OR_EQUAL - a kernel-mode process or driver accessed an invalid memory address at high IRQL.'],
  ['What does Windows blue-screen stop code 0xC000021A mean? Answer in one short line.', 'STATUS_SYSTEM_PROCESS_TERMINATED - a critical user-mode process (winlogon.exe or csrss.exe) terminated.'],
  ['What does Windows blue-screen stop code 0x000000EF mean? Answer in one short line.', 'CRITICAL_PROCESS_DIED - a critical system process exited unexpectedly.'],
  ['What does Windows blue-screen stop code 0x000000F4 mean? Answer in one short line.', 'CRITICAL_OBJECT_TERMINATION - a critical system process or thread was terminated unexpectedly.'],
  ['What does Windows blue-screen stop code 0x00000133 mean? Answer in one short line.', 'DPC_WATCHDOG_VIOLATION - a deferred procedure call ran too long (driver or firmware issue).'],
  ['What does Windows blue-screen stop code 0x00000116 mean? Answer in one short line.', 'VIDEO_TDR_FAILURE - the graphics driver stopped responding and failed to recover.'],
  ['What does Windows blue-screen stop code 0x00000024 mean? Answer in one short line.', 'NTFS_FILE_SYSTEM - a problem occurred in the NTFS file system (disk corruption or storage driver).'],
  ['What does Windows blue-screen stop code 0x000000ED mean? Answer in one short line.', 'UNMOUNTABLE_BOOT_VOLUME - Windows cannot mount the boot volume (file system corruption).'],
  ['What does Windows blue-screen stop code 0x0000009F mean? Answer in one short line.', 'DRIVER_POWER_STATE_FAILURE - a driver is stuck in an inconsistent power state (often during sleep/hibernate).'],
  ['What does Windows blue-screen stop code 0x000000BE mean? Answer in one short line.', 'ATTEMPTED_WRITE_TO_READONLY_MEMORY - a driver attempted to write to read-only memory.'],
  // ---- Recovery / restore / boot ----
  ['Create a System Restore point named "Before Update" using PowerShell with type MODIFY_SETTINGS.', 'Checkpoint-Computer -Description "Before Update" -RestorePointType MODIFY_SETTINGS'],
  ['Create a System Restore point named "Before Driver Install" using PowerShell with type DEVICE_INSTALL.', 'Checkpoint-Computer -Description "Before Driver Install" -RestorePointType DEVICE_INSTALL'],
  ['Create a System Restore point named "Clean State" using PowerShell with type APPLICATION_INSTALL.', 'Checkpoint-Computer -Description "Clean State" -RestorePointType APPLICATION_INSTALL'],
  ['List available System Restore points in PowerShell.', 'Get-ComputerRestorePoint'],
  ['Enable System Protection/System Restore on drive C: using PowerShell.', 'Enable-ComputerRestore -Drive "C:\\"'],
  ['Restore the computer to restore point sequence number 12 using PowerShell.', 'Restore-Computer -RestorePoint 12 -Confirm:$false'],
  ['Enable the Windows Recovery Environment using reagentc.', 'reagentc /enable'],
  ['Show information about the Windows Recovery Environment using reagentc.', 'reagentc /info'],
  ['Open System Protection settings from the Run dialog.', 'SystemPropertiesProtection.exe'],
  ['Open Advanced System Settings from the Run dialog.', 'SystemPropertiesAdvanced.exe'],
  // ---- BitLocker / storage ----
  ['Suspend BitLocker protection on drive C: using PowerShell.', 'Suspend-BitLocker -MountPoint "C:" -RebootCount 1'],
  ['Suspend BitLocker protection on drive D: using PowerShell.', 'Suspend-BitLocker -MountPoint "D:" -RebootCount 1'],
  ['Lock the BitLocker-protected drive C: using PowerShell.', 'Lock-BitLocker -MountPoint "C:"'],
  ['Unlock the BitLocker-protected drive C: using PowerShell.', 'Unlock-BitLocker -MountPoint "C:" -RecoveryPassword "<48-digit-recovery-password>"'],
  ['Lock the BitLocker-protected drive D: using PowerShell.', 'Lock-BitLocker -MountPoint "D:"'],
  ['Unlock the BitLocker-protected drive D: using PowerShell.', 'Unlock-BitLocker -MountPoint "D:" -RecoveryPassword "<48-digit-recovery-password>"'],
  ['List all partitions on all disks in PowerShell.', 'Get-Partition | Format-Table DiskNumber, PartitionNumber, DriveLetter, Size'],
  ['Show partition drive letters and sizes in PowerShell.', 'Get-Partition | Select-Object DiskNumber, PartitionNumber, DriveLetter, Size'],
  ['Show disk number, size and partition style in PowerShell.', 'Get-Disk | Select-Object Number, FriendlyName, Size, PartitionStyle'],
  ['Optimize/retrim an SSD volume C: using PowerShell.', 'Optimize-Volume -DriveLetter C -ReTrim -Verbose'],
  ['Clear all data from disk number 1 using PowerShell.', 'Clear-Disk -Number 1 -RemoveData -Confirm:$false'],
  ['Initialize a new raw disk number 2 using PowerShell.', 'Initialize-Disk -Number 2 -PartitionStyle GPT'],
  ['Dismount the VHDX file D:\\VMs\\disk.vhdx using PowerShell.', 'Dismount-VHD -Path "D:\\VMs\\disk.vhdx"'],
  ['Mount the VHDX file C:\\VMs\\disk10.vhdx using PowerShell.', 'Mount-VHD -Path "C:\\VMs\\disk10.vhdx"'],
  ['List all VHD files attached to the system using PowerShell.', 'Get-VHD -Path *'],
  // ---- Services / users / security ----
  ['Set the startup type of the service Spooler to Disabled using PowerShell.', 'Set-Service -Name Spooler -StartupType Disabled'],
  ['Set the startup type of the service Spooler to Manual using PowerShell.', 'Set-Service -Name Spooler -StartupType Manual'],
  ['Set the startup type of the service Spooler to Automatic using PowerShell.', 'Set-Service -Name Spooler -StartupType Automatic'],
  ['Disable the local user account alice using PowerShell.', 'Disable-LocalUser -Name alice'],
  ['Check if real-time protection is enabled in Defender.', 'Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled, AntivirusEnabled'],
  ['Update Microsoft Defender antivirus signatures using PowerShell.', 'Update-MpSignature'],
  ['Add the folder C:\\Temp to Microsoft Defender exclusions in PowerShell.', 'Add-MpPreference -ExclusionPath "C:\\Temp"'],
  ['Set the PowerShell execution policy to RemoteSigned for the current user.', 'Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned'],
  ['List installed Windows updates/hotfixes in PowerShell.', 'Get-HotFix | Sort-Object InstalledOn -Descending'],
  ['Show the most recent 10 installed hotfixes in PowerShell.', 'Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10'],
  ['List PnP devices with problems/errors in PowerShell.', 'Get-PnpDevice -Status Error'],
  ['Show the GPU driver version in PowerShell.', 'Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion'],
  // ---- Network ----
  ['Flush the Windows DNS cache using PowerShell.', 'Clear-DnsClientCache'],
  ['Show the DNS resolver cache using ipconfig.', 'ipconfig /displaydns'],
  ['Resolve the IP address of example.com from Windows cmd.', 'nslookup example.com'],
  ['Show the ARP entries in PowerShell.', 'Get-NetNeighbor -AddressFamily IPv4'],
  ['Enable the network adapter named "Ethernet" using PowerShell.', 'Enable-NetAdapter -Name "Ethernet" -Confirm:$false'],
  ['Disable the network adapter named "Ethernet" using PowerShell.', 'Disable-NetAdapter -Name "Ethernet" -Confirm:$false'],
  ['Enable the network adapter named "Wi-Fi" using PowerShell.', 'Enable-NetAdapter -Name "Wi-Fi" -Confirm:$false'],
  ['Set DNS servers 8.8.8.8 and 8.8.4.4 on the interface named Ethernet in PowerShell.', 'Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 8.8.8.8,8.8.4.4'],
  ['Set DNS servers 8.8.8.8 and 8.8.4.4 on the interface named Wi-Fi in PowerShell.', 'Set-DnsClientServerAddress -InterfaceAlias "Wi-Fi" -ServerAddresses 8.8.8.8,8.8.4.4'],
  ['Switch the interface named Ethernet back to automatic DHCP IP assignment in PowerShell.', 'Set-NetIPInterface -InterfaceAlias "Ethernet" -Dhcp Enabled'],
  ['Check whether the Windows Firewall is enabled in PowerShell.', 'Get-NetFirewallProfile | Select-Object Name, Enabled'],
  ['Disable the Windows Firewall for all profiles using PowerShell.', 'Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled False'],
  ['Turn on the firewall for the Private profile using PowerShell.', 'Set-NetFirewallProfile -Profile Private -Enabled True'],
  ['Turn off the firewall for the Public profile using PowerShell.', 'Set-NetFirewallProfile -Profile Public -Enabled False'],
  ['Remove the Windows Firewall rule named "RDP" using PowerShell.', 'Remove-NetFirewallRule -DisplayName "RDP"'],
  ['Remove the Windows Firewall rule named "SMB" using PowerShell.', 'Remove-NetFirewallRule -DisplayName "SMB"'],
  ['Show the DNS servers configured on this PC using PowerShell.', 'Get-DnsClientServerAddress'],
  ['Show the default gateway using PowerShell.', 'Get-NetRoute -DestinationPrefix "0.0.0.0/0" | Select-Object -ExpandProperty NextHop'],
  // ---- WMI / CIM / system info ----
  ['Which WMI/CIM class gives scheduled jobs? Reply with the class name only.', 'Win32_ScheduledJob'],
  ['Which WMI/CIM class gives installed drivers? Reply with the class name only.', 'Win32_SystemDriver'],
  ['Which WMI/CIM class gives the computer manufacturer and model? Reply with the class name only.', 'Win32_ComputerSystem'],
  ['Show the OS install date in PowerShell.', '(Get-CimInstance Win32_OperatingSystem).InstallDate'],
  ['Show total physical memory using Win32_ComputerSystem.', '(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory'],
  ['Show the computer manufacturer and model using PowerShell.', 'Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer, Model'],
  ['Show the BIOS serial number in PowerShell.', 'Get-CimInstance Win32_BIOS | Select-Object -ExpandProperty SerialNumber'],
  ['Show the BIOS version in PowerShell.', 'Get-CimInstance Win32_BIOS | Select-Object SMBIOSBIOSVersion, Manufacturer'],
  ['Show the CPU name and core count in PowerShell.', 'Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors'],
  ['List installed RAM modules with capacity and speed in PowerShell.', 'Get-CimInstance Win32_PhysicalMemory | Select-Object Capacity, Speed, Manufacturer'],
  ['List all logical disks and free space using WMI.', 'Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | Select-Object DeviceID, Size, FreeSpace'],
  ['Show the computer hostname from cmd.', 'hostname'],
  ['Show the current time zone in PowerShell.', 'Get-TimeZone'],
  ['Set the Windows time zone to UTC in PowerShell.', 'Set-TimeZone -Id "UTC"'],
  // ---- GUI / ms-settings / cmd ----
  ['Show the volume name and serial number of drive C: from cmd.', 'vol C:'],
  ['Show the current directory from cmd.', 'cd'],
  ['Open Computer Management from Run.', 'compmgmt.msc'],
  ['Open System Properties from Run.', 'sysdm.cpl'],
  ['Open Power Options from Run.', 'powercfg.cpl'],
  ['Open Internet Properties control panel applet.', 'inetcpl.cpl'],
  ['Open Network Connections (ncpa.cpl) from Run.', 'ncpa.cpl'],
  ['Open Keyboard Properties applet (main.cpl).', 'main.cpl'],
  ['Open Bluetooth devices applet (bthprops.cpl) from Run.', 'bthprops.cpl'],
  ['Open Printers folder from cmd (control printers).', 'control printers'],
  ['Open the Windows Settings page "display" from the Run dialog.', 'ms-settings:display'],
  ['Open the Windows Settings page "network-wifi" from the Run dialog.', 'ms-settings:network-wifi'],
  ['Open the Windows Settings page "windowsupdate" from the Run dialog.', 'ms-settings:windowsupdate'],
  ['Open the Windows Settings page "about" from the Run dialog.', 'ms-settings:about'],
  ['Open the Windows Settings page "bluetooth" from the Run dialog.', 'ms-settings:bluetooth'],
  ['Open the Windows Settings page "notifications" from the Run dialog.', 'ms-settings:notifications'],
  ['Open the Windows Settings page "appsfeatures" from the Run dialog.', 'ms-settings:appsfeatures'],
  ['Open the Windows Settings page "windowsdefender" from the Run dialog.', 'ms-settings:windowsdefender'],
  ['Open the Windows Settings page "sound" from the Run dialog.', 'ms-settings:sound'],
  ['Open the Windows Settings page "powersleep" from the Run dialog.', 'ms-settings:powersleep'],
  // ---- PowerShell / files / misc ----
  ['Move C:\\Logs\\app1.log to D:\\Archive\\moved1.log using PowerShell.', 'Move-Item -Path "C:\\Logs\\app1.log" -Destination "D:\\Archive\\moved1.log"'],
  ['Empty (clear) the contents of the file C:\\Temp\\notes.txt.bak without deleting it using PowerShell.', 'Clear-Content -Path "C:\\Temp\\notes.txt.bak" -Force'],
  ['Extract the zip file C:\\Logs\\logs.zip into C:\\Logs using PowerShell.', 'Expand-Archive -Path "C:\\Logs\\logs.zip" -DestinationPath "C:\\Logs" -Force'],
  ['Write the text "hello world" to a new file C:\\Temp\\test1.txt using PowerShell.', 'Set-Content -Path "C:\\Temp\\test1.txt" -Value "hello world"'],
  ['Get the MD5 hash of C:\\Temp\\notes.txt using PowerShell.', 'Get-FileHash -Path "C:\\Temp\\notes.txt" -Algorithm MD5'],
  ['Get the SHA1 hash of C:\\Logs\\app1.log using PowerShell.', 'Get-FileHash -Path "C:\\Logs\\app1.log" -Algorithm SHA1'],
  ['Get the SHA384 hash of C:\\Logs\\app1.log using PowerShell.', 'Get-FileHash -Path "C:\\Logs\\app1.log" -Algorithm SHA384'],
  ['Show help for the Get-ChildItem cmdlet in PowerShell.', 'Get-Help Get-ChildItem'],
  ['Show concise help for Get-Service using Get-Help -Examples.', 'Get-Help Get-Service -Examples'],
  ['Append text to C:\\Temp\\log.txt using Out-File -Append in PowerShell.', 'Add-Content -Path "C:\\Temp\\log.txt" -Value "text"'],
  ['Create a hashtable with Name and Value keys in PowerShell.', '$ht = @{ Name = "John"; Value = "Doe" }'],
  ['Create an array of the numbers 1 to 5 in PowerShell.', '$numbers = 1..5'],
  ['Split a string by comma in PowerShell.', '$items = "a,b,c" -split ","'],
  ['Set a variable to the value 42 in PowerShell.', '$var = 42'],
  ['Check if a variable is null in PowerShell.', '$null -eq $var'],
  ['Show all variables in the current session using Get-Variable.', 'Get-Variable'],
  ['Show system uptime in days in PowerShell.', '$os = Get-CimInstance Win32_OperatingSystem; [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalDays, 2)'],
  ['Show the last Windows boot time in PowerShell.', '(Get-CimInstance Win32_OperatingSystem).LastBootUpTime'],
  ['Show how long Windows has been running using CIM.', '$os = Get-CimInstance Win32_OperatingSystem; (Get-Date) - $os.LastBootUpTime'],
];

// Gap-only Linux/macOS examples (do NOT duplicate basic commands the model already knows)
const CURATED_LINUX_MAC_GAPS = [
  // Linux less-common / flags
  ['Show the total disk usage of the current directory in human-readable form on Linux.', 'du -sh .'],
  ['Show all listening TCP/UDP ports with process names on Linux.', 'sudo ss -tulpn'],
  ['Find which process is using port 8080 on Linux.', 'sudo lsof -i :8080'],
  ['List listening TCP sockets with numeric ports and no DNS resolution on Linux.', 'sudo lsof -nP -iTCP -sTCP:LISTEN'],
  ['Show the last 100 journal lines for the nginx service on Linux without a pager.', 'journalctl -u nginx -n 100 --no-pager'],
  ['Follow the systemd journal live on Linux.', 'journalctl -f'],
  ['Show the systemd journal from the previous boot on Linux.', 'journalctl -b -1'],
  ['Show recent errors from the systemd journal on Linux.', 'journalctl -xe'],
  ['List failed systemd services on Linux.', 'systemctl --failed'],
  ['List all systemd timers on Linux.', 'systemctl list-timers --all'],
  ['Set the default systemd boot target to text mode on Linux.', 'sudo systemctl set-default multi-user.target'],
  ['Flush the systemd-resolved DNS cache on Linux.', 'sudo resolvectl flush-caches'],
  ['Show DNS resolver status on Linux.', 'resolvectl status'],
  ['Show the UFW firewall status verbosely on Linux.', 'sudo ufw status verbose'],
  ['Allow TCP port 80 through UFW on Linux.', 'sudo ufw allow 80/tcp'],
  ['Enable the UFW firewall on Linux.', 'sudo ufw enable'],
  ['Show firewall rules summary with firewalld on Linux.', 'sudo firewall-cmd --list-all'],
  ['List all nftables rules on Linux.', 'sudo nft list ruleset'],
  ['Show brief IPv4/IPv6 addresses of all interfaces on Linux.', 'ip -br a'],
  ['Show which interface/route Linux uses to reach 8.8.8.8.', 'ip route get 8.8.8.8'],
  ['Show active NetworkManager connections on Linux.', 'nmcli con show --active'],
  ['List available Wi-Fi networks with nmcli on Linux.', 'nmcli dev wifi list'],
  ['List block devices with filesystems and UUIDs on Linux.', 'lsblk -f'],
  ['Show UUIDs of block devices on Linux.', 'blkid'],
  ['Show the mount tree on Linux.', 'findmnt'],
  ['Show SMART health details for /dev/sda on Linux.', 'sudo smartctl -a /dev/sda'],
  ['Check the filesystem on /dev/sda1 on Linux.', 'sudo fsck -f /dev/sda1'],
  ['Find which Debian package owns /path/to/file on Linux.', 'dpkg -S /path/to/file'],
  ['Find which RPM package owns /path on RHEL/Fedora.', 'rpm -qf /path'],
  ['Remove unused package dependencies on Ubuntu/Debian.', 'sudo apt autoremove'],
  ['Run a full upgrade on Ubuntu/Debian.', 'sudo apt full-upgrade'],
  ['Show top processes sorted by CPU with custom columns on Linux.', 'ps -eo pid,ppid,%cpu,%mem,cmd --sort=-%cpu | head'],
  ['Show kernel ring buffer messages with timestamps on Linux.', 'sudo dmesg -T'],
  ['Show pretty uptime on Linux.', 'uptime -p'],
  ['Set the Linux system time zone to UTC.', 'sudo timedatectl set-timezone UTC'],
  ['Show hostname and OS summary on Linux.', 'hostnamectl'],
  ['List current user cron jobs on Linux.', 'crontab -l'],
  ['Edit current user cron jobs on Linux.', 'crontab -e'],
  ['Find all .log files under /var/log and gzip them on Linux.', 'find /var/log -name "*.log" -exec gzip {} \\;'],
  ['Replace old with new in place in file.txt (GNU sed) on Linux.', 'sed -i "s/old/new/g" file.txt'],
  ['Show yesterday date in YYYY-MM-DD format on Linux (GNU date).', "date -d 'yesterday' +%F"],
  ['Show the byte size of file.txt with GNU stat on Linux.', "stat -c '%s' file.txt"],
  ['Print the canonical path of path on Linux.', 'readlink -f path'],
  // macOS less-common / flags
  ['List all hardware network ports/services on macOS.', 'networksetup -listallhardwareports'],
  ['List all network services on macOS.', 'networksetup -listallnetworkservices'],
  ['Show the DNS servers configured for Wi-Fi on macOS.', 'networksetup -getdnsservers Wi-Fi'],
  ['Set DNS servers 8.8.8.8 and 8.8.4.4 for Wi-Fi on macOS.', 'sudo networksetup -setdnsservers Wi-Fi 8.8.8.8 8.8.4.4'],
  ['Show the current Wi-Fi network for en0 on macOS.', 'networksetup -getairportnetwork en0'],
  ['Show network configuration info for Wi-Fi on macOS.', 'networksetup -getinfo Wi-Fi'],
  ['Show the macOS DNS resolver configuration.', 'scutil --dns'],
  ['Show the macOS computer name with scutil.', 'scutil --get ComputerName'],
  ['Flush the DNS cache on macOS from Terminal.', 'sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder'],
  ['Show the macOS application firewall global state.', '/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate'],
  ['Enable the macOS application firewall.', 'sudo /usr/libexec/ApplicationFirewall/socketfilterfw --setglobalstate on'],
  ['List launchd services/agents on macOS.', 'launchctl list'],
  ['Show launchd services in the system domain on macOS.', 'sudo launchctl print system'],
  ['Load a launch daemon plist on macOS.', 'sudo launchctl load /Library/LaunchDaemons/x.plist'],
  ['Unload a launch daemon plist on macOS.', 'sudo launchctl unload /Library/LaunchDaemons/x.plist'],
  ['List disks and partitions on macOS.', 'diskutil list'],
  ['Show information about disk0 on macOS.', 'diskutil info disk0'],
  ['List APFS containers and volumes on macOS.', 'diskutil apfs list'],
  ['Verify the root volume on macOS.', 'diskutil verifyVolume /'],
  ['Repair the root volume on macOS.', 'sudo diskutil repairVolume /'],
  ['Mount partition disk2s1 on macOS.', 'diskutil mount disk2s1'],
  ['Unmount partition disk2s1 on macOS.', 'diskutil unmount disk2s1'],
  ['Erase disk2 as APFS named MyDisk on macOS.', 'diskutil eraseDisk APFS MyDisk disk2'],
  ['Create a 10 GB APFS disk image my.dmg on macOS.', 'hdiutil create -size 10g -fs APFS my.dmg'],
  ['Attach the disk image my.dmg on macOS.', 'hdiutil attach my.dmg'],
  ['Detach the volume /Volumes/MyDisk on macOS.', 'hdiutil detach /Volumes/MyDisk'],
  ['Show macOS power settings.', 'pmset -g'],
  ['Show macOS battery status.', 'pmset -g batt'],
  ['Put the Mac display to sleep from Terminal.', 'pmset displaysleepnow'],
  ['Put the Mac to sleep from Terminal.', 'pmset sleepnow'],
  ['Keep a Mac awake while a command runs.', 'caffeinate -d'],
  ['Show the macOS sleep/wake log.', "pmset -g log | grep -E 'Sleep|Wake'"],
  ['Read the Dock preferences on macOS.', 'defaults read com.apple.dock'],
  ['Turn on Dock auto-hide on macOS.', 'defaults write com.apple.dock autohide -bool true; killall Dock'],
  ['Show macOS unified log entries from the last 5 minutes.', 'log show --last 5m'],
  ['Show macOS unified kernel log entries from the last hour.', 'log show --last 1h --predicate \'process == "kernel"\''],
  ['Stream the macOS unified log live.', 'log stream'],
  ['Search for report.pdf using Spotlight from Terminal on macOS.', 'mdfind "name == \'report.pdf\'"'],
  ['Show Spotlight metadata for file.pdf on macOS.', 'mdls file.pdf'],
  ['Copy file.txt contents to the macOS clipboard.', 'pbcopy < file.txt'],
  ['Paste the macOS clipboard contents to Terminal.', 'pbpaste'],
  ['List extended attributes of file on macOS.', 'xattr -l file'],
  ['Remove the quarantine extended attribute from file on macOS.', 'xattr -d com.apple.quarantine file'],
  ['Show macOS display/graphics information from Terminal.', 'system_profiler SPDisplaysDataType'],
  ['Show macOS storage information from Terminal.', 'system_profiler SPStorageDataType'],
  ['Show macOS power/battery profiler information.', 'system_profiler SPPowerDataType'],
  ['List available macOS software updates.', 'softwareupdate -l'],
  ['Install all available macOS software updates.', 'sudo softwareupdate -i -a'],
  ['Show the active Xcode developer directory on macOS.', 'xcode-select -p'],
  ['Show the installed Xcode version on macOS.', 'xcodebuild -version'],
  ['Show the macOS Gatekeeper status.', 'spctl --status'],
  ['Show the macOS System Integrity Protection status.', 'csrutil status'],
  ['Install the Firefox cask with Homebrew on macOS.', 'brew install --cask firefox'],
  ['List Homebrew services on macOS.', 'brew services list'],
  ['List Homebrew casks on macOS.', 'brew list --cask'],
  ['List macOS user accounts with dscl.', 'dscl . -list /Users'],
  ['Add alice to the admin group on macOS with dseditgroup.', 'sudo dseditgroup -o edit -a alice -t user admin'],
  ['Create a macOS user alice with sysadminctl.', "sudo sysadminctl -addUser alice -password 'pass'"],
  ['Show the macOS time zone.', 'sudo systemsetup -gettimezone'],
  ['Set the macOS time zone to UTC.', 'sudo systemsetup -settimezone UTC'],
  ['Show the macOS boot time.', 'sysctl kern.boottime'],
  ['Hide file in Finder using chflags on macOS.', 'chflags hidden file'],
  ['Unhide file in Finder using chflags on macOS.', 'chflags nohidden file'],
  ['Replace a with b in place in file.txt on macOS (BSD sed).', 'sed -i \'\' "s/a/b/g" file.txt'],
  ['Show yesterday date in YYYY-MM-DD format on macOS (BSD date).', 'date -v-1d +%F'],
  ['Show the byte size of file.txt with BSD stat on macOS.', "stat -f '%z' file.txt"],
  ['Print the canonical path of path on macOS.', 'realpath path'],
];

const seenQ = new Map();
function addExample(q, a, src, cat) {
  const cq = String(q || '').trim().toLowerCase();
  const ca = clean(a);
  if (!cq || !ca) return false;
  if (ca.length < 2 || ca.length > 300) return false;
  if (/^(error|i cannot|i can't|sorry|as an ai)/i.test(ca)) return false;
  const rec = { messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: q.trim() }, { role: 'assistant', content: ca }], _src: src, _cat: cat || 'curated' };
  if (seenQ.has(cq)) {
    // curated overrides non-curated
    if (src === 'curated' && seenQ.get(cq)._src !== 'curated') { const i = all.findIndex((x) => x.messages[1].content.trim().toLowerCase() === cq); if (i >= 0) all[i] = rec; seenQ.set(cq, rec); }
    return false;
  }
  seenQ.set(cq, rec);
  all.push(rec);
  return true;
}

const all = [];
for (const x of raw) addExample(x.q, x.a, x.src, x.cat);
const beforeCurated = all.length;
const CURATED_ALL = [...CURATED, ...CURATED_LINUX_MAC_GAPS];
for (const [q, a] of CURATED_ALL) addExample(q, a, 'curated', 'curated');
const afterCurated = all.length;

// deterministic shuffle
let seed = 42;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
const valCount = Math.max(20, Math.round(all.length * 0.05));
const val = all.slice(0, valCount), train = all.slice(valCount);
const strip = (r) => ({ messages: r.messages });
const writeJsonl = (f, arr) => fs.writeFileSync(f, arr.map((r) => JSON.stringify(strip(r))).join('\n') + '\n', 'utf8');
writeJsonl(path.join(OUT, 'train.jsonl'), train);
writeJsonl(path.join(OUT, 'val.jsonl'), val);
writeJsonl(path.join(OUT, 'all.jsonl'), all);

const cats = {};
for (const r of all) cats[r._cat] = (cats[r._cat] || 0) + 1;
const stats = {
  total: all.length, train: train.length, val: val.length,
  from_1400_pass: includedPass, from_1400_manual_audit: manualAdded, from_100_pass: p100,
  curated_added: afterCurated - beforeCurated,
  duplicate_questions_removed: raw.length + CURATED_ALL.length - all.length - 0,
  categories: cats,
  sha256_train: crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT, 'train.jsonl'))).digest('hex'),
};
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 2), 'utf8');
console.log(JSON.stringify(stats, null, 2));
