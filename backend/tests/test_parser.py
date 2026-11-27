"""Rule-based parser tests (CLAUDE.md 7.6). Today is fixed to Fri 27 Nov 2026."""

from datetime import date

import pytest

from app.parser.names import Person, phonetic_key
from app.parser.numbers import parse_number
from app.parser.parse import Context, parse
from app.parser.text import prepare, tokenize
from app.seed import PEOPLE

TODAY = date(2026, 11, 27)
ALL = ["te", "hi", "en"]


def _people() -> list[Person]:
    out = []
    for n, (key, native, latin, rtype, rname, rnative, village, _age, cat, _m) in enumerate(PEOPLE, start=1):
        out.append(Person(n, native, latin, phonetic_key(latin), rtype, rname, rnative, village, cat))
    return out


PEOPLE_LIST = _people()
ID = {row[0]: n for n, row in enumerate(PEOPLE, start=1)}


def p(text, lang="te", languages=ALL, **ctx):
    return parse(text, lang, PEOPLE_LIST, TODAY, languages, Context(**ctx) if ctx else None)


def val(r, field):
    f = r.fields.get(field)
    return f["value"] if f else None


def codes(r):
    return [i["code"] for i in r.issues]


GOLDEN_TE = "లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ"
GOLDEN_HI = "लक्ष्मी को आठ महीने, बीपी एक सौ तीस बाय नब्बे, आयरन की गोली दी, अगली जांच बीस तारीख"


# ---- Golden examples ---------------------------------------------------------

def test_golden_telugu():
    r = p(GOLDEN_TE)
    assert r.intent == "visit"
    assert val(r, "pregnancy_month") == 8
    assert val(r, "bp") == {"sys": 130, "dia": 90}
    assert val(r, "medicines") == [{"name": "IFA", "quantity": None, "given": True}]
    assert val(r, "next_visit_date") == "2026-12-20"
    assert codes(r) == ["ambiguous_person"]
    assert {c["relation_name"] for c in r.beneficiary_candidates} == {"Ramesh", "Suresh"}
    assert r.prompt == "రమేష్ భార్య లక్ష్మి ఆ?"
    assert r.readback == "లక్ష్మి, ఎనిమిది నెలలు, BP 130/90, ఐరన్ మాత్రలు ఇచ్చారు, తదుపరి చెకప్ డిసెంబర్ 20. సరేనా?"
    assert r.visit_type == "anc"
    # Diastolic 90 meets the "≥ 140 or ≥ 90" rule in CLAUDE.md section 8.
    assert r.high_risk is True and r.risk_reasons == ["bp_high"]


def test_golden_source_text():
    r = p(GOLDEN_TE)
    assert r.fields["bp"]["source_text"] == "BP నూట ముప్పై by తొంభై"
    assert r.fields["pregnancy_month"]["source_text"] == "eight months"
    assert r.fields["next_visit_date"]["source_text"] == "ఇరవై వ తేదీ"
    assert r.fields["person"]["source_text"] == "లక్ష్మికి"


def test_golden_hindi():
    r = p(GOLDEN_HI, "hi")
    assert (val(r, "pregnancy_month"), val(r, "bp"), val(r, "next_visit_date")) == (8, {"sys": 130, "dia": 90}, "2026-12-20")
    assert val(r, "medicines")[0] == {"name": "IFA", "quantity": None, "given": True}
    assert codes(r) == ["ambiguous_person"]
    assert "आठ महीने" in r.readback and "आयरन की गोली दी" in r.readback


def test_golden_english_with_relation():
    r = p("Lakshmi wife of Ramesh is 8 months pregnant, BP 130 over 90, gave iron tablets, next visit on the 20th", "en")
    assert val(r, "person")["beneficiary_id"] == ID["lakshmi_r"]
    assert codes(r) == []
    assert r.readback == "Lakshmi, 8 months, BP 130/90, iron tablets given, next checkup 20 December. Is that right?"


# ---- People ------------------------------------------------------------------

