# Windows Troubleshooting Playbooks (46 Issues)

Symptom -> read-only diagnostics -> likely causes -> fixes. **WRITE** marks commands that change the system (may need Administrator/UAC); use the smallest, most reversible fix first. Always verify after fixing. Tools like `get_system_info`, `get_event_logs`, `get_problem_devices`, `get_recent_changes`, and `run_command` execute these checks on this PC.

Conventions: `'Wi-Fi'` in commands is an example adapter name (check `Get-NetAdapter`; this PC may use `WiFi`). `-InterfaceAlias` / `-Name` must match the real name. Commands marked READ-ONLY are safe diagnostics; others are WRITE.

---

## 1. No internet (browser/apps cannot connect)

**Symptom:** "No internet", "ERR_INTERNET_DISCONNECTED", pages time out, or only some apps fail.
**Read-only diagnostics:**
```powershell
Get-NetAdapter | Select-Object Name, Status, LinkSpeed, ifIndex
Get-NetIPConfiguration -Detailed
ipconfig /all
Get-NetRoute -DestinationPrefix '0.0.0.0/0'
Test-NetConnection 8.8.8.8
Test-NetConnection example.com -Port 443
Resolve-DnsName example.com
Get-NetConnectionProfile
```
Also run `get_proxy_settings`, `get_network_info`, `get_event_logs 10`; check `Get-NetFirewallProfile` and VPN clients.
**Likely causes:** adapter disabled/no link, missing IP or gateway, DNS failure, captive portal, proxy/VPN, firewall/antivirus, bad driver, router/ISP outage.
**Fix steps (WRITE unless noted):**
1. Turn off Airplane mode / reconnect Wi-Fi or cable. Check whether the adapter has a valid IP and default gateway.
2. If IP is `169.254.x.x` or gateway is missing: `ipconfig /release` then `ipconfig /renew` (or `Restart-NetAdapter -Name 'Wi-Fi'`), reconnect.
3. Ping the default gateway (e.g. `ping 192.168.0.1`). If gateway fails: router/Wi-Fi issue (issue 2) or static IP misconfiguration.
4. If `ping 8.8.8.8` works but names fail: DNS fix (issue 3). If both fail, check proxy/VPN and try another device/network/captive portal login.
5. `get_proxy_settings`: if `ProxyEnable` is 1 with a stale proxy, turn it off in Settings > Network & Internet > Proxy (WRITE). Disable VPN split-tunnel test.
6. Reset stack (Administrator; reboot required): `netsh winsock reset` and `netsh int ip reset` (WRITE).
7. Still failing: update/reinstall the network adapter driver (issue 39), or check router/ISP with another device (blocked/manual step).

## 2. Slow Wi-Fi or weak signal

**Symptom:** low speeds, high ping, drops, video buffering, only slow near the router.
**Read-only diagnostics:**
```powershell
netsh wlan show interfaces
netsh wlan show drivers
netsh wlan show networks mode=bssid
Get-NetAdapter -Name 'Wi-Fi' | Select-Object Name, Status, LinkSpeed
Get-NetAdapterStatistics -Name 'Wi-Fi'
Test-Connection 8.8.8.8 -Count 5
```
Check event logs for WLAN AutoConfig / NDIS errors, and `Get-Service Wlansvc`.
**Likely causes:** weak signal, 2.4 GHz congestion, 20/40/80 MHz channel width, old/outdated Wi-Fi driver, power-saving mode, router placement/band steering, ISP throttling, interference (microwave/Bluetooth/USB 3.0).
**Fix steps (WRITE unless noted):**
1. Move closer or switch to the 5 GHz/6 GHz SSID; compare `Signal` and `Receive rate` in `netsh wlan show interfaces`.
2. Forget and reconnect the profile: `netsh wlan delete profile name="ProfileName"` (WRITE) then reconnect in Settings (WRITE).
3. Update the Wi-Fi driver from the laptop/PC vendor or `pnputil /add-driver C:\Drivers\netwlan.inf /install` as Administrator (WRITE).
4. In Device Manager > Wi-Fi adapter > Properties > Advanced, set Roaming Aggressiveness lower and Preferred Band to 5 GHz if available; on Power Management, uncheck "Allow the computer to turn off this device" (WRITE GUI).
5. Disable metered/background downloads, pause OneDrive sync, test a wired connection; if Ethernet is fast, the issue is Wi-Fi.
6. Router side (manual): change channel, enable WPA2/WPA3-AES (not TKIP), update firmware, separate 2.4/5 GHz SSIDs, keep line of sight.

## 3. DNS failure (names do not resolve)

**Symptom:** `DNS_PROBE_FINISHED_NXDOMAIN`, "server DNS address could not be found", websites fail by name but `ping 8.8.8.8` works.
**Read-only diagnostics:**
```powershell
Resolve-DnsName example.com
Resolve-DnsName example.com -Server 1.1.1.1
Get-DnsClientServerAddress -AddressFamily IPv4
Get-DnsClientCache | Select-Object -First 15
ipconfig /all
nslookup example.com
nslookup example.com 8.8.8.8
```
Check `get_hosts_file`, `get_proxy_settings`, `Get-Service Dnscache`, and VPN status.
**Likely causes:** wrong DNS servers from DHCP/static config, router DNS failure, VPN/proxy DNS, bad hosts file entry, DNS Client service stopped, corrupt cache.
**Fix steps (WRITE unless noted):**
1. `Clear-DnsClientCache` and `ipconfig /flushdns`; retry.
2. Test with public DNS: `Resolve-DnsName example.com -Server 8.8.8.8` (read-only). If that works, change adapter DNS as Administrator: `Set-DnsClientServerAddress -InterfaceAlias 'Wi-Fi' -ServerAddresses ('1.1.1.1','8.8.8.8')` (WRITE). Revert with `-ResetServerAddresses`.
3. Disconnect VPN or proxy; check Settings > Network & Internet > Proxy; re-enable DHCP DNS if you set wrong static DNS.
4. Check hosts file (`get_hosts_file`): comment out/remove bad lines in `C:\Windows\System32\drivers\etc\hosts` with Notepad as Administrator (WRITE; back up first).
5. Ensure DNS Client is running: `Start-Service Dnscache`; `Set-Service Dnscache -StartupType Automatic` (WRITE).
6. `ipconfig /renew` (WRITE) or `Restart-NetAdapter -Name 'Wi-Fi'` (WRITE); reboot if needed.
7. Persistent: reset stack (`netsh winsock reset`, `netsh int ip reset`, WRITE, reboot) or router DNS (manual).

## 4. High CPU usage

**Symptom:** fans loud, slow PC, Task Manager shows 90-100% CPU.
**Read-only diagnostics:**
```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Id, ProcessName, CPU, @{N='MemMB';E={[math]::Round($_.WorkingSet64/1MB,1)}}
Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $_.Name -notin '_Total','Idle' } | Sort-Object PercentProcessorTime -Descending | Select-Object -First 10 Name, IDProcess, PercentProcessorTime
Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 1 -MaxSamples 5
Get-Counter '\System\Processor Queue Length' -SampleInterval 1 -MaxSamples 3
```
Check `get_event_logs 15`, `Get-MpComputerStatus`, Windows Update status, startup items, and whether `System` / `ntoskrnl` or interrupts are high.
**Likely causes:** runaway/leaking app, browser tabs, Windows Update/Defender scan/indexing, malware, driver interrupt storm, thermal throttling, startup bloat, pending reboot.
**Fix steps (WRITE unless noted):**
1. Save work and close/restart the top consumer; if hung, `Stop-Process -Id <PID> -Force` (WRITE). Note: if a critical app freezes, ask the user in chat first.
2. Check Windows Update: let it finish, or pause updates in Settings; reboot if pending.
3. Check Defender: `Get-MpThreatDetection`; run `Start-MpScan -ScanType QuickScan` (WRITE) if suspicious.
4. Disable unnecessary startup apps via Task Manager > Startup apps (WRITE GUI).
5. If `System`/kernel uses high CPU: check device drivers/events (WHEA, disk, network), update chipset/GPU/network drivers, check temperatures/cleaning (manual), and test in Safe Mode.
6. Use `Get-CimInstance Win32_ReliabilityRecords` and `Get-WinEvent -LogName System` around spikes.
7. Persistent unexplained load: check `powercfg /energy` (WRITE report) for throttling, run full malware scan, test with clean boot (issue 37).

## 5. High memory usage

**Symptom:** RAM near 90-100%, freezing, "Your computer is low on memory".
**Read-only diagnostics:**
```powershell
Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize, FreePhysicalMemory, TotalVirtualMemorySize, FreeVirtualMemory
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 15 Id, ProcessName, @{N='MemMB';E={[math]::Round($_.WorkingSet64/1MB,1)}}
Get-Process | Group-Object ProcessName | ForEach-Object { [pscustomobject]@{ Name=$_.Name; Count=$_.Count; MemMB=[math]::Round((($_.Group | Measure-Object WorkingSet64 -Sum).Sum)/1MB,1) } } | Sort-Object MemMB -Descending | Select-Object -First 12
Get-Counter '\Memory\Available MBytes', '\Memory\% Committed Bytes In Use' -SampleInterval 1 -MaxSamples 3
Get-CimInstance Win32_PageFileUsage | Select-Object Name, AllocatedBaseSize, CurrentUsage, PeakUsage
```
**Likely causes:** too many apps/browser tabs, app memory leak, driver/kernel pool leak, startup bloat, malware, small page file, insufficient RAM for workload.
**Fix steps (WRITE unless noted):**
1. Close unused apps/tabs; restart the biggest consumer; group results show browsers spawn many processes (sum `MemMB`).
2. Disable unnecessary startup apps and scheduled tasks (Task Manager > Startup apps; WRITE GUI).
3. Check kernel pool: `Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory | Select-Object PoolNonpagedBytes, PoolPagedBytes, AvailableMBytes`; if `PoolNonpagedBytes` grows steadily, update drivers/BIOS or use poolmon/Driver Verifier (advanced).
4. Reboot to clear leaked memory; monitor whether it climbs again and correlate with an app/driver.
5. Keep Windows updated; run Defender quick/full scan (WRITE) if unknown processes appear.
6. If committed memory stays high with free RAM low, set the page file to System managed (System Properties > Advanced > Performance Settings > Advanced > Virtual memory; WRITE GUI) and reboot.
7. Frequent random crashes + memory errors: run Windows Memory Diagnostic (`mdsched.exe`, manual reboot; WRITE boot test) or MemTest86; replace faulty RAM (hardware).

## 6. High disk activity (100% disk usage)

**Symptom:** system sluggish, disk light solid, Task Manager shows 100% active time.
**Read-only diagnostics:**
```powershell
Get-Counter '\PhysicalDisk(_Total)\% Disk Time', '\PhysicalDisk(_Total)\Current Disk Queue Length', '\PhysicalDisk(_Total)\Avg. Disk sec/Read' -SampleInterval 1 -MaxSamples 3
Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk | Sort-Object PercentDiskTime -Descending | Select-Object -First 5 Name, PercentDiskTime, CurrentDiskQueueLength, DiskReadBytesPersec, DiskWriteBytesPersec
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, HealthStatus, OperationalStatus
Get-PhysicalDisk | Get-StorageReliabilityCounter | Format-List Wear, Temperature, ReadErrorsTotal, ReadErrorsUncorrected, WriteErrorsTotal, WriteErrorsUncorrected, PowerOnHours
Get-WinEvent -FilterHashtable @{LogName='System'; Id=7,11,51,129,153} -MaxEvents 20
```
**Likely causes:** Windows Update/Defender scan/indexing, low free space, failing HDD/SSD, SysMain/SearchIndexer activity, backup/sync, malware, storage driver issue.
**Fix steps (WRITE unless noted):**
1. Note the heavy process (Task Manager > Disk or Resource Monitor `resmon`); let Windows Update/Defender finish or pause updates.
2. Check free space (issue 7); Windows needs 10-15% free and room for updates.
3. Check disk health/SMART. If `HealthStatus` is Warning/Unhealthy, or Event IDs 7/51/129/153 repeat, **back up data now** and plan disk replacement (hardware); avoid heavy repairs before backup.
4. Run `chkdsk C: /scan` as Administrator (read-only scan); if errors are reported, schedule `chkdsk C: /f` and reboot (WRITE).
5. Update storage/BIOS firmware from the PC vendor (manual; WRITE firmware). For SSD, run `Optimize-Volume -DriveLetter C -ReTrim -Verbose` (WRITE).
6. Temporarily disable Windows Search indexing or SysMain only as a diagnostic (Services; WRITE) and re-enable if not the cause; fix indexing scope instead.
7. Scan for malware (`Start-MpScan -ScanType FullScan`, WRITE) and review startup/backup tools.

## 7. Disk full or low disk space

