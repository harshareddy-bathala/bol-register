"""SQLite tables (CLAUDE.md section 6). JSON fields use a JSON column."""

from datetime import date, datetime
from typing import Optional

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel

from .timeutil import utcnow


class AshaProfile(SQLModel, table=True):
    __tablename__ = "asha_profile"
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    languages: list[str] = Field(default_factory=list, sa_column=Column(JSON))  # main first
    village: str
    phc: str
    created_at: datetime = Field(default_factory=utcnow)


class Beneficiary(SQLModel, table=True):
    __tablename__ = "beneficiary"
    id: Optional[int] = Field(default=None, primary_key=True)
    name_native: str
    name_latin: str
    phonetic_key: str = Field(index=True)
    relation_type: str  # wife_of | daughter_of | mother_of
    relation_name: str
    relation_name_native: Optional[str] = None  # e.g. రమేష్, for read-backs in the ASHA's script
    village: str
    age: Optional[int] = None
    category: str  # pregnant | mother | child
    pregnancy_month_at_registration: Optional[int] = None
    registered_on: date
    high_risk: bool = False
    risk_reasons: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=utcnow)


class Visit(SQLModel, table=True):
    __tablename__ = "visit"
    id: Optional[int] = Field(default=None, primary_key=True)
    beneficiary_id: int = Field(foreign_key="beneficiary.id", index=True)
    visit_date: date
    visit_type: str  # anc | pnc | newborn | immunisation | general
    language: str
    transcript: str = ""
    stt_provider: str = "browser"
    extractor: str = "rules"
    pregnancy_month: Optional[int] = None
    bp_sys: Optional[int] = None
    bp_dia: Optional[int] = None
    weight_kg: Optional[float] = None
    medicines: list[dict] = Field(default_factory=list, sa_column=Column(JSON))  # {name, quantity, given}
    danger_signs: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    next_visit_date: Optional[date] = None
    notes: str = ""
    high_risk: bool = False
    risk_reasons: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    confirmed: bool = False
    confirmed_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=utcnow)
    # Made on the phone once per save: a visit resent after a lost reply is not saved twice.
    client_id: Optional[str] = None


class DueItem(SQLModel, table=True):
    __tablename__ = "due_item"
    id: Optional[int] = Field(default=None, primary_key=True)
    beneficiary_id: int = Field(foreign_key="beneficiary.id", index=True)
    due_date: date = Field(index=True)
    kind: str  # anc | pnc | newborn | immunisation | general
    source: str = "seed"  # spoken | seed
    done: bool = False


class CorrectionLog(SQLModel, table=True):
    __tablename__ = "correction_log"
    id: Optional[int] = Field(default=None, primary_key=True)
    visit_id: int = Field(foreign_key="visit.id", index=True)
    field: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    created_at: datetime = Field(default_factory=utcnow)


class DemoMeta(SQLModel, table=True):
    """One row: the IST day the sample data was last anchored to (see app/demo.py)."""
    __tablename__ = "demo_meta"
    id: Optional[int] = Field(default=None, primary_key=True)
    anchor: date


class NameAlias(SQLModel, table=True):
    """Her personal dictionary: a way she (or the recogniser) says a known person's
    name that did not match at first. Learned when she says who she meant."""
    __tablename__ = "name_alias"
    id: Optional[int] = Field(default=None, primary_key=True)
    beneficiary_id: int = Field(foreign_key="beneficiary.id", index=True)
    heard: str  # exactly as it was heard, e.g. "లచ్చమ్మ"
    heard_key: str = Field(index=True)  # phonetic key of `heard`
    created_at: datetime = Field(default_factory=utcnow)


class Referral(SQLModel, table=True):
    """A confirmed high-risk visit sent to the ANM, and her reply back to the ASHA.
    open -> answered (the ANM picked an outcome) ; cancelled (a correction cleared the risk).
    The ANM picks a fixed outcome; the app never advises."""
    id: Optional[int] = Field(default=None, primary_key=True)
    visit_id: int = Field(foreign_key="visit.id", index=True)
    beneficiary_id: int = Field(foreign_key="beneficiary.id", index=True)
    reasons: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    status: str = "open"  # open | answered | cancelled
    outcome: Optional[str] = None  # will_visit | come_to_phc | seen_at_phc | follow_up_done
    note: str = ""
    created_at: datetime = Field(default_factory=utcnow)
    answered_at: Optional[datetime] = None
    heard_at: Optional[datetime] = None  # the ASHA heard the reply on her phone