@pytest.mark.parametrize("text,lang,who", [
    ("రమేష్ భార్య లక్ష్మికి ఎనిమిది నెలలు", "te", "lakshmi_r"),
    ("సురేష్ భార్య లక్ష్మి బీపీ నూట నలభై బై తొంభై", "te", "lakshmi_s"),
    ("सुरेश की पत्नी लक्ष्मी पांच महीने", "hi", "lakshmi_s"),
    ("Ramesh's wife Lakshmi 8 months", "en", "lakshmi_r"),
    ("Laxmi wife of Suresh 5 months", "en", "lakshmi_s"),
    ("రేణుకకు BP 120/80", "te", "renuka"),
    ("పద్మ గారికి మూడు నెలలు", "te", "padma"),
    ("रेखा को पांच महीने", "hi", "rekha"),
])
def test_person_matching(text, lang, who):
    r = p(text, lang)
    assert val(r, "person")["beneficiary_id"] == ID[who], r.issues


def test_context_person_resolves_ambiguity():
    r = p(GOLDEN_TE, beneficiary_id=ID["lakshmi_s"])
    assert val(r, "person")["beneficiary_id"] == ID["lakshmi_s"]
    assert "ambiguous_person" not in codes(r)


def test_unknown_person():
    r = p("సుజాతకి ఆరు నెలలు, బీపీ నూట ఇరవై బై ఎనభై")
    assert codes(r)[0] == "unknown_person"
    assert val(r, "person")["name_native"] == "సుజాత"
    assert r.prompt == "సుజాత కొత్త వాళ్ళా?"


def test_missing_name():
    r = p("BP 120/80, eight months", "en")
    assert codes(r) == ["missing_name"]


# ---- Numbers -----------------------------------------------------------------

@pytest.mark.parametrize("text,value", [
    ("నూట ముప్పై", 130), ("నూట నలభై", 140), ("ఇరవై ఐదు", 25), ("పదిహేను", 15), ("తొంభై", 90),
    ("एक सौ तीस", 130), ("नब्बे", 90), ("पच्चीस", 25), ("one hundred and thirty", 130),
    ("twenty five", 25), ("130", 130), ("రెండు వందల", 200), ("ఎనభై", 80), ("ఎయిట్", 8),
])
def test_numbers(text, value):
    n = parse_number(tokenize(prepare(text)), 0)
    assert n is not None and n.value == value


# ---- BP --------------------------------------------------------------------------

@pytest.mark.parametrize("text,lang", [
    ("పద్మ BP 130/90", "te"), ("పద్మ BP 130 by 90", "te"), ("Padma BP 130 over 90", "en"),
    ("Padma BP 130 90", "en"), ("పద్మ బీపీ నూట ముప్పై బై తొంభై", "te"), ("पद्मा बीपी एक सौ तीस बाय नब्बे", "hi"),
    ("Padma BP one thirty by ninety", "en"), ("Padma 130/90", "en"), ("పద్మ బీపీ నూట ముప్పై ఓవర్ తొంభై", "te"),
])
def test_bp_forms(text, lang):
    assert val(p(text, lang), "bp") == {"sys": 130, "dia": 90}


@pytest.mark.parametrize("text,code", [
    ("Padma BP 300/90", "bp_out_of_range"),
    ("Padma BP 80 by 120", "bp_order"),
    ("Padma BP 130", "bp_incomplete"),
])
def test_bp_issues(text, code):
    r = p(text, "en")
    assert code in codes(r)
    assert r.prompt == "Please say the BP again."
    assert r.high_risk is False


# ---- Pregnancy month -----------------------------------------------------------

@pytest.mark.parametrize("text,lang", [
    ("Padma eight months", "en"), ("Padma 8 months", "en"), ("పద్మ ఎనిమిది నెలలు", "te"),
    ("పద్మ ఎనిమిదో నెల", "te"), ("పద్మ 8వ నెల", "te"), ("పద్మ ఎయిట్ మంత్స్", "te"),
    ("पद्मा आठ महीने", "hi"), ("पद्मा आठवां महीना", "hi"), ("padma enimidi nelalu", "te"),
])
def test_month_forms(text, lang):
    assert val(p(text, lang), "pregnancy_month") == 8


def test_month_out_of_range():
    r = p("పద్మ పన్నెండు నెలలు")
    assert "month_out_of_range" in codes(r)