**Symptom:** "Low disk space", updates fail, apps cannot save, C: bar red.
**Read-only diagnostics:**
```powershell
Get-Volume | Select-Object DriveLetter, FileSystemLabel, FileSystem, HealthStatus, Size, SizeRemaining
Get-ChildItem 'C:\Users\t4nv1r' -Recurse -File -ErrorAction SilentlyContinue | Sort-Object Length -Descending | Select-Object -First 20 FullName, @{N='MB';E={[math]::Round($_.Length/1MB,1)}}
Get-ChildItem 'C:\Windows\Temp','C:\Windows\Logs','C:\Windows\SoftwareDistribution\Download' -Recurse -File -ErrorAction SilentlyContinue | Sort-Object Length -Descending | Select-Object -First 15 FullName, @{N='MB';E={[math]::Round($_.Length/1MB,1)}}
Get-ChildItem 'C:\' -Force | Select-Object Name, Mode, Length
Get-WindowsPackage -Online -ErrorAction SilentlyContinue | Select-Object -First 5 PackageName
vssadmin list shadowstorage
```
**Likely causes:** Windows.old/upgrade leftovers, Windows Update cache, temp files, hiberfil.sys/pagefile.sys, WinSxS superseded components, old restore points, downloads/videos, app caches, log files, Recycle Bin.
**Fix steps (WRITE unless noted):**
1. Run Disk Cleanup as Administrator: `cleanmgr /sageset:1` (select categories) then `cleanmgr /sagerun:1`; or Settings > System > Storage > Temporary files.
2. Clean user temp: `Remove-Item "$env:TEMP\*" -Recurse -Force -ErrorAction SilentlyContinue` (skip files in use); admin temp similarly.
3. Remove old update cache after stopping services (issue 10) or delete `C:\Windows\SoftwareDistribution\Download\*` as Administrator (WRITE; services stopped).
4. Component store cleanup: `DISM /Online /Cleanup-Image /AnalyzeComponentStore` (read-only), then `DISM /Online /Cleanup-Image /StartComponentCleanup` (WRITE; skip `/ResetBase` if you need update rollback).
5. Hibernation file: `powercfg /hibernate off` as Administrator (WRITE; disables hibernation and Fast Startup; frees hiberfil.sys).
6. Windows.old: use Disk Cleanup > "Previous Windows installation(s)" (preferred); or after confirming files are backed up, remove `C:\Windows.old` as Administrator (WRITE; permissions may require takeown/icacls).
7. Empty Recycle Bin (`Clear-RecycleBin -Force`, WRITE) after confirming; move large personal files to D: and verify copies (`robocopy`).
8. Shrink/relocate page file via System Properties > Advanced > Performance > Advanced > Virtual memory (WRITE GUI/reboot), or reduce System Protection disk usage in `SystemPropertiesProtection.exe` (WRITE GUI; `vssadmin resize shadowstorage /for=C: /on=C: /maxsize=5%`).
9. If WinSxS still huge, check `DISM /Online /Cleanup-Image /AnalyzeComponentStore` and consider `StartComponentCleanup /ResetBase` only if rollback is not needed.

## 8. Slow boot or slow sign-in

**Symptom:** takes minutes from power-on to usable desktop, spinning dots, slow login.
**Read-only diagnostics:**
```powershell
Get-CimInstance Win32_OperatingSystem | Select-Object LastBootUpTime
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Diagnostics-Performance/Operational'; Id=100,101,102,103,109,200,201,300} -MaxEvents 20 -ErrorAction SilentlyContinue | Select-Object TimeCreated, Id, @{N='Msg';E={($_.Message -replace '\s+',' ').Substring(0,[Math]::Min(180,($_.Message -replace '\s+',' ').Length))}}
Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location
Get-CimInstance Win32_Service | Where-Object { $_.StartMode -eq 'Auto' -and $_.State -ne 'Running' } | Select-Object Name, State, StartMode
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, HealthStatus
Get-Volume -DriveLetter C | Select-Object SizeRemaining, Size
```
**Likely causes:** many startup apps/services, slow HDD, low disk space, pending updates, failing disk, driver delays, third-party antivirus, malware, Fast Startup glitch.
**Fix steps (WRITE unless noted):**
1. Disable unnecessary startup apps (Task Manager > Startup apps, WRITE GUI) or remove Run entries (back up registry key first).
2. Disable non-essential scheduled tasks with `AtLogOn` triggers (Task Scheduler; WRITE) and review auto services installed by third-party apps.
3. Free disk space (issue 7) and check drive health/SMART (issue 6); upgrade HDD to SSD (hardware/manual).
4. Install pending updates and drivers; update BIOS/firmware per vendor instructions (manual).
5. If Fast Startup causes hangs, disable it: Control Panel > Power Options > Choose what the power buttons do (WRITE GUI), or `powercfg /h off` (WRITE, also disables hibernation).
6. Run `sfc /scannow` and `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE, Administrator; issue 27).
7. Use `msconfig` Clean boot (WRITE GUI) or Safe Mode to isolate third-party services; re-enable in halves.
8. Check boot performance events 100-109 for the slow app/driver/service; 200/300 for shutdown issues.

## 9. Windows Update failing (error codes)

**Symptom:** update fails with 0x800..., 0x8024..., "We couldn't connect to the update service".
**Read-only diagnostics:**
```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10 HotFixID, InstalledOn
Get-Service wuauserv, bits, cryptsvc, trustedinstaller, msiserver, usosvc | Select-Object Name, Status, StartType
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-WindowsUpdateClient/Operational'; Level=2} -MaxEvents 15
Get-Volume -DriveLetter C | Select-Object Size, SizeRemaining
DISM /Online /Cleanup-Image /ScanHealth
Get-Date; w32tm /query /status
```
Also run `get_proxy_settings`, `get_network_info`, `Get-MpPreference` (third-party AV can interfere).
**Likely causes:** pending reboot, low disk space, corrupt update cache (`SoftwareDistribution`/`catroot2`), corrupt system files, wrong date/time, proxy/TLS issue, disabled service, policy, third-party antivirus.
**Fix steps (WRITE unless noted):**
1. Reboot, set date/time to automatic, free at least 15-20 GB on C:.
2. Check services are not disabled: `Set-Service wuauserv -StartupType Manual` (default Manual/Trigger Start), `bits` Manual, `cryptsvc` Automatic, `msiserver` Manual; `Start-Service` them as needed.
3. Run `DISM /Online /Cleanup-Image /RestoreHealth` then `sfc /scannow` as Administrator (WRITE; can take 10-30 min).
4. Reset update components (issue 10; WRITE).
5. If behind a proxy: `netsh winhttp reset proxy` as Administrator (WRITE) or configure WinHTTP proxy correctly; check VPN.
6. Run `gpupdate /force`; check `Get-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate'` / `...\WindowsUpdate\AU` for bad policies (Administrator; do not delete blindly).
7. Collect detailed log: `Get-WindowsUpdateLog -LogPath C:\Temp\WindowsUpdate.log` (WRITE; Administrator), search for the failing KB and error code.
8. Manual fallback: download the specific KB from Microsoft Update Catalog in a browser and install (`.msu`; `wusa C:\path\update.msu` as Administrator, WRITE).

## 10. Windows Update stuck or corrupt update cache

**Symptom:** updates stuck at 0%/99%, "Pending download", repeated failures, `SoftwareDistribution` corrupt.
**Read-only diagnostics:**
```powershell
Get-Service wuauserv, bits, cryptsvc, msiserver, usosvc | Select-Object Name, Status, StartType
Get-Process wuauclt, TiWorker, TrustedInstaller -ErrorAction SilentlyContinue | Select-Object Id, ProcessName, CPU, StartTime
Get-ChildItem 'C:\Windows\SoftwareDistribution' -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-WindowsUpdateClient/Operational'} -MaxEvents 20
```
**Likely causes:** stuck TiWorker/TrustedInstaller, corrupt SoftwareDistribution/catroot2, pending reboot, low disk, locked BITS jobs, antivirus interference.
**Fix steps (WRITE; Administrator; the standard reset):**
1. Reboot first if TiWorker/TrustedInstaller is busy (do not kill servicing processes).
2. Stop services: `Stop-Service wuauserv, bits, cryptsvc, msiserver -Force -ErrorAction SilentlyContinue` (usosvc may be protected; ignore errors).
3. Rename cache folders: `Rename-Item "$env:SystemRoot\SoftwareDistribution" "SoftwareDistribution.old" -ErrorAction SilentlyContinue` and `Rename-Item "$env:SystemRoot\System32\catroot2" "catroot2.old" -ErrorAction SilentlyContinue`.
4. Start services: `Start-Service cryptsvc, bits, wuauserv`; `Start-Service msiserver -ErrorAction SilentlyContinue`.
5. Repair system files: `DISM /Online /Cleanup-Image /RestoreHealth` then `sfc /scannow` (WRITE).
6. `net stop wuauserv` etc. from cmd is equivalent; reboot and check Settings > Windows Update > Check for updates.
7. Confirm: `Get-Service wuauserv, bits, cryptsvc` running; retry update; if still stuck, `Get-WindowsUpdateLog` and inspect the KB error.

## 11. Roll back a bad Windows update

**Symptom:** problems started right after an update (blue screens, no internet, audio broken, apps crash).
**Read-only diagnostics:**
```powershell
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 10 HotFixID, Description, InstalledOn
Get-WindowsPackage -Online -ErrorAction SilentlyContinue | Sort-Object InstallTime -Descending | Select-Object -First 12 PackageName, PackageState, ReleaseType, InstallTime
Get-ComputerRestorePoint
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-WindowsUpdateClient/Operational'} -MaxEvents 20
```
**Likely causes:** recent cumulative/security update, driver update, .NET update, or feature update regression.
**Fix steps (WRITE; Administrator; create a restore point first if possible):**
1. **Settings > Windows Update > Update history > Uninstall updates** (or Control Panel > Programs > View installed updates). Select the most recent update and Uninstall. Reboot.
2. Or by KB: `wusa /uninstall /kb:5034441` (replace KB number; `/quiet /norestart` optional).
3. Or by package name (from `Get-WindowsPackage -Online`): `Remove-WindowsPackage -Online -PackageName 'Package_for_RollupFix~...'` (works only if Windows allows removing it online).
4. If the update is not removable online, boot Windows RE > Command Prompt and run `DISM /Image:C:\ /Remove-Package /PackageName:Package_for_...` (check drive letter with `diskpart` > `list volume`).
5. Feature update (e.g. 22H2 -> 23H2): Settings > System > Recovery > Go back (within 10 days), if available.
6. Driver update regression: Device Manager > device > Properties > Driver > Roll Back Driver (WRITE GUI); or `pnputil /enum-drivers` and `pnputil /delete-driver oemNN.inf /uninstall /force` (WRITE) then reinstall the older vendor driver.
7. If no uninstall works: System Restore to a point before the update (`rstrui.exe` or `Restore-Computer -RestorePoint N`, WRITE/reboot; issue 28).
8. Prevention (optional): pause updates temporarily in Settings; do not disable Windows Update service permanently.

## 12. Application crashes or closes unexpectedly

