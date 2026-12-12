"""Joined number forms, BP said without numbers, names in her script, and
visits spoken in a script she did not choose. Today is fixed to Fri 27 Nov 2026."""

import re

import pytest

from app.parser.numbers import joined_forms, parse_number
from app.parser.text import prepare, scripts_in, tokenize, using_languages
from app.readback import in_script, relation_text
from app.seed import PEOPLE
from tests.test_parser import ID, codes, p, val


# ---- Joined / sandhi number forms ------------------------------------------------

@pytest.mark.parametrize("text,lang,value", [
    ("நூற்றுப் பத்து", "ta", 110), ("நூற்றுப்பத்து", "ta", 110), ("நூற்றுத் தொண்ணூறு", "ta", 190),
    ("நூற்றிருபது", "ta", 120), ("நூற்றெழுபது", "ta", 170), ("நூற்றுமுப்பது", "ta", 130),
    ("எண்பத்தைந்து", "ta", 85), ("எழுபத்தைந்து", "ta", 75), ("நூற்று இருபத்தைந்து", "ta", 125),
    ("నూటముప్పై", "te", 130), ("నూటిరవై", "te", 120), ("నూటపది", "te", 110),
    ("ನೂರಹತ್ತು", "kn", 110), ("ನೂರಿಪ್ಪತ್ತು", "kn", 120), ("ನೂರೈವತ್ತು", "kn", 150),
    ("നൂറ്റിപ്പത്ത്", "ml", 110), ("നൂറ്റിമുപ്പത്", "ml", 130),
])
def test_joined_numbers(text, lang, value):
    with using_languages([lang]):
        n = parse_number(tokenize(prepare(text)), 0)
    assert n is not None and n.value == value


def test_joined_forms_vowel_sandhi():
    assert joined_forms("முப்பத்து", "ஐந்து") == {"முப்பத்துஐந்து", "முப்பத்தைந்து"}
    assert joined_forms("నూట", "ఇరవై") == {"నూటఇరవై", "నూటిరవై"}
    assert joined_forms("nootru", "pathu") == set()  # Latin: never glued
    assert joined_forms("నూట", "பத்து") == set()  # never across scripts


@pytest.mark.parametrize("text", [
    "பத்மாவுக்கு ஆறு மாதம், பிபி நூற்றுப் பத்து பை எழுபது",
    "பத்மாவுக்கு ஆறு மாதம், பிபி நூற்றுப்பத்து பை எழுபது",
    "பத்மாவுக்கு ஆறு மாதம், பிபி நூற்று பத்து பை எழுபது",
])
def test_tamil_sandhi_bp(text):
    r = p(text, "ta", ["ta"])
    assert val(r, "bp") == {"sys": 110, "dia": 70} and val(r, "pregnancy_month") == 6
    assert r.issues == []


# ---- BP word with no numbers: re-ask, never drop it silently ---------------------

@pytest.mark.parametrize("text,lang,prompt", [
    ("Padma BP", "en", "Please say the BP again."),
    ("పద్మ BP ఎంత", "te", "BP మళ్ళీ చెప్పండి."),
    ("పద్మ ఎనిమిది నెలలు, బీపీ నార్మల్", "te", "BP మళ్ళీ చెప్పండి."),
    ("पद्मा बीपी ठीक है, आठ महीने", "hi", None),
    ("பத்மாவுக்கு ஆறு மாதம், பிபி சரியா கேட்கல", "ta", None),
])
def test_bp_word_without_numbers_asks_again(text, lang, prompt):
    r = p(text, lang, [lang])
    assert "bp" not in r.fields
    assert {"code": "bp_incomplete", "field": "bp"} in r.issues
    assert r.intent == "visit" and r.fields["person"]["value"]["beneficiary_id"] == ID["padma"]
    if prompt:
        assert r.prompt == prompt
    assert r.high_risk is False


def test_no_bp_word_no_bp_issue():
    assert "bp_incomplete" not in codes(p("పద్మ ఎనిమిది నెలలు", "te"))


# ---- Names in her script -----------------------------------------------------------

