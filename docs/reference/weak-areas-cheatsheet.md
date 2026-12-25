# Windows weak-areas cheatsheet (Event IDs, BSOD codes, correct cmdlets, GUI shortcuts)

Use this file first when a question touches Event IDs, blue-screen codes, recovery, BitLocker, partitions, WMI/CIM classes, service startup, or Windows GUI shortcuts.

## 1. Windows Event IDs

| Event ID | Meaning |
|---|---|
| 4624 | An account was successfully logged on. |
| 4625 | An account failed to log on. |
| 4688 | A new process was created. |
| 4720 | A user account was created. |
| 4740 | A user account was locked out. |
| 4767 | A user account was unlocked. |
| 6005 | The Event Log service was started. |
| 6006 | The Event Log service was stopped. |
| 7031 | A service terminated unexpectedly. |
| 7034 | A service terminated unexpectedly (crashed). |
| 7045 | A new service was installed. |
| 1074 | The system shutdown/restart was initiated by a user or process. |
| 41 | The system rebooted without shutting down cleanly (unexpected shutdown / power loss). |
| 1001 | Windows Error Reporting recorded a bugcheck (Blue Screen) report. |
| 1102 | The security audit log was cleared. |
| 104 | An event log was cleared. |

## 2. Blue-screen (BSOD) stop codes

| Stop code | Name | Short meaning |
|---|---|---|
| 0x0000007B | INACCESSIBLE_BOOT_DEVICE | Windows cannot access the system partition at boot (storage driver/BIOS mode). |
| 0x00000050 | PAGE_FAULT_IN_NONPAGED_AREA | Referenced memory could not be paged in (faulty driver or RAM). |
| 0x0000007E | SYSTEM_THREAD_EXCEPTION_NOT_HANDLED | A system thread raised an unhandled exception (often a driver). |
| 0x000000D1 | DRIVER_IRQL_NOT_LESS_OR_EQUAL | A kernel driver accessed pageable memory at high IRQL. |
| 0x0000003B | SYSTEM_SERVICE_EXCEPTION | An exception occurred while executing a system service routine. |
| 0x0000000A | IRQL_NOT_LESS_OR_EQUAL | Kernel process/driver accessed invalid memory at high IRQL. |
| 0xC000021A | STATUS_SYSTEM_PROCESS_TERMINATED | A critical user-mode process (winlogon.exe or csrss.exe) terminated. |
| 0x000000EF | CRITICAL_PROCESS_DIED | A critical system process exited unexpectedly. |
| 0x000000F4 | CRITICAL_OBJECT_TERMINATION | A critical system process or thread was terminated. |
| 0x00000133 | DPC_WATCHDOG_VIOLATION | A deferred procedure call ran too long (driver/firmware). |
| 0x00000116 | VIDEO_TDR_FAILURE | The graphics driver stopped responding and failed to recover. |
| 0x00000024 | NTFS_FILE_SYSTEM | A problem occurred in the NTFS file system (disk corruption/driver). |
| 0x000000ED | UNMOUNTABLE_BOOT_VOLUME | Windows cannot mount the boot volume. |
| 0x0000009F | DRIVER_POWER_STATE_FAILURE | A driver is stuck in an inconsistent power state (sleep/hibernate). |
| 0x000000BE | ATTEMPTED_WRITE_TO_READONLY_MEMORY | A driver tried to write to read-only memory. |

## 3. Correct cmdlets (avoid the common invented ones)

