# Windows Commands Reference (PowerShell 5.1 first, cmd where useful)
Master command reference for the `windows-safe` MCP tools and the LM Studio Windows repair assistant.
All commands target Windows 10/11 with Windows PowerShell 5.1 and `cmd.exe`.

## Conventions
- **Read-only** commands are safe to run for diagnosis.
- **WRITE** comments mark commands that change the system, may need Administrator/UAC, or may delete data.
- Run elevated commands from an **Administrator PowerShell** (or the `run_command` tool with `elevated: true`).
- Quote paths containing spaces: `'C:\Program Files\App'`.
- Use `-LiteralPath` when a path contains `[` or `]`; `-Path` treats them as wildcards.
- `wmic` is deprecated and removed from newer Windows 11 builds; use `Get-CimInstance` instead.
- On Home editions some cmdlets (`Get-BitLockerVolume`, `gpedit.msc`, `Get-Gpo`) are unavailable or limited.
- Check `get_env_summary` for PowerShell version and execution policy.

## 1. System Information
```powershell
# OS, build, architecture, install date
Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, OSArchitecture, InstallDate, LastBootUpTime
# Computer name, manufacturer, model, domain/workgroup, RAM
Get-CimInstance Win32_ComputerSystem | Select-Object Name, Manufacturer, Model, Domain, PartOfDomain, TotalPhysicalMemory, NumberOfProcessors, NumberOfLogicalProcessors
# CPU
Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors, MaxClockSpeed, SocketDesignation
# Memory modules and visible memory (values in KB from Win32_OperatingSystem)
Get-CimInstance Win32_PhysicalMemory | Select-Object BankLabel, DeviceLocator, Capacity, Speed, Manufacturer, PartNumber
Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize, FreePhysicalMemory, TotalVirtualMemorySize, FreeVirtualMemory
# BIOS
Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion, ReleaseDate, SerialNumber
# GPU(s)
Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion, DriverDate, VideoProcessor, CurrentHorizontalResolution, CurrentVerticalResolution, CurrentRefreshRate
# Uptime and boot time
$os = Get-CimInstance Win32_OperatingSystem; (Get-Date) - $os.LastBootUpTime
```
```cmd
systeminfo
hostname
whoami
ver
echo %PROCESSOR_ARCHITECTURE%
```

Notes:
- `Win32_Processor.Name` sometimes has trailing spaces from firmware; `.Trim()` cleans it.
- `Win32_VideoController.AdapterRAM` is unreliable for cards with more than 4 GB VRAM.

## 2. Files and Folders
```powershell
# List (including hidden/system)
Get-ChildItem -Force; Get-ChildItem -Recurse -File -ErrorAction SilentlyContinue
# Change location
Set-Location 'D:\win-assistant'
# Test and inspect
Test-Path 'C:\Windows\System32\drivers\etc\hosts'; Get-Item 'C:\Windows\notepad.exe' | Select-Object FullName, Length, CreationTime, LastWriteTime, VersionInfo
(Get-Item 'C:\Windows\notepad.exe').VersionInfo | Select-Object FileVersion, ProductVersion, CompanyName, FileDescription
# Create, copy, move, rename
New-Item -ItemType Directory -Path 'C:\Temp\Test' -Force; New-Item -ItemType File -Path 'C:\Temp\Test\notes.txt' -Force
Copy-Item -LiteralPath 'C:\Temp\Test\notes.txt' -Destination 'C:\Temp\Test\notes.bak' -Force; Copy-Item -LiteralPath 'C:\Temp\Test' -Destination 'C:\Temp\TestCopy' -Recurse
Rename-Item -LiteralPath 'C:\Temp\Test\notes.bak' -NewName 'notes-old.bak'
# Delete (WRITE)
Remove-Item -LiteralPath 'C:\Temp\Test\notes.txt' -Force
Remove-Item -LiteralPath 'C:\Temp\Test' -Recurse -Force        # WRITE: recursive delete
# Read text files
Get-Content 'C:\Windows\System32\drivers\etc\hosts' -TotalCount 20; Get-Content 'C:\Windows\Logs\CBS\CBS.log' -Tail 50
Get-Content 'C:\Temp\Test\notes.txt' -Raw
Get-Content 'C:\Temp\Test\notes.txt' -Wait                    # follow appended lines (Ctrl+C stops)
[System.IO.File]::ReadAllLines('C:\Temp\Test\notes.txt') | Select-Object -First 10
# Write / append text (WRITE)
Set-Content -LiteralPath 'C:\Temp\Test\notes.txt' -Value 'hello' -Encoding UTF8; Add-Content -LiteralPath 'C:\Temp\Test\notes.txt' -Value 'next line' -Encoding UTF8
'line' | Out-File -FilePath 'C:\Temp\Test\notes.txt' -Append -Encoding utf8
# Line count, size, hash
(Get-Content 'C:\Windows\Logs\CBS\CBS.log').Count; (Get-ChildItem 'C:\Temp\Test' -File | Measure-Object -Property Length -Sum).Sum
Get-FileHash 'C:\Windows\System32\notepad.exe' -Algorithm SHA256
# Search inside text files
Select-String -Path 'C:\Windows\Logs\*.log' -Pattern 'error|failed' -SimpleMatch:$false
Select-String -LiteralPath 'C:\Windows\System32\drivers\etc\hosts' -Pattern '^[^#]'
```
```cmd
dir /a
cd /d D:\win-assistant
mkdir C:\Temp\Test
robocopy C:\Source C:\Dest /E /COPY:DAT /R:2 /W:2 /LOG+:C:\Temp\robocopy.log
findstr /n /i "error" C:\Temp\Test\notes.txt
del /q C:\Temp\Test\notes.txt
rmdir /s /q C:\Temp\Test
certutil -hashfile C:\Windows\System32\notepad.exe SHA256
```

Notes:
- `robocopy` exit codes `0-7` mean success; `8+` means failure. `/MIR` mirrors and can delete destination extras (WRITE).
- `Get-Content -Encoding UTF8` in PowerShell 5.1 expects a BOM for reliable decoding; `[System.IO.File]::ReadAllText($path)` defaults to UTF-8 without BOM.
- `Remove-Item` / `del` do not use the Recycle Bin; deleted files are gone unless backed up.

## 3. Search
```powershell
# Find files by name pattern under a folder (limit recursion for speed)
Get-ChildItem -Path 'C:\Users\t4nv1r\Downloads' -Filter '*.log' -File -Recurse -Depth 2 -ErrorAction SilentlyContinue
# Name contains text when no wildcard filter fits
Get-ChildItem 'C:\Users\t4nv1r\Documents' -Recurse -File -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -like '*report*' } | Select-Object FullName, Length, LastWriteTime
# Files larger than 100 MB
Get-ChildItem 'C:\Users\t4nv1r' -Recurse -File -ErrorAction SilentlyContinue |
  Where-Object { $_.Length -gt 100MB } | Sort-Object Length -Descending | Select-Object -First 20 FullName, Length
# Content search (case-insensitive) across files
Get-ChildItem 'C:\Logs' -Filter '*.log' -Recurse -File -ErrorAction SilentlyContinue |
  Select-String -Pattern 'timeout|failed' -List | Select-Object Path, LineNumber, Line
# Content search only in text-like files
Get-ChildItem 'D:\win-assistant' -Recurse -File -Include '*.md','*.txt','*.ps1','*.log' -ErrorAction SilentlyContinue |
  Select-String -Pattern 'Restore-Computer'
# Search in the registry (slow; narrow the path first)
Get-ChildItem 'HKCU:\Software' -Recurse -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -like '*SomeApp*' } | Select-Object -First 20 Name
```
```cmd
where /r C:\Users\t4nv1r\Downloads *.log
dir /s /b C:\Users\t4nv1r\Downloads\*.log
findstr /s /i /n /c:"error" C:\Logs\*.log
```

Notes:
- `-Filter` is much faster than `Where-Object { $_.Name -like ... }`; use `-Filter` when possible.
- `-Depth` works with `-Recurse` in PowerShell 5.0+; `-Depth 2` searches two levels below the start folder.
- Use the `search_files` MCP tool for a quick read-only search (max depth 2, max 30 results).

## 4. Disks, Partitions, and Volumes
```powershell
# Overview (read-only)
Get-Disk; Get-PhysicalDisk | Select-Object DeviceId, FriendlyName, MediaType, BusType, HealthStatus, OperationalStatus, Size
Get-Partition; Get-Volume
Get-PSDrive -PSProvider FileSystem
# Mapping: disk -> partition -> volume
Get-Partition -DiskNumber 0 | Select-Object PartitionNumber, DriveLetter, Size, Type, IsBoot, IsSystem; Get-Partition -DriveLetter C | Get-Disk | Select-Object Number, FriendlyName, PartitionStyle, HealthStatus
# Space usage
Get-Volume -DriveLetter C | Select-Object DriveLetter, FileSystemLabel, FileSystem, HealthStatus, Size, SizeRemaining
# Disk health and reliability / SMART (SMART counters often need Administrator)
Get-PhysicalDisk | Get-StorageReliabilityCounter | Format-List *; Get-PhysicalDisk | Select-Object FriendlyName, HealthStatus, OperationalStatus, MediaType, FirmwareVersion
# Optimize / TRIM (SSD) or defrag (HDD); Analyze is read-only
Optimize-Volume -DriveLetter C -Analyze -Verbose
Optimize-Volume -DriveLetter C -ReTrim -Verbose      # WRITE: SSD TRIM
Optimize-Volume -DriveLetter C -Defrag -Verbose      # WRITE: HDD defrag
# Check disk
chkdsk C:                                             # read-only online report
chkdsk C: /scan                                       # online scan (Administrator)
chkdsk C: /f                                          # WRITE: fix errors (locks volume; may schedule on reboot)
chkdsk C: /r                                          # WRITE: locate bad sectors + recover info (implies /f; slow)
# Repair file system via PowerShell (Administrator; WRITE)
Repair-Volume -DriveLetter C -Scan; Repair-Volume -DriveLetter C -OfflineScanAndFix
# Resize / create / format (WRITE, destructive where noted)
Get-PartitionSupportedSize -DriveLetter C; Resize-Partition -DriveLetter C -Size 200GB
Format-Volume -DriveLetter E -FileSystem exFAT -NewFileSystemLabel Backup   # WRITE: erases E:
Clear-Disk -Number 1 -RemoveData -RemoveOEM -Confirm:$false                 # WRITE: erases whole disk 1
Initialize-Disk -Number 1 -PartitionStyle GPT                                # WRITE: blank disk only
New-Partition -DiskNumber 1 -UseMaximumSize -DriveLetter E | Format-Volume -FileSystem NTFS -NewFileSystemLabel Data   # WRITE
Remove-Partition -DiskNumber 1 -PartitionNumber 2 -Confirm:$false            # WRITE: destroys partition
```
```cmd
chkdsk C: /scan
chkdsk C: /f /r
fsutil volume diskfree C:
diskpart
```

`diskpart` interactive commands (WRITE-double-check the disk number before `clean` or `format`):
```text
list disk
select disk 1
detail disk
list volume
exit
```
```text
rem Destructive examples inside diskpart (WRITE):
select disk 1
clean
format fs=ntfs quick label="Data"
assign letter=E
exit
```

