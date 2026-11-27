"""Sample data follows the calendar (app/demo.py)."""

from sqlmodel import Session, select

from app import db, demo
from app.models import DemoMeta, Visit
from app.timeutil import today


def _age_data(days: int) -> None:
    """Pretend the demo was seeded `days` ago."""
    with Session(db.get_engine()) as s:
        demo.shift(s, -days)
        demo.set_anchor(s, today().fromordinal(today().toordinal() - days))
        s.commit()
    demo.forget()


def _counts(client):
    items = client.get("/api/today").json()["items"]
    due_today = [i for i in items if not i["overdue"]]
    overdue = [i for i in items if i["overdue"]]
    tomorrow = client.post("/api/ask", json={"transcript": "who is due tomorrow", "language": "en"}).json()
    return len(due_today), len(overdue), len(tomorrow["items"])


def test_seed_sets_anchor(client):
    with Session(db.get_engine()) as s:
        assert s.exec(select(DemoMeta)).one().anchor == today()


def test_stale_demo_rolls_forward(client):
    fresh = _counts(client)
    assert fresh == (4, 1, 4)
    _age_data(5)
    demo.forget()
    assert _counts(client) == fresh  # the middleware rolled it back to today
    with Session(db.get_engine()) as s:
        assert s.exec(select(DemoMeta)).one().anchor == today()
        assert len(s.exec(select(Visit)).all()) == 20  # nothing lost


def test_roll_keeps_saved_visits(client):
    r = client.post("/api/visits", json={
        "beneficiary_id": 3, "language": "en", "transcript": "Padma BP 120/80",
        "fields": {"bp": {"value": {"sys": 120, "dia": 80}, "source_text": "120/80", "confidence": 1}},
    })
    assert r.status_code in (200, 201), r.text
    _age_data(3)
    client.get("/api/today")
    with Session(db.get_engine()) as s:
        visits = s.exec(select(Visit).order_by(Visit.id.desc())).all()
        assert len(visits) == 21
        assert visits[0].visit_date == today()


def test_rolling_off_leaves_dates(client, monkeypatch):
    monkeypatch.setenv("DEMO_ROLLING", "off")
    _age_data(2)
    items = client.get("/api/today").json()["items"]
    assert all(i["overdue"] for i in items)  # stale, as configured


def test_daily_reset_reseeds(client, monkeypatch):
    monkeypatch.setenv("DEMO_DAILY_RESET", "on")
    client.post("/api/beneficiaries", json={"name_native": "Geetha"})
    _age_data(1)
    people = client.get("/api/beneficiaries").json()
    assert len(people) == 10  # the extra person is gone; fresh seed
    assert _counts(client) == (4, 1, 4)


def test_old_database_without_anchor_rolls(client):
    """The live DB was seeded before demo_meta existed: the profile's creation day is the anchor."""
    _age_data(4)
    with Session(db.get_engine()) as s:
        s.delete(s.exec(select(DemoMeta)).one())
        s.commit()
    demo.forget()
    assert _counts(client) == (4, 1, 4)