**Symptom:** app freezes/closes, "has stopped working", crash on startup or during a task.
**Read-only diagnostics:**
```powershell
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Application Error'; Id=1000} -MaxEvents 5 | Select-Object TimeCreated, @{N='Msg';E={($_.Message -replace '\s+',' ').Substring(0,[Math]::Min(300,($_.Message -replace '\s+',' ').Length))}}
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Windows Error Reporting'; Id=1001} -MaxEvents 5
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='.NET Runtime'; Id=1026} -MaxEvents 5
Get-CimInstance Win32_ReliabilityRecords -ErrorAction SilentlyContinue | Sort-Object TimeGenerated -Descending | Select-Object -First 10 TimeGenerated, SourceName, ProductName, Message
```
Note the faulting application name, faulting module (e.g. `KERNELBASE.dll`, GPU driver DLL, app DLL), exception code, and app version.
**Likely causes:** app bug/corrupt install, bad add-on/plugin, outdated app or runtime (.NET/VC++), GPU driver, corrupt user config/cache, Windows file corruption, malware.
**Fix steps (WRITE unless noted):**
1. Restart the app/PC; update the app (`winget upgrade --id <Id> -e` or in-app updater).
2. Repair/reset the app: Settings > Apps > app > Advanced options > Repair, then Reset (WRITE). For Store apps, re-register: `Get-AppxPackage -Name '<PackageName>' | ForEach-Object { Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\AppXManifest.xml" }` (WRITE).
3. Reinstall the app: `winget uninstall --id <Id> -e` then `winget install --id <Id> -e` (WRITE; critical confirmation for uninstall).
4. Clear app cache/config under `%LOCALAPPDATA%` / `%APPDATA%` (back up first; WRITE), disable add-ins/plugins/hardware acceleration.
5. Install latest .NET Desktop Runtime and Visual C++ Redistributable from Microsoft; update GPU and chipset drivers.
6. Run `sfc /verifyonly` then `sfc /scannow` + `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE; issue 27).
7. Check problem device/driver events (`get_problem_devices`, `get_event_logs 20`); run Defender scan (issue 40).
8. If faulting module is a third-party shell extension or security product, update or temporarily uninstall it (WRITE).

## 13. Blue screen (BSOD) / stop code triage

**Symptom:** blue/purple screen with stop code, PC restarts, sometimes repeated.
**Read-only diagnostics:**
```powershell
Get-WinEvent -FilterHashtable @{LogName='System'; Id=1001,41,6008} -MaxEvents 20 | Select-Object TimeCreated, Id, ProviderName, @{N='Msg';E={($_.Message -replace '\s+',' ').Substring(0,[Math]::Min(260,($_.Message -replace '\s+',' ').Length))}}
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='WHEA-Logger'} -MaxEvents 20
Get-CimInstance Win32_OperatingSystem | Select-Object LastBootUpTime
Get-ChildItem 'C:\Windows\Minidump' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object Name, Length, LastWriteTime
Get-Item 'C:\Windows\MEMORY.DMP' -ErrorAction SilentlyContinue | Select-Object FullName, Length, LastWriteTime
Get-CimInstance Win32_ReliabilityRecords -ErrorAction SilentlyContinue | Where-Object { $_.SourceName -match 'BugCheck|Windows' } | Sort-Object TimeGenerated -Descending | Select-Object -First 10 TimeGenerated, SourceName, EventIdentifier, Message
```
Also run `get_recent_changes`, `get_problem_devices`, `get_smart_status`, `Get-MpComputerStatus`.
**Likely causes:** faulty/outdated driver (GPU, network, storage), bad RAM, disk/file corruption, recent update/software, overheating/overclocking, malware, failing hardware/PSU.
**Common stop codes:**
```text
IRQL_NOT_LESS_OR_EQUAL / DRIVER_IRQL_NOT_LESS_OR_EQUAL -> driver or RAM
PAGE_FAULT_IN_NONPAGED_AREA -> driver, RAM, or disk corruption
MEMORY_MANAGEMENT -> RAM or storage
DPC_WATCHDOG_VIOLATION / UNEXPECTED_STORE_EXCEPTION -> storage driver/firmware or SSD
CRITICAL_PROCESS_DIED / KERNEL_SECURITY_CHECK_FAILURE -> system files, disk, or malware
VIDEO_TDR_FAILURE -> GPU driver
WHEA_UNCORRECTABLE_ERROR -> hardware (CPU/RAM/PCIe/power)
SYSTEM_THREAD_EXCEPTION_NOT_HANDLED / SYSTEM_SERVICE_EXCEPTION -> driver or system file
BAD_SYSTEM_CONFIG_INFO -> BCD/registry corruption
```
**Fix steps (WRITE unless noted):**
1. Record the stop code and faulting module (if shown). Restart; if it boots, update/roll back GPU, network, storage, and chipset drivers.
2. Install recent Windows updates and run `sfc /scannow` + `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE; Administrator; issue 27).
3. Check disk: `chkdsk C: /scan`; if errors, `chkdsk C: /f /r` (WRITE, reboot) and check SMART; back up data if disk is unhealthy.
4. Test memory: `mdsched.exe` (Windows Memory Diagnostic, reboots; WRITE test) or MemTest86 (manual boot). If errors, reseat/replace RAM.
5. Uninstall recent software/driver/update (issue 11); use System Restore (issue 28); scan for malware (issue 40).
6. Check temperatures/fans, remove overclocking/XMP, update BIOS/firmware from vendor (manual).
7. For `WHEA_UNCORRECTABLE_ERROR` or repeated different stop codes, treat as hardware: test one RAM stick, check PSU/SSD thermals, use vendor diagnostics.
8. If BSOD prevents boot: use WinRE > Startup Repair, System Restore, Uninstall Updates, or Safe Mode (issue 45).
9. Advanced: analyze `C:\Windows\Minidump\*.dmp` with WinDbg (`!analyze -v`); attach dump info when reporting.

## 14. Black screen (no display or black after login)

**Symptom:** monitor says no signal, or screen goes black after sign-in with/without cursor.
**Read-only diagnostics:**
- Check power, cable, input source, external monitor; listen for Windows sounds; toggle Caps Lock (keyboard light).
- If a second screen/remote tool works: `Get-PnpDevice -Class Display, Monitor | Select-Object Status, Class, FriendlyName, InstanceId`; `Get-CimInstance Win32_VideoController | Select-Object Name, Status, DriverVersion, DriverDate`; `Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Display'} -MaxEvents 10`; `Get-WinEvent -FilterHashtable @{LogName='System'; Id=4101} -MaxEvents 10`; check recent GPU driver/update via `get_recent_changes`.
**Likely causes:** GPU driver crash/hang, Windows update, display cable/port/monitor failure, wrong resolution/refresh on external display, explorer.exe not starting, hardware (GPU/RAM/motherboard), BitLocker/recovery screen hidden.
**Fix steps (WRITE unless noted):**
1. Wait 2-3 minutes; press `Win+Ctrl+Shift+B` (reset graphics driver), `Win+P` (project mode), or move mouse/click to wake. Check external monitor/cable and try another port/cable.
2. If Caps Lock works and system is running: press `Ctrl+Alt+Del`; if Task Manager appears, File > Run new task > `explorer.exe` or `ms-settings:display` (see issue 15).
3. Force restart (hold power); if it recovers, roll back/update GPU driver in Device Manager (WRITE; issue 21). On laptops, try an external monitor to see if only the built-in panel is dark.
4. If still black after login: enter Safe Mode (hold Shift while clicking Restart, or from WinRE; issue 45). In Safe Mode, Device Manager > Display adapters > Properties > Driver > Roll Back Driver (WRITE), or uninstall the device and reboot (WRITE).
5. Uninstall recent update (issue 11) or use System Restore from WinRE (issue 28).
6. If no POST/boot logo at all: disconnect peripherals, reseat RAM/GPU if comfortable (manual), test external monitor; likely hardware -> service center.
7. In WinRE, run `chkdsk C: /scan`, `sfc /scannow /offbootdir=C:\ /offwindir=C:\Windows` (WRITE; issue 45) if file corruption is suspected.

## 15. Explorer not starting / taskbar or Start menu missing

**Symptom:** boots to black/blank desktop or taskbar and icons do not appear; `explorer.exe` not running.
**Read-only diagnostics:**
```powershell
Get-Process explorer -ErrorAction SilentlyContinue | Select-Object Id, ProcessName, Responding, StartTime
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon' | Select-Object Shell, Userinit
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Application Error'; Id=1000} -MaxEvents 5
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Application Hang'; Id=1002} -MaxEvents 5
Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer' -ErrorAction SilentlyContinue
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Explorer' -ErrorAction SilentlyContinue
```
**Likely causes:** explorer crash (bad shell extension/update), corrupted `Shell` registry value, policy hiding Explorer (`NoExplorer=1`), malware, profile corruption.
**Fix steps (WRITE unless noted):**
1. Press `Ctrl+Shift+Esc` (or `Ctrl+Alt+Del` > Task Manager) > File > Run new task > `explorer.exe` > OK.
2. If that fails, run `cmd.exe` from Task Manager and start `explorer.exe`; check error output.
3. Verify `Shell` should be `explorer.exe`: `Set-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon' -Name Shell -Value 'explorer.exe'` (WRITE, Administrator; back up the key first with `reg export`).
4. Check and remove policy `NoExplorer` (back up first): `Remove-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer' -Name NoExplorer -ErrorAction SilentlyContinue` (WRITE; also check HKLM path). `gpupdate /force` (WRITE).
5. Boot Safe Mode or clean boot to isolate third-party shell extensions/antivirus; uninstall/update recently installed shell utilities (WRITE).
6. Run `sfc /scannow` and `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE; issue 27); scan for malware (issue 40).
7. If only the current profile is broken, create a new local admin user and copy data (issue 35); if Explorer works there, repair/replace the old profile.
8. If caused by a recent update, uninstall it (issue 11) or use System Restore (issue 28).

## 16. Windows Search broken (Start menu search empty or no results)

**Symptom:** Start menu search does not open, shows blank, or cannot find apps/files/emails.
**Read-only diagnostics:**
```powershell
Get-Service WSearch | Select-Object Name, Status, StartType
Get-Process SearchIndexer, SearchHost, SearchApp, SearchProtocolHost -ErrorAction SilentlyContinue | Select-Object Id, ProcessName, CPU, WorkingSet64
Get-CimInstance Win32_Service -Filter "Name='WSearch'" | Select-Object Name, State, StartMode, StartName, PathName
Get-WinEvent -FilterHashtable @{LogName='Application'; StartTime=(Get-Date).AddDays(-3)} -ErrorAction SilentlyContinue | Where-Object { $_.ProviderName -match 'Search' -or $_.Message -match 'SearchIndexer|SearchHost' } | Select-Object -First 10 TimeCreated, ProviderName, Id, Message
Get-AppxPackage | Where-Object { $_.Name -match 'Search|Cortana' } | Select-Object Name, Version, Status
control /name Microsoft.IndexingOptions
```
**Likely causes:** Windows Search service stopped, corrupt index database (`Windows.edb`), SearchHost/Start menu package crash, pending reboot, policy disabling search, profile corruption.
**Fix steps (WRITE unless noted):**
1. `Start-Service WSearch`; if disabled, `Set-Service WSearch -StartupType Automatic` (WRITE). Test Start menu search.
2. Restart Explorer/Start: `Stop-Process -Name explorer -Force` then `Start-Process explorer.exe` (WRITE process action; desktop blinks).
3. Rebuild the index: `control /name Microsoft.IndexingOptions` > Advanced > Rebuild (WRITE, can take time). If it fails, back up and rebuild the database: stop `WSearch`, rename `C:\ProgramData\Microsoft\Search\Data\Applications\Windows\Windows.edb` (WRITE, Administrator), start `WSearch`.
4. Re-register the search/Start package (names vary by build): check `Get-AppxPackage | Where-Object { $_.Name -match 'Search|Cortana' }`; for each, `Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\AppXManifest.xml"` (WRITE).
5. Run `sfc /scannow` and `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE; issue 27), then reboot.
6. Check policies: `Get-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\Windows Search'` and `HKCU:\Software\Policies\Microsoft\Windows\Windows Search` (for example `AllowCortana`, `DisableWebSearch`); `gpupdate /force` (WRITE).
7. Test in a new local user account (issue 35) to check profile corruption.

## 17. Microsoft Store apps broken (won't open, install errors)

**Symptom:** Store, Calculator, Photos, Xbox, Mail, or other Store apps fail to launch; Store errors like 0x803F8001, 0x80072EFD, "This app can't open".
**Read-only diagnostics:**
```powershell
Get-AppxPackage -Name Microsoft.WindowsStore | Select-Object Name, Version, Status, InstallLocation
Get-AppxPackage -Name Microsoft.DesktopAppInstaller | Select-Object Name, Version, Status, InstallLocation
Get-AppxPackage | Where-Object { $_.Status -ne 'Ok' } | Select-Object Name, Version, Status
Get-Service AppXSvc, ClipSVC, LicenseManager, TokenBroker, wuauserv, bits | Select-Object Name, Status, StartType
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-AppXDeploymentServer/Operational'; Level=2} -MaxEvents 15 -ErrorAction SilentlyContinue
Get-Date; get_proxy_settings
```
**Likely causes:** corrupt app package/cache, disabled AppXSvc/ClipSVC/LicenseManager, old Store cache, Windows Update/licensing issue, wrong date/time or proxy, broken profile.
**Fix steps (WRITE unless noted):**
1. Reset Store cache: `wsreset.exe` (WRITE cache reset); sign out/in of Store; check date/time and proxy settings.
2. Start required services: `Start-Service AppXSvc, ClipSVC, LicenseManager, TokenBroker -ErrorAction SilentlyContinue`; check their StartupType is not Disabled.
3. Repair/reset the app: Settings > Apps > Installed apps > Microsoft Store > Advanced options > Repair, then Reset (WRITE). Repeat for the failing app.
4. Re-register the app:
```powershell
Get-AppxPackage -Name Microsoft.WindowsStore | ForEach-Object { Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\AppXManifest.xml" }
```
5. Re-register all packages for the current user (WRITE; some errors are normal):
```powershell
Get-AppxPackage -AllUsers | ForEach-Object { Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\AppXManifest.xml" -ErrorAction SilentlyContinue }
```
6. Run `DISM /Online /Cleanup-Image /RestoreHealth` and `sfc /scannow` (WRITE; Administrator; issue 27); run `gpupdate /force` (WRITE) to clear bad Store policies.
7. Check licensing/activation (issue 36); sign in with the Microsoft account that owns the app; install pending Windows updates.
8. Test a new user account (issue 35); if apps work there, the old profile is corrupt. As a last resort use Settings > System > Recovery > Reset this PC (issue 46).

## 18. No sound or audio problems