# ---- Dates -----------------------------------------------------------------------

@pytest.mark.parametrize("text,lang,expected", [
    ("Padma next checkup 20th", "en", "2026-12-20"),
    ("పద్మ ఇరవై వ తేదీ", "te", "2026-12-20"),
    ("పద్మ ఇరవయ్యో తేదీ", "te", "2026-12-20"),
    ("పద్మ 20వ తేదీ", "te", "2026-12-20"),
    ("పద్మ 20 తారీఖు", "te", "2026-12-20"),
    ("पद्मा 20 तारीख", "hi", "2026-12-20"),
    ("Padma next checkup 30th", "en", "2026-11-30"),
    ("Padma next checkup 27th", "en", "2026-12-27"),
    ("Padma next checkup 31st", "en", "2026-12-31"),
    ("పద్మ నెక్స్ట్ చెకప్ రేపు", "te", "2026-11-28"),
    ("पद्मा अगली जांच कल", "hi", "2026-11-28"),
    ("Padma next visit tomorrow", "en", "2026-11-28"),
    ("పద్మ ఎల్లుండి రావాలి", "te", "2026-11-29"),
    ("పద్మ వచ్చే వారం", "te", "2026-12-04"),
    ("पद्मा अगले हफ्ते", "hi", "2026-12-04"),
    ("Padma next week", "en", "2026-12-04"),
    ("Padma next checkup 5 December", "en", "2026-12-05"),
    ("పద్మ డిసెంబర్ 5 తేదీ", "te", "2026-12-05"),
    ("Padma next checkup January 10", "en", "2027-01-10"),
    ("Padma next checkup twenty", "en", "2026-12-20"),
])
def test_dates(text, lang, expected):
    assert val(p(text, lang), "next_visit_date") == expected


def test_date_in_past():
    r = p("Padma next checkup 20 November", "en")
    assert "date_in_past" in codes(r) and val(r, "next_visit_date") is None


# ---- Medicines and negation ------------------------------------------------------

@pytest.mark.parametrize("text,lang,expected", [
    ("పద్మ ఐరన్ ఇవ్వలేదు", "te", [("IFA", False)]),
    ("Padma iron not given", "en", [("IFA", False)]),
    ("पद्मा आयरन की गोली नहीं दी", "hi", [("IFA", False)]),
    ("పద్మ కాల్షియం తీసుకోలేదు", "te", [("Calcium", False)]),
    ("पद्मा आयरन मना किया", "hi", [("IFA", False)]),
    ("Padma refused iron", "en", [("IFA", False)]),
    ("పద్మ ఐరన్ ఇచ్చాను కాల్షియం ఇవ్వలేదు", "te", [("IFA", True), ("Calcium", False)]),
    ("Padma iron and calcium not given", "en", [("IFA", False), ("Calcium", False)]),
    ("పద్మ ఎర్ర మాత్రలు ఇచ్చాను", "te", [("IFA", True)]),
    ("Padma TT injection given", "en", [("Td", True)]),
])
def test_medicines(text, lang, expected):
    meds = val(p(text, lang), "medicines")
    assert [(m["name"], m["given"]) for m in meds] == expected


def test_not_given_in_readback():
    assert "ఐరన్ మాత్రలు ఇవ్వలేదు" in p("పద్మకి ఐరన్ ఇవ్వలేదు").readback
    assert "iron tablets not given" in p("Padma iron not given", "en").readback


def test_medicine_quantity():
    assert val(p("Padma 30 iron tablets given", "en"), "medicines")[0]["quantity"] == 30
    assert val(p("పద్మ ఐరన్ మాత్రలు 30 ఇచ్చాను"), "medicines")[0]["quantity"] == 30


# ---- Danger signs and risk -------------------------------------------------------

