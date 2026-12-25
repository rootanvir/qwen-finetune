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

Dataset source files, the builder, and the standalone training script are kept in `scripts\finetune-source\` (`dataset\train.jsonl`, `val.jsonl`, `all.jsonl`, `stats.json`, `build-dataset.mjs`, `train_qlora_kaggle.py`).

## Dataset composition (1,859 examples; non-overlapping design)
- 1,210 passing answers from the 1400-case Windows knowledge test (cleaned)
- 24 manually audited valid answers from that test
- 67 passing Windows answers from the earlier 100-case test
- **113 curated Windows corrections**: Event IDs, BSOD stop codes, recovery cmdlets (`Checkpoint-Computer`, `Enable-ComputerRestore`, `Restore-Computer`, `reagentc`), BitLocker cmdlets, partitions/storage, WMI classes, `ms-settings:` URIs, GUI shortcuts, service startup type, `Disable-LocalUser`, DNS/firewall cmdlets, PowerShell basics.
- **110 gap-only Linux/macOS additions** — no overlap with common commands the base model already knows: `du -sh .`, `networksetup -listallhardwareports`, less-common Linux admin (`ss -tulpn`, `lsof -i :port`, `journalctl` flags, `resolvectl`, `ufw`/`firewall-cmd`/`nft`, `lsblk -f`, `smartctl`, `fsck`, `dpkg -S`/`rpm -qf`, `dmesg -T`, `hostnamectl`, `crontab`), macOS admin (`launchctl`, `diskutil`, `hdiutil`, `pmset`, `caffeinate`, `defaults`, `log show`/`log stream`, `mdfind`/`mdls`, `pbcopy`/`pbpaste`, `xattr`, `system_profiler`, `softwareupdate`, `xcode-select`, `spctl`, `csrutil`, `brew` casks/services, `dscl`/`sysadminctl`, `systemsetup`, `scutil`, `networksetup`), and BSD-vs-GNU differences (`sed -i ''`, `date -v`, `stat -f`, `realpath`, `chflags`).

- **141 Linux full-system additions** — system info, files/permissions/ACLs, disks/LVM/RAID/LUKS/SMART, processes/services, systemd/journald, users, networking, firewall/security, apt/dnf/yum/rpm/pacman/snap/flatpak, cron/systemd timers/boot, and shell execution/chaining.
- **142 macOS full-system additions** — system info, files/xattrs/ACLs, diskutil/APFS/hdiutil/Time Machine, launchd/brew services, processes, users/Directory Services, networksetup/scutil/pf/socketfilterfw, codesign/spctl/pkgutil/softwareupdate/brew, unified logs, and shell/AppleScript execution.
- **86 multi-command / chaining additions** — one command line or script combining several steps using PowerShell `;`, `|`, variables (`$x = ...; ... $x`) and `$(...)`, `ForEach-Object`, cmd `for /f` / `&&` / `|`, Linux/macOS `xargs` and command substitution. Teaches the model to combine work in one call and feed one command's output into the next command.

> Note: this is an SFT set (~1.9k). It teaches syntax/format and patches common mistakes; evaluate on the 93-example validation split and re-run the 190 failed test cases after training.

## Kaggle steps (free GPU)
1. Create a Kaggle account → **Datasets → New Dataset** → upload `cross-os-sysadmin-qa-dataset.zip` → name it `cross-os-sysadmin-qa`.
2. Create a **New Notebook**:
   - Add the `cross-os-sysadmin-qa` dataset as Input.
   - Settings → Accelerator → **GPU T4 x2** (or P100/L4 if available), Internet **On**.
3. Upload/import `cross-os-sysadmin-qlora-kaggle.ipynb` and run it (standalone script: `scripts\finetune-source\train_qlora_kaggle.py`).
4. Default run = 16-bit LoRA (`load_in_16bit=True`) on `Qwen/Qwen3.5-4B`.
   - If you get CUDA OOM → set environment `USE_4BIT=1` (4-bit QLoRA; Unsloth warns Qwen3.5 prefers 16-bit).
   - To also export `q4_k_m` GGUF on Kaggle: `SAVE_GGUF=1` (takes extra time; Kaggle CPU conversion may be slow).
5. Outputs in `/kaggle/working/finetuned/`:
   - `adapter/` — LoRA adapter
   - `merged_16bit/` — merged HF model
   - `gguf/` (if SAVE_GGUF=1) — ready for LM Studio
6. Download `gguf/*.gguf` (or adapter/merged) → in LM Studio: **My Models → Import** the GGUF.

## Notes / caveats
- Base model is **Qwen/Qwen3.5-4B** (official). The local LM Studio model is a community "uncensored" fine-tune (HauhauCS, HF API returned 401); its unquantized weights are not available locally, so this fine-tune targets the official Qwen3.5-4B base.
- Stage 1 requires `transformers v5` for Qwen3.5 (Unsloth installs it; don't pin older).
- Kaggle T4 16 GB: 16-bit LoRA may fit with batch 1 + grad checkpointing; if OOM, use `USE_4BIT=1` or reduce `MAX_SEQ_LENGTH` to 768.
- After training, evaluate: (a) validation loss, (b) sample answers, (c) re-run the 190 failed test questions (or full 1400) against the fine-tuned model.
