# PROGRESS

Deadline: Mon 30 Nov 2026, 23:59 IST.

## Milestones

| M | Scope | Est. h | Status |
|---|---|---|---|
| M0 | Skeleton, seed, Today screen, status chip, Docker, repo | 3 | **Done** (27 Nov) |
| M1 | Parser + `/api/parse` + readback + risk, 50+ tests | 7 | **Done** (27 Nov) |
| M2 | Voice loop: hold-to-talk, samples, confirm card, TTS, save | 6 | Next |
| M3 | Corrections and every section 10 error case | 5 | |
| M4 | Ask, risk end to end, ANM dashboard, print, CSV, reset | 5 | |
| M5 | Sarvam STT/TTS + LLM extractor with fallback | 4 | |
| M6 | i18n, onboarding, a11y, README, live deploy, fresh-clone test | 6 | |

## Done (M0, 27 Nov 2026)

- Backend (FastAPI + SQLModel + SQLite):
  - All 5 tables from section 6.
  - Relative-date seed: 1 ASHA profile, 10 fake beneficiaries including two Lakshmis (wives of Ramesh and Suresh; the Suresh one is high risk with BP 150/96 + swelling), 20 past visits, and open due items: 4 today, 4 tomorrow, 1 overdue (−3 days), 1 at +5.
  - Endpoints: `GET /api/health`, `GET/PUT /api/profile`, `GET /api/today`, `GET /api/due` (alias).
  - SPA fallback serving the Vite build.
- `phonetic_key()` in `parser/names.py`: Lakshmi / Laxmi / Lakshmee / లక్ష్మి / लक्ष्मी all give the same key.
- Frontend (Vite + React 19 + TS + Tailwind v4):
  - Today screen with high risk in red on top, overdue in amber, native and Latin names, relation, village, visit kind, and risk reasons as chips.
  - Header status chip from `/api/health`.
  - Disabled mic button placeholder.
  - Sample-data footer.
  - `/anm` placeholder route.
  - te/hi/en i18n JSON; UI language = first language in the profile.
- Multi-stage Dockerfile (node:26-alpine → python:3.12-slim, non-root) and docker-compose.yml (one service, port 8000, named volume `bol-data`, optional keys with empty defaults, no env_file, healthcheck).
- `.env.example`, `.gitignore`, `.dockerignore`, README quick start.
- Tests: 11 pytest smoke tests (health with and without keys, blank key = unset, profile, today counts and order, tomorrow, the two Lakshmis, 404 for unknown API, phonetic key).

## Done (M1, 27 Nov 2026)

- Parser modules in `backend/app/parser/`:
  - `text.py`: tokenizer that keeps character spans, phrase matcher, language-aware lexicon loader.
  - `numbers.py`, `dates.py`, `names.py`, `intents.py`, `extract.py`, `medicines.py`.
  - `parse.py`: orchestrator; pure function, easy to swap for the LLM extractor.
- Lexicons: one file per language in `lexicon/lang/{te,hi,en}.json`. The parser merges only the ASHA's languages plus English.
- `readback.py`: te/hi/en templates for read-back, re-ask prompts, ambiguity and unknown-person questions, the risk sentence and the new-person read-back.
- `risk.py`: prototype thresholds with the clinician-review comment. Seed now uses it.
- `POST /api/parse` `{transcript, language, languages, context?: {fields, beneficiary_id, expect}}` returns:
  - `{intent, fields{value,source_text,confidence}, beneficiary_candidates, issues[{code,field}], changed_fields, visit_type, high_risk, risk_reasons, readback, prompt, risk_text, extractor}`
  - `readback` is the full card sentence. `prompt` is what to say first when something needs an answer (ambiguous person, re-ask, "ఏది తప్పు?").
- Corrections: with `context.fields`, "కాదు, BP నూట నలభై" changes only BP. A systolic-only answer keeps the old diastolic, and the read-back covers only the changed field ("BP 140/90. సరేనా?").
- `context.expect` lets a re-ask answer skip the keyword: "నూట ఇరవై బై ఎనభై" after "BP మళ్ళీ చెప్పండి".
- New `beneficiary.relation_name_native` column, so read-backs say "రమేష్ భార్య". `db.init_db` adds missing nullable columns on startup, so old demo DBs keep working.
- Status chip honesty: a key only switches the chip to Sarvam/LLM once that integration exists (`providers/status.py: IMPLEMENTED`, flipped in M5).
- Tests: **153 passing**:
  - 142 in `test_parser.py`: golden te/hi/en, every date form, every danger sign, negation, BP forms and issues, months, numbers, intents, new person, corrections, garbage, the language filter, and the API.
  - 11 M0 smoke tests.

## Done (M1b, 27 Nov 2026): South Indian languages

- Full parser support for **Tamil, Kannada and Malayalam** (`lexicon/lang/{ta,kn,ml}.json`). Each covers:
  - numbers, incl. compounds like நூற்று முப்பது / ನೂರ ಮೂವತ್ತು / നൂറ്റി മുപ്പത്, fused forms, ordinals
  - BP, month, date and relative-date words, weight/Hb, tablets, given/negation, medicines
  - danger signs, yes/no/new-person/relation intents, case suffixes, month names
  - English words as each script's STT writes them