@pytest.mark.parametrize("text,lang,code", [
    ("పద్మకి రక్తస్రావం అవుతోంది", "te", "bleeding"),
    ("పద్మకి బ్లీడింగ్ ఉంది", "te", "bleeding"),
    ("पद्मा को खून आ रहा है", "hi", "bleeding"),
    ("పద్మకి కాళ్ళు వాచాయి", "te", "swelling"),
    ("पद्मा के पैरों में सूजन", "hi", "swelling"),
    ("పద్మకి తలనొప్పి ఎక్కువ", "te", "severe_headache"),
    ("पद्मा को तेज़ सिरदर्द", "hi", "severe_headache"),
    ("పద్మకి కళ్ళు మసక", "te", "blurred_vision"),
    ("पद्मा को धुंधला दिखना", "hi", "blurred_vision"),
    ("పద్మకి ఫిట్స్ వచ్చాయి", "te", "fits"),
    ("పద్మకి మూర్ఛ", "te", "fits"),
    ("पद्मा को दौरे पड़े", "hi", "fits"),
    ("పద్మ బిడ్డ కదలిక తక్కువ", "te", "reduced_fetal_movement"),
    ("పద్మ బిడ్డ కదలడం లేదు", "te", "reduced_fetal_movement"),
    ("पद्मा का बच्चा कम हिल रहा है", "hi", "reduced_fetal_movement"),
    ("Padma has severe headache", "en", "severe_headache"),
])
def test_danger_signs(text, lang, code):
    r = p(text, lang)
    assert val(r, "danger_signs") == [code]
    assert r.high_risk and code in r.risk_reasons


@pytest.mark.parametrize("text,lang", [("పద్మకి వాపు లేదు", "te"), ("Padma no bleeding", "en"), ("पद्मा को सूजन नहीं है", "hi")])
def test_negated_danger_signs(text, lang):
    assert val(p(text, lang), "danger_signs") is None


def test_high_bp_is_high_risk():
    r = p("Padma BP 150 by 100", "en")
    assert r.high_risk and r.risk_reasons == ["bp_high"]
    assert r.risk_text == "This is high risk. Tell the ANM today."
    assert p("Padma BP 120 by 80", "en").high_risk is False


# ---- Weight, Hb, visit type ------------------------------------------------------

@pytest.mark.parametrize("text,lang,field,value", [
    ("Padma weight 60 kg", "en", "weight_kg", 60),
    ("పద్మ బరువు అరవై కిలోలు", "te", "weight_kg", 60),
    ("पद्मा वजन 55 किलो", "hi", "weight_kg", 55),
    ("Padma Hb 10.5", "en", "hb", 10.5),
    ("పద్మ హిమోగ్లోబిన్ పది పాయింట్ ఐదు", "te", "hb", 10.5),
])
def test_weight_and_hb(text, lang, field, value):
    assert val(p(text, lang), field) == value


def test_weight_out_of_range():
    assert "weight_out_of_range" in codes(p("Padma weight 400 kg", "en"))


def test_visit_types():
    assert p("దివ్య బిడ్డ బరువు 8 కిలోలు").visit_type == "newborn"
    assert p("రేణుక BP 120 by 80").visit_type == "pnc"  # from her category


# ---- Intents -----------------------------------------------------------------------

@pytest.mark.parametrize("text,lang,intent", [
    ("అవును", "te", "confirm_yes"), ("అవునండి", "te", "confirm_yes"), ("హా", "te", "confirm_yes"),
    ("సరే", "te", "confirm_yes"), ("हाँ जी", "hi", "confirm_yes"), ("ठीक है", "hi", "confirm_yes"),
    ("yes", "en", "confirm_yes"), ("okay", "en", "confirm_yes"),
    ("కాదు", "te", "confirm_no"), ("नहीं", "hi", "confirm_no"), ("wrong", "en", "confirm_no"),
    ("రేపు ఎవరి ఇంటికి వెళ్లాలి?", "te", "ask_tomorrow"), ("कल किसके घर जाना है?", "hi", "ask_tomorrow"),
    ("who is due tomorrow", "en", "ask_tomorrow"), ("ఈరోజు ఎవరు?", "te", "ask_today"),
    ("आज किसके घर जाना है", "hi", "ask_today"), ("who is due today", "en", "ask_today"),
])
def test_intents(text, lang, intent):
    assert p(text, lang).intent == intent


def test_confirm_no_asks_what_is_wrong():
    assert p("కాదు").prompt == "ఏది తప్పు?"


# ---- New person ---------------------------------------------------------------------

