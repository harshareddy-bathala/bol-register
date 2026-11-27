"""High-risk rules (CLAUDE.md section 8).

PROTOTYPE THRESHOLDS ONLY. They must be reviewed against MoHFW guidance by a
clinician before any real use. The app never diagnoses or suggests
medicines; it only records what the ASHA said and flags it for the ANM.
"""

from __future__ import annotations

BP_SYS_HIGH = 140
BP_DIA_HIGH = 90


def risk_reasons(bp_sys: int | None, bp_dia: int | None, danger_signs: list[str] | None) -> list[str]:
    """Reason codes for a visit; an empty list means not high risk."""
    reasons: list[str] = []
    if (bp_sys is not None and bp_sys >= BP_SYS_HIGH) or (bp_dia is not None and bp_dia >= BP_DIA_HIGH):
        reasons.append("bp_high")
    for sign in danger_signs or []:
        if sign not in reasons:
            reasons.append(sign)
    return reasons