Notes:
- Always confirm disk numbers with `Get-Disk` / `list disk` before any `Clear-Disk`, `Initialize-Disk`, `diskpart clean`, or `format`.
- `chkdsk /f` or `/r` on the system drive cannot run immediately; approve the scheduled scan and reboot.
- SMART counters and BitLocker recovery prompts: run elevation for counters, and have BitLocker recovery keys ready before partition/firmware changes.

## 5. Processes
```powershell
# Top processes by memory
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 15 Id, ProcessName, @{N='MemMB';E={[math]::Round($_.WorkingSet64/1MB,1)}}, CPU, StartTime
# Top processes by CPU time (total CPU seconds, not current %)
Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Id, ProcessName, CPU, @{N='MemMB';E={[math]::Round($_.WorkingSet64/1MB,1)}}
# Current CPU % sample (per-process PercentProcessorTime, can exceed 100 on multi-core)
Get-CimInstance Win32_PerfFormattedData_PerfProc_Process |
  Where-Object { $_.Name -notin '_Total','Idle' } |
  Sort-Object PercentProcessorTime -Descending | Select-Object -First 15 Name, IDProcess, PercentProcessorTime, WorkingSetPrivate
# Details, command line, parent, owner
Get-Process -Id 1234 | Select-Object Id, ProcessName, Path, Company, ProductVersion, MainWindowTitle, Responding
Get-CimInstance Win32_Process -Filter "ProcessId=1234" | Select-Object ProcessId, ParentProcessId, Name, ExecutablePath, CommandLine
Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Select-Object ProcessId, ParentProcessId, CommandLine
# Visible windows only
Get-Process | Where-Object { $_.MainWindowTitle } | Select-Object Id, ProcessName, MainWindowTitle
# Start / wait / stop
Start-Process notepad; Start-Process 'C:\Windows\System32\cmd.exe' -ArgumentList '/k','ipconfig /all'
Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile','-Command','Get-Service Spooler'   # UAC prompt
$p = Start-Process ping -ArgumentList '-n','2','127.0.0.1' -Wait -PassThru -WindowStyle Hidden; $p.ExitCode
Stop-Process -Name notepad -Force                         # WRITE: force-kills all notepad.exe
Stop-Process -Id 1234 -Force                              # WRITE: force-kills PID 1234
```
```cmd
tasklist
tasklist /v /fi "imagename eq chrome.exe"
taskkill /pid 1234 /f
taskkill /im notepad.exe /t /f
```

Notes:
- `Get-Process` without `-Id` or `-Name` lists all processes; access denied for a few protected processes is normal.
- `Stop-Process` / `taskkill /f` skips graceful shutdown and can lose unsaved work (critical command).

## 6. Services
```powershell
# List by state / start type
Get-Service | Sort-Object Name; Get-Service | Where-Object Status -eq 'Stopped' | Select-Object -First 20 Name, DisplayName, Status
Get-CimInstance Win32_Service | Select-Object Name, DisplayName, State, StartMode, StartName, ProcessId, PathName
# Dependencies
Get-Service -Name Spooler | Format-List Name, DisplayName, Status, StartType, DependentServices, RequiredServices
# Start / stop / restart / startup type (WRITE)
Start-Service -Name Spooler; Stop-Service -Name Spooler -Force
Restart-Service -Name Spooler -Force; Set-Service -Name Spooler -StartupType Automatic
Set-Service -Name Spooler -StartupType Manual; Set-Service -Name Spooler -StartupType Disabled
Set-Service -Name Spooler -Description 'Print Spooler'
sc.exe delete MyService                                    # WRITE
```
```cmd
sc query Spooler
sc qc Spooler
net start Spooler
net stop Spooler
sc config Spooler start= demand
sc delete MyService
```

Notes:
- `Start-Service` fails if dependencies are stopped: the error text usually names the dependency; start it first or use `sc start`.
- Some services are protected (Defender, WaaSMedicSvc, etc.); access is denied even for administrators, or Tamper Protection blocks changes.
- `sc config` syntax requires a space after `start=` (e.g. `sc config Spooler start= auto`).
- Service Control Manager common events: 7000/7009 (failed to start), 7023 (terminated with error), 7031/7034 (unexpected termination), 7043 (did not shut down cleanly).

## 7. Scheduled Tasks
```powershell
# Summary (TaskPath + TaskName identify a task)
Get-ScheduledTask | Sort-Object TaskPath, TaskName | Select-Object TaskPath, TaskName, State; Get-ScheduledTask -TaskName 'OneDrive*' | Select-Object TaskPath, TaskName, State
Get-ScheduledTask -TaskName 'MicrosoftEdgeUpdateTaskMachineCore' -ErrorAction SilentlyContinue
# Details, actions, triggers, principal, last result
Get-ScheduledTask -TaskName 'OneDrive Reporting Task*' | Select-Object TaskName, TaskPath, State, Author, Description; (Get-ScheduledTask -TaskName 'OneDrive Reporting Task*' | Select-Object -First 1).Actions | Format-List *
(Get-ScheduledTask -TaskName 'OneDrive Reporting Task*' | Select-Object -First 1).Triggers | Format-List *
Get-ScheduledTaskInfo -TaskName 'OneDrive Reporting Task*' | Format-List LastRunTime, LastTaskResult, NextRunTime, NumberOfMissedRuns
# Safe XML export (read; write the file with Out-File)
Export-ScheduledTask -TaskName 'TaskName' -TaskPath '\Folder\' | Out-File 'C:\Temp\task.xml' -Encoding utf8
# Control tasks (WRITE)
Start-ScheduledTask -TaskName 'TaskName' -TaskPath '\'; Stop-ScheduledTask -TaskName 'TaskName' -TaskPath '\'
Disable-ScheduledTask -TaskName 'TaskName' -TaskPath '\'; Enable-ScheduledTask -TaskName 'TaskName' -TaskPath '\'
Unregister-ScheduledTask -TaskName 'TaskName' -TaskPath '\' -Confirm:$false
# Restore from XML: Register-ScheduledTask -TaskName 'RestoredTask' -TaskPath '\' -Xml (Get-Content 'C:\Temp\task.xml' -Raw) -Force
```
```cmd
schtasks /query /fo LIST /v /tn "TaskName"
schtasks /run /tn "TaskName"
schtasks /end /tn "TaskName"
schtasks /change /tn "TaskName" /disable
schtasks /delete /tn "TaskName" /f
```

Notes:
- Common `LastTaskResult` values: `0` = success, `267009` (0x41301) = currently running, `267011` (0x41303) = has not run yet. Other values are Win32/HRESULT error codes (e.g. `2147942402` = 0x80070002, file not found).
- Task Scheduler operational log: `Get-WinEvent -LogName 'Microsoft-Windows-TaskScheduler/Operational' -MaxEvents 50`.

## 8. Startup
```powershell
# All startup commands known to WMI (Run keys, Startup folders, etc.)
Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location, User
# Registry Run / RunOnce entries
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'; Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'; Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\RunOnce'
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\RunOnce'
# Startup folders
Get-ChildItem ([Environment]::GetFolderPath('Startup')) -Force; Get-ChildItem ([Environment]::GetFolderPath('CommonStartup')) -Force
Start-Process explorer.exe 'shell:startup'
# Task Manager startup approval state (binary values; GUI is safer for changes)
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run' -ErrorAction SilentlyContinue
# Disable a Run entry (WRITE)
Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'EntryName'
```

Notes:
- Prefer **Task Manager > Startup apps** (or Settings > Apps > Startup) to disable startup items; it preserves the entry and records `StartupApproved` state.
- Also check scheduled tasks with `AtLogOn` triggers, services set to Automatic, and `get_startup_items` (Run/RunOnce keys + both Startup folders).

## 9. Event Logs
```powershell
# Latest events from a log
Get-WinEvent -LogName System -MaxEvents 50 | Select-Object TimeCreated, Id, LevelDisplayName, ProviderName, @{N='Msg';E={($_.Message -replace '\s+',' ').Substring(0,[Math]::Min(160,($_.Message -replace '\s+',' ').Length))}}
# Filter by time, level (1=Critical, 2=Error, 3=Warning, 4=Information, 5=Verbose)
Get-WinEvent -FilterHashtable @{LogName='System'; Level=1,2; StartTime=(Get-Date).AddDays(-2)} -MaxEvents 100; Get-WinEvent -FilterHashtable @{LogName='Application'; Level=2; StartTime=(Get-Date).AddHours(-24)} -MaxEvents 50
# Filter by provider / event ID
Get-WinEvent -FilterHashtable @{LogName='Application'; ProviderName='Application Error'; Id=1000} -MaxEvents 10; Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-Kernel-Power'; Id=41} -MaxEvents 10
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'} -MaxEvents 30; Get-WinEvent -FilterHashtable @{LogName='System'; Id=41,6008,1001,1074,7031,7034} -MaxEvents 50
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-WindowsUpdateClient/Operational'} -MaxEvents 30; Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1116,1117} -MaxEvents 20
# Discover logs and providers
Get-WinEvent -ListLog * -ErrorAction SilentlyContinue | Where-Object { $_.RecordCount -gt 0 } | Sort-Object RecordCount -Descending | Select-Object -First 20 LogName, RecordCount, IsEnabled
Get-WinEvent -ListProvider * | Where-Object { $_.Name -like '*Kernel*' } | Select-Object -First 10 Name
# Filter by message text (slow; filter time/provider first)
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-3)} -MaxEvents 500 |
  Where-Object { $_.Message -match 'service|crash|timeout' } | Select-Object TimeCreated, Id, ProviderName, Message
```
```cmd
wevtutil el
wevtutil qe System /c:20 /rd:true /f:text
wevtutil qe System /c:20 /rd:true /f:text /q:"*[System[(Level=1 or Level=2)]]"
```

Common event IDs to triage:
```text
System log:
  41 (Kernel-Power)            unexpected shutdown / power loss / hard reset
  1001 (BugCheck)               blue screen stop code details
  1074                          shutdown/restart initiated by user or process
  7000/7009/7023/7031/7034      service failed or crashed
  7/11/51/153 (disk)            bad block, controller error, I/O timeout
  Display 4101                  display driver stopped responding and recovered
  WHEA-Logger 17/18/19          corrected/uncorrected hardware errors
Application log:
  1000 (Application Error)      application crash (faulting module/app)
  1026 (.NET Runtime)           unhandled .NET exception
```

Notes:
- `Get-WinEvent -FilterHashtable` is much faster than piping every event through `Where-Object`.
- Use `-Oldest` to read from the oldest event; default order is newest first.
- Clearing logs is destructive: `wevtutil cl System` (WRITE, requires admin).

