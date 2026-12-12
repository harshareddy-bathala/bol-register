"""Sample data (CLAUDE.md section 13). FAKE PEOPLE ONLY — never real data.

Every date is relative to today (IST), so the demo always has items
due today (4), tomorrow (4) and one overdue item.
Seeding runs only when the database is empty; /api/demo/reset reseeds.
"""

from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import text
from sqlmodel import Session, delete, select

from .demo import set_anchor
from .models import AshaProfile, Beneficiary, CorrectionLog, DemoMeta, DueItem, NameAlias, Referral, Visit
from .parser.names import phonetic_key
from .risk import risk_reasons
from .timeutil import today as ist_today, utcnow

# (key, name_native, name_latin, relation_type, relation_name,
#  relation_name_native, village, age, category, current pregnancy month or None)
PEOPLE = [
    ("lakshmi_r", "లక్ష్మి", "Lakshmi", "wife_of", "Ramesh", "రమేష్", "Rapthadu", 24, "pregnant", 8),
    ("lakshmi_s", "లక్ష్మి", "Lakshmi", "wife_of", "Suresh", "సురేష్", "Gonipeta", 27, "pregnant", 5),
    ("padma", "పద్మ", "Padma", "wife_of", "Venkatesh", "వెంకటేష్", "Rapthadu", 22, "pregnant", 3),
    ("sunitha", "సునీత", "Sunitha", "wife_of", "Ravi", "రవి", "Rapthadu", 25, "pregnant", 4),
    ("kavitha", "కవిత", "Kavitha", "wife_of", "Srinivas", "శ్రీనివాస్", "Gonipeta", 29, "pregnant", 6),
    ("anitha", "అనిత", "Anitha", "wife_of", "Naresh", "నరేష్", "Bandameedapalli", 23, "pregnant", 7),
    ("saritha", "సరిత", "Saritha", "wife_of", "Mahesh", "మహేష్", "Rapthadu", 26, "pregnant", 9),
    ("rekha", "रेखा", "Rekha", "wife_of", "Rajesh", "राजेश", "Bandameedapalli", 24, "pregnant", 5),
    ("renuka", "రేణుక", "Renuka", "wife_of", "Prasad", "ప్రసాద్", "Rapthadu", 28, "mother", None),
    ("divya", "దివ్య", "Divya", "daughter_of", "Swapna", "స్వప్న", "Gonipeta", 1, "child", None),
]

# Past visits: (person key, days ago, type, language, month, bp_sys, bp_dia,
#               weight, medicines, danger signs)
IFA = {"name": "IFA", "quantity": 30, "given": True}
CAL = {"name": "Calcium", "quantity": 30, "given": True}
TD = {"name": "Td", "quantity": 1, "given": True}
VISITS = [
    ("lakshmi_r", 60, "anc", "te", 6, 116, 76, 54.0, [IFA], []),
    ("lakshmi_r", 30, "anc", "te", 7, 120, 80, 56.5, [IFA, CAL], []),
    ("lakshmi_s", 45, "anc", "te", 3, 128, 84, 58.0, [IFA], []),
    ("lakshmi_s", 7, "anc", "te", 5, 150, 96, 60.0, [IFA], ["swelling"]),
    ("padma", 21, "anc", "te", 2, 110, 70, 48.0, [], []),
    ("sunitha", 40, "anc", "te", 3, 112, 72, 51.0, [TD], []),
    ("sunitha", 10, "anc", "te", 4, 118, 76, 52.0, [IFA], []),
    ("kavitha", 50, "anc", "te", 4, 120, 78, 55.0, [IFA], []),
    ("kavitha", 20, "anc", "te", 5, 122, 80, 57.0, [IFA, CAL], []),
    ("anitha", 60, "anc", "te", 5, 110, 74, 50.0, [IFA], []),
    ("anitha", 33, "anc", "te", 6, 114, 76, 52.0, [IFA, CAL], []),
    ("saritha", 35, "anc", "te", 8, 124, 82, 61.0, [IFA, CAL], []),
    ("saritha", 8, "anc", "te", 9, 126, 82, 62.0, [IFA, CAL], []),
    ("rekha", 38, "anc", "hi", 4, 118, 78, 53.0, [IFA], []),
    ("rekha", 12, "anc", "hi", 5, 120, 80, 54.0, [IFA, CAL], []),
    ("renuka", 25, "anc", "te", 9, 120, 80, 63.0, [IFA, CAL], []),
    ("renuka", 9, "pnc", "te", None, 118, 78, None, [IFA], []),
    ("divya", 70, "immunisation", "te", None, None, None, 7.5, [], []),
    ("divya", 30, "immunisation", "te", None, None, None, 8.2, [], []),
    ("divya", 5, "newborn", "te", None, None, None, 8.4, [], []),
]

