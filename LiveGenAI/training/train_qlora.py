#!/usr/bin/env python3
"""QLoRA fine-tune Qwen3-0.6B on prepared LiveGen chat records."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def load_records(path: Path) -> list[dict]:
    records = []
    with path.open(encoding="utf-8") as source:
        for line_number, line in enumerate(source, 1):
            if not line.strip():
                continue
            record = json.loads(line)
            if not isinstance(record.get("messages"), list):
                raise ValueError(f"{path}:{line_number}: record must contain a messages array")
            records.append(record)
    if not records:
        raise ValueError(f"{path}: no training records found")
    return records


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--base-model", default="Qwen/Qwen3-0.6B")
    parser.add_argument("--max-length", type=int, default=2048)
    parser.add_argument("--epochs", type=float, default=3.0)
    parser.add_argument("--learning-rate", type=float, default=2e-4)
    parser.add_argument("--gradient-accumulation-steps", type=int, default=8)
    args = parser.parse_args()

    try:
        import torch
        from datasets import Dataset
        from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
        from transformers import (
            AutoModelForCausalLM,
            AutoTokenizer,
            BitsAndBytesConfig,
            DataCollatorForLanguageModeling,
            Trainer,
            TrainingArguments,
        )
    except ImportError as error:
        print(
            f"Missing training dependency: {error}. Install the pinned requirements on Ubuntu with CUDA.",
            file=sys.stderr,
        )
        return 2

    if not torch.cuda.is_available():
        print("CUDA GPU not detected. This training configuration requires an NVIDIA CUDA GPU.", file=sys.stderr)
        return 2
    if args.max_length < 256 or args.max_length > 4096:
        print("--max-length must be between 256 and 4096 for the 6 GB target GPU.", file=sys.stderr)
        return 2

    train_records = load_records(args.dataset_dir / "train.jsonl")
    validation_records = load_records(args.dataset_dir / "validation.jsonl")
    tokenizer = AutoTokenizer.from_pretrained(args.base_model, trust_remote_code=False)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    def tokenize_record(record: dict) -> dict:
        text = tokenizer.apply_chat_template(
            record["messages"],
            tokenize=False,
            add_generation_prompt=False,
        )
        tokenized = tokenizer(text, truncation=False, padding=False)
        if len(tokenized["input_ids"]) > args.max_length:
            raise ValueError(
                f"{record.get('id', '(unknown id)')}: tokenized form exceeds --max-length "
                f"({len(tokenized['input_ids'])} > {args.max_length}); shorten it or increase the limit"
            )
        tokenized["labels"] = tokenized["input_ids"].copy()
        return tokenized

    train_dataset = Dataset.from_list(train_records).map(
        tokenize_record, remove_columns=["id", "messages"]
    )
    validation_dataset = Dataset.from_list(validation_records).map(
        tokenize_record, remove_columns=["id", "messages"]
    )

    use_bf16 = torch.cuda.is_bf16_supported()
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16
    quantization = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )
    model = AutoModelForCausalLM.from_pretrained(
        args.base_model,
        quantization_config=quantization,
        device_map="auto",
        torch_dtype=compute_dtype,
        trust_remote_code=False,
    )
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(
        model,
        use_gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
    )
    model = get_peft_model(
        model,
        LoraConfig(
            r=8,
            lora_alpha=16,
            lora_dropout=0.05,
            bias="none",
            task_type="CAUSAL_LM",
            target_modules=[
                "q_proj", "k_proj", "v_proj", "o_proj",
                "gate_proj", "up_proj", "down_proj",
            ],
        ),
    )
    model.print_trainable_parameters()

    training_args = TrainingArguments(
        output_dir=str(args.output_dir),
        num_train_epochs=args.epochs,
        learning_rate=args.learning_rate,
        per_device_train_batch_size=1,
        per_device_eval_batch_size=1,
        gradient_accumulation_steps=args.gradient_accumulation_steps,
        gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        optim="paged_adamw_8bit",
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        logging_steps=5,
        report_to="none",
        bf16=use_bf16,
        fp16=not use_bf16,
        dataloader_pin_memory=False,
        remove_unused_columns=False,
        seed=42,
    )
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=validation_dataset,
        data_collator=DataCollatorForLanguageModeling(tokenizer=tokenizer, mlm=False),
        processing_class=tokenizer,
    )
    trainer.train()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    trainer.save_model(str(args.output_dir / "adapter"))
    tokenizer.save_pretrained(str(args.output_dir / "adapter"))
    metrics = trainer.evaluate()
    (args.output_dir / "eval-metrics.json").write_text(
        json.dumps(metrics, indent=2, default=float) + "\n",
        encoding="utf-8",
    )
    print(f"LoRA adapter and evaluation metrics saved in {args.output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
