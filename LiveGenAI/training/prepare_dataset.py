#!/usr/bin/env python3
"""Validate reviewed LiveGen prompt/schema pairs and create a deterministic split."""

from __future__ import annotations

import argparse
import json
import random
import sys
from pathlib import Path
from typing import Any


SYSTEM_PROMPT = """Generate one complete LiveGen form schema as JSON. Use only supported control types. The root must contain title and fields. Put section and repeater children in their fields arrays. Give every field a globally unique name. Do not invent unsupported properties. Return only the JSON object."""
ROOT_PROPERTIES = {"title", "description", "type", "layout", "fields"}
CONTAINER_TYPES = {"section", "repeater", "repeatable-section"}


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    with path.open(encoding="utf-8") as source:
        for line_number, line in enumerate(source, 1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"{path}:{line_number}: invalid JSON: {error}") from error
            if not isinstance(record, dict):
                raise ValueError(f"{path}:{line_number}: each JSONL entry must be an object")
            records.append(record)
    return records


def load_control_types(path: Path) -> set[str]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise ValueError(f"{path}: expected a JSON array of active web control values: {error}") from error

    if isinstance(value, dict):
        value = value.get("controlTypes")
    if not isinstance(value, list) or not all(isinstance(item, str) and item.strip() for item in value):
        raise ValueError(f"{path}: expected a JSON array of non-empty control type strings")
    controls = {item.strip().casefold() for item in value}
    if not controls:
        raise ValueError(f"{path}: control type list must not be empty")
    return controls


def validate_schema(schema: Any, active_controls: set[str], record_id: str) -> None:
    if not isinstance(schema, dict):
        raise ValueError(f"{record_id}: schema must be a JSON object")
    unsupported_root = set(schema) - ROOT_PROPERTIES
    if unsupported_root:
        raise ValueError(f"{record_id}: unsupported root properties: {sorted(unsupported_root)}")
    if not isinstance(schema.get("title"), str) or not schema["title"].strip():
        raise ValueError(f"{record_id}: schema.title must be a non-empty string")
    fields = schema.get("fields")
    if not isinstance(fields, list) or not fields:
        raise ValueError(f"{record_id}: schema.fields must be a non-empty array")

    names: set[str] = set()

    def visit(field_list: list[Any], path: str) -> None:
        if not field_list:
            raise ValueError(f"{record_id}: {path} must not be empty")
        for index, field in enumerate(field_list):
            field_path = f"{path}[{index}]"
            if not isinstance(field, dict):
                raise ValueError(f"{record_id}: {field_path} must be an object")
            field_type = field.get("type")
            if not isinstance(field_type, str) or field_type.casefold() not in active_controls:
                raise ValueError(
                    f"{record_id}: {field_path}.type {field_type!r} is not an active web control"
                )
            name = field.get("name")
            if not isinstance(name, str) or not name.strip():
                raise ValueError(f"{record_id}: {field_path}.name must be a non-empty string")
            folded_name = name.casefold()
            if folded_name in names:
                raise ValueError(f"{record_id}: duplicate field name {name!r} at {field_path}")
            names.add(folded_name)
            if not isinstance(field.get("label"), str) or not field["label"].strip():
                raise ValueError(f"{record_id}: {field_path}.label must be a non-empty string")

            nested_fields = field.get("fields")
            if field_type.casefold() in CONTAINER_TYPES:
                if not isinstance(nested_fields, list) or not nested_fields:
                    raise ValueError(f"{record_id}: {field_path}.fields is required for {field_type}")
                visit(nested_fields, f"{field_path}.fields")
            elif nested_fields is not None:
                raise ValueError(f"{record_id}: {field_path}.fields is only supported on containers")

            if "optionItems" in field:
                options = field["optionItems"]
                if not isinstance(options, list) or not options:
                    raise ValueError(f"{record_id}: {field_path}.optionItems must be a non-empty array")

    visit(fields, "schema.fields")


