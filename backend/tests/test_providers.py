"""Keyed providers (M5) with Sarvam mocked: no network in tests.

The LLM outputs below are real sarvam-105b-conversations answers (27 Nov 2026),
including its mistakes, so the grounding rules are tested against reality.
"""

import base64
from types import SimpleNamespace

import pytest

from app.parser.llm_merge import merge
from app.parser.parse import parse
from app.parser.text import using_languages
from app.providers import extractor, llm, stt, tts
from app.providers.sarvam import ProviderError
from tests.test_parser import GOLDEN_HI, GOLDEN_TE, ID, PEOPLE_LIST, TODAY

N = {"value": None, "source_text": None}
NO_REL = {"type": None, "name": None, "source_text": None}
EMPTY = {"person_name": N, "relation": NO_REL, "pregnancy_month": N, "bp": {"sys": None, "dia": None, "source_text": None},
         "weight_kg": N, "hb": N, "medicines": [], "danger_signs": [], "next_visit_date": N}

GOLDEN_TE_LLM = {**EMPTY,
    "person_name": {"value": "లక్ష్మి", "source_text": "లక్ష్మికి"},
    "pregnancy_month": {"value": 8, "source_text": "eight months"},
    "bp": {"sys": 130, "dia": 90, "source_text": "BP నూట ముప్పై by తొంభై"},
    "medicines": [{"name": "IFA", "quantity": None, "given": True, "source_text": "ఐరన్ టాబ్లెట్స్ ఇచ్చాను"}],
    "next_visit_date": {"value": "2026-12-20", "source_text": "next checkup ఇరవై వ తేదీ"}}

# Real output with two mistakes: an invented relation, and "बाय" rewritten as "by".
GOLDEN_HI_LLM = {**EMPTY,
    "person_name": {"value": "लक्ष्मी", "source_text": GOLDEN_HI},
    "relation": {"type": "wife_of", "name": "null", "source_text": None},
    "pregnancy_month": {"value": 8, "source_text": "आठ महीने"},
    "bp": {"sys": 130, "dia": 90, "source_text": "बीपी एक सौ तीस by नब्बे"},
    "medicines": [{"name": "IFA", "quantity": None, "given": True, "source_text": "आयरन की गोली दी"}],
    "next_visit_date": {"value": "2026-12-20", "source_text": "बीस तारीख"}}


def run(text, raw, lang="te", languages=("te", "hi", "en")):
    rules = parse(text, lang, PEOPLE_LIST, TODAY, list(languages))
    with using_languages([lang, *languages]):
        return merge(rules, raw, text, lang, PEOPLE_LIST, TODAY)


def val(r, f):
    return (r.fields.get(f) or {}).get("value")


# ---- Merge: grounding and the same checks as the rules --------------------------------

def test_llm_golden_telugu_matches_rules():
    r = run(GOLDEN_TE, GOLDEN_TE_LLM)
    rules = parse(GOLDEN_TE, "te", PEOPLE_LIST, TODAY, ["te", "hi", "en"])
    assert r.extractor == "llm" and r.intent == "visit"
    for f in ("pregnancy_month", "bp", "medicines", "next_visit_date"):
        assert val(r, f) == val(rules, f)
    assert [i["code"] for i in r.issues] == ["ambiguous_person"]  # two Lakshmis, from the database
    assert r.readback == rules.readback and r.high_risk


def test_llm_ungrounded_values_are_dropped_and_rules_win():
    r = run(GOLDEN_HI, GOLDEN_HI_LLM, "hi")
    assert val(r, "bp") == {"sys": 130, "dia": 90}
    assert "बाय" in r.fields["bp"]["source_text"]  # the rules' span, not the LLM's rewritten one
    assert len(r.beneficiary_candidates) == 2  # the invented relation did not pick a Lakshmi


def test_rules_win_over_a_wrong_llm_date():
    """Real sarvam-105b-conversations output: '20వ తేదీ' read as 30 Nov, with the whole sentence as span."""
    text = "లక్ష్మికి 8 నెలలు, BP 130/90. Iron మాత్రలు ఇచ్చాను. తదుపరి checkup 20వ తేదీ."
    raw = {**EMPTY, "pregnancy_month": {"value": 8, "source_text": text},
           "next_visit_date": {"value": "2026-11-30", "source_text": "తదుపరి checkup 20వ తేదీ"}}
    r = run(text, raw)
    assert val(r, "next_visit_date") == "2026-12-20"
    assert r.fields["pregnancy_month"]["source_text"] == "8 నెలలు"  # tight span from the rules


def test_llm_date_is_rederived_from_its_words():
    from app.parser.llm_merge import llm_fields
    with using_languages(["te", "en"]):
        f, _ = llm_fields({**EMPTY, "next_visit_date": {"value": "2026-11-30", "source_text": "20వ తేదీ"}},
                          "ఆమెకి 20వ తేదీ", TODAY)
    assert f["next_visit_date"].value == "2026-12-20"


