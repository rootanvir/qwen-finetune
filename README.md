# qwen-finetune - Windows Repair Assistant for LM Studio

`qwen-finetune` is a local-first Windows repair assistant for LM Studio, built around the `system-cmd` MCP server, a structured repair knowledge base, and an automated test suite. The repository is also the workspace for the Qwen fine-tuning work; future datasets, training configs, and model notes can be added as top-level folders without disturbing the assistant runtime.

- **Remote repository:** `https://github.com/rootanvir/qwen-finetune`
- **Local workspace:** `D:\qwen-finetune`
- **Target model:** Qwen3.5-4B-Uncensored (GGUF) in LM Studio
- **Runtime:** Node.js built-ins only (no `npm install`, no third-party packages) + Windows PowerShell 5.1

## What it does

- **Inspect this PC safely:** 27 read-only tools covering OS/hardware, disks/SMART, processes, services, event logs, network/DNS/listening ports, firewall, installed apps, hotfixes, startup items, scheduled tasks, recent changes, devices, Defender, BitLocker, printers, audio, Wi-Fi, proxy, hosts file, crash dumps, battery, restore points, file search, file read, and environment.
- **Execute any PowerShell or cmd command:** `run_command` has no allowlist/denylist, supports per-call timeouts (1-900 s), and optional UAC elevation. Return format: `Exit code: X` + captured output.
- **One safeguard for critical actions:** critical commands show a native topmost Yes/No Windows dialog (default: No) before running. No dialog is shown for normal diagnostics or repairs.
- **Create restore points:** `create_restore_point` uses the same confirmation dialog, then UAC, and explains manual System Protection steps if it fails.
- **Repair knowledge base:** 1,181-line command reference (27 topics), 46 troubleshooting playbooks, an 8-step universal fix protocol, 40 official Microsoft Learn pages, and offline PowerShell help.
- **LM Studio integration:** ready system prompt, RAG setup guide, and verified MCP configuration.

## Repository layout

```text
D:\qwen-finetune\
|-- README.md                         # Project overview (this file)
|-- .gitignore / .gitattributes
|-- mcp/
|   `-- system-cmd/
|       |-- server.mjs                # MCP stdio server (newline-delimited JSON-RPC 2.0)
|       `-- README.md                 # Server protocol, tools, safeguards, extension notes
|-- docs/
|   |-- README.md                     # Documentation index + RAG attach order
|   |-- guides/
|   |   |-- LMSTUDIO-RAG-README.md    # Step-by-step LM Studio MCP + RAG setup
|   |   |-- LMSTUDIO-SYSTEM-PROMPT.md # Ready-to-paste system prompt
|   |   `-- universal-fix-protocol.md # Mandatory 8-step repair procedure
|   |-- reference/
|   |   |-- windows-commands-reference.md # Master command reference (27 topics)
|   |   `-- troubleshooting-playbooks.md  # 46 symptom -> diagnostics -> fix playbooks
|   `-- sources/
|       |-- web/                      # 40 official Microsoft Learn pages (.md)
|       `-- official-help/            # Offline PowerShell help (.cab + HelpInfo.xml)
|-- scripts/
|   |-- fetch-learn-docs.mjs          # Re-download/convert the 40 Learn pages
|   `-- save-powershell-help.ps1      # Rebuild offline PowerShell help
|-- tests/
|   `-- test-mcp.mjs                  # Automated MCP + config + docs validation
`-- logs/                             # Local runtime logs (ignored except .gitkeep)
    `-- mcp-calls.log                 # One JSON line per tools/call (created at runtime)
```

The repository uses a modular layout so new MCP servers can be added under `mcp/<name>/`, new guides/references under `docs/guides/` and `docs/reference/`, reproducible helpers under `scripts/`, and tests under `tests/`.

## Quick start (LM Studio)

### 1. Register the MCP server

`C:\Users\t4nv1r\.lmstudio\mcp.json` (original backed up to `mcp.json.bak`):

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

If you clone the repository to another folder, update the path in `args` (and the `command` path if Node.js is installed elsewhere).

### 2. Restart LM Studio and enable tools

1. For **one UAC prompt per session** (no per-command UAC), launch LM Studio with `scripts\start-lmstudio-admin.cmd` (Desktop shortcut: **LM Studio (Admin)**). If launching normally, quit LM Studio completely (including the tray icon) and reopen it so `mcp.json` reloads.
2. Open the **MCP panel** and confirm **system-cmd** is listed and enabled/connected.
3. Open a chat with **Qwen3.5-4B-Uncensored** and switch on the **tools / MCP toggle** for that chat.
4. Paste `docs/guides/LMSTUDIO-SYSTEM-PROMPT.md` into the chat or preset **System Prompt**.

### 3. Set up RAG documents (optional but recommended)

1. In LM Studio, download the **nomic-embed-text** embedding model if it is missing (it may need re-downloading after removal).
2. Attach `docs/reference/windows-commands-reference.md` and `docs/reference/troubleshooting-playbooks.md` first.
3. Wait for indexing, keep the document/retrieval toggle on, and add other docs only when needed (2-5 focused documents works best for a 4B model).

