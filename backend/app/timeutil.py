"""'Today' always means today in India, wherever the server runs.

Docker containers run in UTC; without this, between 00:00 and 05:30 IST
the due list would be one day off.
"""

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def today() -> date:
    return datetime.now(IST).date()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)