def test_new_person_telugu():
    r = p("కొత్త పేరు, సుజాత, రాజు భార్య")
    assert r.intent == "new_person"
    v = val(r, "person")
    assert (v["name_native"], v["relation_type"], v["relation_name_native"]) == ("సుజాత", "wife_of", "రాజు")
    assert r.readback == "సుజాత, రాజు భార్య. సరేనా?"


def test_new_person_hindi_and_english():
    v = val(p("नया नाम सुनीता, रमेश की पत्नी", "hi"), "person")
    assert v["name_native"] == "सुनीता" and v["relation_name"] == "Ramesh"
    v = val(p("new person Sujatha wife of Raju", "en"), "person")
    assert v["name_native"] == "Sujatha" and v["relation_type"] == "wife_of"


# ---- Corrections --------------------------------------------------------------------

def _golden_card():
    r = p(GOLDEN_TE, beneficiary_id=ID["lakshmi_r"])
    return r.fields


def test_correction_changes_only_bp():
    card = _golden_card()
    r = p("కాదు, BP నూట నలభై", fields=card, beneficiary_id=ID["lakshmi_r"])
    assert r.intent == "correction" and r.changed_fields == ["bp"]
    assert val(r, "bp") == {"sys": 140, "dia": 90}
    assert val(r, "pregnancy_month") == 8 and val(r, "next_visit_date") == "2026-12-20"
    assert r.high_risk and r.readback == "BP 140/90. సరేనా?"


def test_correction_month_only():
    r = p("no, 7 months", "en", fields=_golden_card(), beneficiary_id=ID["lakshmi_r"])
    assert r.changed_fields == ["pregnancy_month"] and val(r, "pregnancy_month") == 7
    assert val(r, "bp") == {"sys": 130, "dia": 90}


def test_reask_answer_without_keyword():
    r = p("నూట ఇరవై బై ఎనభై", fields=_golden_card(), beneficiary_id=ID["lakshmi_r"], expect="bp")
    assert val(r, "bp") == {"sys": 120, "dia": 80}


# ---- Garbage and noise --------------------------------------------------------------

@pytest.mark.parametrize("text", ["asdf qwerty zxcv", "ఆ ఊ ఏ", "hmm uh BP", "...", "ఏం చెప్పాలి"])
def test_garbage(text):
    r = p(text)
    assert r.intent == "unclear" and codes(r) in (["no_fields"], ["empty_transcript"])
    assert r.prompt


def test_empty():
    r = p("   ")
    assert codes(r) == ["empty_transcript"] and r.prompt == "ఏమీ వినపడలేదు, మళ్ళీ చెప్పండి."


# ---- Language filter ------------------------------------------------------------------

def test_only_chosen_languages_are_recognised():
    # A Telugu-only ASHA: romanized Hindi "kal" is not a word the parser listens for.
    assert val(p("Padma BP 120/80 agli jaanch kal", "te", languages=["te"]), "next_visit_date") is None
    assert val(p("Padma BP 120/80 agli jaanch kal", "te", languages=["te", "hi"]), "next_visit_date") == "2026-11-28"
    # Words in a script she did not choose can only be that language, so its lexicon loads.
    assert val(p("Padma BP 120/80 अगली जांच कल", "te", languages=["te"]), "next_visit_date") == "2026-11-28"


# ---- API ---------------------------------------------------------------------------------

def test_api_parse(client):
    r = client.post("/api/parse", json={"transcript": GOLDEN_TE, "language": "te", "languages": ALL})
    body = r.json()
    assert r.status_code == 200 and body["intent"] == "visit"
    assert len(body["beneficiary_candidates"]) == 2
    assert body["fields"]["bp"] == {"value": {"sys": 130, "dia": 90}, "source_text": "BP నూట ముప్పై by తొంభై", "confidence": 0.95}


# ---- South Indian languages: Tamil, Kannada, Malayalam -----------------------------------