**Symptom:** no sound from speakers/headphones, microphone not working, crackling, volume icon muted.
**Read-only diagnostics:**
```powershell
Get-CimInstance Win32_SoundDevice | Select-Object Name, Status, Manufacturer, ConfigManagerErrorCode
Get-PnpDevice | Where-Object { $_.Class -in 'AudioEndpoint','MEDIA','Sound' } | Select-Object Status, Class, FriendlyName, InstanceId
Get-Service Audiosrv, AudioEndpointBuilder | Select-Object Name, Status, StartType
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-2)} -ErrorAction SilentlyContinue | Where-Object { $_.ProviderName -match 'Audio' -or $_.Message -match 'audio' } | Select-Object -First 10 TimeCreated, ProviderName, Id, Message
```
Also run `get_audio_devices`; open Sound settings (`mmsys.cpl`) to check default device, mute, levels, and disabled devices.
**Likely causes:** wrong playback/recording device, muted volume/communications ducking, disabled audio device, stopped `Audiosrv`/`AudioEndpointBuilder`, missing/corrupt driver, recent update, jack detection, exclusive-mode app.
**Fix steps (WRITE unless noted):**
1. Select the correct output device (speaker/headphones/HDMI); unmute and raise volume/mixer; in `mmsys.cpl` > Playback, right-click > Show Disabled Devices (GUI).
2. Start/restart audio services: `Start-Service AudioEndpointBuilder`; `Restart-Service Audiosrv -Force`; set StartupType Automatic (WRITE).
3. Device Manager > Sound, video and game controllers: enable disabled device, update driver, or Roll Back Driver if audio broke after an update (WRITE GUI).
4. Install the vendor audio driver (Realtek/AMD/Intel) via `pnputil /add-driver C:\Drivers\audio.inf /install` as Administrator (WRITE).
5. Disable audio enhancements and exclusive mode: `mmsys.cpl` > device > Properties > Enhancements/Advanced (WRITE GUI); disable Spatial sound effects temporarily.
6. For Bluetooth/HDMI audio, reselect the output and reconnect the device (issue 19); check monitor/TV input and cable.
7. Run `sfc /scannow` + `DISM /Online/Cleanup-Image /RestoreHealth` (WRITE; issue 27); check for Windows Update audio driver updates.
8. Still silent with correct device/driver: test headphones/USB headset and another port; hardware jack/speaker failure needs service.

## 19. Bluetooth missing, not pairing, or disconnecting

**Symptom:** Bluetooth toggle missing, device won't pair, audio cuts out, Bluetooth device shows Error/Unknown.
**Read-only diagnostics:**
```powershell
Get-Service bthserv, BTAGService, BthAvctpSvc -ErrorAction SilentlyContinue | Select-Object Name, Status, StartType
Get-PnpDevice -Class Bluetooth | Select-Object Status, FriendlyName, InstanceId
Get-PnpDevice | Where-Object { $_.Status -eq 'Error' -or $_.Status -eq 'Unknown' } | Select-Object Status, Class, FriendlyName, InstanceId
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-2)} -ErrorAction SilentlyContinue | Where-Object { $_.ProviderName -match 'Bluetooth|BTH' } | Select-Object -First 10 TimeCreated, ProviderName, Id, Message
```
**Likely causes:** airplane mode/Bluetooth off, `bthserv` stopped, disabled adapter, stale pairing, crashed/old driver, USB dongle/power management, interference, hardware/antenna.
**Fix steps (WRITE unless noted):**
1. Toggle Airplane mode off and Bluetooth on; remove the paired device in Settings > Bluetooth & devices and pair again (WRITE pairing).
2. `Start-Service bthserv`; if disabled, `Set-Service bthserv -StartupType Automatic` (WRITE); do not disable `BTAGService`/`BthAvctpSvc` if present.
3. Device Manager > Bluetooth: uninstall the problem adapter/device (WRITE), then Action > Scan for hardware changes (or `pnputil /scan-devices`, WRITE admin) and reboot; reinstall the vendor Bluetooth driver if it does not return.
4. In Device Manager > Bluetooth adapter > Properties > Power Management, uncheck "Allow the computer to turn off this device to save power" (WRITE GUI); in Power Options disable USB selective suspend temporarily.
5. Remove and re-pair after updating firmware/drivers; keep device close, charge it, and avoid USB 3.0/2.4 GHz interference.
6. Run the Bluetooth troubleshooter (Settings > System > Troubleshoot > Other troubleshooters); `sfc /scannow` + DISM (WRITE; issue 27).
7. No Bluetooth adapter listed at all: check BIOS/UEFI Bluetooth setting, hardware switch, or USB dongle (manual/hardware).

## 20. Printer or scanner not working

**Symptom:** print jobs stuck, printer offline, "driver unavailable", scanner not detected.
**Read-only diagnostics:**
```powershell
Get-Service Spooler, stisvc | Select-Object Name, Status, StartType
Get-Printer | Select-Object Name, DriverName, PortName, PrinterStatus, Shared
Get-PrintJob -PrinterName 'PrinterName'
Get-PrinterPort | Select-Object Name, PrinterHostAddress, PortNumber
Test-NetConnection 192.168.1.50 -Port 9100
Test-NetConnection 192.168.1.50 -Port 631
Get-PnpDevice -Class Image, Printer -ErrorAction SilentlyContinue | Select-Object Status, Class, FriendlyName, InstanceId
Get-WinEvent -LogName 'Microsoft-Windows-PrintService/Admin' -MaxEvents 15 -ErrorAction SilentlyContinue
```
**Likely causes:** spooler stopped/hung, stuck job, printer offline or wrong IP/port, corrupt/unsigned driver, paper/toner/door sensor, network isolation, WIA service stopped, vendor scanner app missing.
**Fix steps (WRITE unless noted):**
1. Cancel stuck jobs: `Get-PrintJob -PrinterName 'PrinterName' | Remove-PrintJob`; if that fails, stop Spooler, delete `C:\Windows\System32\spool\PRINTERS\*`, start Spooler (Administrator): `Stop-Service Spooler -Force; Remove-Item 'C:\Windows\System32\spool\PRINTERS\*' -Force; Start-Service Spooler`.
2. Power-cycle the printer, check Wi-Fi/Ethernet and IP; update the port address (Printer Properties > Ports > Configure Port, or remove and re-add the port with the new IP) if DHCP changed it (WRITE).
3. Set the correct default printer; clear "Use Printer Offline" in printer settings; print a test page.
4. Update/reinstall the printer driver from the manufacturer; if PrintNightmare policy blocks it, use a signed package or admin install (WRITE).
5. Scanner: `Start-Service stisvc` (WIA); check device in Device Manager; reinstall/update the vendor scan utility; for network scanners enable Scan-to-PC/SMB and check firewall.
6. Re-add the printer: `Add-PrinterPort -Name 'IP_192.168.1.50' -PrinterHostAddress '192.168.1.50'` then `Add-Printer -Name 'OfficePrinter' -DriverName '<driver from Get-PrinterDriver>' -PortName 'IP_192.168.1.50'` (WRITE).
7. Check PrintService logs; test from another device; if hardware error lights/paper jam, fix physically (manual).

## 21. Display/GPU driver crashes (flicker, TDR, artifacts)

**Symptom:** screen flashes black and recovers, "Display driver amdkmdag/nvlddmkm stopped responding and has recovered", game/app crashes, flickering or artifacts.
**Read-only diagnostics:**
```powershell
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Display'} -MaxEvents 20
Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion, DriverDate, Status, ConfigManagerErrorCode, CurrentHorizontalResolution, CurrentRefreshRate
Get-PnpDevice -Class Display | Select-Object Status, FriendlyName, InstanceId
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-3)} -ErrorAction SilentlyContinue | Where-Object { $_.ProviderName -match 'nvlddmkm|amdkmdag|amdwddmg|igfx|Display|WHEA' } | Select-Object -First 15 TimeCreated, ProviderName, Id, Message
dxdiag /t C:\Temp\dxdiag.txt
```
Also run `get_recent_changes`, check temperatures/fans, and test with another monitor/cable.
**Likely causes:** buggy/old GPU driver, GPU overheating, overclocking/undervolting, faulty cable/monitor, hybrid-graphics switching, failing GPU/VRAM, power delivery, recent Windows/driver update.
**Fix steps (WRITE unless noted):**
1. Update to the latest GPU driver from AMD/NVIDIA/Intel's official installer; if the problem started after a driver update, roll back in Device Manager > Display adapters > Properties > Driver > Roll Back Driver (WRITE) or clean-install the previous vendor driver.
2. Remove conflicting OEM display driver packages: `pnputil /enum-drivers` (find `oemNN.inf` with display class), `pnputil /delete-driver oemNN.inf /uninstall /force` as Administrator (WRITE), then install the vendor driver.
3. Reset any overclock/undervolt to defaults (BIOS/vendor app; manual); ensure fans/vents are clean and temperatures are normal.
4. Lower refresh rate or resolution as a test (Settings > System > Display > Advanced display; WRITE GUI); disable HDR/FreeSync temporarily; test another cable/port/monitor.
5. In app/browser settings, disable hardware acceleration to confirm the GPU driver is involved.
6. Run `sfc /scannow` + `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE; issue 27) and check disk health; update BIOS/chipset from the PC vendor (manual).
7. TDR events continue with artifacts or crashes across drivers: test the GPU in another PC or run vendor diagnostics; hardware failure needs service.

## 22. USB device not recognized

**Symptom:** "USB device not recognized", "Unknown USB Device (Device Descriptor Request Failed)", device missing or disconnecting.
**Read-only diagnostics:**
```powershell
Get-PnpDevice | Where-Object { $_.InstanceId -like 'USB*' -or $_.Class -in 'USB','USBDevice' } | Select-Object Status, Class, FriendlyName, InstanceId
Get-PnpDevice | Where-Object { $_.Status -eq 'Error' } | Select-Object Status, Class, FriendlyName, InstanceId
Get-CimInstance Win32_PnPEntity | Where-Object { $_.ConfigManagerErrorCode -ne 0 } | Select-Object Name, ConfigManagerErrorCode, Status, PNPDeviceID
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-UserPnp'} -MaxEvents 15
```
**Likely causes:** loose/bad cable or port, USB hub/power/bandwidth, disabled or crashed device, driver missing/corrupt, USB selective suspend/power saving, BIOS/UEFI USB setting, faulty device/port.
**Fix steps (WRITE unless noted):**
1. Try another USB port (prefer rear/direct ports), another cable, and another PC; avoid unpowered hubs (manual).
2. Device Manager > View > Show hidden devices; uninstall the error/unknown device (WRITE), then Action > Scan for hardware changes (or `pnputil /scan-devices`, WRITE admin); reconnect.
3. Uninstall the USB Root Hub/controller with the yellow error and reboot so Windows reinstalls it (WRITE; do not remove keyboard/mouse controller you are using; use another input or Safe Mode if needed).
4. Disable USB power saving: Power Options > Change plan settings > Advanced > USB settings > USB selective suspend > Disabled (WRITE GUI); Device Manager > USB device/hub > Power Management > uncheck "Allow the computer to turn off this device" (WRITE GUI).
5. Install the device's vendor driver (or `pnputil /add-driver C:\Drivers\device.inf /install`, WRITE admin); run Windows Update optional driver updates.
6. Update chipset/USB drivers and BIOS/UEFI (manual); check BIOS USB legacy/xHCI settings.
7. Test the device on another computer; if it fails everywhere, the device is faulty (hardware).

## 23. Battery draining fast or not charging

**Symptom:** short battery life, battery percentage drops quickly, laptop dies at 30-40%, not charging.
**Read-only diagnostics:**
```powershell
powercfg /getactivescheme
powercfg /a
powercfg /list
powercfg /batteryreport /output C:\Temp\battery-report.html
powercfg /energy /output C:\Temp\energy-report.html /duration 60
Get-CimInstance Win32_Battery | Select-Object Name, BatteryStatus, EstimatedChargeRemaining, EstimatedRunTime
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-Kernel-Power'; Id=41,42,107} -MaxEvents 15
powercfg /lastwake
```
Also run `get_battery_health` and open the battery report: compare Design Capacity vs Full Charge Capacity.
**Likely causes:** worn battery, high brightness/performance plan, background apps/browser/antivirus, dGPU use, weak Wi-Fi, wake timers/devices, charging cable/adapter/port, battery driver/firmware.
**Fix steps (WRITE unless noted):**
1. Read health from `get_battery_health` / report. Below about 70% of design capacity (or swelling) means replacement (hardware/manual); a sudden drop from 100% to 0% or "plugged in, not charging" can also be battery/adapter.
2. Switch to Balanced or Power saver: `powercfg /list` then `powercfg /setactive <GUID>` (WRITE); lower brightness and screen timeout.
3. Close background apps/browsers/games using dGPU; disable unnecessary startup apps (Task Manager; WRITE GUI); pause OneDrive sync/updates on battery.
4. Disable wake timers and wake-armed devices (Device Manager/Power Options; WRITE GUI) or `powercfg /devicedisablewake '<device name>'` (WRITE; check `powercfg /devicequery wake_armed`).
5. Review the energy report's top offenders (USB selective suspend, processor power management, high CPU usage); update drivers/BIOS/firmware from the laptop vendor (manual).
6. Check the charger, cable, and port; try another outlet; test with battery removed/AC only if removable; run vendor battery diagnostics.
7. If battery drains while shut down (Kernel-Power 41/42/107, Fast Startup), disable Fast Startup/hibernation: `powercfg /h off` as Administrator (WRITE) and retest.

## 24. Service won't start (or crashes repeatedly)

**Symptom:** a Windows service fails to start, stops after launch, or "Error 1053: The service did not respond in a timely fashion".
**Read-only diagnostics:**
```powershell
Get-Service -Name '<ServiceName>' | Format-List Name, DisplayName, Status, StartType, DependentServices, RequiredServices
Get-CimInstance Win32_Service -Filter "Name='<ServiceName>'" | Select-Object Name, State, StartMode, StartName, PathName, ExitCode, ServiceSpecificExitCode
sc.exe qc "<ServiceName>"
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'; Level=1,2,3} -MaxEvents 20
```
**Likely causes:** wrong/missing binary path, missing dependency, logon account/password problem, port/file conflict, permissions on folder/config, corrupt app files, antivirus block, service disabled or third-party dependency stopped.
**Fix steps (WRITE unless noted):**
1. Read the Service Control Manager event message (7000/7001/7009/7023/7031/7034); it often names the missing file, dependency, or logon failure.
2. Check the binary path exists (`Test-Path`) and the service logon account (`StartName`: LocalSystem, NetworkService, LocalService, or user account). Re-enter user credentials in Services.msc if needed.
3. Start required dependencies: read the `DEPENDENCIES` line from `sc qc "<ServiceName>"`, then start those services with `Start-Service`.
4. `Set-Service -Name '<ServiceName>' -StartupType Automatic` (or Manual), then `Start-Service -Name '<ServiceName>'` (WRITE).
5. Check port conflict (issue 25) and folder permissions (issue 13); repair/reinstall the application that owns the service (WRITE).
6. `sfc /scannow` + `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE; issue 27); `gpupdate /force` if a policy restricts the service.
7. Correct a bad binary path only if you know the exact executable: `sc config "<ServiceName>" binPath= "C:\Path\service.exe"` (WRITE; critical).
8. Reboot; if still crashing, check the vendor's application logs or configure recovery actions in Services.msc (Restart the Service; WRITE GUI).

