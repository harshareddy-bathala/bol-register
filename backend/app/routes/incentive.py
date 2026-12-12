"""GET /api/incentive — her monthly incentive claim (sample rates), plus a CSV."""

import csv
import io
import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlmodel import Session

from ..db import get_session
from ..incentive import claim
from ..timeutil import today as ist_today

router = APIRouter(prefix="/api", tags=["incentive"])


def _month(month: Optional[str]) -> str:
    month = month or ist_today().strftime("%Y-%m")
    # Years kept to a sane window: 9999-12 would overflow the month's end date (a 500).
    if not re.fullmatch(r"(19|20)\d{2}-(0[1-9]|1[0-2])", month):
        raise HTTPException(status_code=422, detail="month must be YYYY-MM")
    return month


@router.get("/incentive")
def get_incentive(month: Optional[str] = None, session: Session = Depends(get_session)) -> dict:
    return claim(session, _month(month))


@router.get("/incentive/export.csv")
def incentive_csv(month: Optional[str] = None, session: Session = Depends(get_session)) -> StreamingResponse:
    c = claim(session, _month(month))
    buf = io.StringIO()
    buf.write("﻿")  # BOM so Excel opens it as UTF-8
    w = csv.writer(buf)
    w.writerow(["month", "activity", "count", "rate_rupees", "amount_rupees"])
    for ln in c["lines"]:
        w.writerow([c["month"], ln["label"], ln["count"], ln["rate"], ln["amount"]])
    w.writerow([c["month"], "TOTAL", "", "", c["total"]])
    w.writerow([c["month"], f"Not confirmed yet (not claimed): {c['unconfirmed']} visits", "", "", ""])
    w.writerow([c["month"], c["note"], "", "", ""])
    return StreamingResponse(
        iter([buf.getvalue()]), media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="bol-register-incentive-{c["month"]}.csv"'},
    )