GOLDEN_SOUTH = {
    "ta": "லட்சுமிக்கு எட்டு மாதம், பிபி நூற்று முப்பது பை தொண்ணூறு, அயர்ன் மாத்திரை கொடுத்தேன், அடுத்த செக்கப் இருபதாம் தேதி",
    "kn": "ಲಕ್ಷ್ಮಿಗೆ ಎಂಟು ತಿಂಗಳು, ಬಿಪಿ ನೂರ ಮೂವತ್ತು ಬೈ ತೊಂಬತ್ತು, ಐರನ್ ಮಾತ್ರೆ ಕೊಟ್ಟೆ, ಮುಂದಿನ ಚೆಕಪ್ ಇಪ್ಪತ್ತನೇ ತಾರೀಖು",
    "ml": "ലക്ഷ്മിക്ക് എട്ട് മാസം, ബിപി നൂറ്റി മുപ്പത് ബൈ തൊണ്ണൂറ്, അയൺ ഗുളിക കൊടുത്തു, അടുത്ത ചെക്കപ്പ് ഇരുപതാം തീയതി",
}


@pytest.mark.parametrize("lang", ["ta", "kn", "ml"])
def test_golden_south(lang):
    r = p(GOLDEN_SOUTH[lang], lang, languages=[lang])
    assert (val(r, "pregnancy_month"), val(r, "bp"), val(r, "next_visit_date")) == (8, {"sys": 130, "dia": 90}, "2026-12-20")
    assert val(r, "medicines") == [{"name": "IFA", "quantity": None, "given": True}]
    assert codes(r) == ["ambiguous_person"] and len(r.beneficiary_candidates) == 2
    assert r.readback.endswith({"ta": "சரியா?", "kn": "ಸರಿನಾ?", "ml": "ശരിയാണോ?"}[lang])


@pytest.mark.parametrize("text,lang,who", [
    ("சுரேஷின் மனைவி லட்சுமி எட்டு மாதம்", "ta", "lakshmi_s"),
    ("ರಮೇಶ್ ಅವರ ಹೆಂಡತಿ ಲಕ್ಷ್ಮಿಗೆ ಎಂಟು ತಿಂಗಳು", "kn", "lakshmi_r"),
    ("സുരേഷിന്റെ ഭാര്യ ലക്ഷ്മി എട്ട് മാസം", "ml", "lakshmi_s"),
    ("பத்மாவுக்கு மூன்று மாதம்", "ta", "padma"),
    ("ಪದ್ಮಗೆ ಮೂರು ತಿಂಗಳು", "kn", "padma"),
])
def test_person_south(text, lang, who):
    assert val(p(text, lang, languages=[lang]), "person")["beneficiary_id"] == ID[who]


@pytest.mark.parametrize("text,lang,field,value", [
    ("பத்மா பிபி 120/80", "ta", "bp", {"sys": 120, "dia": 80}),
    ("ಪದ್ಮ ಬಿಪಿ ನೂರಾ ಇಪ್ಪತ್ತು ಬೈ ಎಂಬತ್ತು", "kn", "bp", {"sys": 120, "dia": 80}),
    ("പദ്മ ബിപി നൂറ്റിയിരുപത് ബൈ എൺപത്", "ml", "bp", {"sys": 120, "dia": 80}),
    ("பத்மா எட்டாவது மாதம்", "ta", "pregnancy_month", 8),
    ("ಪದ್ಮ ಎಂಟನೇ ತಿಂಗಳು", "kn", "pregnancy_month", 8),
    ("പദ്മ എട്ടാം മാസം", "ml", "pregnancy_month", 8),
    ("பத்மா அடுத்த செக்கப் நாளைக்கு", "ta", "next_visit_date", "2026-11-28"),
    ("ಪದ್ಮ ಮುಂದಿನ ವಾರ", "kn", "next_visit_date", "2026-12-04"),
    ("പദ്മ അടുത്ത ചെക്കപ്പ് ഇരുപത്തിയഞ്ച് തീയതി", "ml", "next_visit_date", "2026-12-25"),
    ("பத்மா எடை அறுபது கிலோ", "ta", "weight_kg", 60),
    ("ಪದ್ಮ ತೂಕ ಐವತ್ತೈದು ಕೆಜಿ", "kn", "weight_kg", 55),
    ("பத்மா எடை ஐம்பத்தைந்து கிலோ", "ta", "weight_kg", 55),
    ("പദ്മ ഭാരം അമ്പത്തി അഞ്ച് കിലോ", "ml", "weight_kg", 55),
])
def test_fields_south(text, lang, field, value):
    assert val(p(text, lang, languages=[lang]), field) == value