- Tokenizer handles all five scripts and their digits. `translit.py` adds a dedicated Tamil romaniser and Malayalam chillu handling.
- Phonetic keys now devoice (d→t, g→k, b→p, j→s) and handle ch→s, so Padma = பத்மா and Lakshmi = லட்சுமி.
- Read-back templates moved to `app/templates/readback/<code>.json` (te, hi, en, ta, kn, ml).
- `/api/parse` recomputes phonetic keys from `name_latin`, so matching improvements need no DB migration.
- Tests: **196 passing**, incl. golden ta/kn/ml, relation disambiguation, fields, negation, danger signs, intents, new person, and a Kannada correction.

## Next (M2)

- `src/voice/` state machine (idle → listening → processing → confirming → awaiting_answer → saved, plus asking_field / choosing_person / retry / error).
- Hold-to-talk with Web Speech API, level meter, restart on early end.
- Samples panel, "Type instead", confirm card, browser TTS read-back.
- `POST /api/visits` (save + risk + due item), Today refresh.

## Known issues

- Seed relation names are Latin only, so Telugu cards read "Suresh భార్య". Consider adding a `relation_name_native` display field or transliterating in M6.
- Starlette prints a deprecation warning that TestClient wants `httpx2`; harmless for now.
- The mic button is disabled until M2.
- ta/kn/ml lexicons were written without a native-speaker review. Fused tens+unit number words are covered for dates (21–31) and common BP/weight values (x5); other fused forms (e.g. ಐವತ್ತಮೂರು = 53) are not yet listed. Spaced forms ("ಐವತ್ತು ಮೂರು") always work.
- Read-backs show names in Latin when the stored name is in another script (e.g. a Telugu name read back in Tamil).

## Decisions

- **Layout additions** (vs CLAUDE.md suggestion): `app/routes/` (one router per area, keeps main.py small), `app/config.py`, `app/timeutil.py`, `app/providers/status.py`; frontend `src/components/`, `src/api/`. CLAUDE.md updated.
- **Timezone:** "today" = Asia/Kolkata via zoneinfo + `tzdata` pip package (slim image has no system tz db).
- **DB path:** `DATABASE_PATH` env (Docker `/data/bol-register.db`). Seed only when empty.
- **ORM:** SQLModel; JSON lists use `sa_column=Column(JSON)`.
- **Risk reasons** are stored as codes (`bp_high`, `swelling`, …) and translated in i18n.
- **Sarvam only (decided 27 Nov):** one `SARVAM_API_KEY` drives speech-to-text (`saaras:v4`), TTS (`bulbul:v3` / `bulbul:v4-flash`) and the LLM extractor (`sarvam-105b`, `response_format` json_schema, `reasoning_effort` kept low for latency). The generic `LLM_API_KEY/BASE_URL/MODEL` settings are removed; optional `SARVAM_LLM_MODEL` overrides the chat model. A whitespace-only key counts as unset.
- **Official SDK** `sarvamai==0.1.49` added. I checked its method names against the docs: `chat.completions`, `speech_to_text.transcribe`, `text_to_speech.convert`, `text.translate`. Sync STT is limited to 30 s of audio, TTS to 2,500 chars, and the rate limit is 60 req/min.
- **Register language:** visits are stored as language-neutral structured data (numbers, codes like `IFA`/`bp_high`, ISO dates), plus the verbatim transcript and names in both native script and Latin. Nothing is machine-translated before saving. Each viewer sees it rendered in their language (ASHA in hers, ANM dashboard and CSV in English). If free-text notes are added later, the original is kept and an optional English translation (Sarvam translate) goes in a separate, labelled field.
- **TypeScript 7.0.2** (the native compiler; matches the current create-vite template). `tsc -b` passes.
- **Uvicorn runs with `--no-access-log`** so no request paths or health data end up in logs.
- **Live deployment (M6): Vercel.** FastAPI + static build run natively. Vercel's filesystem is ephemeral, so the live link will use Postgres (Neon via the Vercel Marketplace) through an optional `DATABASE_URL`; Docker/local stay SQLite. The local `vercel` CLI shim currently fails (installed under a different Node version than the active one, node@26.13.1); fix with `npm i -g vercel`.
- **Risk rule (decided 27 Nov):** keep systolic ≥ 140 OR diastolic ≥ 90. The golden 130/90 is already high risk; acceptance test 4 reworded in CLAUDE.md.
- **Languages (decided 27 Nov):** the South Indian languages (te, ta, kn, ml) + hi + en get the full parser now; other Indian languages later if time allows. Onboarding (M6) lists all and lets her order up to 3; voice uses her first language, then the next.
- **Team:** taumoeba (solo), Bathala Harshavardhan Reddy.
- **Per-language lexicons** (`lexicon/lang/<code>.json`), selected by the ASHA's languages. English is always on because ASHAs mix English words in. Romanized Telugu/Hindi live in their language's file.
- **Next-visit date** = the next occurrence strictly after today (saying "27th" on the 27th means next month). "కల్/कल" followed by "से/నుండి/since" is not treated as a date ("since yesterday").
- **A danger sign followed by a negator** ("వాపు లేదు", "no bleeding", "सूजन नहीं") is not recorded.
- **Medicines**: the verb after a group of medicines decides given/not given; otherwise the verb before ("refused iron"); otherwise given, with lower confidence.
- **Visit type**: newborn words → newborn, pregnancy words or month → anc, otherwise from the person's category (pregnant→anc, mother→pnc, child→newborn), else general.
- **Status chip text** stays English (it is a technical indicator for judges).
