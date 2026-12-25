# LM Studio Setup: system-cmd MCP + Repair Docs (RAG)

This folder is a local Windows repair assistant setup for LM Studio with a small 4B model (Qwen3.5-4B-Uncensored). It has two parts:
1. **system-cmd MCP server** — live tools that inspect and control this PC (`D:\qwen-finetune\mcp\system-cmd\server.mjs`).
2. **Repair docs** — reference files the model can retrieve in chat (`D:\qwen-finetune\docs\`, organized into `guides/`, `reference/`, and `sources/`; see `docs/README.md`).

Labels in LM Studio can move slightly between versions; the steps below match recent desktop releases (0.3.x/0.4.x).

---

## 1. Confirm the MCP server is registered

`mcp.json` in `C:\Users\t4nv1r\.lmstudio\mcp.json` was backed up to `mcp.json.bak` and now contains:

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

Quick sanity checks in PowerShell:

```powershell
& 'C:\Program Files\nodejs\node.exe' --check 'D:\qwen-finetune\mcp\system-cmd\server.mjs'
& 'C:\Program Files\nodejs\node.exe' 'D:\qwen-finetune\mcp\system-cmd\server.mjs' --check-critical 'Get-Date'          # prints NORMAL
& 'C:\Program Files\nodejs\node.exe' 'D:\qwen-finetune\mcp\system-cmd\server.mjs' --check-critical 'Remove-Item C:\temp\x.txt'  # prints CRITICAL
```

If you edit `mcp.json` in LM Studio's UI instead, keep the same `command` and `args` values and keep valid JSON.

## 2. Restart LM Studio

1. Save your chats and close LM Studio completely (also quit it from the system tray if it stays there).
2. Start LM Studio again. This reloads `mcp.json` and starts the `system-cmd` server on demand over stdio.

## 3. Enable system-cmd in the MCP panel

1. Open the **MCP** panel (sidebar / Integrations / Developer section; wording varies by version). You should see a server named **system-cmd**.
2. If it shows an error or is not listed:
   - Confirm the `command` path is exactly `C:\Program Files\nodejs\node.exe` and the `args` path is exactly `D:\qwen-finetune\mcp\system-cmd\server.mjs`.
   - Run the server manually from PowerShell to see errors: `& 'C:\Program Files\nodejs\node.exe' 'D:\qwen-finetune\mcp\system-cmd\server.mjs'` (it waits for JSON-RPC input; press Ctrl+C to stop).
   - Check `D:\qwen-finetune\logs\mcp-calls.log` for calls and errors.
3. Make sure the server is enabled (green/connected). Reload or restart LM Studio after changing `mcp.json`.

## 4. Enable tools for the chat

1. Start a new chat and select your model: **Qwen3.5-4B-Uncensored** (the local GGUF).
2. Open the chat's **tools / MCP** toggle (wrench/tools icon or "Tools" selector in the chat composer / right sidebar) and enable **system-cmd** for this chat. Some versions require enabling individual tools or "Allow all tools".
3. Tool calling depends on the model's chat template/tool-use support in LM Studio. If the model does not call tools automatically, explicitly say: **"Use the system-cmd tools. Start with get_system_info."**
4. Test it:
   - **System inspection test:** "Use the `get_system_info` tool and summarize my OS, CPU, RAM, disks, and GPU in 4 bullets."
   - **Command test:** "Use `run_command` to run `Get-Date` and show the exit code and output."
   - If you see no tool call, check the MCP panel status, confirm tools are toggled on for this chat, and try a model/preset with tool use enabled.

### Tool behavior and safety

- Read-only tools run PowerShell with `-NoProfile -ExecutionPolicy Bypass`, a 30-second timeout, and output capped around 4000 characters.
- `run_command` runs any PowerShell or cmd command; default timeout 120 seconds (1-900 allowed), output capped around 8000 characters. Use `elevated: true` for Administrator commands (UAC prompt appears).
- Critical commands (Remove-Item, Stop-Service, reg add/delete, shutdown, bcdedit, format, del /f, rd /s, winget uninstall, msiexec /x, Set-ExecutionPolicy, Set-MpPreference, and others) show a native **Yes/No popup** titled "LM Studio wants to run a critical command" before running. Default button is No. `create_restore_point` uses the same popup, then UAC.
- If you click No, the tool returns "Cancelled by user. Command was not run." If UAC is cancelled, it returns "Elevation cancelled or failed."
- Non-critical commands (Get-*, ipconfig, ping, winget install, New-Item, mkdir, sfc, DISM /RestoreHealth, Start-Service, etc.) run directly without a popup.
- Every tools/call is logged to `D:\qwen-finetune\logs\mcp-calls.log` (timestamp, tool, arguments, exit code, output length, critical/confirmed).
- Some read-only tools need Administrator for full data (BitLocker, restore points, SMART counters, NetSecurity firewall commands). They return a clear "not available" message when access is denied instead of failing silently; use an elevated `run_command` when you need those details.
- The server works only inside `D:\qwen-finetune` for its logs/temp files; your commands can of course affect the rest of Windows (that is the point), so review what the model asks to run.

## 5. RAG: attach docs to a chat (file search / documents)

LM Studio can retrieve relevant chunks from documents attached to a chat. This needs an **embedding model** (separate from the chat model).

### 5.1 Get the embedding model (nomic-embed-text)

1. Open the model search/download panel in LM Studio.
2. Search for **nomic-embed-text** (for example `nomic-ai/nomic-embed-text-v1.5-GGUF` or the LM Studio listing `text-embedding-nomic-embed-text-v1.5`).
3. Download it if it is not already in **My Models** — it may need re-downloading since it was removed. An embedding model is small; make sure its download completes.
4. Do not unload it while you plan to chat with documents. The chat model remains Qwen3.5-4B-Uncensored; the embedding model only indexes/searches documents.

### 5.2 Attach documents/files

1. Start a chat with the chat model loaded.
2. Use the **attach / paperclip** button (or drag files into the chat window; some versions have "Add documents" or a "Documents / RAG" section) and select files from `D:\qwen-finetune\docs\`.
3. Attach these **first** (recommended order):
   - `D:\qwen-finetune\docs\reference\windows-commands-reference.md` — master command reference by topic.
   - `D:\qwen-finetune\docs\reference\troubleshooting-playbooks.md` — 46 symptom->diagnostic->fix playbooks.
4. Wait until LM Studio finishes parsing/chunking/indexing (document/chunk count appears). If prompted for an embedding model, choose **nomic-embed-text**.
5. Keep the **retrieval / file-search (RAG) toggle** for the chat enabled.
6. Ask a test question that requires the docs: "According to troubleshooting-playbooks.md, list the first three read-only diagnostics for a DNS failure." The answer should reflect the attached doc.

### 5.3 Attaching folders

- You can drag a **folder** (e.g., `D:\qwen-finetune\docs\sources\web`) into the chat if your LM Studio version supports folder drops; it will try to add supported files inside. Start with single files instead of the whole folder so a 4B model is not overwhelmed.
- `.md`, `.txt`, and text-based formats are best. `docs\sources\official-help\*.cab` files are compressed offline PowerShell help packages, not readable documents for RAG — do not attach `.cab` files. `docs\sources\web\*.md` are plain markdown and can be attached selectively.
- If folder attach is unavailable, attach individual files or paste the relevant section into the chat.

### 5.4 Recommended document order for a 4B model

Keep retrieval simple and focused; too many documents dilute results:

1. `windows-commands-reference.md` + `troubleshooting-playbooks.md` — always first (core knowledge).
2. Add `docs\sources\web\<number>-<topic>.md` only when the task needs that cmdlet/command (e.g. `17-new-netfirewallrule.md`, `20-checkpoint-computer.md`, `27-sfc.md`, `33-powercfg.md`). Remove them when moving to an unrelated problem.
3. Do **not** attach all 40 web pages, offline help files, logs, or large unrelated files at once. For a 4B model, 2-5 focused documents is usually best.
4. Put `LMSTUDIO-SYSTEM-PROMPT.md` into the **system prompt** field (not necessarily as a RAG document) so the procedure is always followed. `universal-fix-protocol.md` can also be attached if your version does not support a system prompt or if you want it retrievable.
5. Start a fresh chat for a new unrelated problem; old chat context and old documents can bias a small model.

### 5.5 If RAG is not working

- Confirm an embedding model is downloaded and selected; if `nomic-embed-text` was deleted, download it again (section 5.1).
- Make sure files are `.md`/`.txt`/supported text, not `.cab`; check document count after attaching.
- Reload the chat or restart LM Studio after downloading the embedding model.
- If attachment/RAG is unavailable in your LM Studio version, paste the relevant short section from `troubleshooting-playbooks.md` or `windows-commands-reference.md` directly into the prompt and continue; live diagnostics still come from the MCP tools.

## 6. Set the system prompt

1. Open the chat or model preset settings and paste the contents of `D:\qwen-finetune\docs\guides\LMSTUDIO-SYSTEM-PROMPT.md` into the **System Prompt** field.
2. Save the preset so it applies to repair chats.
3. Start with a simple prompt ("My Wi-Fi keeps disconnecting, please diagnose it") and let the model follow the loop: diagnose -> hypothesis -> smallest fix -> verify.

## 7. Test prompts

**1) System inspection test (tools + RAG):**
> Use your system-cmd tools to inspect this PC. Run get_system_info, get_disk_health, and get_event_logs (last 5). Then give me a 5-bullet health summary with real numbers: OS/build, CPU, RAM, disk free space, and any recent error events.

**2) Command-knowledge test (docs):**
> Using troubleshooting-playbooks.md, explain the exact read-only diagnostics and the smallest first fix for "port 8080 already in use". Include the PowerShell commands and which steps are WRITE.

**3) Troubleshooting test (full loop):**
> My browser says DNS_PROBE_FINISHED_NXDOMAIN. Diagnose with get_network_info / run_command (read-only), list ranked likely causes with evidence, apply the smallest reversible fix, then verify DNS resolution and report the result. Ask me before any critical command.

**4) Critical-command popup test (optional):**
> Create a restore point called "Before LM Studio test" using create_restore_point.
A Yes/No popup should appear; if you click No, the model should say the command was cancelled and was not run.

## 8. Troubleshooting the setup

| Problem | Check / fix |
|---|---|
| system-cmd not listed in MCP panel | Restart LM Studio fully; validate `mcp.json` JSON; confirm `node.exe` path and `server.mjs` path exist; run server manually. |
| Model replies without calling tools | Enable tools for this chat; use explicit "Use the `get_system_info` tool"; check that the model preset supports tool use. |
| Tool returns "not available" for BitLocker/restore points/SMART/firewall | Access denied for standard users on those cmdlets. Use `run_command` with `elevated: true` (approve UAC) or accept the limited data. |
| Popup didn't appear for a critical command | Check the exact command against `--check-critical`; only matching patterns trigger the popup. Non-critical commands run directly. |
| Popup/UAC cancelled | Nothing critical ran (or elevation failed); ask the user before retrying. |
| RAG can't find info | Confirm docs attached and indexed, embedding model `nomic-embed-text` downloaded/selected, retrieval toggle on; reduce to 2-3 relevant docs; read the relevant doc section and quote it. |
| nomic-embed-text missing | Re-download it in LM Studio model search; RAG needs an embedding model. |
| Logs / cleanup | Call log: `D:\qwen-finetune\logs\mcp-calls.log`; temporary run files live only under `D:\qwen-finetune\logs\tmp` and are cleaned after each call. Run the automated tests with `node D:\qwen-finetune\tests\test-mcp.mjs`. |
| Backup of LM Studio config | Original `mcp.json` saved at `C:\Users\t4nv1r\.lmstudio\mcp.json.bak`. |

## 9. Weak-areas cheatsheet (attach first)

`docs\reference\weak-areas-cheatsheet.md` was added after the 1400-case knowledge test. It contains the exact fixes for the model's weakest areas: Event IDs, BSOD stop codes, recovery/BitLocker/storage/WMI cmdlet names, service startup type, GUI `msc`/`cpl`/`ms-settings:` shortcuts, and the user-profile safety rule.

Recommended attach order for the 4B model:
1. `weak-areas-cheatsheet.md` (small, high-value — keep it attachable/pinned)
2. `troubleshooting-playbooks.md`
3. `windows-commands-reference.md`
4. `linux-macos-gaps-cheatsheet.md` (only when Linux/macOS gaps are needed — gap-only sheet; the base model already knows common Linux/macOS basics)

If RAG file search is unavailable, paste the cheatsheet into the system prompt or as the first message; it is compact enough for a 4K context.

**Safety reminder for the uncensored model:** never let it disable a user by deleting `C:\Users\<name>`; correct commands are `Disable-LocalUser -Name <user>` or `net user <user> /active:no`. Always read the confirmation popup command before approving.