def test_llm_invented_field_is_dropped():
    raw = {**GOLDEN_TE_LLM, "weight_kg": {"value": 60, "source_text": "60 kg"}, "danger_signs": [{"code": "bleeding", "source_text": "bleeding"}]}
    r = run(GOLDEN_TE, raw)
    assert "weight_kg" not in r.fields and "danger_signs" not in r.fields


def test_llm_values_still_validated():
    text = "Padma, her reading was high, the machine showed one-ten and seventy"
    raw = {**EMPTY, "bp": {"sys": 70, "dia": 110, "source_text": "the machine showed one-ten and seventy"}}
    assert "bp_order" in [i["code"] for i in run(text, raw, "en").issues]


def test_llm_past_date_is_an_issue():
    text = "Padma checkup done, she last came around diwali"
    raw = {**EMPTY, "next_visit_date": {"value": "2026-11-08", "source_text": "around diwali"}}
    r = run(text, raw, "en")
    assert {"code": "date_in_past", "field": "next_visit_date"} in r.issues and val(r, "next_visit_date") is None


def test_llm_finds_fields_the_rules_missed():
    text = "Padma, her reading was high, the machine showed one-ten and seventy"
    raw = {**EMPTY, "person_name": {"value": "Padma", "source_text": "Padma"},
           "bp": {"sys": 110, "dia": 70, "source_text": "the machine showed one-ten and seventy"}}
    r = run(text, raw, "en")
    assert val(r, "bp") == {"sys": 110, "dia": 70}
    assert val(r, "person")["beneficiary_id"] == ID["padma"] and r.issues == []


def test_llm_name_when_rules_found_none():
    text = "ఈరోజు శ్రీమతి పద్మ గారి ఇంట్లో బీపీ నూట పది బై డెబ్బై"
    raw = {**EMPTY, "person_name": {"value": "పద్మ", "source_text": "పద్మ"},
           "bp": {"sys": 110, "dia": 70, "source_text": "బీపీ నూట పది బై డెబ్బై"}}
    r = run(text, raw)
    assert val(r, "person")["beneficiary_id"] == ID["padma"]


def test_llm_nothing_found_stays_unclear():
    r = run("ఆ... హలో... వినపడుతుందా... ఏం", EMPTY)
    assert r.intent == "unclear" and r.extractor == "llm"


def test_parse_json_tolerates_fences_and_rejects_garbage():
    assert llm.parse_json('```json\n{"a": 1}\n```') == {"a": 1}
    with pytest.raises(ProviderError):
        llm.parse_json("not json")


# ---- VisitExtractor: when the LLM runs, and the fallback --------------------------------