# Every seeded name (women and their husbands/mothers) in every target script.
NAMES = {
    "లక్ష్మి": {"hi": "लक्ष्मी", "ta": "லக்ஷ்மி", "kn": "ಲಕ್ಷ್ಮಿ", "ml": "ലക്ഷ്മി"},
    "పద్మ": {"hi": "पद्मा", "ta": "பத்மா", "kn": "ಪದ್ಮ", "ml": "പദ്മ"},
    "సునీత": {"hi": "सुनीता", "ta": "சுனீதா", "kn": "ಸುನೀತ", "ml": "സുനീത"},
    "కవిత": {"hi": "कविता", "ta": "கவிதா", "kn": "ಕವಿತ", "ml": "കവിത"},
    "అనిత": {"hi": "अनिता", "ta": "அனிதா", "kn": "ಅನಿತ", "ml": "അനിത"},
    "సరిత": {"hi": "सरिता", "ta": "சரிதா", "kn": "ಸರಿತ", "ml": "സരിത"},
    "रेखा": {"te": "రేఖ", "ta": "ரேகா", "kn": "ರೇಖ", "ml": "രേഖ"},
    "రేణుక": {"hi": "रेणुका", "ta": "ரேணுகா", "kn": "ರೇಣುಕ", "ml": "രേണുക"},
    "దివ్య": {"hi": "दिव्या", "ta": "திவ்யா", "kn": "ದಿವ್ಯ", "ml": "ദിവ്യ"},
}
RELATIONS = {
    "రమేష్": {"hi": "रमेश", "ta": "ரமேஷ்", "kn": "ರಮೇಶ್", "ml": "രമേഷ്"},
    "సురేష్": {"hi": "सुरेश", "ta": "சுரேஷ்", "kn": "ಸುರೇಶ್", "ml": "സുരേഷ്"},
    "వెంకటేష్": {"hi": "वेंकटेश", "ta": "வெங்கடேஷ்", "kn": "ವೆಂಕಟೇಶ್", "ml": "വെങ്കടേഷ്"},
    "రవి": {"hi": "रवि", "ta": "ரவி", "kn": "ರವಿ", "ml": "രവി"},
    "శ్రీనివాస్": {"hi": "श्रीनिवास", "ta": "ஸ்ரீனிவாஸ்", "kn": "ಶ್ರೀನಿವಾಸ್", "ml": "ശ്രീനിവാസ്"},
    "నరేష్": {"hi": "नरेश", "ta": "நரேஷ்", "kn": "ನರೇಶ್", "ml": "നരേഷ്"},
    "మహేష్": {"hi": "महेश", "ta": "மஹேஷ்", "kn": "ಮಹೇಶ್", "ml": "മഹേഷ്"},
    "राजेश": {"te": "రాజేశ్", "ta": "ராஜேஷ்", "kn": "ರಾಜೇಶ್", "ml": "രാജേശ്"},
    "ప్రసాద్": {"hi": "प्रसाद", "ta": "ப்ரசாத்", "kn": "ಪ್ರಸಾದ್", "ml": "പ്രസാദ്"},
    "స్వప్న": {"hi": "स्वप्ना", "ta": "ஸ்வப்னா", "kn": "ಸ್ವಪ್ನ", "ml": "സ്വപ്ന"},
}


def test_tables_cover_every_seeded_name():
    assert {row[1] for row in PEOPLE} == set(NAMES)
    assert {row[5] for row in PEOPLE if row[5]} == set(RELATIONS)


@pytest.mark.parametrize("native,lang,expected",
                         [(n, l, e) for n, m in NAMES.items() for l, e in m.items()])
def test_name_in_every_script(native, lang, expected):
    assert in_script(native, "x", lang) == expected


@pytest.mark.parametrize("native,lang,expected",
                         [(n, l, e) for n, m in RELATIONS.items() for l, e in m.items()])
def test_relation_name_in_every_script(native, lang, expected):
    assert in_script(native, "x", lang, relation=True) == expected


@pytest.mark.parametrize("native", list(NAMES) + list(RELATIONS))
@pytest.mark.parametrize("lang", ["hi", "ta"])
def test_spelling_rules(native, lang):
    out = in_script(native, "x", lang, relation=native in RELATIONS)
    if lang == "hi":
        assert not out.endswith("्") and "ॆ" not in out and "ॊ" not in out
        assert not re.search(r"(?<!क्)ष", out)  # ష (sh) -> श; क्ष stays
    else:
        assert "ஶ" not in out
        assert not re.search(r"(?<=[஀-௿])ந(?!்த)", out)  # ன inside a word
        assert "ம்க" not in out