## 25. Port already in use

**Symptom:** "Only one usage of each socket address is normally permitted", "EADDRINUSE", web server/app won't start, or port conflict.
**Read-only diagnostics:**
```powershell
Get-NetTCPConnection -LocalPort 8080 -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, State, OwningProcess
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -eq 8080 } | Select-Object LocalAddress, LocalPort, OwningProcess, @{N='Process';E={(Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName}}
Get-Process -Id <PID> | Select-Object Id, ProcessName, Path, StartTime
netstat -ano | findstr :8080
netsh interface ipv4 show excludedportrange protocol=tcp
```
**Likely causes:** another instance of the app, web/database server (IIS, SQL, Docker, WSL, dev server, Skype/Teams), Hyper-V/WSL dynamic port exclusions, stale/zombie process, malware.
**Fix steps (WRITE unless noted):**
1. Identify the owning PID/process. Close the app normally; if it is a stale/hung instance, `Stop-Process -Id <PID> -Force` (WRITE; critical confirmation) or `taskkill /pid <PID> /f`.
2. Change your app's port in its configuration or stop the conflicting service: `Stop-Service -Name '<Service>'` (WRITE; critical confirmation).
3. If the port falls in an excluded range (Hyper-V/WSL), restart the Windows NAT driver or pick a different port: `net stop winnat` then `net start winnat` as Administrator (WRITE), or change the excluded/dynamic range (advanced; WRITE).
4. Check all listeners after the fix: `Get-NetTCPConnection -LocalPort 8080 -ErrorAction SilentlyContinue`; test with `Test-NetConnection 127.0.0.1 -Port 8080`.
5. Reboot if a handle cannot be released; check for malware if an unknown process owns unusual ports.

## 26. File locked or access denied when deleting/moving

**Symptom:** "The action can't be completed because the file is open in another program", "Access is denied", file won't delete/rename.
**Read-only diagnostics:**
```powershell
Get-Item -LiteralPath 'C:\Path\file.ext' -Force | Select-Object FullName, Attributes, IsReadOnly, Length
Get-Acl -LiteralPath 'C:\Path\file.ext' | Format-List Owner, AccessToString
Get-Process | Where-Object { $_.Path -like 'C:\Path\*' } | Select-Object Id, ProcessName, Path
Get-SmbOpenFile -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*file.ext*' }
```
Open Resource Monitor (`resmon` > CPU > Associated Handles) and search for the file name to see the locking process.
**Likely causes:** app still using the file, Explorer preview/thumbnail, antivirus scan, read-only attribute, wrong permissions/owner, another user/SMB session, file in use by a service or the OS.
**Fix steps (WRITE unless noted):**
1. Close the app using the file; close Explorer preview pane or restart Explorer (`Stop-Process -Name explorer -Force`, then `Start-Process explorer`, WRITE).
2. Use Resource Monitor to identify the locking process; stop that app/service (WRITE; critical if service/process) or reboot and retry.
3. Remove read-only/hidden/system attributes: `attrib -r -h -s "C:\Path\file.ext"` or `(Get-Item 'C:\Path\file.ext' -Force).IsReadOnly = $false` (WRITE).
4. Fix permissions/ownership as Administrator (back up first; WRITE): `takeown /f "C:\Path\file.ext"` and `icacls "C:\Path\file.ext" /grant "$env:USERNAME:(F)"`.
5. For network files, close the open session: `Get-SmbOpenFile` then `Close-SmbOpenFile -FileId <ID> -Force` (WRITE; Administrator).
6. If deleted-but-locked, reboot and delete before launching apps; for stubborn system files use Safe Mode or WinRE Command Prompt.
7. Do not force-delete Windows/Program Files system files; repair permissions with `icacls ... /reset` only if you know the correct ACL.

## 27. Corrupt system files (SFC / DISM repair)

**Symptom:** crashes, missing DLL/package errors, Windows Update/feature errors, "Windows Resource Protection found corrupt files but was unable to fix some of them".
**Read-only diagnostics:**
```powershell
sfc /verifyonly
DISM /Online /Cleanup-Image /CheckHealth
DISM /Online /Cleanup-Image /ScanHealth
chkdsk C: /scan
Get-PhysicalDisk | Select-Object FriendlyName, HealthStatus, OperationalStatus
Select-String -Path 'C:\Windows\Logs\CBS\CBS.log' -Pattern '\[SR\]' -ErrorAction SilentlyContinue | Select-Object -Last 20
```
**Likely causes:** unsafe shutdown, bad sectors/disk, failed update, malware, faulty RAM, interrupted servicing.
**Fix steps (WRITE; Administrator; can take 10-30 minutes; run one repair at a time):**
1. Check disk health first (`get_smart_status`, events 7/11/51/153, `chkdsk C: /scan`). If the disk is failing, back up data before repairs.
2. Repair the component store: `DISM /Online /Cleanup-Image /RestoreHealth` (needs internet or a matching source).
3. Then repair system files: `sfc /scannow`. If SFC cannot fix files, reboot and rerun both.
4. If DISM cannot reach Windows Update, use a matching Windows ISO: `DISM /Online /Cleanup-Image /RestoreHealth /Source:E:\sources\install.wim /Index:1 /LimitAccess` (adjust path/index).
5. Offline repair from WinRE: `chkdsk C: /f /r` then `sfc /scannow /offbootdir=C:\ /offwindir=C:\Windows` and `DISM /Image:C:\ /Cleanup-Image /RestoreHealth` (drive letters may differ; issue 45).
6. Reboot; run `sfc /verifyonly` and `DISM /Online /Cleanup-Image /ScanHealth` to verify clean results.
7. If corruption returns or repairs fail, test RAM (`mdsched.exe`) and disk; then perform an in-place repair upgrade (issue 46) or reset/reinstall.

## 28. System Restore / rolling back changes

**Symptom:** need to undo a driver, app, registry, or update change; want to restore Windows to an earlier working state.
**Read-only diagnostics:**
```powershell
Get-ComputerRestorePoint
Get-CimInstance -Namespace root\default -ClassName SystemRestore -ErrorAction SilentlyContinue | Select-Object SequenceNumber, Description, CreationTime
vssadmin list shadows
vssadmin list writers
Get-Service VSS, swprv, winmgmt | Select-Object Name, Status, StartType
Get-Volume -DriveLetter C | Select-Object Size, SizeRemaining
```
Also check System Protection status: `SystemPropertiesProtection.exe` (GUI).
**Likely causes:** System Protection disabled or no restore points, restore point older than the problem, VSS writers failing, low disk space, antivirus blocking restore.
**Fix steps (WRITE unless noted):**
1. Create a restore point before risky changes: tool `create_restore_point` or elevated `Checkpoint-Computer -Description 'Before fix' -RestorePointType MODIFY_SETTINGS` (default limit: one per 24 hours).
2. If points exist: `rstrui.exe` (pick the newest point before the problem) or elevated `Restore-Computer -RestorePoint <SequenceNumber> -Confirm:$false` (Windows restarts; save work). Verify the symptom after restore.
3. If protection is off: start `SystemPropertiesProtection.exe` > select C: > Configure > Turn on system protection (WRITE GUI), or elevated `Enable-ComputerRestore -Drive 'C:\'` (WRITE).
4. If Checkpoint fails within 24h: wait, or set `SystemRestorePointCreationFrequency` (DWORD 0) under `HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore` as Administrator (WRITE registry).
5. If VSS writers are failed/retrying: restart `VSS`, `swprv` (and `winmgmt` if needed) as Administrator (WRITE), then `vssadmin list writers`.
6. If restore fails in Windows, try WinRE > Troubleshoot > Advanced options > System Restore (issue 45). If no usable points exist, use uninstall update/app (issues 11, 12), driver rollback, or reset (issue 46).
7. System Restore does not restore personal files or fix hardware; back up documents separately.

## 29. Network reset (Winsock / TCP/IP stack)