@pytest.mark.parametrize("text,lang,expected", [
    ("பத்மா கால்சியம் கொடுக்கவில்லை", "ta", [("Calcium", False)]),
    ("ಪದ್ಮ ಐರನ್ ಮಾತ್ರೆ ಕೊಟ್ಟಿಲ್ಲ", "kn", [("IFA", False)]),
    ("പദ്മ അയൺ ഗുളിക കൊടുത്തില്ല", "ml", [("IFA", False)]),
    ("பத்மா டிடி ஊசி கொடுத்தேன்", "ta", [("Td", True)]),
])
def test_medicines_south(text, lang, expected):
    assert [(m["name"], m["given"]) for m in val(p(text, lang, languages=[lang]), "medicines")] == expected


@pytest.mark.parametrize("text,lang,code", [
    ("பத்மா ரத்தப்போக்கு", "ta", "bleeding"), ("பத்மா கால் வீக்கம்", "ta", "swelling"),
    ("ಪದ್ಮಗೆ ತಲೆನೋವು ಜಾಸ್ತಿ", "kn", "severe_headache"), ("ಪದ್ಮ ಮಗು ಚಲನೆ ಕಡಿಮೆ", "kn", "reduced_fetal_movement"),
    ("പദ്മ അപസ്മാരം", "ml", "fits"), ("പദ്മ കാഴ്ച മങ്ങൽ", "ml", "blurred_vision"),
])
def test_danger_south(text, lang, code):
    r = p(text, lang, languages=[lang])
    assert val(r, "danger_signs") == [code] and r.high_risk


def test_negated_danger_south():
    assert val(p("പദ്മ നീര് ഇല്ല", "ml", languages=["ml"]), "danger_signs") is None


@pytest.mark.parametrize("text,lang,intent", [
    ("ஆமா", "ta", "confirm_yes"), ("ಹೌದು", "kn", "confirm_yes"), ("അതെ", "ml", "confirm_yes"),
    ("இல்லை", "ta", "confirm_no"), ("ಇಲ್ಲ", "kn", "confirm_no"), ("അല്ല", "ml", "confirm_no"),
    ("நாளைக்கு யார் வீட்டுக்கு போகணும்?", "ta", "ask_tomorrow"),
    ("ನಾಳೆ ಯಾರ ಮನೆಗೆ ಹೋಗಬೇಕು?", "kn", "ask_tomorrow"),
    ("ഇന്ന് ആരുടെ വീട്ടിൽ പോകണം?", "ml", "ask_today"),
])
def test_intents_south(text, lang, intent):
    assert p(text, lang, languages=[lang]).intent == intent


def test_new_person_tamil_strips_genitive():
    r = p("புதிய பெயர் சுஜாதா, ராஜுவின் மனைவி", "ta", languages=["ta"])
    v = val(r, "person")
    assert (v["name_native"], v["relation_name_native"], v["relation_type"]) == ("சுஜாதா", "ராஜு", "wife_of")
    assert r.readback == "சுஜாதா, ராஜு மனைவி. சரியா?"


def test_correction_kannada():
    card = p(GOLDEN_SOUTH["kn"], "kn", languages=["kn"], beneficiary_id=ID["lakshmi_r"]).fields
    r = p("ಇಲ್ಲ, ಬಿಪಿ ನೂರ ನಲವತ್ತು", "kn", languages=["kn"], fields=card, beneficiary_id=ID["lakshmi_r"])
    assert r.changed_fields == ["bp"] and val(r, "bp") == {"sys": 140, "dia": 90}
    assert r.readback == "BP 140/90. ಸರಿನಾ?"


# ---- New / unknown / missing person (M3) --------------------------------------

UNKNOWN_TE = "సుజాతకి ఆరు నెలలు, బీపీ నూట ఇరవై బై ఎనభై"


def test_unknown_person_has_new_person_readback():
    r = p(UNKNOWN_TE)
    assert r.person_readback == "సుజాత. సరేనా?"
    assert val(r, "bp") == {"sys": 120, "dia": 80}  # the visit fields are kept


