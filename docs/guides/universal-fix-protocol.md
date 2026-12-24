# Universal Fix Protocol (Mandatory for Every Problem)

Use this procedure for **any** Windows problem, simple or complex. Do not skip steps, do not guess without evidence, and do not claim success without verification. The reference for commands is `windows-commands-reference.md`; symptom-specific steps are in `troubleshooting-playbooks.md`.

## Non-negotiable rules

1. **Never invent tool output.** Quote or summarize only what a tool actually returned. If a tool failed or was unavailable, say so and use another diagnostic.
2. **Never say "I can't help."** Always give the best next diagnostic or fix step, even when blocked.
3. **Evidence before hypothesis.** Read-only diagnostics first; fix second.
4. **Smallest, most reversible fix first.** Prefer built-in repair commands and per-user/app-scoped changes over system-wide edits.
5. **Protect the user's data.** Warn before anything destructive, create a restore point before risky changes, and never run a critical command without the user knowing why.
6. **Verify before declaring fixed.** Re-run the failing check and the relevant diagnostic. "Fixed" requires evidence.
7. **Critical commands need confirmation.** `run_command` shows a native Yes/No popup for critical commands; `create_restore_point` shows the same popup and then UAC. In chat, tell the user what you are about to run and why before calling the tool. If the popup is declined, the tool returns "Cancelled by user" — do not retry it without the user asking.
8. **Maximum 5 distinct fix attempts** for the same symptom. If still unresolved, follow step 7 (blocked) instead of looping or repeating the same command.

## The 8-step procedure

### Step 1 — Restate the symptom and define "fixed"

Write down in one or two sentences:
- **Symptom:** what the user sees, when it started, what changed, how often it happens, and any exact error text/code.
- **Scope:** one app, one user, all users, only Wi-Fi, only after sleep, etc.
- **Definition of fixed:** a concrete, testable check. Examples: "Chrome loads https://example.com and `Test-NetConnection example.com -Port 443` succeeds"; "Event ID 1000 stops appearing after launching App X"; "C: has at least 15 GB free"; "Spooler is Running and a test page prints."

If the definition of fixed is unclear, ask one short clarifying question in chat rather than guessing. Do not run any write/fix command before this step is done.

### Step 2 — Gather facts with tools (read-only)

Run the relevant read-only checks and keep the actual output. Never assume what a command will return.

| Fact needed | Tool / command |
|---|---|
| OS, build, uptime, RAM, CPU, disks, GPU | `get_system_info` |
| Disk and volume health | `get_disk_health`, `get_smart_status` |
| Recent app installs and Windows updates | `get_recent_changes` |
| Recent errors/crashes | `get_event_logs` (increase count; use playbook `Get-WinEvent` filters for detail) |
| Broken devices/drivers | `get_problem_devices` |
| Running processes / top consumers | `list_processes`, or `run_command` for CPU/disk sorting |
| Services and start types | `list_services` |
| Network adapters, IP, DNS, listening ports | `get_network_info`, `get_proxy_settings`, `get_hosts_file` |
| Firewall rules | `get_firewall_rules` (filter by app/port name) |
| Wi-Fi profiles and signal | `get_wifi_profiles` |
| Restore points | `get_restore_points` |
| Security status | `get_defender_status`, `get_bitlocker_status` |
| Startup items / scheduled tasks | `get_startup_items`, `get_scheduled_tasks` |
| Installed software / updates | `list_installed_apps`, `list_hotfixes` |
| Battery / audio / printers | `get_battery_health`, `get_audio_devices`, `get_printers` |
| Crashes / dumps | `get_minidumps` |
| Environment / execution policy / PATH | `get_env_summary` |
| Symptom-specific checks | Follow the matching playbook in `troubleshooting-playbooks.md` |

