"""Score the parser against the off-script set (our own written sentences, not field data).

A *wrong* result is one that could save something false:
- a field value that differs from the label,
- a field present that the label says must be absent,
- a person picked when the label says the app must ask, or the wrong person,
- the wrong intent.
A *missed* field (the app asks for it again, or flags it out of range so the
server refuses it) is allowed: that is the safe failure.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

HERE = Path(__file__).parent
TODAY = date(2026, 12, 12)
ALL = ["te", "hi", "en", "ta", "kn", "ml"]


def load() -> list[dict]:
    out = []
    for f in sorted(HERE.glob("*.json")):
        out += [{**c, "file": f.stem} for c in json.loads(f.read_text())]
    return out


@dataclass
class Score:
    case: dict
    wrong: list[str] = field(default_factory=list)
    found: int = 0
    expected: int = 0


def _same(a, b) -> bool:
    if isinstance(a, float) or isinstance(b, float):
        return a is not None and b is not None and abs(float(a) - float(b)) < 1e-6
    if isinstance(a, list) and isinstance(b, list) and a and isinstance(a[0], dict):
        key = lambda m: m.get("name", "")  # noqa: E731
        return sorted(a, key=key) == sorted(b, key=key)
    if isinstance(a, list) and isinstance(b, list):
        return sorted(a) == sorted(b)
    return a == b


def score(case: dict, res, ids: dict[str, int]) -> Score:
    s = Score(case)
    if res.intent != case["intent"]:
        s.wrong.append(f"intent {res.intent} != {case['intent']}")
        return s
    if case["intent"] != "visit":
        return s
    pv = (res.fields.get("person") or {}).get("value") or {}
    got = pv.get("beneficiary_id")
    want = case["person"]
    if want == "ask" and got is not None:
        s.wrong.append(f"picked person {got} instead of asking")
    elif want == "new" and got is not None:
        s.wrong.append(f"matched person {got}, should be someone new")
    elif want not in ("ask", "new", None) and got is not None and got != ids[want]:
        s.wrong.append(f"person {got} != {want}")
    asked = {i["field"] for i in res.issues if i.get("field")}  # re-asked; the server refuses to save it
    for name, value in case["fields"].items():
        s.expected += 1
        f = res.fields.get(name)
        if not f or f.get("value") is None or name in asked:
            continue  # missed: the app asks again
        if _same(f["value"], value):
            s.found += 1
        else:
            s.wrong.append(f"{name} {f['value']!r} != {value!r}")
    for name in case["absent"]:
        f = res.fields.get(name)
        if f and f.get("value") not in (None, []) and name not in asked:
            s.wrong.append(f"{name} should be absent, got {f['value']!r}")
    return s
