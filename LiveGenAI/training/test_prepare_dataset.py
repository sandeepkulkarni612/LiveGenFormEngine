import unittest

from prepare_dataset import prepare_records, split_records, validate_schema


CONTROLS = {"text", "section", "repeater"}


def field(field_type, name, label, fields=None):
    value = {"type": field_type, "name": name, "label": label}
    if fields is not None:
        value["fields"] = fields
    return value


class PrepareDatasetTests(unittest.TestCase):
    def test_accepts_nested_sections_and_repeaters(self):
        schema = {
            "title": "Work History",
            "fields": [
                field("section", "contactSection", "Contact", [field("text", "fullName", "Name")]),
                field(
                    "repeater",
                    "jobs",
                    "Jobs",
                    [field("text", "companyName", "Company")],
                ),
            ],
        }

        validate_schema(schema, CONTROLS, "nested")

    def test_rejects_duplicate_names_across_nested_fields(self):
        schema = {
            "title": "Duplicate",
            "fields": [
                field("text", "sameName", "First"),
                field("section", "details", "Details", [field("text", "SAMENAME", "Second")]),
            ],
        }

        with self.assertRaisesRegex(ValueError, "duplicate field name"):
            validate_schema(schema, CONTROLS, "duplicate")

    def test_rejects_control_not_in_active_web_export(self):
        schema = {"title": "Unsupported", "fields": [field("signature", "sign", "Signature")]}

        with self.assertRaisesRegex(ValueError, "not an active web control"):
            validate_schema(schema, CONTROLS, "unsupported")

    def test_prepared_pairs_keep_target_json_and_seeded_split_is_repeatable(self):
        pairs = [
            {
                "id": f"pair-{index}",
                "prompt": f"Prompt {index}",
                "schema": {"title": f"Form {index}", "fields": [field("text", "name", "Name")]},
            }
            for index in range(10)
        ]

        prepared = prepare_records(pairs, CONTROLS)
        self.assertEqual(prepared[0]["messages"][2]["content"], '{"title":"Form 0","fields":[{"type":"text","name":"name","label":"Name"}]}')
        first_split = split_records(prepared, 0.2, 42)
        second_split = split_records(prepared, 0.2, 42)
        self.assertEqual(first_split, second_split)
        self.assertEqual(len(first_split[1]), 2)


if __name__ == "__main__":
    unittest.main()