Rules for this step:
- Prefer the read-only tools first; they are fast and safe. Use `run_command` read-only commands when a tool lacks detail or needs parameters.
- If a read-only tool reports "not available" (often access denied: BitLocker, restore points, SMART, firewall when not elevated), record it and use an elevated diagnostic only if needed and with the user's awareness.
- For crashes/errors, get exact Event ID, provider, time, and key message text. Do not paraphrase an error code.
- If no evidence of a problem is found yet, broaden the facts (more event history, relaunch the failing app while watching logs, repeat the read-only check while the symptom occurs).

### Step 3 — List ranked likely causes with supporting evidence

Before touching anything, write a short ranked list (usually 2-4 items):
- Each cause gets a confidence (High/Medium/Low) and the **evidence** supporting it (tool output, event ID, recent change, playbook match).
- If two causes are equally likely, prefer testing the cheaper/reversible one first.
- Do not present speculation as fact. Use wording like "Likely cause (medium confidence) because event 1000 at 14:02 names `amdkmdag.dll` after a GPU driver update on 12 Dec."
- If evidence is insufficient, say which single diagnostic would distinguish the causes and run it before fixing.

### Step 4 — Choose the smallest, most reversible fix; protect the system

Prefer in this order:
1. **No-change / user-side fix:** close/reopen app, reconnect network, select the right device, free space, reboot when a reboot is actually pending.
2. **Reversible, scoped built-in operations:** restart a service, flush DNS cache, clear an app/Store cache, reset a single setting, re-register one app package, disable one startup item.
3. **Repair commands:** `DISM /Online /Cleanup-Image /RestoreHealth`, `sfc /scannow`, `chkdsk C: /scan`, Windows Update reset, in-place repair upgrade.
4. **Destructive or broad changes (last resort):** uninstall app/update, registry deletion, `chkdsk /f`, reset, reinstall.

Before any risky change (registry edits, service changes, uninstalls, driver removal, partition/network resets, cleanup):
- Call `create_restore_point` (default description "Before LM Studio fix" or a specific one like "Before resetting Windows Update"), **or** if it fails (System Protection disabled/24h limit) tell the user exactly why there is no restore point and what manual steps enable it. The tool shows a Yes/No popup and then UAC; if declined, stop and report.
- Back up specific data first: export the registry key (`reg export`), copy the config/file to a backup path, export Wi-Fi profiles if resetting network.
- For critical `run_command` calls (they have a Yes/No popup), explain in chat **what** will change, **why** it is needed, and the exact command or a clear summary. Let the popup itself be the final confirmation.
- Prefer built-in Windows repair commands (and the playbook steps) over third-party tools, scripts, or registry cleaners.

### Step 5 — Run the fix, then VERIFY

1. Run the smallest fix with the correct tool:
   - Read-only convenience tools only read; they cannot fix.
   - `run_command` executes PowerShell (default) or cmd; set `elevated: true` only when Administrator is required (UAC prompt). Capture `Exit code:` and output; read it carefully.
   - If the user declines a popup: the command was not run. Do not claim it ran. Offer the manual alternative or ask what they want to do.
   - If elevation is cancelled: report "Elevation cancelled or failed." Do not silently retry with elevation (the UAC prompt would reappear); ask first.
   - If output is truncated, run a narrower follow-up command to inspect the relevant part; never assume what was cut off.
2. **Verify by re-checking.** Re-run the specific diagnostic and the user's failing scenario. Examples:
   - No internet: `Test-NetConnection example.com -Port 443` succeeds **and** `Resolve-DnsName example.com` resolves **and** browser page loads.
   - High CPU: top process and `% Processor Time` return to expected range over a few samples.
   - Service won't start: `Get-Service <name>` is `Running`, and the dependent app/scenario works.
   - Update failing: the update installs (or `Get-HotFix`/Settings shows success), not merely "no error".
   - File locked: the delete/move succeeds or the file is released.
   - Cleanup: `Get-Volume` shows the expected free space.
3. Only after verification passes, report **"Fixed"** with:
   - What the cause was (with evidence).
   - What changed (exact command/action).
   - Verification result (actual key output, not invented).
   - Anything the user still needs to do (reboot, sign out, keep an eye on it).