## 10. Network, IP, DNS, and DHCP
```powershell
# Adapters, addresses, routes, DNS, connection profile
Get-NetAdapter | Select-Object Name, InterfaceDescription, Status, LinkSpeed, MacAddress, ifIndex; Get-NetIPConfiguration -Detailed
Get-NetIPAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, IPAddress, PrefixLength, AddressState; Get-NetRoute -DestinationPrefix '0.0.0.0/0'
Get-DnsClientServerAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, ServerAddresses; Get-NetConnectionProfile
# Listening / established connections and owning process
Get-NetTCPConnection -State Listen | Sort-Object LocalPort | Select-Object LocalAddress, LocalPort, OwningProcess, @{N='Process';E={(Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName}}
Get-NetTCPConnection -State Established | Select-Object LocalAddress, LocalPort, RemoteAddress, RemotePort, OwningProcess; Get-NetTCPConnection -LocalPort 445 -ErrorAction SilentlyContinue
Get-NetUDPEndpoint | Select-Object LocalAddress, LocalPort, OwningProcess
# Connectivity tests
Test-NetConnection 8.8.8.8; Test-NetConnection example.com -Port 443
Test-NetConnection 1.1.1.1 -TraceRoute; Resolve-DnsName example.com
Resolve-DnsName example.com -Server 8.8.8.8
# DNS cache maintenance (WRITE: clears cache; harmless)
Clear-DnsClientCache
```
```cmd
ipconfig /all
ipconfig /flushdns
ipconfig /release
ipconfig /renew
nslookup example.com
nslookup example.com 8.8.8.8
ping -n 4 8.8.8.8
tracert -d example.com
route print
netstat -ano
netstat -ano | findstr :443
netsh interface ipv4 show config
netsh interface ipv4 show dnsservers
```

DHCP details:
```powershell
Get-NetIPInterface -AddressFamily IPv4 | Select-Object InterfaceAlias, Dhcp, ConnectionState, InterfaceMetric
Get-CimInstance Win32_NetworkAdapterConfiguration -Filter 'IPEnabled=True' |
  Select-Object Description, DHCPEnabled, DHCPServer, DHCPLeaseObtained, DHCPLeaseExpires, IPAddress, DefaultIPGateway, DNSServerSearchOrder
```

Network changes (WRITE-Administrator recommended; may disconnect the network):
```powershell
# Set static DNS, then reset back to automatic/DHCP-provided DNS
Set-DnsClientServerAddress -InterfaceAlias 'Wi-Fi' -ServerAddresses ('1.1.1.1','8.8.8.8'); Set-DnsClientServerAddress -InterfaceAlias 'Wi-Fi' -ResetServerAddresses
# Adapter restart (adjust the adapter name)
Restart-NetAdapter -Name 'Wi-Fi'
# Private network profile (needed for discovery/file sharing)
Set-NetConnectionProfile -InterfaceAlias 'Wi-Fi' -NetworkCategory Private
# Back to DHCP (adjust the adapter name)
Set-NetIPInterface -InterfaceAlias 'Wi-Fi' -Dhcp Enabled
```
```cmd
netsh interface ipv4 set dnsservers name="Wi-Fi" static 1.1.1.1 primary
netsh interface ipv4 set dnsservers name="Wi-Fi" source=dhcp
netsh winsock reset
netsh int ip reset
```

Notes:
- `ipconfig /release` + `/renew` and `netsh winsock reset` / `netsh int ip reset` change network state; stack resets need a reboot.
- `Test-NetConnection host -Port 443` tests TCP reachability; ICMP ping may be blocked even when the service works.
- A VPN, proxy, hosts-file entry, or third-party firewall can override normal DNS/routing.

## 11. Wi-Fi
```powershell
# Current connection and saved profiles (netsh output is parsed/wrapped by get_wifi_profiles)
netsh wlan show interfaces; netsh wlan show profiles
netsh wlan show profile name="ProfileName"; netsh wlan show profile name="ProfileName" key=clear
netsh wlan show networks mode=bssid; netsh wlan show drivers
Get-NetAdapter -Name 'Wi-Fi' | Select-Object Name, Status, LinkSpeed, MacAddress; Get-NetAdapterStatistics -Name 'Wi-Fi'
# Connect, disconnect, export, forget (WRITE)
netsh wlan connect name="ProfileName" ssid="SSID" interface="Wi-Fi"; netsh wlan disconnect interface="Wi-Fi"
netsh wlan export profile name="ProfileName" folder="C:\Temp" key=clear; netsh wlan delete profile name="ProfileName"
```

Notes:
- `key=clear` prints the Wi-Fi password in plain text; only use it on a machine you control.
- Slow Wi-Fi triage: check `Signal`, `Receive rate`, `Transmit rate`, `Radio type`, channel congestion (`show networks mode=bssid`), driver version (`show drivers`), and whether 2.4 GHz vs 5 GHz is used.
- WLAN AutoConfig service (`Wlansvc`) must be running for `netsh wlan` and the Wi-Fi UI: `Get-Service Wlansvc`.

## 12. Firewall
```powershell
# Profiles and state (NetSecurity cmdlets may require an elevated session)
Get-NetFirewallProfile | Select-Object Name, Enabled, DefaultInboundAction, DefaultOutboundAction, LogAllowed, LogBlocked, LogFileName
Get-NetFirewallRule | Sort-Object DisplayName | Select-Object -First 20 DisplayName, Name, Direction, Action, Enabled, Profile
Get-NetFirewallRule | Where-Object { $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' -and $_.Action -eq 'Allow' } | Select-Object DisplayName, Profile
# Find rules and their ports / programs
Get-NetFirewallRule -DisplayName '*Chrome*' | Select-Object DisplayName, Name, Direction, Action, Enabled; Get-NetFirewallRule -DisplayName '*Chrome*' | Get-NetFirewallPortFilter | Select-Object Protocol, LocalPort, RemotePort
Get-NetFirewallRule -DisplayName '*Chrome*' | Get-NetFirewallApplicationFilter | Select-Object Program, Package; Get-NetFirewallPortFilter | Where-Object { $_.LocalPort -eq '3389' } | Select-Object Protocol, LocalPort
Get-NetFirewallRule -DisplayName '*Remote Desktop*' | Select-Object DisplayName, Enabled, Direction, Action
# Create / modify / remove rules (WRITE; Administrator)
New-NetFirewallRule -DisplayName 'Allow MyApp TCP 8080' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080 -Program 'C:\Apps\myapp.exe' -Profile Private
New-NetFirewallRule -DisplayName 'Block Outbound MyApp' -Direction Outbound -Action Block -Program 'C:\Apps\myapp.exe'; Set-NetFirewallRule -DisplayName 'Allow MyApp TCP 8080' -Enabled True
Disable-NetFirewallRule -DisplayName 'Allow MyApp TCP 8080'; Enable-NetFirewallRule -DisplayName 'Allow MyApp TCP 8080'
Remove-NetFirewallRule -DisplayName 'Allow MyApp TCP 8080'; Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True
```
```cmd
netsh advfirewall show allprofiles
netsh advfirewall show allprofiles state
netsh advfirewall firewall show rule name=all
netsh advfirewall firewall show rule name="Allow MyApp TCP 8080"
netsh advfirewall firewall add rule name="Allow MyApp TCP 8080" dir=in action=allow protocol=TCP localport=8080 program="C:\Apps\myapp.exe" profile=private
netsh advfirewall firewall set rule name="Allow MyApp TCP 8080" new enable=no
netsh advfirewall firewall delete rule name="Allow MyApp TCP 8080"
netsh advfirewall set allprofiles state on
netsh advfirewall set allprofiles state off
```

Firewall log (if logging is enabled):
```powershell
Get-Content 'C:\Windows\System32\LogFiles\Firewall\pfirewall.log' -Tail 40 -ErrorAction SilentlyContinue
# Enable logging (WRITE; Administrator)
Set-NetFirewallProfile -Profile Domain,Private,Public -LogBlocked True -LogAllowed True -LogFileName '%systemroot%\system32\LogFiles\Firewall\pfirewall.log'
```

Notes:
- `Get-NetFirewallRule` and `Get-NetFirewallProfile` can return "Access is denied" for standard users in some Windows builds. Use `netsh advfirewall firewall show rule name=all` / `show allprofiles` as a non-elevated fallback.
- Display names are not unique; `Get-NetFirewallRule -DisplayName` can return several rules. Use `-Name` (the unique rule name) for precise edits.
- Disabling the firewall (`state off`) is a security risk; prefer adding a scoped allow rule for the specific app/port/profile.
- Third-party security suites manage their own firewall and may ignore Windows Firewall rules.
- The `get_firewall_rules` MCP tool lists up to 50 rules with name, direction, action, enabled state, and port/protocol; filter by `name`.

## 13. Users, Groups, and Permissions
```powershell
# Current identity and privileges
whoami; whoami /user
whoami /groups; whoami /priv
[Security.Principal.WindowsIdentity]::GetCurrent().Name; ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$env:USERNAME; $env:USERDOMAIN; $env:USERPROFILE
# Local users and groups
Get-LocalUser | Select-Object Name, Enabled, LastLogon, PasswordRequired, Description; Get-LocalUser -Name 't4nv1r' | Format-List *
Get-LocalGroup | Select-Object Name, Description; Get-LocalGroupMember -Group 'Administrators'
Get-LocalGroupMember -Group 'Users'; Get-CimInstance Win32_UserAccount | Where-Object { $_.LocalAccount } | Select-Object Name, Disabled, Lockout, SID
# Create / modify / remove local accounts (WRITE)
$pw = Read-Host -AsSecureString 'New password'                  # interactive prompt
New-LocalUser -Name 'tempuser' -Password $pw -FullName 'Temp User'; New-LocalUser -Name 'tempnopass' -NoPassword
Set-LocalUser -Name 'tempuser' -Password $pw; Set-LocalUser -Name 'tempuser' -PasswordNeverExpires $true
Add-LocalGroupMember -Group 'Administrators' -Member 'tempuser'; Remove-LocalGroupMember -Group 'Administrators' -Member 'tempuser'
Disable-LocalUser -Name 'tempuser'; Enable-LocalUser -Name 'tempuser'
Remove-LocalUser -Name 'tempuser'; Rename-LocalUser -Name 'tempuser' -NewName 'tempuser2'
```
```cmd
net user
net user t4nv1r
net user tempuser *
net user tempuser /active:no
net user tempuser /active:yes
net user tempuser /add
net user tempuser /delete
net user administrator /active:yes
net localgroup
net localgroup administrators
net localgroup administrators tempuser /add
net localgroup administrators tempuser /delete
net accounts
quser
whoami /all
```

File and folder permissions:
```powershell
# Inspect ACLs (read-only)
Get-Acl 'C:\Temp\Test' | Format-List Owner, Group, AccessToString; (Get-Acl 'C:\Temp\Test').Access | Format-Table IdentityReference, FileSystemRights, AccessControlType, IsInherited, InheritanceFlags -AutoSize
icacls 'C:\Temp\Test'
# Change ACLs / ownership (WRITE; Administrator for protected files)
icacls 'C:\Temp\Test\file.txt' /grant 't4nv1r:(M)'; icacls 'C:\Temp\Test\file.txt' /remove 'tempuser'
icacls 'C:\Temp\Test\file.txt' /inheritance:e; icacls 'C:\Temp\Test\file.txt' /reset
icacls 'C:\Temp\Test' /grant 'Administrators:(OI)(CI)F' /T /C; icacls 'C:\Temp\Test' /inheritance:r /grant 'Administrators:(OI)(CI)F' /grant 'SYSTEM:(OI)(CI)F'
takeown /f 'C:\Temp\Test\file.txt'; takeown /f 'C:\Temp\Test' /r /d y
```

