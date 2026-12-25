# Fine-tune Qwen3.5-4B on the cross-OS (Windows/Linux/macOS) system admin dataset with Unsloth + LoRA.
# Designed for a Kaggle notebook (GPU T4 x2 / P100 / L4). Run every cell top-to-bottom.
# Env options:
#   USE_4BIT=1   -> use 4-bit QLoRA (fallback if 16-bit LoRA OOMs on 16 GB T4; Unsloth notes Qwen3.5 prefers 16-bit)
#   SAVE_GGUF=1  -> also export GGUF q4_k_m (slower on Kaggle CPU)
import json
import os
from pathlib import Path

os.environ.setdefault("WANDB_DISABLED", "true")

import torch
from datasets import load_dataset
from unsloth import FastLanguageModel
from trl import SFTConfig, SFTTrainer

# ----------------------------- paths -----------------------------
DATASET_DIR = Path(os.environ.get("DATASET_DIR", "/kaggle/input/cross-os-sysadmin-qa"))
if not (DATASET_DIR / "train.jsonl").exists():
    # Kaggle mounts attached datasets under /kaggle/input/<slug>; find the folder
    # containing both train.jsonl and val.jsonl in case the slug/mount differs.
    input_root = Path("/kaggle/input")
    candidates = sorted(p.parent for p in input_root.rglob("train.jsonl")
                        if (p.parent / "val.jsonl").exists()) if input_root.exists() else []
    if not candidates:
        raise FileNotFoundError(
            "train.jsonl not found under /kaggle/input; attach the cross-os-sysadmin-qa dataset"
        )
    DATASET_DIR = candidates[0]
print("Using DATASET_DIR:", DATASET_DIR, flush=True)
print("Dataset files:", sorted(p.name for p in DATASET_DIR.iterdir()), flush=True)
if not (DATASET_DIR / "val.jsonl").exists():
    raise FileNotFoundError(f"val.jsonl not found in {DATASET_DIR}")
OUT_DIR = Path(os.environ.get("OUT_DIR", "/kaggle/working/finetuned"))
OUT_DIR.mkdir(parents=True, exist_ok=True)

MODEL_NAME = os.environ.get("MODEL_NAME", "DreamFast/Qwen3.5-4B-Uncensored-HauhauCS-Aggressive-Safetensor-Benchmark")
# Training rows include the live "# Tools" block (~2.3k tokens) plus the trajectory,
# so MAX_SEQ_LENGTH must be ~3072 to avoid truncating tool rows. That length needs
# QLoRA on a 16 GB T4; set USE_4BIT=0 only on a bigger GPU.
USE_4BIT = os.environ.get("USE_4BIT", "1") == "1"
SAVE_GGUF = os.environ.get("SAVE_GGUF", "0") == "1"
MAX_SEQ_LENGTH = int(os.environ.get("MAX_SEQ_LENGTH", "3072"))

# ----------------------------- model -----------------------------
model, tokenizer = FastLanguageModel.from_pretrained(
    model_name=MODEL_NAME,
    max_seq_length=MAX_SEQ_LENGTH,
    load_in_4bit=USE_4BIT,
    load_in_16bit=not USE_4BIT,
    full_finetuning=False,
)

model = FastLanguageModel.get_peft_model(
    model,
    r=16,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    lora_alpha=16,
    lora_dropout=0.0,
    bias="none",
    use_gradient_checkpointing="unsloth",
    random_state=3407,
    max_seq_length=MAX_SEQ_LENGTH,
)

# ----------------------------- dataset -----------------------------
# Files are JSONL with a "messages" column: [system, user, assistant, ...].
# IMPORTANT: pass the same tool schemas LM Studio sends at inference so the
# model is trained with the exact "# Tools" system block it will see live.
TOOLS_PATH = DATASET_DIR / "tools.json"
TOOLS = json.loads(TOOLS_PATH.read_text(encoding="utf-8")) if TOOLS_PATH.exists() else None
print("Training with tool schemas:", len(TOOLS) if TOOLS else 0, flush=True)

def to_text(example):
    # Tool-use trajectories are trained with the exact "# Tools" block LM Studio
    # injects; plain QA rows stay short so training keeps a fast average sequence length.
    has_tool = any(m.get("role") == "tool" for m in example["messages"])
    example["text"] = tokenizer.apply_chat_template(
        example["messages"], tools=TOOLS if has_tool else None, tokenize=False, add_generation_prompt=False
    )
    return example

ds = load_dataset(
    "json",
    data_files={
        "train": str(DATASET_DIR / "train.jsonl"),
        "validation": str(DATASET_DIR / "val.jsonl"),
    },
)
ds = ds.map(to_text, remove_columns=[c for c in ds["train"].column_names if c != "messages"])

# ----------------------------- training -----------------------------
trainer = SFTTrainer(
    model=model,
    train_dataset=ds["train"],
    eval_dataset=ds["validation"],
    tokenizer=tokenizer,
    args=SFTConfig(
        dataset_text_field="text",
        max_seq_length=MAX_SEQ_LENGTH,
        per_device_train_batch_size=1,
        per_device_eval_batch_size=1,
        gradient_accumulation_steps=8,
        warmup_steps=10,
        num_train_epochs=2,
        learning_rate=2e-4,
        logging_steps=5,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        output_dir=str(OUT_DIR / "checkpoints"),
        optim="adamw_8bit",
        weight_decay=0.01,
        lr_scheduler_type="linear",
        seed=3407,
        dataset_num_proc=1,
        report_to="none",
        fp16=not torch.cuda.is_bf16_supported(),
        bf16=torch.cuda.is_bf16_supported(),
    ),
)

trainer.train()

# ----------------------------- save -----------------------------
adapter_dir = OUT_DIR / "adapter"
model.save_pretrained(str(adapter_dir))
tokenizer.save_pretrained(str(adapter_dir))
print("Saved LoRA adapter to", adapter_dir)

merged_dir = OUT_DIR / "merged_16bit"
model.save_pretrained_merged(str(merged_dir), tokenizer, save_method="merged_16bit")
print("Saved merged 16-bit model to", merged_dir)

if SAVE_GGUF:
    gguf_dir = OUT_DIR / "gguf"
    model.save_pretrained_gguf(str(gguf_dir), tokenizer, quantization_method="q4_k_m")
    print("Saved GGUF (q4_k_m) to", gguf_dir)

# ----------------------------- quick check -----------------------------
FastLanguageModel.for_inference(model)
samples = [
    "What does Windows Event ID 4740 mean? Answer in one short line.",
    "List available System Restore points in PowerShell.",
    "Disable the local user account alice using PowerShell.",
    "Show the top 5 processes by memory with name and MB in one PowerShell command.",
    "Resolve example.com to an IP address and ping that IP in one PowerShell command.",
    "On Linux, show the PID listening on port 8080 and pass it to ps using xargs in one command.",
    "On macOS, show the SHA-256 hash of ~/Downloads/file.zip.",
]
for q in samples:
    msgs = [
        {"role": "system", "content": "You are a precise Windows system administration expert. Reply with only the exact command(s) or a short direct answer."},
        {"role": "user", "content": q},
    ]
    inputs = tokenizer.apply_chat_template(msgs, tokenize=True, add_generation_prompt=True, enable_thinking=False, return_tensors="pt").to("cuda")
    out = model.generate(input_ids=inputs, max_new_tokens=64, do_sample=False, temperature=0.0)
    text = tokenizer.decode(out[0][inputs.shape[1]:], skip_special_tokens=True)
    print("Q:", q)
    print("A:", text.strip()[:300])
    print("-" * 60)