# Open due items: (person key, days from today, kind)
DUE = [
    ("lakshmi_s", 0, "anc"),  # high risk, due today
    ("padma", 0, "anc"),
    ("kavitha", 0, "anc"),
    ("renuka", 0, "pnc"),
    ("lakshmi_r", 1, "anc"),
    ("sunitha", 1, "anc"),
    ("rekha", 1, "anc"),
    ("divya", 1, "immunisation"),
    ("anitha", -3, "anc"),  # overdue
    ("saritha", 5, "anc"),
]


def seed(session: Session, today: date | None = None) -> None:
    today = today or ist_today()
    now = utcnow()
    session.add(
        AshaProfile(
            name="Saraswathi",
            languages=["te", "hi", "en"],
            village="Rapthadu",
            phc="Rapthadu PHC (Anantapur district)",
        )
    )

    ids: dict[str, Beneficiary] = {}
    for key, native, latin, rel_type, rel_name, rel_native, village, age, cat, month in PEOPLE:
        # Registered at month 2 of pregnancy, or 90 days ago otherwise.
        reg_days = (month - 2) * 30 + 10 if month else 90
        b = Beneficiary(
            name_native=native,
            name_latin=latin,
            phonetic_key=phonetic_key(latin),
            relation_type=rel_type,
            relation_name=rel_name,
            relation_name_native=rel_native,
            village=village,
            age=age,
            category=cat,
            pregnancy_month_at_registration=2 if month else None,
            registered_on=today - timedelta(days=reg_days),
        )
        session.add(b)
        ids[key] = b
    session.flush()  # assign ids

    for key, ago, vtype, lang, month, sys_, dia, wt, meds, signs in VISITS:
        b = ids[key]
        reasons = risk_reasons(sys_, dia, signs)
        vdate = today - timedelta(days=ago)
        visit = Visit(
                beneficiary_id=b.id,
                visit_date=vdate,
                visit_type=vtype,
                language=lang,
                transcript="(sample data)",
                pregnancy_month=month,
                bp_sys=sys_,
                bp_dia=dia,
                weight_kg=wt,
                medicines=[dict(m) for m in meds],
                danger_signs=list(signs),
                high_risk=bool(reasons),
                risk_reasons=reasons,
                confirmed=True,
                confirmed_at=now,
        )
        session.add(visit)
        if reasons:
            b.high_risk = True
            b.risk_reasons = sorted(set(b.risk_reasons) | set(reasons))
            # A past referral, already answered and heard (the live demo makes a new one).
            session.flush()
            sent = datetime.combine(vdate, time(6, 30), tzinfo=timezone.utc)  # 12:00 IST
            session.add(Referral(visit_id=visit.id, beneficiary_id=b.id, reasons=reasons, status="answered",
                                 outcome="come_to_phc", note="", created_at=sent,
                                 answered_at=sent + timedelta(hours=2), heard_at=sent + timedelta(hours=5)))

    for key, days, kind in DUE:
        session.add(
            DueItem(
                beneficiary_id=ids[key].id,
                due_date=today + timedelta(days=days),
                kind=kind,
                source="seed",
            )
        )
    set_anchor(session, today)
    session.commit()


def seed_if_empty(session: Session) -> bool:
    if session.exec(select(AshaProfile)).first() is not None:
        return False
    seed(session)
    return True


def reset(session: Session) -> None:
    """Wipe every table and reseed (POST /api/demo/reset). IDs start again at 1 on
    both SQLite and Postgres, so a reset demo is identical (e.g. /person/1)."""
    models = (Referral, CorrectionLog, NameAlias, DueItem, Visit, Beneficiary, AshaProfile, DemoMeta)
    if session.get_bind().dialect.name == "postgresql":
        tables = ", ".join(f'"{m.__tablename__}"' for m in models)
        session.exec(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    else:
        for model in models:
            session.exec(delete(model))
    session.commit()
    seed(session)