def test_unknown_person_with_relation_in_the_visit():
    r = p("సుజాతకి ఆరు నెలలు, రాజు భార్య, బీపీ నూట ఇరవై బై ఎనభై")
    assert codes(r) == ["unknown_person"]
    assert val(r, "person")["relation_name_native"] == "రాజు"
    assert r.person_readback == "సుజాత, రాజు భార్య. సరేనా?"


def test_new_person_edit_adds_only_the_relation():
    card = p(UNKNOWN_TE).fields
    r = p("రాజు భార్య", expect="new_person", fields=card)
    v = val(r, "person")
    assert r.intent == "new_person"
    assert (v["name_native"], v["relation_type"], v["relation_name"]) == ("సుజాత", "wife_of", "Raju")
    assert r.readback == "సుజాత, రాజు భార్య. సరేనా?"


def test_new_person_edit_changes_the_name():
    card = p(UNKNOWN_TE).fields
    r = p("సుజన", expect="new_person", fields=card)
    assert val(r, "person")["name_native"] == "సుజన"


def test_new_person_edit_yes_is_still_yes():
    assert p("అవును", expect="new_person", fields=p(UNKNOWN_TE).fields).intent == "confirm_yes"


def test_person_answer_resolves_a_known_name_and_keeps_fields():
    card = p(UNKNOWN_TE).fields
    r = p("పద్మ", expect="person", fields=card)
    assert r.intent == "person" and r.issues == [] and r.changed_fields == ["person"]
    assert val(r, "person")["beneficiary_id"] == ID["padma"]
    assert val(r, "bp") == {"sys": 120, "dia": 80}
    assert r.readback == "పద్మ, ఆరు నెలలు, BP 120/80. సరేనా?"


def test_person_answer_ambiguous():
    r = p("లక్ష్మి", expect="person", fields=p(UNKNOWN_TE).fields)
    assert codes(r) == ["ambiguous_person"] and len(r.beneficiary_candidates) == 2
    assert r.prompt == "రమేష్ భార్య లక్ష్మి ఆ?"


def test_person_answer_after_missing_name():
    r = p("ఆరు నెలలు, బీపీ నూట ఇరవై బై ఎనభై")
    assert codes(r) == ["missing_name"] and r.prompt == "ఎవరి ఇంటికి వెళ్ళారు? పేరు చెప్పండి."
    r2 = p("Kavitha", "en", expect="person", fields=r.fields)
    assert val(r2, "person")["name_latin"] == "Kavitha" and r2.issues == []


def test_person_answer_with_nothing_usable():
    r = p("ఆ... ఏం", expect="person", fields=p(UNKNOWN_TE).fields)
    assert codes(r) == ["missing_name"]


def test_person_answer_hindi_unknown():
    r = p("गीता", "hi", expect="person", fields={})
    assert r.intent == "person" and codes(r) == ["unknown_person"]


# ---- Names said in her script (read-backs) ----------------------------------

@pytest.mark.parametrize("native,lang,expected", [
    ("లక్ష్మి", "te", "లక్ష్మి"),      # already in her script
    ("రమేష్", "hi", "रमेश"),          # no trailing halant; ష (sh) is श in Hindi
    ("రేణుక", "hi", "रेणुका"),         # final a kept for Hindi
    ("रेखा", "te", "రేఖ"),            # Telugu ends the name on the inherent a
    ("राजेश", "te", "రాజేశ్"),         # Hindi drops the final a; Telugu needs the virama
    ("लक्ष्मी", "kn", "ಲಕ್ಷ್ಮೀ"),
    ("லக்ஷ்மி", "te", "Lakshmi"),      # Tamil is never a source: use the Latin spelling
    ("లక్ష్మి", "en", "Lakshmi"),
])
def test_name_in_her_script(native, lang, expected):
    from app.readback import in_script
    assert in_script(native, "Lakshmi", lang) == expected


def test_hindi_readback_says_name_in_devanagari(client):
    r = client.post("/api/parse", json={"transcript": GOLDEN_TE, "language": "hi", "languages": ["hi", "te"]}).json()
    assert "Lakshmi" not in (r["prompt"] or "") + r["readback"]
