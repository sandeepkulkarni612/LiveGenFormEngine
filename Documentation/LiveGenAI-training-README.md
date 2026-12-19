# Fine-tune Qwen3 0.6B for LiveGen form generation

This is an offline QLoRA supervised fine-tuning pipeline for the `Qwen/Qwen3-0.6B`
base model. It does not change the application's configured Ollama model or
production data. Generated prompts alone are not training examples: every prompt
needs a reviewed target LiveGen schema.

## 1. Prepare reviewed examples

In Livegen AI Trainer, review each prompt and click **Save as correct** only for
forms you approve. Click **Export reviewed JSONL** when done; that download
already contains the required `id`, `prompt`, and reviewed `schema` records.
Alternatively, copy `training-pairs.example.jsonl` to `training-pairs.jsonl` and
add reviewed records manually:

The trainer saves approved pairs and the current prompt position in
`livegen.ai_form_trainer_examples` and `livegen.ai_form_trainer_progress`,
scoped by tenant schema and authenticated user. Those tables are created
automatically on first trainer API use; the explicit DDL is also available in
`DBScripts/create_ai_form_trainer_tables.sql`.

```json
{"id":"form-prompt-001","prompt":"Exact user prompt text","schema":{"title":"Reviewed form","fields":[{"type":"text","name":"fullName","label":"Full Name"}]}}
```

`schema` must be a JSON object, not a quoted JSON string. Keep the `id` and
`prompt` identical to the corresponding entry in
`form-generation-prompts.jsonl`. Do not use unreviewed AI output as the target.
Do not include real personal or sensitive information.

Export the current active web control values from PostgreSQL as a JSON array.
This query is read-only and returns only controls available to the web builder:

```sql
SELECT COALESCE(
    json_agg(control_value ORDER BY id) FILTER (WHERE control_value IS NOT NULL AND BTRIM(control_value) <> ''),
    '[]'::json
)
FROM livegen.form_controls
WHERE web = TRUE;
```

Save the output as `active-web-control-types.json`. The preparation script checks
that every field type is in this exported allowlist, nested sections/repeaters
have non-empty `fields` arrays, field names are globally unique, and the schema
has no unknown root properties. Run each schema through LiveGen's server-side
validator too; it remains the authoritative validation.

## 2. Set up Ubuntu with the 6 GB NVIDIA GPU

Use Python 3.10 or 3.11 in a virtual environment. Install a PyTorch build
compatible with the machine's installed NVIDIA driver/CUDA first, then install
the pinned training packages:

```bash
cd LiveGenAI/training
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
```

Install PyTorch using the command recommended by
[the official PyTorch selector](https://pytorch.org/get-started/locally/) for
the host's driver, then:

```bash
python -m pip install -r requirements.txt
```

The base model is downloaded from Hugging Face on first use. Make sure the
training host has network access and enough disk space. The scripts do not upload
the dataset or model to a remote service.

## 3. Validate and split the dataset

```bash
python prepare_dataset.py \
  --pairs training-pairs.jsonl \
  --prompts form-generation-prompts.jsonl \
  --controls active-web-control-types.json \
  --output-dir prepared \
  --validation-fraction 0.1 \
  --seed 42
```

This writes `prepared/train.jsonl`, `prepared/validation.jsonl`, and a summary.
At least two reviewed pairs are required. The split is deterministic. Review the
held-out set; do not train on it.

## 4. Train a QLoRA adapter

```bash
python train_qlora.py \
  --dataset-dir prepared \
  --output-dir output/qwen3-0.6b-livegen \
  --base-model Qwen/Qwen3-0.6B \
  --max-length 2048 \
  --epochs 3
```

Defaults use 4-bit NF4 quantization, rank-8 LoRA, batch size 1, gradient
checkpointing, and gradient accumulation. These settings are conservative for
6 GB VRAM. If CUDA reports out-of-memory, lower `--max-length` (for example to
1024) before changing other settings. If a form is truncated at that length,
shorten examples or use a larger-GPU host instead.

The output contains the adapter and `eval-metrics.json`. Review evaluation loss
and, more importantly, generate schemas for held-out prompts and run them through
the real LiveGen validator and renderer before considering the adapter useful.
A low loss alone does not establish correct form generation.

## 5. Export for Ollama (optional)

Merge the adapter into the base weights:

```bash
python export_merged_model.py \
  --base-model Qwen/Qwen3-0.6B \
  --adapter-dir output/qwen3-0.6b-livegen/adapter \
  --output-dir output/qwen3-0.6b-livegen-merged
```

Then use a recent `llama.cpp` checkout that supports Qwen3 to convert and
quantize the merged model:

```bash
python /path/to/llama.cpp/convert_hf_to_gguf.py \
  output/qwen3-0.6b-livegen-merged \
  --outfile output/qwen3-0.6b-livegen-f16.gguf \
  --outtype f16
/path/to/llama.cpp/build/bin/llama-quantize \
  output/qwen3-0.6b-livegen-f16.gguf \
  output/qwen3-0.6b-livegen-q4_k_m.gguf \
  Q4_K_M
```

Create a separate Ollama model; do not overwrite the current model:

```text
FROM ./output/qwen3-0.6b-livegen-q4_k_m.gguf
```

Save that as `Modelfile`, then run:

```bash
ollama create livegen-qwen3-0.6b-form-tuned -f Modelfile
ollama run livegen-qwen3-0.6b-form-tuned
```

Test it outside production first. Only change `LiveGenAISettings.Model` after
the candidate passes the held-out prompt set, LiveGen schema validation, and
render/save/reopen checks. Keep server-side validation and repair enabled.

## Scope and limitations

- The included 100 prompts are prompts only, not labeled training data.
- Fine-tuning requires one accurate, reviewed target schema per training prompt.
- A 0.6B model can still fail complex schema tasks; server validation is
  mandatory.
- This pipeline trains an adapter from Hugging Face weights. Ollama itself is
  used to serve the exported model, not to perform fine-tuning.
- Training and export are not executed by the application or deployment process.