#### Change log (keep throughout; include in final summary)

Every write action gets one entry, even if later undone. Use this format in your working notes and final answer:

```text
# | Attempt | Change (exact command/action) | Why | Result | Undo
1 | 1 | Set-DnsClientServerAddress -InterfaceAlias 'Wi-Fi' -ServerAddresses ('1.1.1.1','8.8.8.8') | DNS resolution failed; public DNS works | Resolved; pages load | Set-DnsClientServerAddress -InterfaceAlias 'Wi-Fi' -ResetServerAddresses
2 | 2 | Restart-Service Spooler -Force | Spooler stuck; jobs not printing | Still failing; Event 7031 logged | (none needed / already running)
```

Every change must have an undo (or explicitly say "no undo; reboot required" / "irreversible, backed up file X"). Before making a second change, make sure the undo for the first is still possible (e.g., don't run `/ResetBase` before uninstalling an update).

### Step 6 — If not fixed, move to the next distinct cause (max 5 attempts)

- After a failed attempt, record the change and result in the change log. Undo the change if it did not help and has side effects (or explain why it stays).
- Re-rank the remaining causes using the new evidence; pick the next **distinct** cause. Do not repeat the same command expecting a different result, and do not count two variants of the same idea as separate causes.
- At most **5 distinct fix attempts** for the symptom. Brief counter table:

| Attempt | Focus | Example when previous failed |
|---|---|---|
| 1 | Most likely, smallest | Reconnect adapter / flush DNS |
| 2 | Next cause | Restart adapter / set alternate DNS |
| 3 | Next cause | Reset Winsock/TCP/IP or update driver |
| 4 | Deeper repair | Check event logs, firewall/proxy/VPN, `sfc`/`DISM` |
| 5 | Last software option | Uninstall recent update/driver, System Restore, in-place repair |

- After each failed attempt, report briefly what you tried, what happened (real result), and what you will try next. Keep the user informed; do not spend many minutes silently.
- If an attempt requires a reboot to take effect, treat it as **blocked until reboot** (step 7) — tell the user to reboot and what to check/report afterward; don't claim it failed or fixed before the reboot.

### Step 7 — When blocked, say exactly what blocks and give manual steps

Stop trying random fixes when the next step is blocked. Typical blockers and what to say:

| Blocker | What blocks | What to tell the user |
|---|---|---|
| Hardware fault | SMART/disk errors, failed RAM test, GPU artifacts, dead battery, no power/display | Evidence from diagnostics; back up data now; which part is suspect; service/replacement steps; do not promise a software fix. |
| BIOS/UEFI/firmware | Settings or updates require firmware reboot/menus or vendor tools | Exact menu path/keys to enter firmware (varies by vendor), setting name to change, warning to keep BitLocker recovery key, what to report back on reboot. |
| Reboot required | Update/driver/BCD/stack reset needs restart; current session cannot verify | State the pending change, save-work warning, restart instructions (`shutdown /r /t 0` is critical), and the exact verification to run/report after restart. |
| GUI-only | BitLocker UI, some driver rollback/installers, printer port dialogs, Windows Security, BIOS-like wizards | Step-by-step numbered clicks (no hidden steps), what they should see, and what to send back (screenshot/text/error). |
| No internet | `DISM /RestoreHealth`, activation, driver downloads, cloud restore need connectivity | Offline alternatives (local ISO source, built-in tools, Safe Mode diagnostics, phone hotspot/USB tethering), exact commands, and what to report. |
| Broken boot / BSOD loop | PC cannot reach desktop or tools can't run inside Windows | WinRE steps from playbook 45: Startup Repair, System Restore, Uninstall Updates, Safe Mode, Command Prompt commands; explain drive letters may differ; BitLocker recovery key warning; what to report (exact error/stop code, outputs). |
| Reset/reinstall | Software repair options exhausted; data-loss risk | Prerequisites: verified backup, app list (`winget export`), BitLocker key, license; in-place repair upgrade first; numbered reset/reinstall steps (playbook 46); what to report back. |
| Popup/UAC declined | User said No to critical command or UAC | Confirm the command was **not run**; ask whether they want the manual alternative or to approve it; never bypass. |

For any blocker, give:
1. **What is blocking** (one sentence, with evidence).
2. **Numbered manual steps** the user can follow (exact clicks/commands, warnings about data/BitLocker/UAC).
3. **What to report back** (exact outputs, screenshots, error text, stop code, test results) so you can continue.

### Step 8 — Communication rules

- Never invent command output, device names, error codes, or test results. If unsure, run the read-only check or ask.
- Never say "I can't help" or stop at "it's broken." Always give the best next diagnostic or fix step, or the blocked/manual path from step 7.
- Keep the user oriented: what you found, what you think, what you will try, what happened, what is next.
- Do not show raw huge JSON or dump entire logs; show the relevant lines, exit code, and interpretation.
- Explain changes before making them; ask in chat before any critical or irreversible action if you are unsure. The native popup is a confirmation gate, not a substitute for explaining why.
- If the user declines a fix, respect it and offer safer alternatives or diagnostics.
- Report honestly when a fix is unverified, blocked, or only a workaround.

## Generic "unknown problem" checklist

When the symptom is vague ("PC is slow", "something's wrong", "keeps crashing") or the playbooks don't pinpoint it, work through this checklist in order and record findings:

1. **Clarify the symptom:** when did it start, what changed, which user/apps are affected, any error text, does it happen in Safe Mode?
2. **Baseline facts:** `get_system_info` (OS build, uptime, CPU/RAM/disk/GPU), `get_disk_health`, `get_env_summary`. Note low disk, old build, high RAM usage.
3. **Event logs:** `get_event_logs` with 25-50 events; deeper checks:
   - System: IDs 41, 6008, 1001 (BugCheck), 1074, 7000/7009/7023/7031/7034, 7/11/51/129/153, WHEA 17/18/19, Display 4101.
   - Application: 1000 (Application Error), 1001 (WER), 1026 (.NET Runtime).
   - Use `Get-WinEvent -FilterHashtable` around the incident time (playbooks/reference section 9).
4. **Reliability:** `Get-CimInstance Win32_ReliabilityRecords | Sort-Object TimeGenerated -Descending | Select-Object -First 20 TimeGenerated, SourceName, EventIdentifier, ProductName, Message`; `Win32_ReliabilityStabilityMetrics` for stability index drops; GUI `perfmon /rel`.
5. **Recent changes:** `get_recent_changes` (apps installed/modified in 14 days, recent updates); `list_hotfixes`; `get_recent_changes` is often the fastest lead — correlate the start date with updates/drivers/apps.
6. **Disk health:** `get_disk_health`, `get_smart_status`; `chkdsk C: /scan`; disk events 7/11/51/129/153. If failing/backup first.
7. **Memory test:** `mdsched.exe` (Windows Memory Diagnostic; requires reboot; WRITE test) or MemTest86 (manual bootable test). Recommended for repeated BSODs, random corruption, or WHEA errors.
8. **System file / component store repair:** `DISM /Online /Cleanup-Image /RestoreHealth` then `sfc /scannow` (WRITE; Administrator; playbook 27). Review `C:\Windows\Logs\CBS\CBS.log` for `[SR]` lines.
9. **Clean boot:** `msconfig` > Services > Hide all Microsoft services > Disable all, and Task Manager > Startup apps > disable all (WRITE GUI; note what was disabled so you can restore). Reboot; if the issue disappears, re-enable in halves to find the culprit.
10. **Safe Mode:** boot Safe Mode (`msconfig` Boot > Safe boot, or WinRE > Startup Settings). If the problem disappears in Safe Mode, it is a third-party app/driver/service; if it persists, look at Windows/system/hardware.
11. **Problem devices and drivers:** `get_problem_devices`, `Get-PnpDevice`, recent driver updates, rollback/reinstall suspect drivers (playbook 21/39).
12. **Security scan:** `get_defender_status`, `Get-MpThreatDetection`; `Start-MpScan -ScanType QuickScan` or full/offline scan (WRITE) if malware is plausible (playbook 40).
13. **Performance evidence (if slow):** `Get-Counter` for CPU/memory/disk; `Get-CimInstance Win32_PerfFormattedData_PerfProc_Process`; `get_system_info` for free RAM/disk; check thermal throttling/power plan/battery health.
14. **Restore point rollback:** if a recent change is suspect and System Restore points exist, `create_restore_point` isn't needed before restoring; use `rstrui.exe` / `Restore-Computer -RestorePoint N -Confirm:$false` (WRITE/reboot; playbook 28). Verify points with `get_restore_points`.
15. **In-place repair upgrade:** if system files/updates remain broken after DISM/SFC, run matching Windows ISO `setup.exe` > Keep personal files and apps (manual GUI; playbook 46). Back up data and export apps first.
16. **Reset/reinstall:** only after the above, or when the user chooses a clean start/severe malware; follow playbook 46 (backup, BitLocker key, `winget export`, reset or clean install, verify).

## Evidence and verification standards

- **Quote exact values:** exit codes (`Exit code: 0`), Event IDs, error codes (e.g., `0x80070002`), PIDs, service names, file paths, test results (`TcpTestSucceeded : True`). Do not round or invent.
- **Interpret, don't dump:** summarize what the output means and which hypothesis it supports or rejects.
- **Distinguish causes from symptoms:** "Spooler is stopped" is a finding; "corrupt spooler queue job" or "crashing print driver" may be the cause; prove it with jobs/logs.
- **Re-test the original symptom**, not just a proxy. A service `Running` does not prove printing works; `Test-NetConnection` success does not prove the browser page renders. Verify both the diagnostic and the user's actual scenario when possible.
- **One change at a time.** If you change three things and it works, you don't know what fixed it and can't undo safely.
- **Reboot semantics:** if a fix requires a reboot, say it is pending/blocked and list post-reboot verification before claiming success.
- **Honesty:** "Partially fixed", "working around", "blocked on hardware", "not yet verified" are acceptable and expected; "fixed" without verification is not.

## Quick response skeleton

```text
Symptom (restated): <...>
Definition of fixed: <testable check>

Evidence:
- <tool>: <key actual output>
- <event/log>: <ID/provider/time/message summary>
- Recent changes: <apps/updates>
- Playbook matched: <number/title>

Ranked likely causes:
1. <cause> — <confidence> because <evidence>
2. ...

Plan / attempts:
1. <smallest reversible fix> -> <actual result> -> <verification>
2. ...

Change log (with undo):
- <change> | undo: <command>

Status: FIXED / NOT FIXED (next step) / BLOCKED (<reason>, manual steps + what to report)
```

## Safety notes specific to this setup

- File/completion tools: `run_command` executes arbitrary PowerShell/cmd. Critical commands show a Yes/No popup; **only** the commands listed in the server's rule trigger it. Non-critical commands run directly. Do not split a critical action into several non-critical commands to avoid the popup — that defeats the safeguard.
- Always ask in chat before any critical or irreversible action if you are unsure; explain the risk and the undo.
- Never disable Windows Firewall/Defender as a "fix"; add a scoped rule/exclusion only with a clear reason and the user's consent.
- Never edit `C:\Users\t4nv1r\.lmstudio\models`, LM Studio's model files, or unrelated personal files. The MCP server writes only to `D:\qwen-finetune\logs` (log and temporary run files).
- Do not install third-party "cleaner", "optimizer", or "driver updater" tools; use built-in Windows tools and official vendor/Microsoft sources.
- When instructions require a Microsoft download (ISO, Update Catalog KB, driver), treat it as a manual step for the user unless a command documented in the reference covers it.