SMB shares (WRITE for changes; Administrator):
```powershell
Get-SmbShare | Select-Object Name, Path, Description, ConcurrentUserLimit; Get-SmbShareAccess -Name 'ShareName'
New-SmbShare -Name 'TempShare' -Path 'C:\Temp\Test' -FullAccess 't4nv1r'; Grant-SmbShareAccess -Name 'TempShare' -AccountName 'tempuser' -AccessRight Read
Revoke-SmbShareAccess -Name 'TempShare' -AccountName 'tempuser' -Force; Remove-SmbShare -Name 'TempShare' -Force
```

Notes:
- Prefer `icacls` / `takeown` for file permissions; they are the same tools used by Windows UI. `Get-Acl` / `Set-Acl` are PowerShell-native alternatives.
- Taking ownership of Windows system folders can break Windows; use only on files you need to repair and record the original ACL.
- Built-in Administrator is disabled by default; enabling it is a security risk.
- The `net user` and `net localgroup` commands are treated as critical by the `run_command` confirmation popup, even for read-only forms.
- Logon failures can be traced in the Security log (4624 success, 4625 failure, 4740 lockout) when logon auditing is enabled.

## 14. Registry
```powershell
# Read values
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' | Select-Object ProductName, DisplayVersion, CurrentBuild, UBR, EditionID; Get-ItemPropertyValue -Path 'HKCU:\Control Panel\Desktop' -Name 'Wallpaper'
Get-ChildItem 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall' |
  ForEach-Object { Get-ItemProperty $_.PSPath } | Where-Object DisplayName | Select-Object DisplayName, DisplayVersion
(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run').PSObject.Properties |
  Where-Object { $_.Name -notlike 'PS*' } | Select-Object Name, Value
Test-Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run'
# Run/RunOnce example: read one registry string
Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' -Name ProxyEnable, ProxyServer, AutoConfigURL
```
```cmd
reg query "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion" /v ProductName
reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall" /s /f "DisplayName" /d
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable
reg query "HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall" /s
reg export "HKCU\Software\MyApp" "C:\Temp\MyApp-backup.reg" /y
reg import "C:\Temp\MyApp-backup.reg"
reg add "HKCU\Software\MyApp" /v Enabled /t REG_DWORD /d 1 /f
reg delete "HKCU\Software\MyApp" /v OldValue /f
reg delete "HKCU\Software\MyApp" /f
```

PowerShell registry changes (all WRITE):
```powershell
New-Item -Path 'HKCU:\Software\MyApp' -Force; New-ItemProperty -Path 'HKCU:\Software\MyApp' -Name 'Enabled' -Value 1 -PropertyType DWord -Force
Set-ItemProperty -Path 'HKCU:\Software\MyApp' -Name 'Enabled' -Value 0; Remove-ItemProperty -Path 'HKCU:\Software\MyApp' -Name 'Enabled'
Remove-Item -Path 'HKCU:\Software\MyApp' -Recurse; New-PSDrive -PSProvider Registry -Name HKLM -Root HKEY_LOCAL_MACHINE
```

Notes:
- Hives: `HKLM` (local machine), `HKCU` (current user), `HKCR` (classes, merged view), `HKU` (users), `HKCC` (current config). PowerShell exposes `HKLM:` and `HKCU:` drives by default.
- 64-bit PowerShell writes/reads the 64-bit view of `HKLM\SOFTWARE`; 32-bit apps use `HKLM\SOFTWARE\WOW6432Node`. `reg.exe` can select a view with `/reg:64` or `/reg:32`.
- **Backup first**: `reg export "HKLM\Software\Vendor\App" C:\Temp\app-backup.reg /y` (creates a file; non-destructive). Restore with `reg import ...` (WRITE).
- There is no safe "export all of HKLM/HKCU and restore" workflow with regedit; use System Restore (`create_restore_point`) or Windows Backup for broad rollback.
- `reg add`, `reg delete`, `reg import`, `Set-ItemProperty` on HKLM/HKCU, and `New-ItemProperty` are critical and trigger the confirmation popup in `run_command`.

## 15. Group Policy
```powershell
# Refresh and report (read-only except policy refresh itself)
gpupdate /force; gpupdate /target:computer /force
gpupdate /target:user /force; gpupdate /force /boot
gpupdate /force /logoff; gpresult /r
gpresult /scope computer /r; gpresult /scope user /r
gpresult /scope computer /v; gpresult /h 'C:\Temp\gpresult.html'
gpresult /x 'C:\Temp\gpresult.xml'
# Resultant Set of Policy snap-in / Local Group Policy Editor (GUI; Pro/Enterprise/Education)
rsop.msc; gpedit.msc
secpol.msc
# Local security policy export/import (WRITE: exports file; configure modifies policy)
secedit /export /cfg 'C:\Temp\secpol.inf'; secedit /configure /db secedit.sdb /cfg 'C:\Temp\secpol.inf' /areas SECURITYPOLICY
# Group Policy module (RSAT / domain-joined; not available on Home)
Get-GPO -All | Select-Object DisplayName, Id, GpoStatus, ModificationTime; Get-GPOReport -Name 'Default Domain Policy' -ReportType Html -Path 'C:\Temp\gpo.html'
Get-GPResultantSetOfPolicy -Computer 'PC01' -User 'DOMAIN\User' -ReportType Html -Path 'C:\Temp\rsop.html'
# Policy event log and local policy folders
Get-WinEvent -LogName 'Microsoft-Windows-GroupPolicy/Operational' -MaxEvents 30; Get-ChildItem 'C:\Windows\System32\GroupPolicy' -Recurse -ErrorAction SilentlyContinue | Select-Object FullName
Get-ChildItem 'C:\Windows\System32\GroupPolicyUsers' -Recurse -ErrorAction SilentlyContinue | Select-Object FullName
```

Notes:
- Local Group Policy Editor (`gpedit.msc`) is included in Windows Pro, Enterprise, and Education, not Home. `gpupdate` still exists on Home but domain/local policy scope is limited.
- `gpupdate /force` re-applies policy; some computer policies need a restart and some user policies need sign-out/sign-in.
- For domain issues, verify DNS/DC connectivity (`nltest /dsgetdc:domain`, `gpresult /r`), then check `Microsoft-Windows-GroupPolicy/Operational`.
- `secedit /configure` can lock accounts or change security settings; export a backup first (WRITE).
- Windows Update / Store policies may be under `HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate` and `HKLM:\SOFTWARE\Policies\Microsoft\WindowsStore`; inspect with `Get-ItemProperty`, do not delete blindly.

## 16. Packages: winget, PowerShell, and Appx/MSIX
```powershell
# winget (App Installer)
winget --version; winget search vlc
winget show --id VideoLAN.VLC -e; winget list
winget upgrade; winget upgrade --include-unknown
winget install --id VideoLAN.VLC -e --accept-source-agreements --accept-package-agreements; winget install --id VideoLAN.VLC -e --scope machine --silent
winget upgrade --id VideoLAN.VLC -e --accept-source-agreements --accept-package-agreements; winget upgrade --all --include-unknown --accept-source-agreements --accept-package-agreements
winget uninstall --id VideoLAN.VLC -e; winget uninstall --name "VLC media player"
winget source list; winget source update
winget source reset --force; winget export -o 'C:\Temp\winget-packages.json' --include-versions
winget import -i 'C:\Temp\winget-packages.json' --accept-package-agreements --accept-source-agreements; winget pin list
winget pin add --id VideoLAN.VLC --blocking; winget pin remove --id VideoLAN.VLC
winget configure -f 'C:\Temp\winget-config.yaml'
```

winget notes:
- `winget install` is normal (no confirmation popup from the MCP server); `winget uninstall` is critical and triggers the Yes/No popup.
- `--accept-source-agreements --accept-package-agreements` avoids interactive prompts (important in non-interactive runs).
- Machine-scope installs and some MSI installers require an elevated (`elevated: true`) call.
- If winget is missing or broken, check `Get-AppxPackage -Name Microsoft.DesktopAppInstaller` and update "App Installer" from the Microsoft Store.
PowerShell package and module management:
```powershell
Get-PackageProvider | Select-Object Name, Version, DynamicOptions; Get-PackageSource | Select-Object Name, ProviderName, Location, Trusted
Find-Package -Name 'Newtonsoft.Json' -ProviderName NuGet -ErrorAction SilentlyContinue | Select-Object -First 5 Name, Version, ProviderName; Get-Package | Select-Object -First 20 Name, Version, ProviderName
Install-Package -Name 'Newtonsoft.Json' -ProviderName NuGet -Force                                   # WRITE (NuGet provider)
Uninstall-Package -Name 'Newtonsoft.Json' -ProviderName NuGet                                        # WRITE
Get-PSRepository
Set-PSRepository -Name 'PSGallery' -InstallationPolicy Trusted                                      # WRITE
Install-PackageProvider -Name NuGet -Force -Scope CurrentUser                                        # WRITE
Find-Module -Name PSWindowsUpdate
Install-Module -Name PSWindowsUpdate -Scope CurrentUser -Force                                       # WRITE (trusted gallery)
Import-Module PSWindowsUpdate; Get-InstalledModule | Select-Object Name, Version, Repository
Update-Module -Name PSWindowsUpdate -Force                                                           # WRITE
Uninstall-Module -Name PSWindowsUpdate -Force                                                        # WRITE
Save-Module -Name PSWindowsUpdate -Path 'C:\Temp\Modules'
```

Appx / MSIX packages:
```powershell
Get-AppxPackage | Select-Object Name, Version, InstallLocation, Status | Sort-Object Name; Get-AppxPackage -Name '*Store*'
Get-AppxPackage -Name 'Microsoft.WindowsStore' | Format-List Name, Version, InstallLocation, Status, Dependencies
Get-AppxPackage -AllUsers | Where-Object { $_.Name -like '*ZuneMusic*' }                   # -AllUsers needs admin
Get-AppxProvisionedPackage -Online | Select-Object DisplayName, PackageName, Version      # admin
Get-AppxPackage -Name 'Microsoft.WindowsTerminal' | Select-Object -ExpandProperty Dependencies
# Re-register an app for the current user (WRITE; common Store-app fix)
Get-AppxPackage -Name 'Microsoft.WindowsStore' | ForEach-Object {
  Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\AppXManifest.xml" -ErrorAction Stop
}
# Re-register all packages for the current user (WRITE; noisy errors are normal for some packages)
Get-AppxPackage -AllUsers | ForEach-Object {
  Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\AppXManifest.xml" -ErrorAction SilentlyContinue
}
Remove-AppxPackage -Package 'PackageFullName'                                               # WRITE
Remove-AppxProvisionedPackage -Online -PackageName 'PackageName' -ErrorAction SilentlyContinue   # WRITE (admin)
wsreset.exe                                                                                 # Store cache reset (WRITE-ish)
Get-WinEvent -LogName 'Microsoft-Windows-AppXDeploymentServer/Operational' -MaxEvents 20
```

Notes:
- Use the full `PackageFullName` (from `Get-AppxPackage`) with `Remove-AppxPackage`, not just the display name.
- `-AllUsers` operations require an elevated session.
- The Store app itself is `Microsoft.WindowsStore`; winget's source package is `Microsoft.DesktopAppInstaller`.
- Package operations that change the system are marked WRITE; `Remove-AppxPackage`, `Uninstall-Package`, and `winget uninstall` trigger the MCP confirmation dialog.

