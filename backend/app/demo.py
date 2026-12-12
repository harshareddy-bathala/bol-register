"""Keep the sample data current (demo mode only; fake data, never real records).

The seed is written relative to the day it ran. A judge who opens the app days
later would otherwise find every house overdue and nobody due tomorrow. So on
the first API request of a new IST day we either:

- roll every date forward by the days that passed (DEMO_ROLLING, default on), so
  the due list keeps its shape (4 today, 4 tomorrow, 1 overdue) and any visits
  a tester saved are kept; or
- reseed from scratch (DEMO_DAILY_RESET=on, used on the shared live demo, so one
  visitor's test visits never reach the next one).

A real deployment would turn both off: real records must never move.
"""

import threading
import weakref
from datetime import date, datetime, timedelta, timezone

from sqlmodel import Session, select

from . import config, timeutil
from .models import AshaProfile, Beneficiary, CorrectionLog, DemoMeta, DueItem, NameAlias, Referral, Visit

# Remember the day each engine was last checked, so most requests skip the DB
# (one engine per sandbox when DEMO_SANDBOX is on). Keyed by the engine itself,
# weakly: a closed sandbox engine drops out, and a new one never inherits its day
# (an id() could be reused by the next engine and skip that copy's roll).
_checked: "weakref.WeakKeyDictionary[object, date]" = weakref.WeakKeyDictionary()
# A page's first requests of a new day arrive together: only one may roll the
# dates, or each would shift them again (+5 days instead of +1, seen 12 Dec).
_roll_lock = threading.Lock()


def set_anchor(session: Session, day: date) -> None:
    meta = session.exec(select(DemoMeta)).first() or DemoMeta(anchor=day)
    meta.anchor = day
    session.add(meta)


def _anchor(session: Session) -> date | None:
    meta = session.exec(select(DemoMeta)).first()
    if meta:
        return meta.anchor
    # Databases seeded before demo_meta existed: the profile was made at seed time.
    profile = session.exec(select(AshaProfile).order_by(AshaProfile.id)).first()
    if profile is None:
        return None
    created = profile.created_at
    if created.tzinfo is None:  # SQLite drops the tz; we always store UTC
        created = created.replace(tzinfo=timezone.utc)
    return created.astimezone(timeutil.IST).date()


def _move(value, days: timedelta):
    return value + days if isinstance(value, (date, datetime)) else value


def shift(session: Session, days: int) -> None:
    """Move every stored date by `days` (positive = forward)."""
    delta = timedelta(days=days)
    columns = {
        Visit: ("visit_date", "next_visit_date", "confirmed_at", "created_at"),
        DueItem: ("due_date",),
        Beneficiary: ("registered_on", "created_at"),
        CorrectionLog: ("created_at",),
        NameAlias: ("created_at",),
        AshaProfile: ("created_at",),
        Referral: ("created_at", "answered_at", "heard_at"),
    }
    for model, names in columns.items():
        for row in session.exec(select(model)).all():
            for name in names:
                setattr(row, name, _move(getattr(row, name), delta))
            session.add(row)


def ensure_current(session: Session) -> str | None:
    """Roll or reset the demo data if the IST day has changed. Returns what it did."""
    today = timeutil.today()
    bind = session.get_bind()
    if _checked.get(bind) == today:
        return None
    with _roll_lock:
        if _checked.get(bind) == today:  # another request rolled it while we waited
            return None
        did = _roll(session, today)
        _checked[bind] = today
        return did


def _roll(session: Session, today: date) -> str | None:
    """Called with _roll_lock held, so the anchor read here is the committed one."""
    if not (config.demo_rolling() or config.demo_daily_reset()):
        return None
    anchor = _anchor(session)
    if anchor is not None and anchor < today:
        if config.demo_daily_reset():
            from .seed import reset  # late import: seed imports this module

            reset(session)
            return "reset"
        shift(session, (today - anchor).days)
        set_anchor(session, today)
        session.commit()
        return "rolled"
    if anchor is not None and not session.exec(select(DemoMeta)).first():
        set_anchor(session, anchor)
        session.commit()
    return None


def forget() -> None:
    """Tests: check again on the next request."""
    _checked.clear()
