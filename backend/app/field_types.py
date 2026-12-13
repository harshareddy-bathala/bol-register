"""Type checks for visit fields that arrive from a client (POST/PATCH /api/visits,
the parse context). The client's draft is never trusted: a value of the wrong
shape is a clear 422 (`bad_type`), never a crash or a silently odd record.
Numbers sent as numeric strings are accepted ("7" -> 7)."""

from __future__ import annotations

import re
from datetime import date
from typing import Any

from fastapi import HTTPException

from .parser.fields import VISIT_FIELDS

# What a client may send (the parser and the LLM schema only ever produce these).
DANGER_SIGNS = {"bleeding", "swelling", "severe_headache", "blurred_vision", "fits", "reduced_fetal_movement"}
MAX_ITEMS = 10
MAX_NAME = 40
LANGS = {"te", "hi", "en", "ta", "kn", "ml"}
_TAG = re.compile(r"^[a-z_]{1,24}$")


def tag(value: str, default: str) -> str:
    """A short lowercase label (stt_provider, extractor); anything else becomes the default."""
    return value if isinstance(value, str) and _TAG.fullmatch(value) else default


def lang(value: str) -> str:
    """A supported language code, else 422."""
    if value not in LANGS:
        raise HTTPException(422, detail={"error": "bad_type", "issues": [{"code": "bad_type", "field": "language"}]})
    return value


def _num(v: Any, kind: type) -> int | float:
    if isinstance(v, bool):
        raise ValueError
    if isinstance(v, str):
        v = float(v.strip())
    if not isinstance(v, (int, float)):
        raise ValueError
    if kind is int:
        if float(v) != int(v):
            raise ValueError
        return int(v)
    return float(v)


def _clean(name: str, v: Any) -> Any:
    if name == "pregnancy_month":
        return _num(v, int)
    if name in ("weight_kg", "hb"):
        return _num(v, float)
    if name == "bp":
        if not isinstance(v, dict):
            raise ValueError
        out = {"sys": _num(v.get("sys"), int), "dia": _num(v.get("dia"), int)} if v.get("dia") is not None else {"sys": _num(v.get("sys"), int), "dia": None}
        return out
    if name == "danger_signs":
        if not isinstance(v, list) or len(v) > MAX_ITEMS or not all(isinstance(x, str) and x in DANGER_SIGNS for x in v):
            raise ValueError
        return list(dict.fromkeys(v))
    if name == "medicines":
        if not isinstance(v, list) or len(v) > MAX_ITEMS:
            raise ValueError
        meds = []
        for m in v:
            if not isinstance(m, dict) or not isinstance(m.get("name"), str) or not m["name"] or len(m["name"]) > MAX_NAME:
                raise ValueError
            q = m.get("quantity")
            meds.append({"name": m["name"], "quantity": None if q is None else _num(q, int), "given": bool(m.get("given", True))})
        return meds
    if name == "next_visit_date":
        if not isinstance(v, str) or len(v) > 10:
            raise ValueError
        date.fromisoformat(v)
        return v
    return v


def clean_fields(fields: dict[str, Any]) -> dict[str, Any]:
    """Return a copy with each visit field's value type-checked; 422 if any is wrong."""
    bad: list[str] = []
    out: dict[str, Any] = {}
    for name, f in fields.items():
        if name not in VISIT_FIELDS or not isinstance(f, dict) or f.get("value") is None:
            if name in VISIT_FIELDS and f is not None and not isinstance(f, dict):
                bad.append(name)
                continue
            out[name] = f
            continue
        try:
            out[name] = {**f, "value": _clean(name, f["value"])}
        except (ValueError, TypeError, AttributeError, OverflowError):  # "1e400" -> inf
            bad.append(name)
    if bad:
        raise HTTPException(422, detail={"error": "bad_type", "issues": [{"code": "bad_type", "field": b} for b in bad]})
    return out
