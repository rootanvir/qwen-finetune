# system-cmd MCP Server

`server.mjs` is a self-contained Model Context Protocol (MCP) server for LM Studio. It uses Node.js built-ins only and speaks newline-delimited JSON-RPC 2.0 over stdio.

- **Protocol version:** `2024-11-05`
- **Methods:** `initialize`, `notifications/initialized` (notification, no response), `ping`, `tools/list`, `tools/call`
- **Runtime files:** logs in `D:\qwen-finetune\logs\mcp-calls.log`; per-call temporary files under `D:\qwen-finetune\logs\tmp\` (removed after each call)
- **Node path on this PC:** `C:\Program Files\nodejs\node.exe`

## Run manually

```powershell
# Start the stdio server (waits for JSON-RPC lines; Ctrl+C to stop)
& 'C:\Program Files\nodejs\node.exe' 'D:\qwen-finetune\mcp\system-cmd\server.mjs'

# Test the critical-command classifier without starting the server
& 'C:\Program Files\nodejs\node.exe' 'D:\qwen-finetune\mcp\system-cmd\server.mjs' --check-critical 'Get-Date'
& 'C:\Program Files\nodejs\node.exe' 'D:\qwen-finetune\mcp\system-cmd\server.mjs' --check-critical 'Remove-Item C:\temp\x.txt'
```

Example LM Studio `mcp.json` entry:

```json
{
  "mcpServers": {
    "system-cmd": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": ["D:\\qwen-finetune\\mcp\\system-cmd\\server.mjs"]
    }
  }
}
```

## Response formatting

- Read-only tools: PowerShell 5.1 with `-NoProfile -ExecutionPolicy Bypass`, 30-second timeout, UTF-8 output, readable plain-text summary truncated to about 4,000 characters.
- `run_command`: PowerShell (default) or cmd, timeout 1-900 seconds (default 120), combined stdout+stderr, output truncated to about 8,000 characters. Returns `Exit code: X\nOutput:\n...` (timeouts use exit code 124; UAC cancellation returns `Elevation cancelled or failed.`).
- `create_restore_point`: runs `Checkpoint-Computer -Description <text> -RestorePointType MODIFY_SETTINGS` elevated after confirmation; on failure returns the error plus exact manual System Protection steps.

## Read-only tools (27)

All convenience-tool parameters are validated and passed to PowerShell through environment variables rather than string interpolation.

| Tool | Returns |
|---|---|
| `get_system_info` | OS/build, architecture, hostname, username, last boot, uptime, CPU cores/logical, total/free RAM, drives, GPU |
| `get_disk_health` | Physical disks (media, health, status, size, bus) and volumes (label, FS, health, size, free) |
| `list_processes` | Top N processes by memory (PID, MB, name) |
| `list_services` | Services with status and start type; filter by name/display name and status (default running, max 30) |
| `get_event_logs` | Recent Error/Critical events from System/Application (time, source, ID, short message) |
| `get_network_info` | Active adapters, IPv4/IPv6, gateway, DNS, DHCP, listening TCP ports with PID/process (30) |
| `get_firewall_rules` | Firewall rules (name, direction, action, enabled, protocol/port), max 50, display-name filter; NetSecurity with `netsh` fallback |
| `list_installed_apps` | Installed programs from HKLM/HKCU uninstall keys (name + version, max 80) |
| `list_hotfixes` | Installed updates/hotfixes (max 30, newest first) |
| `get_startup_items` | Run/RunOnce registry entries + user/common Startup folders |
| `get_scheduled_tasks` | Task name/path, state, last run time, last result (max 40, non-Microsoft first) |
| `search_files` | File-name wildcard search under a folder, max depth 2, max 30 (read-only) |
| `read_file_text` | First 200 lines of a text file (UTF-8/BOM aware) |
| `get_restore_points` | System Restore points (requires admin in many environments) |
| `get_recent_changes` | Apps installed in the last 14 days (registry InstallDate) + recent updates |
| `get_problem_devices` | PnP devices with Status Error/Unknown, instance ID, class (Error first) |
| `get_defender_status` | Defender AV/realtime/tamper/signature/scan status |
| `get_bitlocker_status` | BitLocker volume protection, status, encryption % (requires admin) |
| `get_printers` | Printers (status, port, shared) + active jobs |
| `get_audio_devices` | Win32_SoundDevice + PnP AudioEndpoint/MEDIA/Sound devices with status |
| `get_wifi_profiles` | Saved Wi-Fi profiles + saved password/Key Content (when elevated) + current connection (from `netsh wlan`) |
| `get_proxy_settings` | WinINET registry proxy values, WinHTTP proxy, proxy env vars |
| `get_hosts_file` | Hosts file first 80 lines + active entry count |
| `get_minidumps` | `C:\Windows\Minidump` files and `C:\Windows\MEMORY.DMP` if present |
| `get_smart_status` | Physical disk health + storage reliability counters when accessible |
| `get_battery_health` | Battery presence, design/full-charge capacity, health %, cycle count, charge/status via `powercfg /batteryreport /xml` |
| `get_env_summary` | PowerShell version, execution policy scopes, user profile, TEMP/TMP, PATH entries |

## Execution tools (2)

### `run_command`

Parameters: `command` (required), `shell` (`powershell` default, or `cmd`), `timeout_seconds` (1-900, default 120), `elevated` (boolean, default false).

- No allowlist, denylist, or flag blocking.
- Non-elevated commands run directly as the current user in a temp script under `logs\tmp`.
- `elevated: true` runs through `Start-Process -Verb RunAs` (UAC prompt) when LM Studio is not elevated. Output/exit code are captured via temp files by an elevated helper script.
- **One-time UAC option:** launch LM Studio once as Administrator with `scripts\start-lmstudio-admin.cmd`. The MCP server inherits the elevated token, so `elevated: true` commands run directly without per-call UAC prompts.
- Critical commands trigger a native **Yes/No** confirmation dialog **before** execution (title: `LM Studio wants to run a critical command`; default button: No; TopMost). If declined or the dialog cannot be shown: `Cancelled by user. Command was not run.`

### `create_restore_point`

Parameter: `description` (default `Before LM Studio fix`). Shows the same Yes/No dialog, then UAC, then runs `Checkpoint-Computer -Description <text> -RestorePointType MODIFY_SETTINGS`. If System Protection is disabled/blocked, returns the error plus numbered manual steps to enable System Protection, the 24-hour frequency limit fix, and retry commands.

## Critical-command confirmation rules

`needsConfirmation(commandText)` is case-insensitive. The popup is shown only for matching patterns:

- System/file-changing cmdlets and tools: `Remove-Item`, `Remove-ItemProperty`, `Clear-Item`, `Remove-AppxPackage`, `Remove-AppxProvisionedPackage`, `Uninstall-Package`, `Clear-Disk`, `Initialize-Disk`, `Remove-Partition`, `Format-Volume`, `bcdedit`, `vssadmin`, `diskpart`, `wbadmin`, `chkdsk`, `takeown`, `icacls`, `cipher`, `cleanmgr`, `fsutil`.
- Registry: `Set-ItemProperty` when the command line includes HKLM/HKCU/HKCR/HKU/HKEY_* or `Registry::`; `New-ItemProperty`; `reg add|delete|import|restore|load|unload`.
- State-changing cmdlets: `Stop-Service`, `Set-Service`, `Disable-Service`, `Restart-Service`, `Stop-Process`, `Restart-Computer`, `Stop-Computer`, `Clear-RecycleBin`, `Set-ExecutionPolicy`, `Set-MpPreference`, `Add-MpPreference`, `Remove-MpPreference`, `Remove-LocalUser`, `Disable-LocalUser`, `Enable-LocalUser`, `Enable-BitLocker`, `Suspend-BitLocker`, `Disable-BitLocker`, `Remove-BitLockerKeyProtector`.
- Tools/aliases: `sc delete|config`, `net user|localgroup`, `schtasks ... /delete`, `winget ... uninstall`, `msiexec ... /x|/uninstall`, `taskkill`, `shutdown`, `format` and `format.com` at a command position (plus full-path `format.com`), `del /f|/q|/s`, `rd /s` / `rmdir /s`, and PowerShell aliases `rm`, `ri`, `del`, `erase`, `rmdir`, `rd` at a command position (including after `cmd /c`).
- Deliberately **not** triggered by normal work such as `Get-*`, `Format-Table`/`Format-List`, `ipconfig`, `ping`, `Test-NetConnection`, `winget install`, `New-Item`, `mkdir`, `sfc`, `DISM /RestoreHealth`, `Start-Service`, `gpupdate`, `Set-ItemProperty` on a non-registry path, or arguments containing words like `format` in file names.

Verify any command without executing it:

```powershell
node server.mjs --check-critical "shutdown /r /t 0"   # CRITICAL
node server.mjs --check-critical "Get-Date"          # NORMAL
```

## Logging

Every `tools/call` appends one JSON line to `logs\mcp-calls.log`:

```json
{"timestamp":"...","tool":"run_command","args":{"command":"Get-Date"},"exitCode":0,"outputLength":42,"critical":false,"confirmed":null}
```

`confirmed` is `true`/`false` for critical commands and `null` when confirmation was not required. Cancellations, timeouts, elevation failures, validation errors, and unknown tools include a `note` field.

## Extension notes

- A tool is an entry in `READ_TOOL_DEFS` (with `name`, `description`, `inputSchema`, and `prepare(args)` returning `{ env, script, cleanupFiles? }`) or a custom handler in `handleToolsCall`.
- Add parameter validation in `prepare` and pass values through `env` (`$env:WA_...`) to avoid PowerShell injection.
- Read-only scripts should catch errors internally and print a clear `not available` line instead of writing to stderr.
- Keep tool descriptions short and obvious for small models; update `TOOL_DEFINITIONS`, this README, `tests/test-mcp.mjs`, and the system prompt when adding critical-rule keywords.
