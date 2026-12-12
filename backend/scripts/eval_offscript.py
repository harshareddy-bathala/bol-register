"""Field accuracy and wrong-save rate on the off-script set (our own written test set, not field data).

    .venv/bin/python scripts/eval_offscript.py          # rules only (no key)
    .venv/bin/python scripts/eval_offscript.py --llm    # rules + Sarvam LLM (needs SARVAM_API_KEY; ~1 call per sentence)
"""

import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.parser.parse import parse  # noqa: E402
from app.providers.extractor import extract_visit  # noqa: E402
from tests.offscript.score import ALL, TODAY, load, score  # noqa: E402
from tests.test_parser import ID, PEOPLE_LIST  # noqa: E402


def run(use_llm: bool) -> None:  # noqa: C901
    cases = load()
    scores, t0 = [], time.time()
    for c in cases:
        if use_llm:
            time.sleep(1.3)  # stay under the shared Sarvam budget (50 a minute), or calls fall back to rules
            res = extract_visit(c["text"], c["lang"], PEOPLE_LIST, TODAY, languages=ALL)
        else:
            res = parse(c["text"], c["lang"], PEOPLE_LIST, TODAY, ALL)
        scores.append(score(c, res, ID))
    wrong = [s for s in scores if s.wrong]
    expected = sum(s.expected for s in scores)
    found = sum(s.found for s in scores)
    print(f"{'rules + LLM' if use_llm else 'rules only'}: {len(cases)} sentences, "
          f"{len({c['lang'] for c in cases})} languages, {time.time() - t0:.1f} s")
    print(f"  wrong results (could save something false): {len(wrong)} ({100 * len(wrong) / len(cases):.1f}%)")
    print(f"  labelled fields read right: {found}/{expected} ({100 * found / max(1, expected):.1f}%); the rest are asked again")
    for s in wrong:
        print(f"  WRONG  {s.case['text']!r}: {'; '.join(s.wrong)}")


if __name__ == "__main__":
    run("--llm" in sys.argv)