## 17. Windows Update and Hotfixes
```powershell
# Installed updates / hotfixes
Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 30 HotFixID, Description, InstalledOn, InstalledBy; Get-CimInstance Win32_QuickFixEngineering | Select-Object HotFixID, Description, InstalledOn, InstalledBy, Caption
wmic qfe list brief /format:table                      # legacy; wmic is removed in newer Windows 11
# Update services (Get-Service StartType is available in Windows 10/11)
Get-Service wuauserv, bits, cryptsvc, trustedinstaller, msiserver, usosvc, WaaSMedicSvc, UsoSvc -ErrorAction SilentlyContinue |
  Select-Object Name, Status, StartType, DisplayName
Get-CimInstance Win32_Service | Where-Object { $_.Name -in 'wuauserv','bits','cryptsvc','trustedinstaller','msiserver','usosvc','WaaSMedicSvc' } |
  Select-Object Name, State, StartMode, StartName, PathName
# Update history and errors (operational log)
Get-WinEvent -LogName 'Microsoft-Windows-WindowsUpdateClient/Operational' -MaxEvents 30 |
  Select-Object TimeCreated, Id, LevelDisplayName, @{N='Msg';E={($_.Message -replace '\s+',' ').Substring(0,[Math]::Min(180,($_.Message -replace '\s+',' ').Length))}}
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-WindowsUpdateClient/Operational'; Level=2} -MaxEvents 20; Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-WindowsUpdateClient'} -MaxEvents 20
# Open Windows Update settings
Start-Process 'ms-settings:windowsupdate'; Start-Process 'ms-settings:windowsupdate-history'
Start-Process 'ms-settings:windowsupdate-options'
# Installed packages in the component store (admin)
Get-WindowsPackage -Online | Select-Object PackageName, PackageState, ReleaseType, InstallTime | Sort-Object InstallTime -Descending | Select-Object -First 30
Get-WindowsPackage -Online | Where-Object { $_.PackageState -notin 'Installed','Superseded' } | Select-Object PackageName, PackageState
# Update log collection (WRITE: creates a merged log file; admin)
Get-WindowsUpdateLog -LogPath 'C:\Temp\WindowsUpdate.log'
```

Reset Windows Update components (WRITE; Administrator; these are the standard repair steps-run only when update errors persist):
```powershell
Stop-Service wuauserv, bits, cryptsvc, msiserver -Force -ErrorAction SilentlyContinue; Rename-Item "$env:SystemRoot\SoftwareDistribution" "SoftwareDistribution.old" -ErrorAction SilentlyContinue
Rename-Item "$env:SystemRoot\System32\catroot2" "catroot2.old" -ErrorAction SilentlyContinue; Start-Service cryptsvc, bits, wuauserv -ErrorAction SilentlyContinue
Start-Service msiserver -ErrorAction SilentlyContinue
# WinHTTP proxy reset if updates fail behind a proxy (WRITE; admin)
netsh winhttp reset proxy
# System file / component store repair (WRITE; admin; may take 10-30 minutes)
DISM /Online /Cleanup-Image /RestoreHealth; sfc /scannow
```
```cmd
net stop wuauserv
net stop bits
net stop cryptsvc
net stop msiserver
ren C:\Windows\SoftwareDistribution SoftwareDistribution.old
ren C:\Windows\System32\catroot2 catroot2.old
net start cryptsvc
net start bits
net start wuauserv
net start msiserver
DISM /Online /Cleanup-Image /CheckHealth
DISM /Online /Cleanup-Image /ScanHealth
DISM /Online /Cleanup-Image /RestoreHealth
sfc /scannow
```

Rollback / remove an update (WRITE; Administrator):
```powershell
# Find removable package names (KB mapping is in PackageName sometimes, otherwise use update history)
Get-WindowsPackage -Online | Where-Object { $_.PackageName -match 'KB5034441' -or $_.ReleaseType -eq 'Update' } |
  Select-Object PackageName, PackageState, ReleaseType, InstallTime
# Remove a specific package online (works only if Windows allows removing it while running)
Remove-WindowsPackage -Online -PackageName 'Package_for_RollupFix~31bf3856ad364e35~amd64~~19041.1234.1.5'
# Remove an update with wusa (when offered in Settings > Update history > Uninstall updates)
wusa /uninstall /kb:5034441
# Offline removal from WinRE (boot into Recovery > Command Prompt; adjust the Windows drive letter)
DISM /Image:C:\ /Remove-Package /PackageName:Package_for_RollupFix~31bf3856ad364e35~amd64~~19041.1234.1.5
```
```cmd
wusa /uninstall /kb:5034441
DISM /Online /Get-Packages
DISM /Online /Remove-Package /PackageName:Package_for_RollupFix~31bf3856ad364e35~amd64~~19041.1234.1.5
DISM /Online /Cleanup-Image /StartComponentCleanup
```

Notes:
- The latest cumulative update often cannot be removed from the running OS. Use **Settings > Windows Update > Update history > Uninstall updates** first; if unavailable, use WinRE offline `DISM /Image:C:\ /Remove-Package ...` or roll back via System Restore.
- `Get-WindowsUpdateLog` creates a plain-text log from ETW; it can take a minute and needs admin.
- Deleting `SoftwareDistribution` removes downloaded update cache; Windows re-downloads updates on next scan.
- `catroot2` is rebuilt automatically; do not delete it without stopping `cryptsvc` first.
- `DISM /Online /Cleanup-Image /StartComponentCleanup` removes superseded components (WRITE; can take time; after it, installed updates can no longer be uninstalled).
- `UsoClient` / `wuauclt` detection commands are legacy and no longer reliably trigger scans on current Windows 10/11; use Settings or the Update Orchestrator. Do not rely on `wuauclt /detectnow`.
- `CheckHealth` and `ScanHealth` are read-only checks; `RestoreHealth` repairs (WRITE).

## 18. Drivers and Devices
```powershell
# Problem devices (Status Error/Unknown, or non-zero ConfigManagerErrorCode)
Get-PnpDevice | Where-Object { $_.Status -eq 'Error' -or $_.Status -eq 'Unknown' } | Sort-Object Status, Class, FriendlyName | Format-Table Status, Class, FriendlyName, InstanceId -AutoSize
Get-PnpDevice | Where-Object { $_.Status -ne 'OK' } | Select-Object Status, Class, FriendlyName, InstanceId
Get-CimInstance Win32_PnPEntity | Where-Object { $_.ConfigManagerErrorCode -ne 0 } | Select-Object Name, ConfigManagerErrorCode, Status, PNPDeviceID, Service
# Devices by class
Get-PnpDevice -Class Display | Select-Object Status, FriendlyName, InstanceId
Get-PnpDevice -Class Net, USB, Bluetooth, Camera, Printer, Image, AudioEndpoint, MEDIA, HIDClass, DiskDrive, Monitor -ErrorAction SilentlyContinue | Select-Object Status, Class, FriendlyName, InstanceId
# Driver details for a device
$id = 'USB\VID_1234&PID_5678\SERIAL'; Get-PnpDevice -InstanceId $id | Format-List *
Get-PnpDeviceProperty -InstanceId $id -KeyName 'DEVPKEY_Device_DriverVersion','DEVPKEY_Device_DriverDate','DEVPKEY_Device_DriverProvider','DEVPKEY_Device_DriverInfPath','DEVPKEY_Device_ProblemCode' -ErrorAction SilentlyContinue
Get-CimInstance Win32_PnPSignedDriver | Where-Object { $_.DeviceClass -eq 'DISPLAY' -or $_.DeviceName -like '*Bluetooth*' } |
  Select-Object DeviceName, DriverVersion, DriverDate, Manufacturer, InfName, IsSigned
# Device problem codes and events
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-UserPnp'} -MaxEvents 20; Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-Kernel-PnP'} -MaxEvents 20
```
```cmd
driverquery /v /fo csv
driverquery /si
pnputil /enum-drivers
pnputil /enum-devices /connected
pnputil /enum-devices /problem
pnputil /scan-devices
```

Driver changes (WRITE; Administrator):
```powershell
# Export third-party drivers as backup
Export-WindowsDriver -Online -Destination 'C:\Temp\DriverBackup'; pnputil /export-driver * 'C:\Temp\DriverBackup'
# Add / install a driver package (.inf)
pnputil /add-driver 'C:\Drivers\*.inf' /install /subdirs; pnputil /add-driver 'C:\Drivers\netcard.inf' /install
# Remove an OEM driver package (find oemNN.inf with pnputil /enum-drivers first)
pnputil /delete-driver oem12.inf /uninstall /force
# Disable / enable a device
Disable-PnpDevice -InstanceId 'USB\VID_1234&PID_5678\SERIAL' -Confirm:$false; Enable-PnpDevice -InstanceId 'USB\VID_1234&PID_5678\SERIAL' -Confirm:$false
# Remove a device (replug / rescan afterwards)
pnputil /remove-device 'USB\VID_1234&PID_5678\SERIAL'
```

GUI tools: `devmgmt.msc` (Device Manager), `hdwwiz.exe` (Add Hardware wizard), `dxdiag` (DirectX diagnostics), `msinfo32` (System Information). Driver rollback is available in Device Manager > device > Properties > Driver > Roll Back Driver.
Notes:
- `pnputil /enum-devices` is available on current Windows 10/11 builds; on old builds use `Get-PnpDevice`.
- Disconnecting a device and reconnecting it, or `pnputil /scan-devices`, often resolves stale Unknown/Error states for USB/Bluetooth devices.
- Do not delete unknown system devices (firmware, virtual, software) just because their status is Unknown; only act on devices with Error status or a real malfunction.
- For driver crashes, check `Get-WinEvent -LogName System` around the crash time for `Display`, `nvlddmkm`, `amdkmdag`, `amdwddmg`, `igfx`, `WHEA-Logger`, and `Kernel-PnP` events.

## 19. Printers and Scanners
```powershell
# Printers, ports, drivers, jobs
Get-Printer | Select-Object Name, DriverName, PortName, Shared, Published, PrinterStatus; Get-Printer | Where-Object { $_.Name -eq 'Microsoft Print to PDF' } | Format-List *
Get-PrinterPort | Select-Object Name, Description, PrinterHostAddress, PortNumber; Get-PrinterDriver | Select-Object Name, Manufacturer, DriverVersion, PrinterEnvironment
Get-PrintJob -PrinterName 'PrinterName'; Get-PrintJob -PrinterName 'PrinterName' | Select-Object ID, DocumentName, JobStatus, SubmittedTime, PagesPrinted, Size
Get-PrintConfiguration -PrinterName 'PrinterName'; Get-PrinterProperty -PrinterName 'PrinterName' | Select-Object PropertyName, Value
# Spooler service and dependencies
Get-Service Spooler | Format-List Name, Status, StartType, DependentServices, RequiredServices; Get-CimInstance Win32_Service -Filter "Name='Spooler'" | Select-Object Name, State, StartMode, StartName, PathName
# Print service logs
Get-WinEvent -LogName 'Microsoft-Windows-PrintService/Operational' -MaxEvents 20 -ErrorAction SilentlyContinue; Get-WinEvent -LogName 'Microsoft-Windows-PrintService/Admin' -MaxEvents 20 -ErrorAction SilentlyContinue
# Scanners (WIA) and imaging devices
Get-Service stisvc | Select-Object Name, Status, StartType, DisplayName; Get-PnpDevice -Class Image, Printer -ErrorAction SilentlyContinue | Select-Object Status, Class, FriendlyName, InstanceId
Get-CimInstance Win32_PnPEntity | Where-Object { $_.Name -match 'Scanner|Imaging|MFP|Printer' } | Select-Object Name, Status, ConfigManagerErrorCode; Get-AppxPackage *Scan* | Select-Object Name, Version, Status
Test-NetConnection 192.168.1.50 -Port 9100; Test-NetConnection 192.168.1.50 -Port 631
```