def prepare_records(
    pairs: list[dict[str, Any]],
    active_controls: set[str],
    prompt_records: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    if len(pairs) < 2:
        raise ValueError("At least two reviewed prompt/schema pairs are required for a train/validation split")

    prompts_by_id = {record.get("id"): record.get("prompt") for record in prompt_records or []}
    if prompt_records is not None and len(prompts_by_id) != len(prompt_records):
        raise ValueError("The source prompt list contains duplicate or missing IDs")

    seen_ids: set[str] = set()
    prepared: list[dict[str, Any]] = []
    for pair in pairs:
        record_id = pair.get("id")
        prompt = pair.get("prompt")
        schema = pair.get("schema")
        if not isinstance(record_id, str) or not record_id.strip():
            raise ValueError("Every training pair must have a non-empty string id")
        if record_id in seen_ids:
            raise ValueError(f"Duplicate training pair id: {record_id}")
        seen_ids.add(record_id)
        if not isinstance(prompt, str) or not prompt.strip():
            raise ValueError(f"{record_id}: prompt must be a non-empty string")
        if prompt_records is not None:
            if record_id not in prompts_by_id:
                raise ValueError(f"{record_id}: ID is not present in the source prompt list")
            if prompt != prompts_by_id[record_id]:
                raise ValueError(f"{record_id}: prompt does not exactly match the source prompt list")

        validate_schema(schema, active_controls, record_id)
        prepared.append(
            {
                "id": record_id,
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": prompt.strip()},
                    {
                        "role": "assistant",
                        "content": json.dumps(schema, ensure_ascii=False, separators=(",", ":")),
                    },
                ],
            }
        )
    return prepared


def split_records(
    records: list[dict[str, Any]], validation_fraction: float, seed: int
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    if not 0 < validation_fraction < 1:
        raise ValueError("validation_fraction must be between 0 and 1")
    shuffled = records.copy()
    random.Random(seed).shuffle(shuffled)
    validation_count = max(1, round(len(shuffled) * validation_fraction))
    validation_count = min(validation_count, len(shuffled) - 1)
    return shuffled[validation_count:], shuffled[:validation_count]


def write_jsonl(path: Path, records: list[dict[str, Any]]) -> None:
    with path.open("w", encoding="utf-8", newline="\n") as output:
        for record in records:
            output.write(json.dumps(record, ensure_ascii=False) + "\n")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pairs", type=Path, required=True, help="Reviewed JSONL with id, prompt, and schema")
    parser.add_argument("--controls", type=Path, required=True, help="JSON array exported from active web controls")
    parser.add_argument("--prompts", type=Path, help="Optional original prompt-only JSONL for ID/text matching")
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--validation-fraction", type=float, default=0.1)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    try:
        pairs = load_jsonl(args.pairs)
        prompt_records = load_jsonl(args.prompts) if args.prompts else None
        controls = load_control_types(args.controls)
        prepared = prepare_records(pairs, controls, prompt_records)
        train_records, validation_records = split_records(
            prepared, args.validation_fraction, args.seed
        )
        args.output_dir.mkdir(parents=True, exist_ok=True)
        write_jsonl(args.output_dir / "train.jsonl", train_records)
        write_jsonl(args.output_dir / "validation.jsonl", validation_records)
        summary = {
            "baseModel": "Qwen/Qwen3-0.6B",
            "inputPairs": len(prepared),
            "trainRecords": len(train_records),
            "validationRecords": len(validation_records),
            "validationFraction": args.validation_fraction,
            "seed": args.seed,
            "activeControlCount": len(controls),
        }
        (args.output_dir / "dataset-summary.json").write_text(
            json.dumps(summary, indent=2) + "\n", encoding="utf-8"
        )
        print(json.dumps(summary, indent=2))
        return 0
    except (OSError, ValueError, json.JSONDecodeError) as error:
        print(f"Dataset preparation failed: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
