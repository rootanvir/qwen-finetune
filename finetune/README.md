# Cross-OS (Windows/Linux/macOS) System Admin Qwen3.5-4B fine-tune

## Why this must run on Kaggle / cloud GPU
- This laptop has **no NVIDIA CUDA GPU** (AMD Ryzen 5 5500U + Radeon iGPU, 15.4 GB RAM).
- The local LM Studio model is a **2.5 GB Q4_K_M GGUF** — training must start from the **unquantized HF base** (`Qwen/Qwen3.5-4B`), not the GGUF.
- The earlier unquantized base + training env were deleted from `D:\qwen-finetune`.
- Training a 4B model on CPU/RAM here is impractical; a free **Kaggle GPU (T4/P100 16 GB)** or Colab/cloud GPU is the practical route.

## What's in this folder
| File | Purpose |
|---|---|
| `cross-os-sysadmin-qa-dataset.zip` | upload this as a Kaggle Dataset (`cross-os-sysadmin-qa`) |
| `cross-os-sysadmin-qlora-kaggle.ipynb` | upload/import as the Kaggle notebook |
| `README.md` | instructions |

Dataset source files, builders, and the standalone training script are kept in `scripts\finetune-source\` (`dataset\train.jsonl`, `val.jsonl`, `all.jsonl`, `stats.json`, `tools.json`, `build-dataset.mjs`, `build_tool_use_dataset.mjs`, `merge_tool_dataset.mjs`, `export_tool_schema.mjs`, `train_qlora_kaggle.py`).

## Dataset composition (2,051 train + 93 val; non-overlapping design)
- 1,210 passing answers from the 1400-case Windows knowledge test (cleaned)
- 24 manually audited valid answers from that test
- 67 passing Windows answers from the earlier 100-case test
- **113 curated Windows corrections**: Event IDs, BSOD stop codes, recovery cmdlets (`Checkpoint-Computer`, `Enable-ComputerRestore`, `Restore-Computer`, `reagentc`), BitLocker cmdlets, partitions/storage, WMI classes, `ms-settings:` URIs, GUI shortcuts, service startup type, `Disable-LocalUser`, DNS/firewall cmdlets, PowerShell basics.
- **110 gap-only Linux/macOS additions** — no overlap with common commands the base model already knows: `du -sh .`, `networksetup -listallhardwareports`, less-common Linux admin (`ss -tulpn`, `lsof -i :port`, `journalctl` flags, `resolvectl`, `ufw`/`firewall-cmd`/`nft`, `lsblk -f`, `smartctl`, `fsck`, `dpkg -S`/`rpm -qf`, `dmesg -T`, `hostnamectl`, `crontab`), macOS admin (`launchctl`, `diskutil`, `hdiutil`, `pmset`, `caffeinate`, `defaults`, `log show`/`log stream`, `mdfind`/`mdls`, `pbcopy`/`pbpaste`, `xattr`, `system_profiler`, `softwareupdate`, `xcode-select`, `spctl`, `csrutil`, `brew` casks/services, `dscl`/`sysadminctl`, `systemsetup`, `scutil`, `networksetup`), and BSD-vs-GNU differences (`sed -i ''`, `date -v`, `stat -f`, `realpath`, `chflags`).

- **141 Linux full-system additions** — system info, files/permissions/ACLs, disks/LVM/RAID/LUKS/SMART, processes/services, systemd/journald, users, networking, firewall/security, apt/dnf/yum/rpm/pacman/snap/flatpak, cron/systemd timers/boot, and shell execution/chaining.
- **142 macOS full-system additions** — system info, files/xattrs/ACLs, diskutil/APFS/hdiutil/Time Machine, launchd/brew services, processes, users/Directory Services, networksetup/scutil/pf/socketfilterfw, codesign/spctl/pkgutil/softwareupdate/brew, unified logs, and shell/AppleScript execution.
- **86 multi-command / chaining additions** — one command line or script combining several steps using PowerShell `;`, `|`, variables (`$x = ...; ... $x`) and `$(...)`, `ForEach-Object`, cmd `for /f` / `&&` / `|`, Linux/macOS `xargs` and command substitution. Teaches the model to combine work in one call and feed one command's output into the next command.
- **95 general MCP tool-use trajectories (repeated 3× = 285 rows)** — real tool calls against `system-cmd`: all 27 read-only tools + `run_command` + multi-tool diagnostics (`tool_calls → tool response → final answer`). Tool rows are rendered with the live `tools.json` schema block (`# Tools`) so training matches LM Studio inference. Wi-Fi/system identifiers in the committed data are sanitized placeholders.

> Note: this is an SFT set (~2.0k). It teaches syntax/format, MCP tool execution, and patches common mistakes; evaluate on the 93-example validation split and live tool-use checks after training.

## Kaggle steps (free GPU)
1. Create a Kaggle account → **Datasets → New Dataset** → upload `cross-os-sysadmin-qa-dataset.zip` → name it `cross-os-sysadmin-qa`.
2. Create a **New Notebook**:
   - Add the `cross-os-sysadmin-qa` dataset as Input.
   - Settings → Accelerator → **GPU T4 x2** (or P100/L4 if available), Internet **On**.
3. Upload/import `cross-os-sysadmin-qlora-kaggle.ipynb` and run it (standalone script: `scripts\finetune-source\train_qlora_kaggle.py`).
4. Default run = 4-bit QLoRA (`USE_4BIT=1`) on the uncensored BF16 base `DreamFast/Qwen3.5-4B-Uncensored-HauhauCS-Aggressive-Safetensor-Benchmark`.
   - `MAX_SEQ_LENGTH=3072` by default so tool rows with the `# Tools` block are not truncated.
   - To also export `q4_k_m` GGUF on Kaggle: `SAVE_GGUF=1` (takes extra time; local conversion with llama.cpp is faster).
5. Outputs in `/kaggle/working/finetuned/`:
   - `adapter/` — LoRA adapter
   - `merged_16bit/` — merged HF model (download this, then convert with `llama.cpp/convert_hf_to_gguf.py --outtype f16 --no-mtp` and `llama-quantize ... Q4_K_M`)
   - `gguf/` (if SAVE_GGUF=1) — ready for LM Studio
6. Import the Q4_K_M GGUF in LM Studio: **My Models → Import**. Keep the original Qwen3.5 chat template (do not override) so the **Thinking** toggle works; load only one model at a time.

## Notes / caveats
- Base model is the uncensored **HauhauCS Qwen3.5-4B-Uncensored-HauhauCS-Aggressive** family (DreamFast BF16 safetensors conversion). The original GGUF base stays untouched in LM Studio.
- Stage 1 requires `transformers v5` for Qwen3.5 (Unsloth installs it; don't pin older).
- Training tool rows include the same `# Tools` schema block LM Studio sends at inference; keeping that in sync is important for consistent tool use.
- Use the **short** LM Studio system prompt from `docs/guides/LMSTUDIO-SYSTEM-PROMPT.md` (the long loop-style prompt makes the 4B model over-call tools).
- After training, evaluate: (a) sample answers, (b) validation split, (c) live MCP tool-use + Thinking checks in LM Studio.