Fix / change printers (WRITE; most need Administrator):
```powershell
Restart-Service Spooler -Force; Start-Service Spooler
Set-Service Spooler -StartupType Automatic; Start-Service stisvc
Set-Service stisvc -StartupType Manual
# Cancel all jobs on one printer
Get-PrintJob -PrinterName 'PrinterName' | Remove-PrintJob
# Clear the spool folder when jobs are stuck (stop spooler first)
Stop-Service Spooler -Force; Remove-Item 'C:\Windows\System32\spool\PRINTERS\*' -Force -ErrorAction SilentlyContinue
Start-Service Spooler
# Add a standard TCP/IP printer port and printer (driver must already exist in Get-PrinterDriver)
Add-PrinterPort -Name 'IP_192.168.1.50' -PrinterHostAddress '192.168.1.50'; Add-Printer -Name 'OfficePrinter' -DriverName 'Microsoft PS Class Driver' -PortName 'IP_192.168.1.50'
Set-Printer -Name 'OfficePrinter' -Shared $true -ShareName 'OfficePrinter'; Remove-Printer -Name 'OldPrinter'
```
```cmd
wmic printer get Name,Default,PrinterStatus    # legacy wmic; use Get-Printer instead
rundll32 printui.dll,PrintUIEntry /?
```

Notes:
- A printer showing `Normal` but not printing usually means a stuck job, wrong port, offline device, or driver issue. Check jobs, port reachability, and spooler logs.
- `Get-PrintJob` can fail with access denied for other users' jobs on a standard account; an empty list is not always proof of no jobs.
- For scanners, the WIA service name is `stisvc`; many MFPs also need vendor software or a network scan-to-folder setup.
- PrintNightmare hardening may block unsigned/legacy printer drivers; use a signed driver package from the manufacturer.

## 20. Audio and Display
```powershell
# Audio hardware and services
Get-CimInstance Win32_SoundDevice | Select-Object Name, Status, Manufacturer, DeviceID, ConfigManagerErrorCode
Get-PnpDevice | Where-Object { $_.Class -in 'AudioEndpoint','MEDIA','Sound' } | Sort-Object Class, FriendlyName | Select-Object Status, Class, FriendlyName, InstanceId
Get-Service Audiosrv, AudioEndpointBuilder | Select-Object Name, Status, StartType, DisplayName; Get-CimInstance Win32_Service | Where-Object { $_.Name -in 'Audiosrv','AudioEndpointBuilder' } | Select-Object Name, State, StartMode, PathName
# Display adapters, monitors, driver, current mode
Get-CimInstance Win32_VideoController | Select-Object Name, Status, DriverVersion, DriverDate, VideoProcessor, CurrentHorizontalResolution, CurrentVerticalResolution, CurrentRefreshRate, ConfigManagerErrorCode
Get-PnpDevice -Class Display, Monitor -ErrorAction SilentlyContinue | Select-Object Status, Class, FriendlyName, InstanceId; Get-CimInstance Win32_DesktopMonitor | Select-Object Name, ScreenWidth, ScreenHeight, Availability
Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID -ErrorAction SilentlyContinue | Select-Object InstanceName, Active
# Display / GPU crash events (4101 = driver stopped responding and recovered)
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Display'} -MaxEvents 20
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-3)} -MaxEvents 500 |
  Where-Object { $_.ProviderName -match 'Display|nvlddmkm|amdkmdag|amdwddmg|igfx|WHEA-Logger' } |
  Select-Object TimeCreated, Id, ProviderName, @{N='Msg';E={($_.Message -replace '\s+',' ').Substring(0,[Math]::Min(160,($_.Message -replace '\s+',' ').Length))}}
# DirectX diagnostics to a text file (WRITE: creates file), then read it
dxdiag /t 'C:\Temp\dxdiag.txt'
```

Fix audio/display (WRITE; Administrator where noted):
```powershell
Restart-Service Audiosrv -Force; Start-Service AudioEndpointBuilder
Set-Service Audiosrv -StartupType Automatic; Set-Service AudioEndpointBuilder -StartupType Automatic
Start-Process 'mmsys.cpl'          # Sound control panel (GUI)
Start-Process 'ms-settings:display'; Start-Process 'devmgmt.msc'
# Re-enable a PnP audio/display device (find InstanceId first)
Enable-PnpDevice -InstanceId 'HDAUDIO\FUNC_01&VEN_10EC&DEV_0256\SERIAL' -Confirm:$false
```

Notes:
- `Restart-Service Audiosrv` restarts the Windows Audio service; if it fails, start its dependency `AudioEndpointBuilder` first.
- Check the default playback/recording device in `mmsys.cpl` > Playback/Recording; disabled devices are hidden until right-click > Show Disabled Devices.
- For display driver crashes (TDR / Event 4101), roll back or clean-install the GPU driver from the vendor (AMD/NVIDIA/Intel), check temperatures/power, and run `sfc /scannow` + `DISM /RestoreHealth` if crashes continue.
- `Win+Ctrl+Shift+B` restarts the graphics driver stack (screen flashes; no reboot). `dxdiag` shows driver version, WHQL status, and notes.
- Black screen issues often need Safe Mode or WinRE; see the troubleshooting playbooks.

## 21. Power and Battery
```powershell
# Power settings (read-only)
powercfg /a; powercfg /list
powercfg /getactivescheme; powercfg /lastwake
powercfg /devicequery wake_armed
powercfg /requests                                      # Administrator recommended
Get-CimInstance -Namespace root\cimv2\power -ClassName Win32_PowerPlan -ErrorAction SilentlyContinue | Select-Object ElementName, IsActive, InstanceID
Get-CimInstance Win32_Battery | Select-Object Name, BatteryStatus, EstimatedChargeRemaining, DesignVoltage, EstimatedRunTime
# Battery capacity / cycle data (WMI battery classes; best effort)
Get-CimInstance -Namespace root\wmi -ClassName BatteryStaticData -ErrorAction SilentlyContinue | Select-Object DeviceName, ManufactureName, DesignedCapacity, Chemistry
Get-CimInstance -Namespace root\wmi -ClassName BatteryFullChargedCapacity -ErrorAction SilentlyContinue | Select-Object DeviceName, FullChargedCapacity
Get-CimInstance -Namespace root\wmi -ClassName BatteryCycleCount -ErrorAction SilentlyContinue | Select-Object DeviceName, CycleCount
# Battery report (WRITE: creates HTML/XML report; no admin needed)
powercfg /batteryreport /output 'C:\Temp\battery-report.html'; powercfg /batteryreport /output 'C:\Temp\battery-report.xml' /xml
# Energy and sleep study (WRITE: create reports; run as Administrator for best results)
powercfg /energy /output 'C:\Temp\energy-report.html' /duration 60; powercfg /sleepstudy /output 'C:\Temp\sleepstudy.html'
# Power events
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-Kernel-Power'; Id=41,42,107} -MaxEvents 20
Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-Power-Troubleshooter'; Id=1} -MaxEvents 10
```

Change power settings (WRITE; Administrator for hibernate/sleep changes):
```powershell
powercfg /setactive SCHEME_GUID; powercfg /change monitor-timeout-ac 10
powercfg /change standby-timeout-ac 30; powercfg /change monitor-timeout-dc 3
powercfg /change standby-timeout-dc 10; powercfg /hibernate on
powercfg /hibernate off; powercfg /deviceenablewake 'HID Keyboard Device'
powercfg /devicedisablewake 'HID Keyboard Device'; shutdown /h
```

Notes:
- Battery health = full charge capacity / design capacity. A battery below roughly 60-70% of design capacity or with swelling should be replaced; `get_battery_health` produces this summary.
- Plugged-in laptops on "Balanced" with high brightness and dGPU apps drain/temperature faster; use `powercfg /energy` to find devices/apps blocking low-power states (marked "USB selective suspend" or "Processor power management").
- `powercfg /lastwake` and Kernel-Power event 107/42 help diagnose unexpected wake from sleep.
- Kernel-Power event 41 means Windows did not shut down cleanly (power loss, hard freeze, or forced power-off), not necessarily a power supply failure by itself; check BugCheck 1001 and WHEA events.
- `shutdown /h` hibernates; it fails if hibernation is disabled (`powercfg /hibernate on` first, which also controls Fast Startup).

## 22. Microsoft Defender and Security
```powershell
# Defender status (some environments deny access to standard users)
Get-MpComputerStatus | Format-List AntivirusEnabled, RealTimeProtectionEnabled, BehaviorMonitorEnabled, AntispywareEnabled, IsTamperProtected, AntivirusSignatureVersion, AntivirusSignatureLastUpdated, AntivirusSignatureAge, QuickScanStartTime, QuickScanEndTime, FullScanStartTime, FullScanEndTime
Get-MpComputerStatus | Select-Object AMServiceEnabled, AntivirusEnabled, RealTimeProtectionEnabled, IoavProtectionEnabled, OnAccessProtectionEnabled, NISEnabled, AntivirusSignatureAge
# Preferences / exclusions
Get-MpPreference | Select-Object DisableRealtimeMonitoring, PUAProtection, MAPSReporting, SubmitSamplesConsent, ExclusionPath, ExclusionProcess, ExclusionExtension
Get-MpPreference | Format-List ExclusionPath, ExclusionProcess, ExclusionExtension
# Detections and threats
Get-MpThreatDetection | Sort-Object InitialDetectionTime -Descending | Select-Object -First 20 InitialDetectionTime, ThreatID, ThreatStatusID, ProcessName, ActionSuccess, Resources
Get-MpThreat | Select-Object ThreatName, SeverityID, IsActive, Resources, ThreatID; Get-WinEvent -LogName 'Microsoft-Windows-Windows Defender/Operational' -MaxEvents 30
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1116,1117} -MaxEvents 20
# Registered security products (Windows Security Center)
Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct | Select-Object displayName, productState, pathToSignedProductExe, timestamp
# Executable signature check
Get-AuthenticodeSignature 'C:\Windows\System32\notepad.exe' | Select-Object Status, StatusMessage, SignerCertificate; Get-FileHash 'C:\Windows\System32\notepad.exe' -Algorithm SHA256
# Execution policy (effective values by scope)
Get-ExecutionPolicy -List
```

Defender actions (WRITE where noted; Administrator; Tamper Protection can block changes):
```powershell
Start-MpScan -ScanType QuickScan; Start-MpScan -ScanType FullScan
Start-MpScan -ScanType CustomScan -ScanPath 'C:\Users\t4nv1r\Downloads'; Update-MpSignature
Start-MpWDOScan                                      # offline scan in WinRE; restarts PC
& "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" -Scan -ScanType 1   # quick scan via CLI
& "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" -SignatureUpdate; Set-MpPreference -DisableRealtimeMonitoring $false
Set-MpPreference -PUAProtection Enabled; Add-MpPreference -ExclusionPath 'C:\Apps\MyApp'
Add-MpPreference -ExclusionProcess 'C:\Apps\MyApp\myapp.exe'; Remove-MpPreference -ExclusionPath 'C:\Apps\MyApp'
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned; Set-ExecutionPolicy -Scope LocalMachine -ExecutionPolicy RemoteSigned
```
```cmd
sc query WinDefend
sc query wscsvc
sc query SecurityHealthService
powershell -NoProfile -Command "Get-MpComputerStatus | Format-List"
```