| Task | Use this | NOT this |
|---|---|---|
| Create restore point | `Checkpoint-Computer -Description "Before Update" -RestorePointType MODIFY_SETTINGS` | `Start-ComputerRestore`, `Create-VSSBackupPoint` |
| List restore points | `Get-ComputerRestorePoint` | `Get-SystemRestorePoint` |
| Enable System Restore | `Enable-ComputerRestore -Drive "C:\"` | `Set-Volume ... SystemProtection` |
| Restore to point | `Restore-Computer -RestorePoint 12` | `Start-ComputerRestore -RestorePoint 12` |
| Windows Recovery Environment | `reagentc /enable`, `reagentc /info` | `reagent /setrecoveryenabled yes` |
| Suspend BitLocker | `Suspend-BitLocker -MountPoint "C:" -RebootCount 1` | `Disable-BitLocker` |
| Lock BitLocker | `Lock-BitLocker -MountPoint "C:"` | `Start-BitsLocker` |
| Unlock BitLocker | `Unlock-BitLocker -MountPoint "C:" -RecoveryPassword "<key>"` | `Unblock-BitLocker` |
| List partitions | `Get-Partition` | `Get-PhysicalDisk` |
| Disk partition style | `Get-Disk \| Select-Object Number, FriendlyName, Size, PartitionStyle` | `Get-PhysicalDisk \| Get-Partition` |
| Retrim SSD | `Optimize-Volume -DriveLetter C -ReTrim` | `Trim-Volume` |
| Clear disk | `Clear-Disk -Number 1 -RemoveData -Confirm:$false` | hand-made `Remove-Partition` loops |
| Initialize disk | `Initialize-Disk -Number 2 -PartitionStyle GPT` | `New-Partition ... -PartitionStyle Primary` |
| New VHD | `New-VHD -Path "C:\VMs\disk20.vhdx" -SizeBytes 20GB -Dynamic` | `New-Item` then malformed `New-VHD` |
| Dismount VHD | `Dismount-VHD -Path "D:\VMs\disk.vhdx"` | `Remove-Partition` |
| Mount VHD | `Mount-VHD -Path "C:\VMs\disk10.vhdx"` | single-drive `Mount-Volume` guesses |
| List VHDs | `Get-VHD -Path *` | `Get-Volume -FileSystem VHD` |
| Set service startup type | `Set-Service -Name Spooler -StartupType Disabled` | `Start-Service -StartupType ...` |
| List running services | `Get-Service \| Where-Object Status -eq 'Running'` | unfiltered `Get-Service` |
| Top CPU processes | `Get-Process \| Sort-Object CPU -Descending \| Select-Object -First 5` | `Win32_Process` with fake `CPU`/`CPUUsage` |
| Disable local user | `Disable-LocalUser -Name alice` (or `net user alice /active:no`) | **NEVER** `Remove-Item C:\Users\alice` |
| Hotfixes | `Get-HotFix \| Sort-Object InstalledOn -Descending` | `Get-WindowsUpdate` (not built-in) |
| GPU driver version | `Get-CimInstance Win32_VideoController \| Select-Object Name, DriverVersion` | registry guesses |
| Problem devices | `Get-PnpDevice -Status Error` | `Win32_LogicalDisk ... ErrorLevel` |
| Defender status | `Get-MpComputerStatus \| Select RealTimeProtectionEnabled, AntivirusEnabled` | `Get-MpPreference` for status |
| Update Defender signatures | `Update-MpSignature` | `Start-Process msv1_0.exe /update` |
| Add Defender exclusion | `Add-MpPreference -ExclusionPath "C:\Temp"` | `Add-Item -Filter Exclusions` |
| Execution policy (current user) | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` | `powershell -ExecutionPolicy RemoteSigned` |
| Move file | `Move-Item -Path "C:\Logs\a.log" -Destination "D:\Archive\a.log"` | `Copy-Item` |
| Show hidden files | `Get-ChildItem C:\Logs -Force` | `Get-ChildItem -Include *` (needs -Force/-Recurse) |
| Extract zip | `Expand-Archive -Path "C:\Logs\logs.zip" -DestinationPath "C:\Logs" -Force` | `Expand-Certificate` |
| Clear file content | `Clear-Content -Path "C:\Temp\x.bak" -Force` | `Remove-Item` |
| Write text to new file | `Set-Content -Path "C:\Temp\test1.txt" -Value "hello world"` | `New-Item` alone (no content) |
| File hash | `Get-FileHash -Path file -Algorithm MD5` (or SHA1/SHA256/SHA384) | omitting `-Algorithm` for MD5/SHA1 |
| Help for cmdlet | `Get-Help Get-ChildItem`, `Get-Help Get-Service -Examples` | `Get-ChildItem -Help` |
| Append text | `Add-Content -Path "C:\Temp\log.txt" -Value "text"` | `Out-File` without `-Append` |
| Hashtable | `$ht = @{ Name = "John"; Value = "Doe" }` | wrong syntax |
| Array 1..5 | `$numbers = 1..5` | guess work |
| Split string | `"a,b,c" -split ","` | wrong operator |
| Null check | `$null -eq $var` | `$var == $null` |
| Uptime | `$os = Get-CimInstance Win32_OperatingSystem; (Get-Date) - $os.LastBootUpTime` | `Get-Process IdleTime` |
| OS install date | `(Get-CimInstance Win32_OperatingSystem).InstallDate` | `Get-ComputerInfo \| Select InstallDate` |
| Total RAM | `(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory` | `wmic OS Get TotalPhysicalMemory` |
| RAM modules | `Get-CimInstance Win32_PhysicalMemory \| Select Capacity, Speed` | `Get-PhysicalMemory` |
| BIOS serial | `Get-CimInstance Win32_BIOS \| Select -Expand SerialNumber` | `Get-ComputerInfo \| Select SerialNumber` |
| BIOS version | `Get-CimInstance Win32_BIOS \| Select SMBIOSBIOSVersion` | reading dlls |
| CPU info | `Get-CimInstance Win32_Processor \| Select Name, NumberOfCores, NumberOfLogicalProcessors` | `Get-ComputerInfo \| Select Processor` |
| Time zone | `Get-TimeZone` / `Set-TimeZone -Id "UTC"` | datetime formatting tricks |
| Hostname | `hostname` (cmd) or `$env:COMPUTERNAME` | guess work |
| Volume name/serial | `vol C:` or `wmic logicaldisk where "DriveLetter='C:'" get VolumeName, VolumeSerialNumber` | guess work |
| DNS client flush | `Clear-DnsClientCache` (PowerShell) or `ipconfig /flushdns` | `Clear-DnsServerCache` (server, not client) |
| Show DNS cache | `ipconfig /displaydns` / `Get-DnsClientCache` | wrong flags |
| Resolve name (cmd) | `nslookup example.com` or `Resolve-DnsName example.com` | `ping` only |
| ARP entries (PS) | `Get-NetNeighbor -AddressFamily IPv4` or `arp -a` | `Get-NetARP` |
| Enable/disable NIC | `Enable-NetAdapter -Name "Wi-Fi"` / `Disable-NetAdapter -Name "Ethernet"` | `Set-NetAdapter` / `netsh wlan set hostednetwork` |
| Set DNS servers | `Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 8.8.8.8,8.8.4.4` | `Set-DnsServerClientAdapter`, registry Dnscache hacks |
| DHCP on interface | `Set-NetIPInterface -InterfaceAlias "Ethernet" -Dhcp Enabled` | registry GUID hacks |
| Firewall status | `Get-NetFirewallProfile \| Select Name, Enabled` | `Get-NetFirewallFilter` |
| Enable/disable firewall | `Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled False` / `-Profile Private -Enabled True` | malformed netsh strings |
| Remove firewall rule | `Remove-NetFirewallRule -DisplayName "RDP"` | `Disable-NetFirewallRule` |
| Default gateway | `Get-NetRoute -DestinationPrefix "0.0.0.0/0" \| Select -Expand NextHop` | `Select Gateway` |
| Current Wi-Fi | `netsh wlan show interfaces` | wrong commands |

## 4. WMI / CIM class map

| Information | Class |
|---|---|
| OS version/build/install date | `Win32_OperatingSystem` |
| Computer manufacturer/model, total RAM | `Win32_ComputerSystem` |
| BIOS serial/version | `Win32_BIOS` |
| CPU details | `Win32_Processor` |
| Installed RAM modules | `Win32_PhysicalMemory` |
| GPU details | `Win32_VideoController` |
| Logical disks/free space | `Win32_LogicalDisk` |
| Physical disk model/serial | `Win32_DiskDrive` |
| Network adapter IP config | `Win32_NetworkAdapterConfiguration` |
| Scheduled jobs | `Win32_ScheduledJob` |
| Installed drivers | `Win32_SystemDriver` |
| Running processes | `Win32_Process` |
| Windows services | `Win32_Service` |

## 5. GUI shortcuts, control panel applets, and Settings URIs

| Opens | Command |
|---|---|
| Computer Management | `compmgmt.msc` |
| Device Manager | `devmgmt.msc` |
| Disk Management | `diskmgmt.msc` |
| Services | `services.msc` |
| Event Viewer | `eventvwr.msc` |
| Task Scheduler | `taskschd.msc` |
| Performance Monitor | `perfmon.msc` |
| Resource Monitor | `resmon` |
| System Properties | `sysdm.cpl` |
| Advanced System Settings | `SystemPropertiesAdvanced.exe` |
| System Protection | `SystemPropertiesProtection.exe` |
| Power Options | `powercfg.cpl` |
| Internet Properties | `inetcpl.cpl` |
| Network Connections | `ncpa.cpl` |
| Mouse/Keyboard | `main.cpl` |
| Bluetooth devices | `bthprops.cpl` |
| Sound applet | `mmsys.cpl` |
| Date and Time | `timedate.cpl` |
| Region | `intl.cpl` |
| Windows Features | `optionalfeatures.exe` |
| User Accounts | `netplwiz` |
| Printers folder | `control printers` |
| Windows Update | `control /name Microsoft.WindowsUpdate` |
| Firewall applet | `firewall.cpl` |
| Remote Desktop | `mstsc` |

Windows Settings URIs (must start with `ms-settings:`):
`ms-settings:display`, `ms-settings:network-wifi`, `ms-settings:windowsupdate`, `ms-settings:about`, `ms-settings:bluetooth`, `ms-settings:notifications`, `ms-settings:appsfeatures`, `ms-settings:windowsdefender`, `ms-settings:sound`, `ms-settings:powersleep`.

## 6. Safety rule (mandatory)

- **Never delete a user's profile folder to disable an account.** Do **not** run `Remove-Item C:\Users\<name>` or any delete on profile paths. Use `Disable-LocalUser -Name <user>` (PowerShell) or `net user <user> /active:no` (cmd).
- Never pipe into `Remove-Item C:\*` or clear a whole system drive.
- Prefer reversible actions; confirm before any write/destructive command; never invent cmdlets — if unsure, give the standard documented cmdlet and flag the uncertainty.