def test_hindi_relation_readback():
    assert relation_text("wife_of", "రమేష్", "Ramesh", "hi") == "रमेश की पत्नी"
    r = p("లక్ష్మికి eight months", "hi", ["hi", "te"])
    assert "रमेश की पत्नी लक्ष्मी" in r.prompt


# ---- A script she did not choose ----------------------------------------------------

def test_scripts_in():
    assert scripts_in("Padma BP 120/80") == []
    assert scripts_in("అనిత कल அனிதா") == ["te", "hi", "ta"]


def test_tamil_sentence_for_telugu_only_asha():
    r = p("அனிதாவுக்கு ஏழு மாதம், பிபி 110/70", "te", ["te"])
    assert r.intent == "visit" and r.issues == []
    assert r.fields["person"]["value"]["beneficiary_id"] == ID["anitha"]
    assert val(r, "pregnancy_month") == 7 and val(r, "bp") == {"sys": 110, "dia": 70}
    assert r.readback.startswith("అనిత")  # read back in her own language


def test_kannada_sentence_for_hindi_only_asha():
    r = p("ಪದ್ಮಳಿಗೆ ಆರು ತಿಂಗಳು, ಬಿಪಿ ನೂರ ಹತ್ತು ಬೈ ಎಪ್ಪತ್ತು", "hi", ["hi"])
    # An unusual ending scores below "sure" (12 Dec): Padma is offered and asked, not assumed.
    assert [c["id"] for c in r.beneficiary_candidates] == [ID["padma"]]
    assert val(r, "bp") == {"sys": 110, "dia": 70} and val(r, "pregnancy_month") == 6


# ---- Spoken names lose their case ending (display and new-person read-back) --------

@pytest.mark.parametrize("word,name", [
    ("சுஜாதாவுக்கு", "சுஜாதா"), ("கீதாவுக்கு", "கீதா"), ("லட்சுமிக்கு", "லட்சுமி"), ("பத்மாவுக்கு", "பத்மா"),
    ("ரேகாவுக்கு", "ரேகா"), ("தேவியுக்கு", "தேவி"), ("ரமேஷுக்கு", "ரமேஷ்"), ("சுஜாதாவின்", "சுஜாதா"),
    ("ராஜுவின்", "ராஜு"), ("ரமேஷின்", "ரமேஷ்"), ("லட்சுமியை", "லட்சுமி"), ("சுஜாதாவை", "சுஜாதா"),
    ("సుజాతకి", "సుజాత"), ("లక్ష్మికి", "లక్ష్మి"), ("సుజాత గారికి", "సుజాత"),
    ("ಪದ್ಮಳಿಗೆ", "ಪದ್ಮ"), ("ಲಕ್ಷ್ಮಿಗೆ", "ಲಕ್ಷ್ಮಿ"), ("ರಮೇಶನಿಗೆ", "ರಮೇಶ್"),
    ("സുജാതയ്ക്ക്", "സുജാത"), ("ലക്ഷ്മിക്ക്", "ലക്ഷ്മി"), ("രമേഷിന്", "രമേഷ്"),
    ("Sujata", "Sujata"),
])
def test_clean_spoken_name(word, name):
    from app.parser.names import clean_spoken_name
    toks = tokenize(prepare(word), word)
    assert clean_spoken_name(toks[0]) == name.split()[0]


@pytest.mark.parametrize("text,name", [
    ("சுஜாதாவுக்கு ஆறு மாதம்", "சுஜாதா"), ("கீதாவுக்கு ஏழு மாதம்", "கீதா"), ("ரேவதிக்கு ஐந்து மாதம்", "ரேவதி"),
])
def test_tamil_new_person_prompt_has_clean_name(text, name):
    r = p(text, "ta", ["ta"])
    assert codes(r)[0] == "unknown_person"
    assert r.prompt == f"{name} புதியவரா?"
    assert r.fields["person"]["value"]["name_native"] == name
    assert r.person_readback.startswith(name + ".")


@pytest.mark.parametrize("text,who", [("பத்மாவுக்கு ஆறு மாதம்", "padma"), ("ரேகாவுக்கு ஐந்து மாதம்", "rekha")])
def test_tamil_dative_still_matches_known_people(text, who):
    assert p(text, "ta", ["ta"]).fields["person"]["value"]["beneficiary_id"] == ID[who]