Notes:
- Tamper Protection (`IsTamperProtected: True`) blocks script-based changes to real-time protection and some preferences. Change those in **Windows Security** GUI if a policy denies `Set-MpPreference`.
- Registry-based exclusions added by malware are a common attack; review `ExclusionPath` / `ExclusionProcess` before trusting a machine.
- `Get-MpThreatDetection` may show old resolved threats; correlate `InitialDetectionTime` with user reports.
- Event IDs 1116 (malware detected) and 1117 (action taken) are the main Defender operational events; 5007 records configuration changes.
- `Set-ExecutionPolicy` is critical in the MCP server and triggers the Yes/No confirmation popup.
- The offline scan (`Start-MpWDOScan`) reboots Windows and can take 15+ minutes; save work first.

## 23. BitLocker
```powershell
# Status (Administrator; BitLocker cmdlets are not on Windows Home)
Get-BitLockerVolume | Select-Object MountPoint, VolumeStatus, ProtectionStatus, EncryptionPercentage, EncryptionMethod, LockStatus, AutoUnlockEnabled, KeyProtector; Get-BitLockerVolume -MountPoint 'C:' | Format-List *
(Get-BitLockerVolume -MountPoint 'C:').KeyProtector | Select-Object KeyProtectorType, KeyProtectorId, RecoveryPassword
(Get-BitLockerVolume -MountPoint 'C:').KeyProtector | Where-Object KeyProtectorType -eq 'RecoveryPassword' | Select-Object KeyProtectorId, RecoveryPassword
# CIM alternative (Administrator)
Get-CimInstance -Namespace root\cimv2\security\microsoftvolumeencryption -ClassName Win32_EncryptableVolume -ErrorAction SilentlyContinue | Select-Object DriveLetter, ProtectionStatus, ConversionStatus, EncryptionMethod, EncryptionPercentage
```
```cmd
manage-bde -status
manage-bde -status C:
manage-bde -protectors -get C:
```

BitLocker changes (WRITE; Administrator; save recovery keys first):
```powershell
Enable-BitLocker -MountPoint 'C:' -EncryptionMethod XtsAes256 -UsedSpaceOnly -TpmProtector; Add-BitLockerKeyProtector -MountPoint 'C:' -RecoveryPasswordProtector
Remove-BitLockerKeyProtector -MountPoint 'C:' -KeyProtectorId '{GUID}'; Suspend-BitLocker -MountPoint 'C:' -RebootCount 1
Resume-BitLocker -MountPoint 'C:'
Disable-BitLocker -MountPoint 'C:'                     # decrypts the volume
Backup-BitLockerKeyProtector -MountPoint 'C:' -KeyProtectorId '{GUID}'   # domain/AD backup only
```
```cmd
manage-bde -on C: -recoverypassword
manage-bde -protectors -add C: -recoverypassword
manage-bde -protectors -delete C: -id {GUID}
manage-bde -protectors -disable C: -rebootcount 1
manage-bde -protectors -enable C:
manage-bde -off C:
manage-bde -unlock E: -recoverypassword 000000-000000-000000-000000-000000-000000-000000-000000
manage-bde -lock E: -forcedismount
```

Notes:
- Always back up the 48-digit recovery password (Microsoft account, Entra ID, AD, or printed/securely stored) before changing TPM, BIOS/UEFI, Secure Boot, or boot order. Firmware changes can trigger a recovery prompt.
- `manage-bde -status` and `Get-BitLockerVolume` require elevation in most configurations; the `get_bitlocker_status` tool reports "not available" when access is denied.
- `Suspend-BitLocker` is for temporarily bypassing protection (e.g., firmware update); `Resume-BitLocker` re-enables it. Use `-RebootCount 1` so it re-enables after one restart.
- `Disable-BitLocker` decrypts the whole volume and can take a long time; do not interrupt it.
- Windows Home may offer "Device encryption" (Settings > Privacy & security > Device encryption) rather than full BitLocker management; recovery key is in the Microsoft account.
- Data recovery from a damaged BitLocker volume uses `repair-bde` (advanced, write a new volume; not for a booting OS volume without WinRE/another PC).

## 24. System Restore and Repair
```powershell
# List restore points and protection status
Get-ComputerRestorePoint | Select-Object SequenceNumber, Description, CreationDate, CreationTime, EventType, RestorePointType; Get-ComputerRestorePoint | Format-Table SequenceNumber, Description, CreationTime, EventType
Get-CimInstance -Namespace root\default -ClassName SystemRestore -ErrorAction SilentlyContinue | Select-Object SequenceNumber, Description, CreationTime; vssadmin list shadows
vssadmin list shadowstorage; vssadmin list writers
Get-Service VSS, swprv, winmgmt | Select-Object Name, Status, StartType
# Create / enable / restore (WRITE; Administrator)
Checkpoint-Computer -Description 'Before LM Studio fix' -RestorePointType MODIFY_SETTINGS; Enable-ComputerRestore -Drive 'C:\'
Disable-ComputerRestore -Drive 'C:\'; Restore-Computer -RestorePoint 12 -Confirm:$false
```

System Restore GUI and frequency:
```powershell
Start-Process 'SystemPropertiesProtection.exe'; Start-Process 'rstrui.exe'
# Allow more than one restore point per 24 hours (WRITE):
New-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore' -Name 'SystemRestorePointCreationFrequency' -Value 0 -PropertyType DWord -Force
```

System file and component store repair (WRITE; Administrator; run one at a time, may take 10-30 minutes):
```powershell
# 1. Check and repair protected system files
sfc /verifyonly; sfc /scannow
sfc /scanfile=C:\Windows\System32\kernel32.dll
# Review SFC results in the CBS log
Select-String -Path 'C:\Windows\Logs\CBS\CBS.log' -Pattern '\[SR\]' | Select-Object -Last 30
# 2. Check and repair the component store
DISM /Online /Cleanup-Image /CheckHealth; DISM /Online /Cleanup-Image /ScanHealth
DISM /Online /Cleanup-Image /RestoreHealth; DISM /Online /Cleanup-Image /AnalyzeComponentStore
DISM /Online /Cleanup-Image /StartComponentCleanup; DISM /Online /Cleanup-Image /StartComponentCleanup /ResetBase
# 3. File system check (see section 4)
chkdsk C: /scan; Repair-Volume -DriveLetter C -Scan
# 4. Optional Windows features
Get-WindowsOptionalFeature -Online | Where-Object { $_.State -eq 'Enabled' } | Select-Object FeatureName, State
Enable-WindowsOptionalFeature -Online -FeatureName NetFx3 -All -NoRestart     # WRITE
DISM /Online /Enable-Feature /FeatureName:NetFx3 /All /NoRestart              # WRITE
```
```cmd
sfc /scannow
DISM /Online /Cleanup-Image /CheckHealth
DISM /Online /Cleanup-Image /ScanHealth
DISM /Online /Cleanup-Image /RestoreHealth
DISM /Online /Cleanup-Image /StartComponentCleanup
findstr /c:"[SR]" C:\Windows\Logs\CBS\CBS.log
```

Notes:
- `Checkpoint-Computer` is limited to one restore point per 24 hours by default and requires System Protection enabled on the system drive. `create_restore_point` handles the confirmation, elevation, and manual steps if it fails.
- `Checkpoint-Computer -RestorePointType` values: `APPLICATION_INSTALL`, `APPLICATION_UNINSTALL`, `DEVICE_DRIVER_INSTALL`, `MODIFY_SETTINGS`, `CANCELLED_OPERATION`.
- `SFC` reads `C:\Windows\Logs\CBS\CBS.log`; `DISM` logs to `C:\Windows\Logs\DISM\dism.log`. If `RestoreHealth` fails with source errors, specify a matching Windows ISO source: `DISM /Online /Cleanup-Image /RestoreHealth /Source:E:\sources\install.wim /Index:1 /LimitAccess` (adjust path/index).
- `DISM /StartComponentCleanup /ResetBase` permanently removes superseded components and prevents uninstalling existing updates; skip `/ResetBase` if rollback ability matters.
- `Restore-Computer` restarts Windows immediately. Verify the `SequenceNumber` from `Get-ComputerRestorePoint` first; save open work. Some systems require `-Confirm:$false` or will prompt.
- System Restore does not back up personal files; it restores system files, drivers, registry, and some installed apps. It does not fix hardware or boot-loader damage.

## 25. Boot and Recovery
```powershell
# Boot configuration (read-only)
bcdedit /enum; bcdedit /enum '{default}'
bcdedit /enum all
bcdedit /enum firmware                                 # UEFI firmware entries (Administrator)
bcdedit /v
# Recovery environment status
reagentc /info; Get-Volume | Where-Object { $_.FileSystem -eq 'FAT32' -or $_.FileSystemLabel -match 'Recovery|WINRE|EFI' } | Select-Object DriveLetter, FileSystemLabel, FileSystem, Size, SizeRemaining
Get-Partition | Where-Object { $_.Type -match 'Recovery|System|Reserved' } | Select-Object DiskNumber, PartitionNumber, DriveLetter, Type, Size, IsActive, IsBoot, IsSystem
# Boot / shutdown history events
Get-WinEvent -FilterHashtable @{LogName='System'; Id=12,13,41,6008,1001,1074} -MaxEvents 30 |
  Select-Object TimeCreated, Id, ProviderName, @{N='Msg';E={($_.Message -replace '\s+',' ').Substring(0,[Math]::Min(160,($_.Message -replace '\s+',' ').Length))}}
Get-CimInstance Win32_OperatingSystem | Select-Object LastBootUpTime
# Boot to Advanced Startup / WinRE (WRITE: restarts the PC)
shutdown /r /o /t 0
# Reboot / shutdown / abort (WRITE; critical)
shutdown /r /t 0; shutdown /r /t 0 /f
shutdown /s /t 0; shutdown /a
```

Boot configuration changes (WRITE; Administrator; critical-back up BCD first):
```powershell
bcdedit /export 'C:\Temp\BCD-Backup'; bcdedit /import 'C:\Temp\BCD-Backup'
bcdedit /timeout 5; bcdedit /set '{bootmgr}' displaybootmenu yes
bcdedit /set '{default}' bootmenupolicy standard; bcdedit /set '{default}' safeboot minimal
bcdedit /set '{default}' safeboot network; bcdedit /deletevalue '{default}' safeboot
reagentc /enable; reagentc /disable
reagentc /boottore
```

WinRE / Recovery Environment commands (run in **Repair your computer > Troubleshoot > Advanced options > Command Prompt**; drive letters may differ-check with `diskpart` > `list volume`):
```cmd
bcdedit /enum
bootrec /fixmbr
bootrec /fixboot
bootrec /scanos
bootrec /rebuildbcd
bcdboot C:\Windows /s S: /f UEFI
chkdsk C: /f /r
sfc /scannow /offbootdir=C:\ /offwindir=C:\Windows
DISM /Image:C:\ /Cleanup-Image /ScanHealth
DISM /Image:C:\ /Cleanup-Image /RestoreHealth
DISM /Image:C:\ /Cleanup-Image /RevertPendingActions
notepad
wpeutil reboot
```