@pytest.fixture()
def keyed(monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")


def test_extractor_uses_llm_with_key(keyed, monkeypatch):
    monkeypatch.setattr(llm, "extract_raw", lambda t, d: GOLDEN_TE_LLM)
    r = extractor.extract_visit(GOLDEN_TE, "te", PEOPLE_LIST, TODAY, ["te", "hi", "en"])
    assert r.extractor == "llm" and r.fallback == ""


def test_extractor_falls_back_when_llm_fails(keyed, monkeypatch):
    def boom(t, d):
        raise ProviderError("ReadTimeout")
    monkeypatch.setattr(llm, "extract_raw", boom)
    r = extractor.extract_visit(GOLDEN_TE, "te", PEOPLE_LIST, TODAY, ["te", "hi", "en"])
    assert r.extractor == "rules" and r.fallback == "llm_failed" and val(r, "bp") == {"sys": 130, "dia": 90}


def test_extractor_answers_stay_with_rules(keyed, monkeypatch):
    called = []
    monkeypatch.setattr(llm, "extract_raw", lambda t, d: called.append(t) or EMPTY)
    from app.parser.parse import Context
    for text, ctx in [("అవును", None), ("కాదు, BP నూట నలభై", Context(fields={}, beneficiary_id=1))]:
        extractor.extract_visit(text, "te", PEOPLE_LIST, TODAY, ["te"], ctx)
    extractor.extract_visit("", "te", PEOPLE_LIST, TODAY, ["te"])
    assert called == []


def test_extractor_without_key_never_calls_llm(monkeypatch):
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    monkeypatch.setattr(llm, "extract_raw", lambda t, d: pytest.fail("LLM called without a key"))
    assert extractor.extract_visit(GOLDEN_TE, "te", PEOPLE_LIST, TODAY).extractor == "rules"


# ---- HTTP: /api/stt, /api/tts, /api/parse, /api/health ---------------------------------

def test_stt_and_tts_without_key(client):
    r = client.post("/api/stt", files={"audio": ("a.webm", b"xx", "audio/webm")}, data={"language": "te"})
    assert r.status_code == 503 and r.json() == {"error": "key_not_set"}
    r = client.post("/api/tts", json={"text": "సరేనా?", "language": "te"})
    assert r.status_code == 503 and r.json() == {"error": "key_not_set"}


def test_stt_with_key(client, keyed, monkeypatch):
    seen = {}

    def fake(audio, filename, ctype, language):
        seen.update(n=len(audio), ctype=ctype, language=language)
        return {"transcript": "లక్ష్మికి 8 నెలలు, BP 130/90.", "language_code": "te-IN"}
    monkeypatch.setattr(stt, "transcribe", fake)
    r = client.post("/api/stt", files={"audio": ("a.webm", b"x" * 100, "audio/webm")}, data={"language": "te"})
    assert r.status_code == 200 and r.json()["provider"] == "sarvam" and r.json()["transcript"].startswith("లక్ష్మికి")
    assert seen == {"n": 100, "ctype": "audio/webm", "language": "te"}
    assert client.post("/api/stt", files={"audio": ("a.webm", b"", "audio/webm")}).status_code == 400


def test_stt_runs_off_the_event_loop(client, keyed, monkeypatch):
    """The Sarvam call blocks for seconds; on the event loop it would stall every visitor."""
    import asyncio

    on_loop = {}

    def fake(*a):
        try:
            asyncio.get_running_loop()
            on_loop["yes"] = True
        except RuntimeError:
            on_loop["yes"] = False
        return {"transcript": "ok", "language_code": "te-IN"}
    monkeypatch.setattr(stt, "transcribe", fake)
    assert client.post("/api/stt", files={"audio": ("a.webm", b"x", "audio/webm")}).status_code == 200
    assert on_loop == {"yes": False}


def test_stt_provider_failure_is_502(client, keyed, monkeypatch):
    def boom(*a):
        raise ProviderError("x")
    monkeypatch.setattr(stt, "transcribe", boom)
    r = client.post("/api/stt", files={"audio": ("a.webm", b"x", "audio/webm")})
    assert r.status_code == 502 and r.json() == {"error": "provider_failed"}


def test_tts_with_key_uses_sdk_and_cache(client, keyed, monkeypatch):
    calls = []
    fake_client = SimpleNamespace(text_to_speech=SimpleNamespace(
        convert=lambda **kw: calls.append(kw) or SimpleNamespace(audios=[base64.b64encode(b"ID3fake").decode()])))
    monkeypatch.setattr(tts, "client", lambda: fake_client)
    tts._CACHE.clear()
    for _ in range(2):
        r = client.post("/api/tts", json={"text": "సేవ్ అయింది.", "language": "te"})
        assert r.status_code == 200 and r.content == b"ID3fake" and r.headers["content-type"] == "audio/mpeg"
    assert len(calls) == 1 and calls[0]["language_code"] == "te-IN" and calls[0]["model"] == "bulbul:v3"


def test_parse_endpoint_with_llm(client, keyed, monkeypatch):
    monkeypatch.setattr(llm, "extract_raw", lambda t, d: GOLDEN_TE_LLM)
    r = client.post("/api/parse", json={"transcript": GOLDEN_TE, "language": "te", "languages": ["te", "hi", "en"]}).json()
    assert r["extractor"] == "llm" and r["fields"]["bp"]["value"] == {"sys": 130, "dia": 90}


def test_health_with_key_reports_sarvam(client, keyed):
    h = client.get("/api/health").json()
    assert h["providers"] == {"stt": "sarvam", "tts": "sarvam", "extractor": "llm"}


def test_stt_strips_codec_from_content_type(keyed, monkeypatch):
    """Chrome records "audio/webm;codecs=opus"; Sarvam only accepts "audio/webm"."""
    seen = {}
    fake = SimpleNamespace(speech_to_text=SimpleNamespace(
        transcribe=lambda **kw: seen.update(kw) or SimpleNamespace(transcript=" ok ", language_code="te-IN")))
    monkeypatch.setattr(stt, "client", lambda: fake)
    out = stt.transcribe(b"x", "speech.webm", "audio/webm;codecs=opus", "te")
    assert seen["file"][2] == "audio/webm" and seen["mode"] == "codemix" and seen["model"] == "saaras:v4"
    assert out == {"transcript": "ok", "language_code": "te-IN"}


def test_sarvam_budget_falls_back_instead_of_waiting(monkeypatch):
    """Past our per-minute budget, client() raises ProviderError at once (callers fall back)."""
    import pytest as _pytest
    from app.providers import sarvam

    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    monkeypatch.setattr(sarvam, "_calls", sarvam.deque([sarvam.time.monotonic()] * sarvam.BUDGET_PER_MIN))
    with _pytest.raises(sarvam.ProviderError):
        sarvam.client()


def test_llm_cannot_add_back_a_denied_sign():
    raw = {**EMPTY, "person_name": {"value": "Padma", "source_text": "Padma"},
           "danger_signs": [{"code": "bleeding", "source_text": "bleeding"}],
           "bp": {"sys": 110, "dia": 70, "source_text": "BP 110/70"}}
    r = run("Padma BP 110/70, no bleeding", raw, "en")
    assert val(r, "danger_signs") is None and r.high_risk is False


def test_llm_keeps_the_rules_cut_for_a_second_person():
    raw = {**EMPTY, "person_name": {"value": "Padma", "source_text": "Padma"},
           "medicines": [{"name": "IFA", "given": True, "source_text": "iron given"}],
           "bp": {"sys": 120, "dia": 80, "source_text": "BP 120/80"}}
    r = run("Padma BP 120/80, Sunitha iron given", raw, "en")
    assert val(r, "medicines") is None and val(r, "person")["beneficiary_id"] == ID["padma"]
