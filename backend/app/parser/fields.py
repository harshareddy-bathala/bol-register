"""Shared field types for the parser."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass
class Field:
    """One extracted value plus the exact words it came from."""

    value: Any
    source_text: str
    confidence: float

    def to_dict(self) -> dict:
        return {"value": self.value, "source_text": self.source_text, "confidence": round(self.confidence, 2)}


def issue(code: str, field: str | None) -> dict:
    """An issue names the one field to re-ask (or None for whole-utterance issues)."""
    return {"code": code, "field": field}


# Visit fields in read-back order. "person" is handled separately.
VISIT_FIELDS = ("pregnancy_month", "bp", "weight_kg", "hb", "medicines", "danger_signs", "next_visit_date")
