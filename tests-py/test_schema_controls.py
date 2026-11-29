"""Offline faulty controls: prove the schemas can fail (no network needed)."""
import pytest
from jsonschema import ValidationError, validate

GOOD = {"id": "x", "name": "Pliers", "price": 12.5,
        "category": {"id": "c", "name": "Pliers"}, "brand": {"id": "b", "name": "ForgeFlex"}}


@pytest.mark.parametrize("broken", [
    {**GOOD, "price": "12.50"},
    {**GOOD, "price": 0},
    {k: v for k, v in GOOD.items() if k != "brand"},
    {**GOOD, "category": {"id": "c"}},
])
def test_product_schema_rejects_faulty_payloads(schema, broken):
    with pytest.raises(ValidationError):
        validate(broken, schema("product"))


def test_product_schema_accepts_golden_payload(schema):
    validate(GOOD, schema("product"))