Full instructions, test prompts, and troubleshooting: `docs/guides/LMSTUDIO-RAG-README.md`.

## Testing

```powershell
& 'C:\Program Files\nodejs\node.exe' 'D:\qwen-finetune\tests\test-mcp.mjs'
```

The test suite spawns the real server over stdio and checks:

- JSON-RPC handshake (`initialize`, `notifications/initialized`, `ping`, `tools/list`, unknown method/tool errors).
- Every one of the 27 read-only tools with safe inputs, including real CPU/RAM/disk values from `get_system_info` and clear "not available" messages where admin rights are missing.
- `run_command` behavior: `Get-Date`, cmd shell, non-zero exit codes, timeout enforcement, and non-critical write without a confirmation dialog.
- CLI helper `--check-critical` for required NORMAL/CRITICAL cases.
- Call logging fields and proof that no critical command/dialog was triggered during tests.
- `mcp.json` validity, docs layout/line counts/topic coverage, official sources, and cleanup of temporary artifacts.

**Important:** automated tests never call a critical command or `create_restore_point`, so no Yes/No popup or UAC prompt is triggered. Test the popup manually in LM Studio when needed.

## Tool summary

| Group | Tools |
|---|---|
| System & storage | `get_system_info`, `get_disk_health`, `get_smart_status`, `list_processes`, `list_services`, `get_startup_items`, `get_scheduled_tasks` |
| Events & reliability | `get_event_logs`, `get_minidumps`, `get_recent_changes`, `get_problem_devices`, `get_restore_points` |
| Network & security | `get_network_info`, `get_firewall_rules`, `get_proxy_settings`, `get_hosts_file`, `get_wifi_profiles`, `get_defender_status`, `get_bitlocker_status` |
| Apps & hardware | `list_installed_apps`, `list_hotfixes`, `get_printers`, `get_audio_devices`, `get_battery_health`, `get_env_summary` |
| Files | `search_files`, `read_file_text` |
| Execution | `run_command`, `create_restore_point` |

Detailed behavior, confirmation rules, limits, and how to add tools: `mcp/system-cmd/README.md`.

## Logging and local runtime files

- Every `tools/call` is appended to `logs/mcp-calls.log` as a JSON line: `timestamp`, `tool`, `args`, `exitCode`, `outputLength`, `critical`, `confirmed` (plus `note` for cancellations/timeouts/errors).
- Temporary run directories and battery reports live under `logs/tmp/` and are deleted after each call. Both `logs/mcp-calls.log` and `logs/tmp/` are git-ignored.
- The server writes only inside `D:\qwen-finetune\logs`; `run_command` can of course affect the rest of Windows by design.

## Regenerating documentation

```powershell
# Re-download the 40 official Microsoft Learn pages into docs\sources\web
& 'C:\Program Files\nodejs\node.exe' 'D:\qwen-finetune\scripts\fetch-learn-docs.mjs'

# Rebuild offline PowerShell help into docs\sources\official-help (120 s timeout per module attempt)
powershell -NoProfile -ExecutionPolicy Bypass -File 'D:\qwen-finetune\scripts\save-powershell-help.ps1'
```

`fetch-learn-docs.mjs` only sends GET requests to `learn.microsoft.com`; it drops any redirect that leaves that host. `save-powershell-help.ps1` uses `Save-Help` and reports per-module status.

## Extending this repository

- **New MCP server:** add `mcp/<server-name>/server.mjs` and register it in `mcp.json`; keep each server self-contained with Node built-ins.
- **New tools:** add a read-only tool with a validated `prepare` function (parameters passed through environment variables to PowerShell) or an execution tool following the `run_command` pattern in `server.mjs`.
- **New docs:** put how-to guides in `docs/guides/`, command/playbook references in `docs/reference/`, and downloaded official material in `docs/sources/`. Update `docs/README.md` and, if needed, `tests/test-mcp.mjs`.
- **New helpers:** add reproducible scripts to `scripts/` and note them in this README.
- **Future model/fine-tuning work:** top-level folders such as `training/`, `datasets/`, or `models/` can be added alongside `mcp/` and `docs/` without disturbing the assistant runtime.

## Safety model and limitations

- The confirmation dialog is the **only** safeguard; non-critical commands run without popups. It is not a sandbox and cannot prevent damage if a user approves a bad command.
- Some read-only tools require an elevated session for complete data (BitLocker, restore points, SMART reliability counters, NetSecurity firewall rules). Without elevation they return accessible data plus a clear "not available" message; `get_firewall_rules` falls back to `netsh` when NetSecurity is denied.
- `run_command` with `elevated: true` shows a UAC prompt after any confirmation dialog; if UAC is declined it returns `Elevation cancelled or failed.` Critical commands declined in the dialog return `Cancelled by user. Command was not run.`
- No tool can repair hardware, BIOS/UEFI-only settings, or an unbootable Windows installation directly; the docs and protocol cover manual/WinRE steps and when to declare the task blocked.