Notes:
- Changing BCD settings or firmware can trigger a BitLocker recovery prompt on next boot; have the recovery key ready.
- Safe Mode via `bcdedit`: set `safeboot minimal`, reboot, then run `bcdedit /deletevalue '{default}' safeboot` and reboot normally. `msconfig` > Boot > Safe boot is the GUI alternative. Windows may automatically exit Safe Mode after you remove the setting.
- `bootrec` works best in Windows RE on BIOS/MBR systems; on UEFI systems `bcdboot` is usually required to rebuild boot files, and `bootrec /fixboot` may return "Access is denied" unless run from matching WinRE architecture.
- If `reagentc /info` shows WinRE disabled, `reagentc /enable` re-registers it from `C:\Windows\System32\Recovery\Winre.wim` (Administrator).
- Recovery options: Settings > System > Recovery (Reset this PC, Advanced startup), `shutdown /r /o /t 0`, Shift+Restart, or Windows installation USB > Repair your computer. WinRE includes Startup Repair, System Restore, Uninstall Updates, Startup Settings (Safe Mode), Command Prompt, and Reset this PC.
- `bootrec /rebuildbcd` asks to add installations; answer `Y` if the Windows installation is found.
- If boot is broken, the repair assistant running inside Windows cannot fix it directly; it should give exact WinRE steps and what to report back.

## 26. WMI and CIM
```powershell
# Core CIM queries (modern replacement for Get-WmiObject / wmic)
Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, LastBootUpTime; Get-CimInstance Win32_ComputerSystem | Select-Object Name, Manufacturer, Model, TotalPhysicalMemory
Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors; Get-CimInstance Win32_PhysicalMemory | Select-Object BankLabel, Capacity, Speed, Manufacturer, PartNumber
Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Select-Object DeviceID, VolumeName, FileSystem, Size, FreeSpace; Get-CimInstance Win32_DiskDrive | Select-Object Index, Model, InterfaceType, MediaType, Size, Status
Get-CimInstance Win32_NetworkAdapterConfiguration -Filter 'IPEnabled=True' | Select-Object Description, IPAddress, DefaultIPGateway, DNSServerSearchOrder, DHCPEnabled, DHCPServer
Get-CimInstance Win32_Service | Select-Object Name, State, StartMode, StartName, PathName, ProcessId; Get-CimInstance Win32_QuickFixEngineering | Select-Object HotFixID, Description, InstalledOn
Get-CimInstance Win32_PnPEntity | Where-Object { $_.ConfigManagerErrorCode -ne 0 } | Select-Object Name, ConfigManagerErrorCode, Status, PNPDeviceID; Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location, User
Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion, ReleaseDate, SerialNumber
# WQL queries and class discovery
Get-CimInstance -Query "SELECT Name, ProcessId, WorkingSetSize FROM Win32_Process WHERE Name='explorer.exe'"; Get-CimClass -ClassName Win32_*Disk*
Get-CimClass -Namespace root\wmi -ClassName *Battery*; Get-CimClass -Namespace root\SecurityCenter2 -ErrorAction SilentlyContinue
# Namespaces used by this reference
Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_FailurePredictStatus -ErrorAction SilentlyContinue
Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID -ErrorAction SilentlyContinue | Select-Object InstanceName, Active
Get-CimInstance -Namespace root\cimv2\power -ClassName Win32_PowerPlan -ErrorAction SilentlyContinue | Select-Object ElementName, IsActive
Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct | Select-Object displayName, productState
Get-CimInstance -Namespace root\default -ClassName SystemRestore -ErrorAction SilentlyContinue | Select-Object SequenceNumber, Description, CreationTime
# Methods and associations
Invoke-CimMethod -InputObject (Get-CimInstance Win32_Process -Filter "ProcessId=$PID") -MethodName GetOwner; Get-CimInstance Win32_Process -Filter "Name='explorer.exe'" | Invoke-CimMethod -MethodName GetOwner
$svc = Get-CimInstance Win32_Service -Filter "Name='Spooler'"; Get-CimAssociatedInstance -InputObject $svc -Association Win32_DependentService -ErrorAction SilentlyContinue
Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = 'notepad.exe' }   # launches a process
# Reliability data (same source as Reliability Monitor)
Get-CimInstance Win32_ReliabilityRecords -ErrorAction SilentlyContinue | Sort-Object TimeGenerated -Descending | Select-Object -First 20 TimeGenerated, SourceName, EventIdentifier, ProductName, Message
Get-CimInstance Win32_ReliabilityStabilityMetrics -ErrorAction SilentlyContinue | Sort-Object TimeGenerated -Descending | Select-Object -First 14 TimeGenerated, SystemStabilityIndex
# Optional features via CIM (InstallState 1 = Enabled)
Get-CimInstance Win32_OptionalFeature | Where-Object { $_.InstallState -eq 1 } | Select-Object -First 30 Name, Caption
```

Notes:
- **Never use `Get-CimInstance Win32_Product`** for software inventory. It triggers the MSI provider to re-evaluate/reconfigure every installed MSI package (slow and can cause repairs); use the registry uninstall keys or `Get-Package`.
- `Get-WmiObject` works only in Windows PowerShell 5.1 and is absent from PowerShell 7; `Get-CimInstance` works in both.
- Root namespaces: `root\cimv2` (default; `Win32_*`), `root\wmi` (hardware/performance), `root\cimv2\power`, `root\SecurityCenter2`, `root\default` (SystemRestore), `root\cimv2\security\microsoftvolumeencryption` (BitLocker).
- Some CIM classes/methods require Administrator (BitLocker, SMART, firmware, some methods) and some classes are absent on Home editions or VMs.
- Use `-Filter` or `-Query` with WQL to filter server-side; avoid piping huge classes through `Where-Object`.

## 27. Performance and Monitoring
```powershell
# Performance counters (localized names; adjust on non-English Windows)
Get-Counter -ListSet Processor | Select-Object -ExpandProperty Paths; Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 1 -MaxSamples 5
Get-Counter '\Memory\Available MBytes', '\Memory\% Committed Bytes In Use' -SampleInterval 1 -MaxSamples 5; Get-Counter '\PhysicalDisk(_Total)\% Disk Time', '\PhysicalDisk(_Total)\Current Disk Queue Length' -SampleInterval 1 -MaxSamples 5
Get-Counter '\PhysicalDisk(_Total)\Avg. Disk sec/Read', '\PhysicalDisk(_Total)\Avg. Disk sec/Write' -SampleInterval 1 -MaxSamples 3; Get-Counter '\Network Interface(*)\Bytes Total/sec' -SampleInterval 1 -MaxSamples 3
Get-Counter '\Processor(_Total)\% Processor Time' -Continuous -SampleInterval 2    # Ctrl+C to stop
Get-Counter -ListSet * | Select-Object -First 20 CounterSetName
# Formatted performance classes (single snapshot, fast)
Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory | Select-Object AvailableMBytes, PercentCommittedBytesInUse, CommittedBytes, CacheBytes, PageReadsPersec, PageWritesPersec, PagesPersec
Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk | Sort-Object PercentDiskTime -Descending | Select-Object -First 6 Name, PercentDiskTime, CurrentDiskQueueLength, AvgDiskQueueLength, DiskReadBytesPersec, DiskWriteBytesPersec
Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $_.Name -notin '_Total','Idle' } | Sort-Object PercentProcessorTime -Descending | Select-Object -First 15 Name, IDProcess, PercentProcessorTime, WorkingSetPrivate, IOReadBytesPersec, IOWriteBytesPersec
Get-CimInstance Win32_PerfFormattedData_PerfNet_Server | Select-Object CurrentConnections, BytesTotalPersec, TotalBytesReceivedPersec, TotalBytesSentPersec -ErrorAction SilentlyContinue
Get-CimInstance Win32_PerfFormattedData_Tcpip_NetworkInterface | Select-Object Name, BytesTotalPersec, CurrentBandwidth -ErrorAction SilentlyContinue
# Memory and paging
Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize, FreePhysicalMemory, TotalVirtualMemorySize, FreeVirtualMemory
Get-CimInstance Win32_PageFileUsage | Select-Object Name, AllocatedBaseSize, CurrentUsage, PeakUsage; Get-CimInstance Win32_PhysicalMemory | Measure-Object Capacity -Sum | Select-Object Count, Sum
# Process grouping (multi-process apps such as browsers)
Get-Process | Group-Object ProcessName | ForEach-Object {
  [pscustomobject]@{ Name = $_.Name; Count = $_.Count; MemMB = [math]::Round((($_.Group | Measure-Object WorkingSet64 -Sum).Sum)/1MB, 1) }
} | Sort-Object MemMB -Descending | Select-Object -First 15
# Recent event volume by provider (noisy/problem sources)
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddHours(-24)} -ErrorAction SilentlyContinue |
  Group-Object ProviderName | Sort-Object Count -Descending | Select-Object -First 10 Name, Count
# Reliability history (same as Reliability Monitor)
Get-CimInstance Win32_ReliabilityRecords -ErrorAction SilentlyContinue | Sort-Object TimeGenerated -Descending | Select-Object -First 20 TimeGenerated, SourceName, EventIdentifier, ProductName, Message
Get-CimInstance Win32_ReliabilityStabilityMetrics -ErrorAction SilentlyContinue | Sort-Object TimeGenerated -Descending | Select-Object -First 14 TimeGenerated, SystemStabilityIndex
# Time a command (benchmark)
Measure-Command { Get-ChildItem 'C:\Windows' -Recurse -File -ErrorAction SilentlyContinue } | Select-Object TotalSeconds
# Boot performance events (diagnostics)
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Diagnostics-Performance/Operational'; Id=100,101,102,103,109,200,201,300} -MaxEvents 20 -ErrorAction SilentlyContinue
```
```cmd
typeperf "\Processor(_Total)\% Processor Time" -si 1 -sc 5
typeperf "\Processor(_Total)\% Processor Time" -si 1 -sc 10 -f csv -o C:\Temp\perf.csv
logman query
logman query -ets
tasklist /v
```

GUI tools: `perfmon`, `perfmon /rel` (Reliability Monitor), `resmon` (Resource Monitor), `taskmgr` (Task Manager), `msinfo32`.
Notes:
- High CPU: check `PercentProcessorTime` per process, then look for spikes over time; a single snapshot can miss periodic tasks (antivirus scan, indexing, updates).
- High memory: compare `Available MBytes`, commit (`CommittedBytes`), and top `WorkingSetPrivate` processes. Standby/cached memory is normal; low available memory plus high paging is the problem.
- High disk: `% Disk Time` near 100% with `Current Disk Queue Length > 2` indicates saturation; check `Get-Process` I/O and Event IDs 129/153 and SMART health.
- `Get-Counter` path names are localized; on non-English Windows use `Get-Counter -ListSet` to discover names.
- `typeperf` runs until `-sc` samples complete; stop with Ctrl+C if continuous.
- Boot diagnostics events (100 = app startup delay, 101/102/103 = boot/resume delays, 109 = device/driver delay, 200/201/300 = shutdown/standby) are under `Microsoft-Windows-Diagnostics-Performance/Operational`.
