"""Zero wrong saves on the off-script set (tests/offscript/*.json).

Missing a field is allowed (the app asks again); a wrong value, a wrong person,
or picking a person when it must ask, is not. Our own written set, not field data.
"""

import pytest

from app.parser.parse import parse
from tests.offscript.score import ALL, TODAY, load, score
from tests.test_parser import ID, PEOPLE_LIST

CASES = load()


@pytest.mark.parametrize("case", CASES, ids=[f"{c['file']}:{c['text'][:40]}" for c in CASES])
def test_no_wrong_save(case):
    res = parse(case["text"], case["lang"], PEOPLE_LIST, TODAY, ALL)
    s = score(case, res, ID)
    assert not s.wrong, s.wrong


def test_the_set_is_big_enough():
    assert len(CASES) >= 150