**Symptom:** persistent network weirdness (can't browse/serve, DNS/route errors) after router, VPN, proxy, and firewall checks fail.
**Read-only diagnostics (record before reset):**
```powershell
Get-NetAdapter | Select-Object Name, InterfaceDescription, Status, ifIndex
Get-NetIPConfiguration -Detailed
Get-DnsClientServerAddress -AddressFamily IPv4
Get-NetRoute -DestinationPrefix '0.0.0.0/0'
netsh wlan show profiles
Get-NetAdapterBinding | Where-Object { $_.Enabled }
```
**Likely causes:** corrupt Winsock catalog, bad TCP/IP stack/static IP/DNS, broken VPN filter driver, leftover proxy, disabled adapter binding.
**Fix steps (WRITE; Administrator; some steps disconnect the network):**
1. Export/save Wi-Fi profiles and note static IP/DNS/VPN settings first: `netsh wlan export profile folder="C:\Temp" key=clear`.
2. `netsh winsock reset`; `netsh int ip reset`; `netsh int ipv6 reset`; `netsh winhttp reset proxy`. **Reboot required.**
3. Or use GUI: Settings > Network & Internet > Advanced network settings > Network reset > Reset now (WRITE; removes/reinstalls network adapters; may remove VPN software and Wi-Fi profiles; rejoin Wi-Fi after reboot).
4. After reboot verify: `Get-NetAdapter`, `Get-NetIPConfiguration`, `Test-NetConnection 8.8.8.8`, `Resolve-DnsName example.com`; reconnect Wi-Fi/VPN and reconfigure static settings if used.
5. If adapter is missing: `pnputil /scan-devices` (WRITE admin) or reinstall the network driver (issue 39). Check TCP/IPv4 binding: `Get-NetAdapterBinding -Name 'Wi-Fi'`; enable with `Enable-NetAdapterBinding -Name 'Wi-Fi' -ComponentID ms_tcpip` (WRITE).
6. Still failing: run `ipconfig /all`, check Device Manager/event logs, test another user profile or Windows installation to separate software vs hardware/ISP.

## 30. Proxy issues (apps fail, browser works or vice versa)

**Symptom:** "Proxy server isn't responding", can't browse after uninstalling a VPN/antivirus, some apps ignore the proxy, or all traffic fails through a dead proxy.
**Read-only diagnostics:**
```powershell
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' | Select-Object ProxyEnable, ProxyServer, ProxyOverride, AutoConfigURL, AutoDetect
netsh winhttp show proxy
Get-ItemProperty 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\CurrentVersion\Internet Settings' -ErrorAction SilentlyContinue
Get-ChildItem Env: | Where-Object { $_.Name -match 'PROXY' }
Test-NetConnection 1.1.1.1 -Port 443
```
Also run `get_proxy_settings`.
**Likely causes:** leftover manual proxy, unreachable PAC file, WinHTTP proxy set by a tool, proxy environment variables, domain policy, malware, VPN/proxy client not running.
**Fix steps (WRITE unless noted):**
1. Settings > Network & Internet > Proxy > Manual proxy setup > turn off "Use a proxy server"; turn on "Automatically detect settings" (WRITE GUI).
2. Registry (back up first with `reg export`): `Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' -Name ProxyEnable -Value 0` (WRITE registry; confirmation popup), and clear a dead `ProxyServer`/`AutoConfigURL` value if present.
3. WinHTTP: `netsh winhttp reset proxy` as Administrator (WRITE); verify with `netsh winhttp show proxy`.
4. Remove proxy environment variables if unwanted: `[Environment]::SetEnvironmentVariable('HTTP_PROXY',$null,'User')` (also HTTPS_PROXY, ALL_PROXY; WRITE; reopen apps).
5. If a policy sets the proxy: `gpupdate /force` (WRITE) and inspect `gpresult /r`; contact IT/domain admin if required by policy.
6. If the configured proxy should work, verify its address/port and credentials; test `Test-NetConnection <proxyhost> -Port <port>`.
7. Scan for malware (issue 40); reset browser proxy to "Use system proxy settings"; restart browser/Explorer.

## 31. VPN won't connect or connects with no internet/DNS

**Symptom:** VPN client stuck on connecting, error 691/809/868, connects but web pages fail, DNS leaks or internal names unresolved.
**Read-only diagnostics:**
```powershell
Get-VpnConnection -ErrorAction SilentlyContinue | Select-Object Name, ServerAddress, TunnelType, ConnectionStatus, SplitTunneling
Get-VpnConnection -AllUserConnection -ErrorAction SilentlyContinue | Select-Object Name, ServerAddress, TunnelType, ConnectionStatus
Get-NetAdapter | Where-Object { $_.InterfaceDescription -match 'VPN|TAP|WireGuard|WAN Miniport|Tunnel|Tailscale|ZeroTier' } | Select-Object Name, InterfaceDescription, Status
Get-NetIPConfiguration -Detailed
Get-NetRoute -DestinationPrefix '0.0.0.0/0'
Resolve-DnsName example.com
Get-Service RasMan, IKEEXT, PolicyAgent -ErrorAction SilentlyContinue | Select-Object Name, Status, StartType
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='RasClient'} -MaxEvents 15 -ErrorAction SilentlyContinue
```
**Likely causes:** wrong credentials/certificate, protocol/ports blocked by network/firewall, stale RAS/VPN adapter, VPN client service stopped, split-tunnel DNS issue, wrong date/time/cert, MTU mismatch, ISP blocking VPN.
**Fix steps (WRITE unless noted):**
1. Verify server address, username/password, and certificate; check Windows date/time is correct (issue 33).
2. Restart the VPN client service (Services.msc or `Restart-Service -Name '<VpnService>'`; WRITE) or reboot; reconnect.
3. Check required services: `Start-Service RasMan, IKEEXT, PolicyAgent -ErrorAction SilentlyContinue` (WRITE). For built-in Windows VPN, recreate the connection in Settings > Network & Internet > VPN (WRITE).
4. Reset the stale adapter: Device Manager > Network adapters > VPN/WAN Miniport > Disable then Enable (WRITE GUI), or `Restart-NetAdapter -Name '<VPN adapter>'` (WRITE).
5. If connected but no internet: enable "Use default gateway on remote network" (full tunnel) in adapter IPv4 > Advanced > Gateway on remote network (WRITE GUI), or configure split-tunnel routes; set DNS on the VPN adapter or disable "Use DNS servers from remote network" conflict.
6. Reset network stack if needed (issue 29; WRITE/reboot); try another network/hotspot to rule out blocking of UDP 500/4500, ESP, TCP 443, or 1194/51820.
7. Update the VPN client and network drivers; check RasClient events for exact error; corporate VPNs may need IT-side account/MFA fixes (manual).

## 32. Certificate or trust errors ("not private", expired/revoked cert)

**Symptom:** browser shows `NET::ERR_CERT_AUTHORITY_INVALID`, `ERR_CERT_DATE_INVALID`, "Your connection is not private"; apps fail TLS; some or all HTTPS sites fail.
**Read-only diagnostics:**
```powershell
Get-Date; w32tm /query /status
Get-ChildItem Cert:\LocalMachine\Root | Where-Object { $_.NotAfter -lt (Get-Date) } | Select-Object Subject, NotAfter
Get-ChildItem Cert:\CurrentUser\Root | Where-Object { $_.NotAfter -lt (Get-Date) } | Select-Object Subject, NotAfter
Get-WinEvent -LogName 'Microsoft-Windows-CAPI2/Operational' -MaxEvents 20 -ErrorAction SilentlyContinue
Get-Content 'C:\Windows\System32\drivers\etc\hosts' -TotalCount 80
```
Also check proxy/antivirus HTTPS scanning, VPN, and whether the error happens on every site or only one site.
**Likely causes:** wrong system date/time, missing root certificates/blocked Windows Update, antivirus/proxy HTTPS interception, DNS/hosts hijack, malware-added root certificate, server-side expired/misconfigured certificate (single site), corrupted certificate store.
**Fix steps (WRITE unless noted):**
1. Sync the clock (issue 33): `Start-Service w32time`; `w32tm /resync`. Retry the site after time is correct.
2. Test with VPN/proxy off and check `get_proxy_settings`; if an antivirus "HTTPS scanning"/"web shield" feature causes it, disable that feature temporarily or exclude the site (GUI; WRITE).
3. Check hosts file entries (`get_hosts_file`); remove unknown mappings as Administrator (back up first) and run `ipconfig /flushdns`.
4. Install Windows updates (root certificate updates come through Windows Update); run `gpupdate /force` (WRITE) and reboot.
5. Run `certlm.msc` (Local Computer certificates) and `certmgr.msc` (Current User): inspect Untrusted/Untrusted Root stores for suspicious certificates installed by malware; export/back up, then remove unknown entries (WRITE GUI). For domain auto-enrollment: `certutil -pulse` (WRITE).
6. If a specific site fails with an expired/name-mismatch certificate and other HTTPS sites work, it is a server/website issue; do not bypass security warnings for banking/logins. Check `certutil -urlfetch -verify C:\Temp\site.cer` if you downloaded its certificate (read-only).
7. Scan for malware (issue 40); if the certificate store is badly corrupted, repair Windows (`sfc`/`DISM`, issue 27) or reset the user's certificate store carefully (back up first).

## 33. Time sync or wrong clock

**Symptom:** clock is wrong, certificate/TLS errors, domain login failures, files have wrong timestamps, clock resets after shutdown.
**Read-only diagnostics:**
```powershell
Get-Date
Get-TimeZone
w32tm /query /status
w32tm /query /configuration
Get-Service w32time | Select-Object Name, Status, StartType
w32tm /stripchart /computer:time.windows.com /samples:3 /dataonly
Get-CimInstance Win32_OperatingSystem | Select-Object LocalDateTime
```
**Likely causes:** Windows Time service stopped/disabled, wrong time zone or manual time, blocked UDP 123, domain hierarchy issue, VM time-sync conflict, dead CMOS battery (clock resets when powered off).
**Fix steps (WRITE unless noted):**
1. Settings > Time & Language > Date & time: enable "Set time automatically" and "Set time zone automatically"; click "Sync now" (WRITE GUI). Check the time zone is correct.
2. Start and configure the service (Administrator): `Set-Service w32time -StartupType Automatic`; `Start-Service w32time`; `w32tm /resync` (if resync fails, run `w32tm /register` then start the service again).
3. If needed, set peers explicitly: `w32tm /config /manualpeerlist:"time.windows.com,0x9 time.cloudflare.com,0x9" /syncfromflags:manual /update` then `Restart-Service w32time` and `w32tm /resync` (WRITE). Domain-joined PCs should normally use the domain hierarchy instead.
4. Check firewall/network allows outbound UDP 123; if behind a restricted network, use an allowed NTP source or the domain controller.
5. Set time zone if wrong: `Set-TimeZone -Id 'Eastern Standard Time'` (list with `Get-TimeZone -ListAvailable`; WRITE).
6. Virtual machines: disable host time sync or enable integration time sync, not both conflicting.
7. If the clock resets every time the PC loses power, replace the CMOS/RTC battery (hardware/manual); check BIOS time.

## 34. Login, PIN, or sign-in problems

**Symptom:** PIN rejected, "Something went wrong and your PIN isn't available", password not accepted, "The user name or password is incorrect", account locked, sign-in loop.
**Read-only diagnostics:**
```powershell
whoami
Get-LocalUser | Select-Object Name, Enabled, LockedOut, PasswordRequired, LastLogon
net accounts
Get-Service NgcSvc, NgcCtnrSvc, KeyIso, WbioSrvc -ErrorAction SilentlyContinue | Select-Object Name, Status, StartType
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625,4740} -MaxEvents 20 -ErrorAction SilentlyContinue
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Microsoft-Windows-User Profile Service'} -MaxEvents 15 -ErrorAction SilentlyContinue
```
Check keyboard layout/Caps Lock/NumLock (try typing the password in the username box to verify keys).
**Likely causes:** keyboard layout/Caps Lock, forgotten PIN/password, Microsoft account password changed, TPM/Hello container corruption, disabled NGC services, locked local/domain account, domain trust/VPN not connected, profile corruption, keyboard hardware.
**Fix steps (WRITE unless noted):**
1. Try signing in with the account **password** instead of PIN; use "I forgot my PIN" at the sign-in screen and follow the Microsoft account verification to reset it (needs internet).
2. Local account password reset from another admin account: `Set-LocalUser -Name 'user' -Password (Read-Host -AsSecureString 'New password')` (WRITE) or `net user user *`; on a domain, use AD tools/IT.
3. Start Hello/biometric services: `Start-Service NgcSvc, NgcCtnrSvc, KeyIso, WbioSrvc -ErrorAction SilentlyContinue` (WRITE). After signing in with a password, open Settings > Accounts > Sign-in options > PIN > Remove, then set up PIN again (WRITE).
4. Locked-out local account: wait for the lockout duration or check `net accounts`; locked-out domain account needs AD unlock (IT). If your own admin account is disabled, boot Safe Mode/WinRE or use another admin to `Enable-LocalUser -Name 'Administrator'` / `net user administrator /active:yes` (WRITE; security risk; disable again afterwards).
5. Check keyboard/input method at the sign-in screen (e.g., AZERTY/QWERTY, touch keyboard); try a USB keyboard.
6. "We can't sign in to your account" / profile service errors: see issue 35; use System Restore from WinRE (issue 28/45) if the profile broke after an update.
7. Microsoft account sign-in loop: reset the password at account.microsoft.com from a phone/another device, ensure date/time/network are correct, then sign in. Domain sign-in: connect to corporate network/VPN, verify DC reachability and time sync.

## 35. Corrupted user profile (temporary profile, missing desktop/settings)

**Symptom:** "We can't sign in to your account", logged into a temporary profile, desktop/files/settings missing, Start menu or Settings crash only for one user.
**Read-only diagnostics:**
```powershell
whoami
Get-CimInstance Win32_UserProfile | Select-Object LocalPath, SID, Loaded, Special, LastUseTime
Get-ChildItem 'C:\Users' -Force | Select-Object Name, LastWriteTime
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList\*' -ErrorAction SilentlyContinue | Select-Object PSChildName, ProfileImagePath, State, RefCount
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Microsoft-Windows-User Profile Service'} -MaxEvents 20
Get-Volume -DriveLetter C | Select-Object SizeRemaining, Size
```
**Likely causes:** corrupt `NTUSER.DAT`/profile folder, interrupted update/shutdown, SID entry in ProfileList has `.bak` or wrong State, disk errors, malware, permissions damage.
**Fix steps (WRITE unless noted):**
1. **Back up first:** the old profile files usually still exist under `C:\Users\<old-user>`; copy Documents/Desktop/Pictures to external storage or `C:\Users\Public` from an admin account.
2. Create a new local administrator and sign in to test: `New-LocalUser -Name 'newadmin' -Password (Read-Host -AsSecureString 'Password')`; `Add-LocalGroupMember -Group 'Administrators' -Member 'newadmin'` (WRITE). Copy data to the new profile (File Explorer or `robocopy`), re-link OneDrive/known folders.
3. Quick ProfileList repair (advanced; Administrator; back up first): export `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList` with `reg export`, open `regedit`, find the SID whose key ends in `.bak` with the matching `ProfileImagePath`, rename the `.bak` key back (remove `.bak`, replacing the broken key after exporting it), set `State` DWORD to `0` if present, reboot.
4. If no second admin exists: boot Safe Mode/WinRE, enable built-in Administrator (`net user administrator /active:yes`; WRITE) or use Windows installation media repair tools to create/repair an admin account.
5. Check disk and system files: `chkdsk C: /scan` (if errors, `/f`, WRITE), `sfc /scannow`, `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE; issue 27).
6. Scan for malware (issue 40); test whether the issue started after an update (uninstall it, issue 11) or use System Restore (issue 28).
7. If only some apps/settings are broken, reset those apps or create a new profile and migrate data; avoid deleting `C:\Users\<old-user>` until backups are verified.

## 36. Windows activation issues

**Symptom:** "Activate Windows" watermark, activation error 0x803F7001/0xC004F...; Settings says Windows is not activated.
**Read-only diagnostics:**
```powershell
slmgr /dli
slmgr /xpr
Get-CimInstance SoftwareLicensingProduct -Filter "PartialProductKey IS NOT NULL" | Where-Object { $_.Name -like 'Windows*' } | Select-Object Name, Description, LicenseStatus, GracePeriodRemaining
Get-CimInstance SoftwareLicensingService | Select-Object OA3xOriginalProductKey, KeyManagementServiceMachine
Get-Service sppsvc, ClipSVC, LicenseManager | Select-Object Name, Status, StartType
Get-Date; w32tm /query /status
```
Note: `LicenseStatus` values: 0 Unlicensed, 1 Licensed, 2/3/4/5/6 grace/notification states.
**Likely causes:** no product key/digital license, hardware change (motherboard/disk), Microsoft account not linked, KMS/MAK/domain activation unreachable, licensing service stopped, wrong date/time, corrupted activation tokens, Windows edition mismatch.
**Fix steps (WRITE unless noted):**
1. Settings > System > Activation > Troubleshoot (WRITE: re-attempts activation). Sign in with the Microsoft account that owns the digital license if prompted.
2. Check internet, date/time (issue 33), and services: `Start-Service sppsvc, ClipSVC -ErrorAction SilentlyContinue` (WRITE; some licensing services are protected and managed by Windows).
3. Retry activation: `slmgr /ato` (Administrator; WRITE). For retail keys: Settings > Activation > Change product key and enter your valid 25-character key (WRITE).
4. OEM PCs: the key is usually embedded in firmware (`OA3xOriginalProductKey`); reinstall the matching edition (Home vs Pro) to activate automatically.
5. Domain/KMS: ensure network/VPN to KMS server and use your organization's KMS/AD-based activation (IT); do not run unofficial KMS scripts/activators (malware risk).
6. Hardware change or motherboard replacement: use the activation troubleshooter or contact Microsoft support with proof of license; a digital license may need reactivation.
7. If activation broke after an update: uninstall the update (issue 11), run `sfc /scannow` + `DISM /Online /Cleanup-Image /RestoreHealth` (WRITE; issue 27), check time sync, and retry `slmgr /ato`.

## 37. Startup apps slow down the PC or run unwanted

**Symptom:** slow sign-in, unwanted popups/updaters at logon, high background CPU/disk/network right after boot.
**Read-only diagnostics:**
```powershell
Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location, User
Get-CimInstance Win32_Service | Where-Object { $_.StartMode -eq 'Auto' } | Select-Object Name, DisplayName, State, PathName
Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\Microsoft\*' -and $_.State -eq 'Ready' } | Select-Object TaskPath, TaskName, State
Get-ChildItem ([Environment]::GetFolderPath('Startup')), ([Environment]::GetFolderPath('CommonStartup')) -Force -ErrorAction SilentlyContinue
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Id, ProcessName, CPU, StartTime
```
Also use Task Manager > Startup apps (shows Startup impact) and `get_startup_items`.
**Likely causes:** installers enabling auto-updaters/launchers, browser prelaunch, cloud sync/game launchers/tray utilities, logon scheduled tasks, unnecessary auto services, unwanted software/adware.
**Fix steps (WRITE unless noted):**
1. Task Manager > Startup apps: disable items you recognize as unnecessary (WRITE GUI; reversible). Leave security/audio/input/cloud sync needed by the user enabled.
2. Registry Run entries: back up the key first (`reg export "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" C:\Temp\run-backup.reg /y`), then remove the value with Task Manager or `Remove-ItemProperty` / `reg delete` (WRITE; critical confirmation popup).
3. Remove unwanted shortcuts from `shell:startup` / `shell:common startup` (back up the .lnk files first; WRITE).
4. Disable non-essential scheduled tasks with AtLogOn triggers: `Disable-ScheduledTask -TaskName 'X' -TaskPath '\'` (WRITE); inspect triggers with `(Get-ScheduledTask -TaskName X).Triggers`.
5. Set unnecessary services from Automatic to Manual: `Set-Service -Name '<Service>' -StartupType Manual` (WRITE; critical confirmation). Do not disable core services (audio, network, security, update, event log, RPC).
6. Uninstall unwanted apps: `winget list` then `winget uninstall --id <Id> -e` or Settings > Apps (WRITE; critical confirmation); scan for malware (issue 40).
7. Recheck `Win32_StartupCommand`, reboot, and measure boot time again (issue 8).

## 38. Temp file cleanup

**Symptom:** C: filling up, temp folder huge, cleanup after app installs/uninstalls or failed updates.
**Read-only diagnostics:**
```powershell
Get-Volume -DriveLetter C | Select-Object Size, SizeRemaining
Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum
Get-ChildItem 'C:\Windows\Temp' -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum
Get-ChildItem 'C:\Windows\SoftwareDistribution\Download' -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum
Get-ChildItem 'C:\Windows\Logs\CBS' -File -ErrorAction SilentlyContinue | Sort-Object Length -Descending | Select-Object -First 5 Name, @{N='MB';E={[math]::Round($_.Length/1MB,1)}}
```
**Likely causes:** leftover installers, browser/app caches, Windows Update downloads, old logs, upgrade leftovers, Recycle Bin, Delivery Optimization cache.
**Fix steps (WRITE):**
1. Close apps, save work. Clean user temp (locked files are skipped): `Remove-Item "$env:TEMP\*" -Recurse -Force -ErrorAction SilentlyContinue`.
2. Clean Windows temp as Administrator: `Remove-Item 'C:\Windows\Temp\*' -Recurse -Force -ErrorAction SilentlyContinue`.
3. Run Disk Cleanup: `cleanmgr /sageset:1` (pick categories: Temporary files, Delivery Optimization Files, Windows Update Cleanup, Previous Windows installation(s) if present), then `cleanmgr /sagerun:1` (Administrator; avoid "Downloads" unless intended).
4. Clear Recycle Bin after confirming: `Clear-RecycleBin -Force` (or `-DriveLetter C`).
5. For update cache bloat, reset components (issue 10) or delete `C:\Windows\SoftwareDistribution\Download\*` after stopping `wuauserv`/`bits` (Administrator).
6. Component store cleanup: `DISM /Online /Cleanup-Image /AnalyzeComponentStore` then `/StartComponentCleanup` (Administrator; `/ResetBase` only if update rollback is not needed).
7. Clear browser/app caches from inside each app (do not delete profile folders); verify free space with `Get-Volume`; re-run diagnostics to confirm.

## 39. Driver problems (unknown device, Code 28/43, exclamation mark)

**Symptom:** Device Manager yellow triangle, device not working, "unknown device", Code 28/43/10/52, device vanished after update.
**Read-only diagnostics:**
```powershell
Get-PnpDevice | Where-Object { $_.Status -ne 'OK' } | Select-Object Status, Class, FriendlyName, InstanceId
Get-CimInstance Win32_PnPEntity | Where-Object { $_.ConfigManagerErrorCode -ne 0 } | Select-Object Name, ConfigManagerErrorCode, Status, PNPDeviceID
$id = '<InstanceId from above>'
Get-PnpDeviceProperty -InstanceId $id -KeyName 'DEVPKEY_Device_HardwareIds','DEVPKEY_Device_DriverVersion','DEVPKEY_Device_DriverProvider','DEVPKEY_Device_ProblemCode' -ErrorAction SilentlyContinue
Get-CimInstance Win32_PnPSignedDriver | Where-Object { $_.DeviceName -like '*<device>*' } | Select-Object DeviceName, DriverVersion, DriverDate, Manufacturer, InfName, IsSigned
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-3)} -ErrorAction SilentlyContinue | Where-Object { $_.ProviderName -match 'Kernel-PnP|UserPnp' } | Select-Object -First 15 TimeCreated, ProviderName, Id, Message
```
```cmd
pnputil /enum-drivers
pnputil /enum-devices /problem
driverquery /v /fo csv
```
**Likely causes:** missing driver (Code 28), device cannot start (Code 10), Windows blocked driver for safety (Code 43), unsigned/incompatible driver (Code 52), failed update/install, disabled device, hardware fault.
**Fix steps (WRITE unless noted):**
1. Identify the device from HardwareIds (VID/PID) or the PC model; download the official driver from the PC/printer/device vendor for the exact Windows version/architecture (manual).
2. Install the driver package as Administrator: `pnputil /add-driver 'C:\Drivers\driver.inf' /install` (add `/subdirs` for a folder).
3. Device Manager: right-click device > Update driver > Browse my computer > point to the extracted driver folder; or uninstall device (do not delete driver if rollback may be needed) and Scan for hardware changes (`pnputil /scan-devices`, WRITE admin).
4. If a newly updated driver caused it: Device Manager > Properties > Driver > Roll Back Driver (WRITE GUI), or `pnputil /enum-drivers` to find `oemNN.inf` and `pnputil /delete-driver oemNN.inf /uninstall /force` (WRITE admin) then install the older driver.
5. Enable a disabled device (`Enable-PnpDevice -InstanceId '<id>' -Confirm:$false`, WRITE admin); check Windows Update optional driver updates.
6. GPU Code 43: see issue 21; USB/unknown device: issue 22; storage/network driver: update chipset/BIOS (manual).
7. If the device fails with the same error on another port/PC, it is hardware; replace it.

## 40. Malware, unwanted software, or Defender problems

**Symptom:** browser redirects/popups, new toolbars/unknown startups, PC slow, Defender disabled, repeated threat detections, unwanted apps installed.
**Read-only diagnostics:**
```powershell
Get-MpComputerStatus | Format-List AntivirusEnabled, RealTimeProtectionEnabled, AntivirusSignatureAge, AntivirusSignatureLastUpdated, IsTamperProtected
Get-MpPreference | Select-Object DisableRealtimeMonitoring, ExclusionPath, ExclusionProcess, ExclusionExtension, PUAProtection
Get-MpThreatDetection | Sort-Object InitialDetectionTime -Descending | Select-Object -First 15 InitialDetectionTime, ThreatID, ProcessName, ActionSuccess, Resources
Get-MpThreat | Select-Object ThreatName, SeverityID, IsActive, Resources
Get-WinEvent -LogName 'Microsoft-Windows-Windows Defender/Operational' -MaxEvents 25
Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct | Select-Object displayName, productState
Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location
get_proxy_settings; get_hosts_file
```
**Likely causes:** actual malware/PUA/unwanted bundleware, malicious browser extensions, compromised accounts, policy-managed exclusions, false positive, Defender disabled by policy or Tamper Protection.
**Fix steps (WRITE unless noted):**
1. Disconnect from untrusted networks if infection is active; do not enter passwords/banking on the PC until clean.
2. Update signatures `Update-MpSignature` (WRITE), run a full scan `Start-MpScan -ScanType FullScan` (WRITE) or Microsoft Defender Offline `Start-MpWDOScan` (reboots and scans before Windows loads; WRITE).
3. Review **Windows Security > Virus & threat protection > Protection history** and quarantine/remove threats (GUI; WRITE). Remove suspicious exclusions (after confirming legitimate ones): `Remove-MpPreference -ExclusionPath 'C:\Path'` or `-ExclusionProcess` (WRITE; Tamper Protection/policy may block).
4. If real-time protection is off, turn it on in Windows Security > Manage settings (GUI; WRITE). If a policy disabled it, inspect `Get-MpPreference`, `gpupdate /force`, and `Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct` for rogue AV.
5. Uninstall unknown/recently installed apps (`winget list`, Settings > Apps; WRITE), disable/remove unknown startup entries, scheduled tasks, browser extensions, and reset browser homepage/search to default.
6. Reset proxy/hosts (issues 29, 30), remove suspicious root certificates (issue 32), check admin group membership (`Get-LocalGroupMember Administrators`).
7. Change important passwords from a different clean device and enable MFA; run a second scan; if threats return or Defender cannot be repaired, use Defender Offline, then reset/reinstall Windows (issue 46).

## 41. Firewall blocking an app or network service

**Symptom:** local app works on the PC but other devices cannot connect; server port unreachable; file sharing/game/remote desktop blocked; app fails only on Public network.
**Read-only diagnostics:**
```powershell
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction, DefaultOutboundAction
Get-NetFirewallRule | Where-Object { $_.DisplayName -like '*<app>*' } | Select-Object DisplayName, Direction, Action, Enabled, Profile
Get-NetConnectionProfile
Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, OwningProcess
Test-NetConnection 127.0.0.1 -Port 8080
Test-NetConnection <this-PC-IP> -Port 8080
```
Also run `get_firewall_rules` with the app/port name; check third-party security suites.
**Likely causes:** Windows Firewall blocking inbound by default, Deny rule for the app/port, network profile set to Public, app bound to 127.0.0.1 only, third-party firewall, router/AP isolation, service not listening.
**Fix steps (WRITE unless noted):**
1. Confirm the app is listening on the right interface (`0.0.0.0` or LAN IP, not just `127.0.0.1`); configure the app if needed.
2. Add a scoped allow rule (Administrator): `New-NetFirewallRule -DisplayName 'Allow MyApp TCP 8080' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080 -Profile Private`; add `-Program 'C:\Apps\myapp.exe'` to limit it (WRITE).
3. Or from cmd: `netsh advfirewall firewall add rule name="Allow MyApp TCP 8080" dir=in action=allow protocol=TCP localport=8080 profile=private` (WRITE).
4. Trust the home/office network: `Set-NetConnectionProfile -InterfaceAlias 'Wi-Fi' -NetworkCategory Private` (WRITE; do not set Public networks to Private in cafes/airports).
5. Check for blocking rules for that app and disable/remove them only after review: `Disable-NetFirewallRule -DisplayName '<rule>'` / `Remove-NetFirewallRule -DisplayName '<rule>'` (WRITE; critical confirmation for removal).
6. Allow the app in any third-party firewall/security suite (GUI; manual); temporarily test with Windows Firewall rule disabled only for diagnosis, then re-enable.
7. Verify from this PC and another device: `Test-NetConnection <this-PC-IP> -Port 8080`; check router "AP/client isolation" and Windows network profile.

## 42. Scheduled task failure or never runs

**Symptom:** backup/script/update task does not run, Last Run Result non-zero, task shows 0x1/0x41303/2147942402, missed schedule.
**Read-only diagnostics:**
```powershell
Get-ScheduledTask -TaskName '<TaskName>' | Format-List TaskName, TaskPath, State, Author, Description
(Get-ScheduledTask -TaskName '<TaskName>').Actions | Format-List *
(Get-ScheduledTask -TaskName '<TaskName>').Triggers | Format-List *
(Get-ScheduledTask -TaskName '<TaskName>').Principal | Format-List *
Get-ScheduledTaskInfo -TaskName '<TaskName>' | Format-List LastRunTime, LastTaskResult, NextRunTime, NumberOfMissedRuns
Get-WinEvent -LogName 'Microsoft-Windows-TaskScheduler/Operational' -MaxEvents 30 -ErrorAction SilentlyContinue | Where-Object { $_.Message -match '<TaskName>' }
schtasks /query /fo LIST /v /tn "<TaskName>"
```
**Likely causes:** task disabled, trigger time/time zone wrong, stored user password changed, "run only when user is logged on" but user not logged on, action path/arguments quoting wrong, missing permissions, execution policy blocking a script, "start only on AC power" / idle condition, missed schedule not queued, dependency service/network unavailable.
**Fix steps (WRITE unless noted):**
1. Enable the task: `Enable-ScheduledTask -TaskName '<TaskName>'`; then test manually: `Start-ScheduledTask -TaskName '<TaskName>'` (WRITE) and check `Get-ScheduledTaskInfo` LastTaskResult.
2. Fix the action: correct the program path, arguments, and "Start in" folder (Task Scheduler GUI or export XML -> edit -> re-register). For PowerShell scripts use: `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Scripts\job.ps1"` (WRITE task action).
3. Principal/credentials: if set to run whether user is logged on or not, re-enter the account password in Task Scheduler > Properties > General (or change to SYSTEM/Local Service if appropriate; WRITE GUI). Check `Principal` LogonType.
4. Conditions: enable "Wake the computer to run this task", allow start on battery if intended, and "Run task as soon as possible after a scheduled start is missed" (Task Scheduler GUI; WRITE).
5. Run the same command manually as the task user (`run_command` with same account/elevation) to reproduce path/permission errors; fix ACLs (issue 13) or execution policy.
6. Trigger: verify start time/time zone and whether "Enabled" is checked in Triggers; recreate trigger if corrupt (WRITE via GUI or `Register-ScheduledTask` XML).
7. Read the operational log for task ID/error and map `LastTaskResult` (0x80070002 = file not found, 0x80070005 = access denied); after fixing, verify LastTaskResult = 0.

## 43. Group Policy not applying (gpupdate issues)

**Symptom:** policy settings don't apply, `gpupdate` reports errors, "computer policy could not be refreshed", domain login slow, local policy conflict.
**Read-only diagnostics:**
```powershell
gpresult /r
gpresult /scope computer /v
Get-Service gpsvc | Select-Object Name, Status, StartType
Get-WinEvent -LogName 'Microsoft-Windows-GroupPolicy/Operational' -MaxEvents 30
nltest /dsgetdc:<domain>
Resolve-DnsName <domain>
w32tm /query /status
```
For local workgroup PCs use `rsop.msc` and check `gpresult /r` for applied local policies.
**Likely causes:** no domain connectivity or wrong DNS, time skew breaking Kerberos, `gpsvc` stopped, policy refresh needs reboot/re-login, slow-link detection, conflicting local/domain policies, corrupt local policy cache, WMI/RSoP errors.
**Fix steps (WRITE unless noted):**
1. Force refresh: `gpupdate /force` (targeted: `gpupdate /target:computer /force`, `gpupdate /target:user /force`); sign out/in or reboot as prompted.
2. Domain: verify DNS points to domain controllers (`Resolve-DnsName <domain>`), test LDAP `Test-NetConnection <dc> -Port 389`, sync time `w32tm /resync` (WRITE). VPN-connected laptops may need full tunnel for DC access.
3. Start the service: `Start-Service gpsvc`; `Set-Service gpsvc -StartupType Automatic` if needed (WRITE).
4. Read `Microsoft-Windows-GroupPolicy/Operational` events for the failing CSE/GPO name; run `gpresult /h C:\Temp\gpresult.html` (WRITE file) and inspect applied vs denied GPOs.
5. Local policy (non-domain): open `gpedit.msc`, check the setting; run `secedit /export /cfg C:\Temp\secpol-backup.inf` before changing security policy (WRITE file). Windows Home has no gpedit.
6. If local policy is corrupt: back up `C:\Windows\System32\GroupPolicy` (copy folder), then remove/rename it and run `gpupdate /force` (advanced; WRITE admin), recreate needed local policies.
7. If RSoP/WMI errors appear: run `gpupdate /force` after reboot; check WMI service (`winmgmt`), and only as advanced repair `winmgmt /verifyrepository` / `winmgmt /salvagerepository` (WRITE; back up first).

## 44. Registry backup and restore

**Symptom:** need to undo a registry tweak, registry error after editing, plan a risky change, or restore exported settings.
**Read-only diagnostics:**
```powershell
reg query "HKCU\Software\Vendor\App" /s
reg query "HKLM\SOFTWARE\Vendor\App" /s /reg:64
Get-ItemProperty 'HKCU:\Software\Vendor\App' -ErrorAction SilentlyContinue
Get-ItemProperty 'HKLM:\SOFTWARE\Vendor\App' -ErrorAction SilentlyContinue
Get-ComputerRestorePoint
```
Record the exact key path, value name, type, and original data before changing anything.
**Likely causes:** missing backup, wrong hive/path, 32-bit vs 64-bit registry view, applying untrusted `.reg` files, permission errors, malware changes, System Restore disabled.
**Fix steps (WRITE unless noted; registry edits trigger the MCP confirmation popup):**
1. Create a safety net first: tool `create_restore_point`, and export the key you are changing:
```powershell
reg export "HKCU\Software\Vendor\App" "C:\Temp\App-HKCU-backup.reg" /y
reg export "HKLM\SOFTWARE\Vendor\App" "C:\Temp\App-HKLM-backup.reg" /y
```
2. Make the change with the proper view (64-bit PowerShell uses the 64-bit view; 32-bit apps use `WOW6432Node`): `Set-ItemProperty -Path 'HKCU:\Software\Vendor\App' -Name 'Setting' -Value 0` or `reg add ... /v Setting /t REG_DWORD /d 0 /f`.
3. To revert single changes: set the original value back, or delete the value you added: `Remove-ItemProperty -Path 'HKCU:\Software\Vendor\App' -Name 'Setting'` / `reg delete "HKCU\Software\Vendor\App" /v Setting /f` (WRITE).
4. To restore the exported key: `reg import "C:\Temp\App-HKCU-backup.reg"` (WRITE). Note: import **merges**; values created after the backup remain unless you delete them, and deleted keys are recreated only if they were in the export.
5. Undo a whole key: if you exported the key before changes, delete the key's added subkeys/values and import the backup (back up current state first). For broad registry rollback, use System Restore (issue 28) or a full Windows backup; do not attempt to restore entire HKLM/HKCU from regedit exports.
6. Offline/WinRE advanced repair: `reg load HKLM\OFFLINE C:\Windows\System32\config\SOFTWARE` (WRITE; drive letter may differ), edit under `HKLM\OFFLINE\...`, then `reg unload HKLM\OFFLINE` before rebooting.
7. Verify after change/restore: `reg query ...`, reboot if required by the setting, and test the app/behavior. Avoid registry cleaner tools and never import `.reg` files from untrusted sources.

## 45. Recovery environment (WinRE) and boot problems

**Symptom:** Windows won't boot, boot loop, "Your PC needs to be repaired", BCD/winload error, automatic repair fails, need Safe Mode/System Restore/Command Prompt.
**Read-only diagnostics:**
- From working Windows: `reagentc /info`; `bcdedit /enum`; `Get-Partition`; `Get-Volume`; `Get-WinEvent -FilterHashtable @{LogName='System'; Id=41,6008,1001,12,13} -MaxEvents 20`.
- From failing PC: write down the exact error/stop code; note whether WinRE opens automatically; disconnect all USB devices/docks except keyboard.
**Likely causes:** corrupt boot files/BCD, bad update or driver, system file corruption, disk errors, failed boot partition, hardware (disk/RAM), WinRE disabled/missing, BitLocker recovery prompt.
**Fix steps (WRITE; Administrator; drive letters in WinRE may differ-confirm with `diskpart` > `list volume`):**
1. Enter WinRE: hold **Shift** while clicking Restart; or Settings > System > Recovery > Advanced startup > Restart now; or from working command line `shutdown /r /o /t 0`; or boot from Windows installation USB > Repair your computer. If BitLocker asks for a recovery key, enter the 48-digit key from your Microsoft account/printout.
2. Try **Startup Repair** first. If it fails, open **Command Prompt** in WinRE and run (as needed, one at a time):
```cmd
bootrec /fixmbr
bootrec /fixboot
bootrec /scanos
bootrec /rebuildbcd
chkdsk C: /f /r
sfc /scannow /offbootdir=C:\ /offwindir=C:\Windows
DISM /Image:C:\ /Cleanup-Image /RevertPendingActions
DISM /Image:C:\ /Cleanup-Image /RestoreHealth
```
3. UEFI boot files damaged: assign a letter to the EFI system partition in `diskpart` (`list vol`, `select volume <n>`, `assign letter=S`, `exit`), then `bcdboot C:\Windows /s S: /f UEFI` (WRITE).
4. Bad update: WinRE > Troubleshoot > Advanced options > **Uninstall Updates** (or offline DISM `/Remove-Package`, issue 11). Driver/software issue: **System Restore** (issue 28) or **Startup Settings > Safe Mode**.
5. WinRE missing/disabled from Windows: `reagentc /enable` (Administrator; WRITE); verify `reagentc /info`. If WinRE partition is gone, use Windows installation USB recovery tools.
6. Disk/BIOS checks (manual): confirm BIOS/UEFI detects the SSD/HDD, check SATA/NVMe/AHCI/RAID mode, cables; if disk is undetected or SMART is bad, stop software repairs and recover data from another PC.
7. If all repairs fail, back up data via WinRE Command Prompt (`notepad` > File > Open to copy files) or another PC, then reset/reinstall (issue 46); hardware faults need service.

## 46. Reset or reinstall Windows

**Symptom:** unresolved corruption, repeated crashes, severe malware, failed in-place repair, selling/refreshing the PC, or you want a clean start.
**Read-only diagnostics / pre-checks:**
```powershell
Get-Volume | Select-Object DriveLetter, FileSystem, HealthStatus, Size, SizeRemaining
Get-PhysicalDisk | Select-Object FriendlyName, HealthStatus, OperationalStatus
Get-ComputerRestorePoint
winget list
Get-BitLockerVolume | Select-Object MountPoint, ProtectionStatus, EncryptionPercentage
Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, OSArchitecture
```
Before anything: back up personal files to external storage and verify they open; export browser bookmarks/passwords; note Wi-Fi/VPN/app licenses; export apps (`winget export -o C:\Temp\winget-apps.json --include-versions`, WRITE file); save the BitLocker recovery key.
**Likely causes:** Windows component corruption beyond SFC/DISM, persistent malware, failed major update, hardware change, or user-requested clean state.
**Fix steps (WRITE; choose least destructive option first):**
1. **In-place repair upgrade (keeps files and apps):** download/mount the matching Windows 10/11 ISO from Microsoft on this or another PC, run `setup.exe` from the mounted media while Windows is running, choose **Keep personal files and apps**. (Manual GUI; requires free space and time.) Re-run Windows Update afterwards.
2. **Reset this PC (keeps files):** Settings > System > Recovery > Reset this PC > Keep my files (removes apps and settings; personal files kept). Launch with `Start-Process ms-settings:recovery` (WRITE; needs power and disk space; may take 30-60+ minutes).
3. **Reset this PC (remove everything):** use when malware/system corruption is severe or selling the PC; choose Remove everything and clean data if desired (WRITE destructive).
4. **Clean install (most destructive):** back up data; create Windows installation USB with the official Microsoft Media Creation Tool on another PC; boot from USB in UEFI mode; choose Custom install; delete/format partitions only after confirming backups (WRITE; all data on Windows partition lost). Install chipset/GPU/network drivers, run Windows Update.
5. After reset/install: restore data from backup, reinstall apps (`winget import -i C:\Temp\winget-apps.json --accept-package-agreements --accept-source-agreements` or individually), re-enable Windows Security/Defender, turn BitLocker back on and save the new recovery key, reactivate Windows (issue 36), verify the original symptom is gone.
6. Check hardware health before/after reinstall (`get_smart_status`, RAM test `mdsched.exe`); if problems persist on a clean install, suspect hardware (disk/RAM/GPU/power).
