# Bol-Register — project brief for Claude Code

Read this whole file before writing any code. It is the spec. If something here conflicts with a later instruction from me in chat, the chat instruction wins, and you update this file to match.

## 1. What we are building

Bol-Register is a voice-first app for ASHA workers (village health workers in India). After a home visit, the ASHA holds one big button and speaks the visit in her own language, often mixed with English. The app turns her words into a structured register entry, reads it back to her, and saves it only after she says "yes". It also tells her whose houses are due, flags high-risk mothers, and gives the ANM nurse (her supervisor) a web dashboard with a visits table, a high-risk list, printable register pages and CSV export.

Example spoken visit (Telugu + English):
"లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ"
(Lakshmi is eight months pregnant, BP 130 by 90, I gave iron tablets, next checkup on the 20th.)

Expected result: beneficiary = Lakshmi, pregnancy month = 8, BP = 130/90, medicines = [iron/IFA, given], next visit = the next upcoming 20th. Read back in Telugu, saved on "అవును" (yes).

This is a hackathon prototype for the Scaler HackOS × Wispr "India Runs on Voice" hackathon, Round 2, theme: Healthcare access. Deadline: Mon 30 Nov 2026, 11:59 pm IST. Working beats complete.

## 2. Hard rules from the hackathon (the build fails if any of these break)

1. Public GitHub repo.
2. A `docker-compose.yml` at the repo root. `docker compose up --build` from a fresh clone must start the whole app with ONE command.
3. The app must start and show its main screen WITHOUT any secret keys. We will not add keys. Features that need a key show a clear "key not set" message; everything else keeps working.
4. Our own code written during the hackathon, well over 300 lines. Do not paste in a big starter template. Libraries are fine.
5. A demo video and pitch deck are made separately (not your job unless asked).

Consequences for you:
- NEVER commit secrets. Keys only come from environment variables. Provide `.env.example` with empty values.
- In `docker-compose.yml`, pass optional keys as `environment:` entries with empty defaults, e.g. `SARVAM_API_KEY: ${SARVAM_API_KEY:-}`. Do NOT use a required `env_file`, because a missing `.env` would break startup.
- The no-key mode is the default experience and must be genuinely good, not a stub.
- (Added 27 Nov per chat) `DEMO_ROLLING` (default `on`) moves sample dates forward each IST day so today/tomorrow always have houses due; `DEMO_DAILY_RESET` (default `off`) reseeds daily instead. A real deployment sets both off. The live Fly demo uses rolling only, so judges' visits are kept.
- (Added 27 Nov per chat) The app is an installable PWA (`public/manifest.json`, `public/sw.js`): the shell opens offline; the API is never cached. No PIN lock (decided 27 Nov: not needed).
- (Added 12 Dec per chat, finale) `DEMO_SANDBOX` (default `off`; `on` on the live Fly demo) gives every browser its own copy of the sample register (a small SQLite file per `bol_ws` cookie, `app/sandbox.py`), so one visitor's visits or reset never reach another. The ANM page's "Open on phone" pairs a phone with a one-time QR code (`POST /api/pair`, `GET /api/pair/{code}`). Sarvam calls have a shared per-minute budget; past it they fall back at once.
- (Added 12 Dec per chat, review pass) Sandboxes are made only after the human check (one per verified browser). Bodies are capped at 64 KB of JSON and 3 MB of audio (413). Each register holds at most 300 people and 3000 visits. Each visitor gets 20 Sarvam calls a minute. A CSP and security headers are set (`app/guards.py`). Pairing uses a one-time token link `/app/join/<token>` that asks first. Onboarding speaks from a recorded voice pack (`frontend/public/voice`, `backend/scripts/make_voice_pack.py`; re-run it after editing a `say_*` / `ob_lang_pick` line). On a laptop, hold Space to talk (`voice/useSpaceToTalk.ts`). The Vercel showcase is deleted; the Fly landing page is the only one (`/try` short link).
- (Added 27 Nov per chat) The human check in front of the app is self-hosted ALTCHA proof-of-work, so it needs no keys either. `HUMAN_CHECK` (default `on`, `off` disables) and optional `HUMAN_CHECK_SECRET` go in compose with empty-safe defaults.

## 3. Two modes: no keys (default) and with keys

| Part | No keys (default, what judges see) | With keys (optional, better quality) |
|---|---|---|
| Speech to text | Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), lang from her first language (`te-IN`, `ta-IN`, `kn-IN`, `ml-IN`, `hi-IN`, `en-IN`) | Sarvam Saaras v4 (`saaras:v4`, server side), code-mix mode, via `SARVAM_API_KEY` |
| Understanding the visit | Our own rule-based parser (Python, section 7) | Sarvam's LLM (`sarvam-105b-conversations`, `response_format` json_schema; changed 27 Nov: `sarvam-105b` was too slow) via the same `SARVAM_API_KEY`, validated by the same checks. If the LLM fails, fall back to the rule-based parser. (Changed 27 Nov per chat: Sarvam only, no separate LLM key.) |
| Read-back voice | Browser `speechSynthesis`, choosing a voice whose lang matches; if none exists, show the text large on screen + play a short tone | Sarvam Bulbul TTS (server side) |

Put each capability behind a small interface/provider so modes can be swapped: `SpeechToText`, `TextToSpeech`, `VisitExtractor`. Show the active mode in a small status chip in the app header, e.g. "Voice: browser · Parser: built-in" or "Voice: Sarvam · Parser: LLM".

Before writing any Sarvam or LLM integration code, read the current official docs (docs.sarvam.ai) for exact endpoints, auth header names, request fields, accepted audio formats and sample rates. Do not guess API shapes. If the browser's recorded format (usually webm/opus) is not accepted, record or convert to 16 kHz mono WAV in the browser.

Also add two testing aids so judges can try the app on a desktop without a microphone or without Chrome:
- A "Try a sample" panel with 6–8 sample sentences (Telugu, Hindi, English, mixed, one noisy/garbled, one with two Lakshmis). Tapping one runs the exact same flow as if it were spoken.
- A small "Type instead (testing)" link that lets you type a transcript. Keep it visually secondary; voice is the product.

If the browser has no speech recognition (e.g. Firefox), show: "Voice needs Chrome or Edge. You can still try the samples below."

## 4. Stack and repo layout

- Backend: Python 3.12, FastAPI, SQLite (SQLAlchemy or SQLModel), pydantic models. Libraries allowed: `rapidfuzz` (fuzzy matching), `indic-transliteration` (script → Latin), `httpx`, `sarvamai` (official Sarvam SDK, added 27 Nov per chat), `psycopg[binary]` (optional Postgres, added 27 Nov per chat), `altcha` (human check, added 27 Nov per chat), `segno` (QR code for phone pairing, added 12 Dec per chat).
- Frontend: React + TypeScript + Vite, React Router, Tailwind CSS. No heavy UI kit. Mobile-first at 360 px wide. (Added 27 Nov per chat, redesign) `cube-motion` (rise/leave/morph/reveal on the Web Animations API), `@lucasmarkes/hairline` (monochrome line illustrations, lazy-loaded), `altcha` (human-check widget).
- One Docker image, multi-stage: Node stage builds the frontend; Python stage serves the API and the built static files from FastAPI. One service in `docker-compose.yml`, port 8000, with a named volume for the SQLite file.
- App URL: http://localhost:8000. (Changed 27 Nov per chat) Landing page at `/`; ASHA app at `/app` (`/app/ask`, `/app/people`, `/app/person/:id`, `/app/welcome`); ANM dashboard at `/anm`. Both the app and the dashboard sit behind the human check (section 18). Old paths `/ask`, `/person/:id`, `/welcome` redirect.

Pinned versions (M0, Nov 2026): Python 3.12 image, fastapi 0.165.0, uvicorn 0.54.0, sqlmodel 0.0.50, pydantic 2.14.4, httpx 0.29.0, rapidfuzz 3.14.6, indic-transliteration 2.3.83, tzdata, pytest 9.2.0. Node 26, react 19.3.1, react-router 8.5.3, vite 8.4.0, typescript 7.0.2, tailwindcss 4.3.5 (configured via `@tailwindcss/vite` and `@theme` in CSS, no tailwind.config.js), fonts (changed 27 Nov, redesign): @fontsource-variable/geist 5.3.0, @fontsource/instrument-serif 5.3.0, @fontsource-variable/anek-{telugu,devanagari,tamil,kannada,malayalam} 5.3.0; cube-motion 0.1.0, @lucasmarkes/hairline 0.5.1, altcha 3.7.0 (npm) and altcha 2.5.0 (PyPI).

Fixed runtime rules:
- "Today" always means today in Asia/Kolkata (`app/timeutil.py`), even though the container runs in UTC.
- SQLite path comes from `DATABASE_PATH` (Docker: `/data/bol-register.db` on the named volume; local default `backend/bol-register.db`, gitignored).
- (Added 27 Nov per chat) Optional `DATABASE_URL` switches to Postgres for a hosted demo; empty = SQLite. Deploys use the same Docker image on a container host (`fly.toml`, `render.yaml`, `DEPLOY.md`).
- Seed runs only when the database is empty; `POST /api/demo/reset` wipes and reseeds.

Layout (adjust if you have a good reason, and note it in PROGRESS.md):
```
/backend
  app/main.py            FastAPI app factory, router includes, static/SPA serving
  app/config.py          env vars, key detection, paths
  app/timeutil.py        today() in IST
  app/routes/            one APIRouter per area (health, profile, today, parse, visits, ask, anm, ...)
  app/db.py, models.py   tables
  app/seed.py            sample data
  app/parser/            rule-based parser: numbers.py, dates.py, lexicon/*.json, extract.py, intents.py, names.py
  app/providers/         stt.py, tts.py, llm.py (each with no-key behaviour)
  app/readback.py        read-back sentence templates per language
  app/risk.py            high-risk rules
  tests/                 pytest
/frontend
  src/pages/             Landing, Onboarding, Today, Person, Ask, Anm, AnmRegisterPrint
  src/components/        shared UI (Header, StatusChip, DueCard, MicButton, Sheet, HumanCheck, icons, motion/, landing/, illustrations/)
  src/api/               typed fetch client + response types
  src/voice/             useSpeechRecognition, useSpeak, voice state machine
  src/i18n/              te.json, hi.json, en.json (all UI + spoken strings)
Dockerfile
docker-compose.yml
.env.example
README.md
PROGRESS.md
```

## 5. Users and languages

- ASHA worker: rural woman, school-level education, low-cost Android phone, weak signal, speaks with hands busy at a doorstep with noise around (children, TV, traffic, livestock). Speaks her regional language with a rural accent and mixes in English words (BP, checkup, tablets, months).
- ANM nurse: supervises several ASHAs, uses the web dashboard on a laptop or tablet.
- Languages for the prototype: Telugu (primary demo), Hindi, English, with full rule-based parser support. Structure everything so a new language is just new lexicon + i18n JSON files.
- (Changed 27 Nov, per chat) Onboarding offers multiple Indian languages, not "coming soon". The ASHA picks her most-spoken languages in order (up to 3), and the app recognises those first: speech recognition uses her first language, then the next; the parser loads only her languages' lexicons (`parser/lexicon/lang/<code>.json`) plus English, which is always on. Decided 27 Nov: the South Indian languages get full support now (Telugu, Tamil, Kannada, Malayalam, plus Hindi and English): lexicons, read-back templates (`app/templates/readback/<code>.json`) and tests. Other Indian languages come later if time allows.

## 6. Data model (SQLite)

- `asha_profile`: id, name, languages (ordered list, main first), village, phc, created_at. One seeded profile; onboarding can edit it.
- `beneficiary`: id, name_native, name_latin, phonetic_key, relation_type (`wife_of`, `daughter_of`, `mother_of`), relation_name, relation_name_native (nullable, for read-backs in her script), village, age, category (`pregnant`, `mother`, `child`), pregnancy_month_at_registration (nullable), registered_on, high_risk (bool), risk_reasons (json), created_at.
- `visit`: id, beneficiary_id, visit_date, visit_type (`anc`, `pnc`, `newborn`, `immunisation`, `general`), language, transcript, stt_provider, extractor, pregnancy_month, bp_sys, bp_dia, weight_kg, medicines (json list of `{name, quantity, given}`), danger_signs (json list), next_visit_date, notes, high_risk, risk_reasons (json), confirmed (bool), confirmed_at, created_at.
- `due_item`: id, beneficiary_id, due_date, kind, source (`spoken` | `seed`), done.
- `correction_log`: id, visit_id, field, old_value, new_value, created_at.
- (Added 27 Nov per chat) `name_alias`: id, beneficiary_id, heard, heard_key, created_at (her personal dictionary: a name heard wrongly, then corrected, matches next time). `demo_meta`: id, anchor (the IST day the sample data is anchored to; see `app/demo.py`).

Every extracted field carries `value`, `source_text` (the exact words it came from) and `confidence` in the API response. A field with no source words stays null. Never invent values.

## 7. The rule-based parser (the core of no-key mode, write it carefully and test it heavily)

Input: a transcript string (may mix Telugu script, Devanagari, Latin, digits), the ASHA's languages, today's date, and the list of known beneficiaries.
Output: `{intent, beneficiary_candidates, fields, issues, readback}`.

Important: browser speech recognition in `te-IN` often writes English words in Telugu script, and `hi-IN` writes them in Devanagari. The lexicons MUST include these forms, e.g. బీపీ / BP / बीपी, ఎయిట్ (eight), మంత్స్ (months), బై (by), ఓవర్ (over), నెక్స్ట్ (next), చెకప్ (checkup), టాబ్లెట్స్ (tablets), ఐరన్ (iron), आयरन, चेकअप, अगला.

Keep all word lists in JSON files under `parser/lexicon/lang/<code>.json` (one file per language, same sections in each: numbers, terms, medicines, danger_signs, intents, names, months) so they are easy to extend without code changes.

7.1 Numbers (`numbers.py`), handle in all three languages, native script and romanized:
- Telugu units and tens, e.g. ఒకటి 1, రెండు 2, మూడు 3, నాలుగు 4, ఐదు 5, ఆరు 6, ఏడు 7, ఎనిమిది 8, తొమ్మిది 9, పది 10, ఇరవై 20, ముప్పై 30, నలభై 40, యాభై 50, అరవై 60, డెబ్బై 70, ఎనభై 80, తొంభై 90, వంద / నూరు 100, and the combining form నూట / నూటా (as in నూట ముప్పై = 130, నూట నలభై = 140). Include the teens and common spelling variants. Compounds like ఇరవై ఐదు = 25.
- Hindi: एक … सौ, compounds like एक सौ तीस = 130, नब्बे = 90, and the irregular numbers 11–99 for the ranges we need (at least 1–31 for dates, 1–10 for months, 30–250 for BP).
- English words and digits.
- Mixed: "130 by 90", "130/90", "130 over 90", "130 90" right after a BP word, "నూట ముప్పై by తొంభై".

7.2 Fields (`extract.py`):
- Beneficiary name: the first person-like token(s), matched against known beneficiaries (7.4). Telugu dative forms like లక్ష్మికి must match Lakshmi (strip common case suffixes: కి, కు, గారికి, ని; Hindi को, के).
- Pregnancy month: "eight months", "8 months", "ఎనిమిది నెలలు", "ఎనిమిదో నెల", "8వ నెల", "ఎయిట్ మంత్స్", "आठ महीने", "आठवां महीना". Valid 1–10.
- BP: systolic/diastolic from 7.1 after a BP word. Valid: systolic 60–250, diastolic 30–150, systolic > diastolic.
- Weight in kg and Hb (optional, only if spoken with a unit or keyword).
- Medicines: iron / IFA / ఐరన్ / ఐరన్ మాత్రలు / ఎర్ర మాత్రలు (red tablets) / आयरन की गोली → `IFA`; calcium / కాల్షియం → `Calcium`; TT / Td injection → `Td`. Quantity if a number is next to it.
- Negation: "ఇవ్వలేదు", "not given", "refused", "తీసుకోలేదు", "नहीं दी", "मना किया" → `given: false`. The read-back must say "not given".
- Danger signs → list of codes: `bleeding` (రక్తస్రావం, బ్లీడింగ్, खून आना), `swelling` (వాపు, కాళ్ళు వాచాయి, सूजन), `severe_headache` (తలనొప్పి ఎక్కువ, तेज़ सिरदर्द), `blurred_vision` (కళ్ళు మసక, धुंधला दिखना), `fits` (ఫిట్స్, మూర్ఛ, दौरे), `reduced_fetal_movement` (బిడ్డ కదలిక తక్కువ, బిడ్డ కదలడం లేదు, बच्चा कम हिल रहा).
- Next visit date (`dates.py`): "20th", "ఇరవై వ తేదీ", "ఇరవయ్యో తేదీ", "20వ తేదీ", "20 తారీఖు", "20 तारीख" → the next occurrence of that day of month, never a past date. "రేపు" / "कल" / "tomorrow" → +1 day. "వచ్చే వారం" / "अगले हफ्ते" / "next week" → +7 days. Always return an ISO date.
- Visit type: infer `anc` if pregnancy words are present, `newborn` if baby weight/feeding words, else `general`.

7.3 Intents (`intents.py`), checked before field extraction:
- `confirm_yes`: అవును, ఔను, అవ్, సరే, సరి, హా, హాఁ, हाँ, हां, हा, जी, ठीक है, yes, yeah, yep, correct, ok, okay.
- `confirm_no`: కాదు, వద్దు, తప్పు, नहीं, गलत, no, wrong.
- `correction`: a "no" word followed by a field, e.g. "కాదు, BP నూట నలభై" → update only BP.
- `ask_tomorrow`: రేపు ఎవరి ఇంటికి వెళ్లాలి, రేపు ఎవరు, कल किसके घर जाना है, tomorrow whose houses, who is due tomorrow.
- `ask_today`: ఈరోజు ఎవరు / आज किसके घर / who is due today.
- `new_person`: కొత్త పేరు, కొత్త వాళ్ళు, नया नाम, new name, new person, followed by a name and optional relation ("రమేష్ భార్య" = wife of Ramesh, "रमेश की पत्नी").
- `visit`: default when visit fields are found.
- `unclear`: nothing usable found.

7.4 Name matching (`names.py`):
- Transliterate Telugu/Devanagari to Latin (indic-transliteration), lowercase, then build a phonetic key (e.g. collapse aa→a, ee→i, oo→u, ksh/x→ks, w→v, th→t, dh→d, sh→s, double letters → single). Lakshmi, Laxmi and లక్ష్మి must give the same key.
- Score candidates with rapidfuzz on the phonetic key. One clear match (score high and well above the next) → use it. Two or more close matches → return them all; the app asks using the relation name: "రమేష్ భార్య లక్ష్మి ఆ?" (Ramesh's wife Lakshmi?). No match → issue `unknown_person`; the app asks "కొత్త వాళ్ళా?" (Someone new?).
- If the transcript contains a relation name ("రమేష్ భార్య"), use it to pick the right candidate.

7.5 Validation and issues: return issues such as `bp_out_of_range`, `bp_order`, `month_out_of_range`, `date_in_past`, `missing_name`, `ambiguous_person`, `unknown_person`, `no_fields`. Each issue names the one field to re-ask.

7.6 Tests: pytest with at least 50 cases in `tests/test_parser.py`, including the golden example in section 1, Telugu written in Telugu script, Telugu with English words in Telugu script, romanized Telugu, Hindi, English, mixed sentences, negation, every danger sign, every date form, out-of-range values, two Lakshmis, an unknown name, and garbage input. Run them after every parser change. They must all pass before you move on.

## 8. Risk rules (`risk.py`)

A visit is high risk if BP systolic ≥ 140 or diastolic ≥ 90, or any danger sign is present. Store the reasons. A high-risk visit marks the beneficiary high risk. These thresholds are for the prototype; add a code comment and a README note that they must be reviewed against MoHFW guidance by a clinician before any real use. The app never diagnoses or suggests medicines. It only records and flags.

## 9. The voice flow (frontend state machine)

States: `idle → listening → processing → confirming → awaiting_answer → saved`, plus `asking_field`, `choosing_person`, `retry`, `error`. Keep it in one hook/module with clear transitions; log transitions in dev mode.

1. `idle`: Today screen. Big round mic button (at least 88 px; since the 27 Nov redesign a breathing orb, see section 18), in the bottom third, labelled "పట్టుకుని మాట్లాడండి" (hold and speak).
2. `listening`: while the button is held. Show a live level meter (Web Audio RMS) and the interim transcript. Label "వింటున్నాను" (listening). Release to stop. Chrome on Android may end recognition early during a long hold; if it ends while the button is still held, restart it and append the text.
3. `processing`: send the transcript to `POST /api/parse`.
4. `confirming`: show a confirm card, one row per field with an icon (person, pregnancy month, BP, tablets, danger signs, next date). Speak the read-back from the server, e.g. "లక్ష్మి, ఎనిమిది నెలలు, BP 130/90, ఐరన్ మాత్రలు ఇచ్చారు, తదుపరి చెకప్ నవంబర్ 20. సరేనా?" Keep every spoken reply under 10 seconds. Show two big buttons too: "✔ అవును" and "🎤 సరిచేయండి" (correct).
5. `awaiting_answer`: the mic listens for yes/no/correction. Yes → save (`POST /api/visits`), say "సేవ్ అయింది" (saved), show a tick (ink, not green, in the monochrome redesign), return to Today. No + field → correct only that field and read back only that field: "BP 140/90. సరేనా?". Just "no" → ask "ఏది తప్పు?" (What is wrong?). Tapping a row on the card lets her re-speak that one field.
6. High risk: if the result is high risk, the card turns red and the app says "ఇది హై రిస్క్. ఈరోజే ANM కి చెప్పండి" (This is high risk. Tell the ANM today). The beneficiary moves to the top of Today in red and appears on the ANM dashboard high-risk list.
7. Ask: "రేపు ఎవరి ఇంటికి వెళ్లాలి?" → spoken list of tomorrow's due visits, high-risk first, shown as cards. Answers come only from the database. If nothing is due, say so.
8. New person: "కొత్త పేరు, సుజాత, రాజు భార్య" → read back "సుజాత, రాజు భార్య. సరేనా?" → yes → create beneficiary.

All UI and spoken strings come from `i18n/<code>.json`. Read-back sentences are built on the server by `readback.py` from `app/templates/readback/<code>.json`, so the wording is consistent and testable.

## 10. When things go wrong (judges score this heavily, so make every case visible and demoable)

- Silence or empty transcript → "ఏమీ వినపడలేదు, మళ్ళీ చెప్పండి" (I didn't hear anything, please say it again).
- Noise: if the level meter shows a high noise floor and the transcript is short or unclear → "సరిగ్గా వినపడలేదు, మళ్ళీ చెప్పండి" (I couldn't hear clearly, please say it again). Save nothing.
- No usable fields (`no_fields`) twice in a row → suggest switching to her second language for the next try, with a one-tap switch. In keyed mode, re-run STT on the same audio with her second language before asking.
- One field invalid or missing → ask for that field only, e.g. "BP మళ్ళీ చెప్పండి" (Say the BP again); keep the other fields.
- Ambiguous person → "రమేష్ భార్య లక్ష్మి ఆ?" with yes/no, plus the candidates as tap cards showing relation and village.
- Unknown person → "కొత్త వాళ్ళా?" (Someone new?) → yes creates the beneficiary after a read-back.
- Unclear answer to "సరేనా?" → repeat the read-back once; then leave the card as "not confirmed" (amber) on Today. Never save on a guess.
- Network or API failure → keep the transcript locally (IndexedDB if time allows, else memory), show "waiting" on the card, retry when back.
- Keyed provider fails or key missing → fall back to browser voice / built-in parser and show it in the status chip. Never crash.
- No TTS voice for the language → show the read-back text large and play a short tone.

## 11. Screens

ASHA app (mobile-first, large touch targets ≥ 48 px, high contrast, icons + colour carry meaning, text secondary):
1. Onboarding (first run only, skippable to the seeded profile): language tiles written in their own scripts (తెలుగు, हिंदी, English; others "coming soon"), choose up to 3 in order; name; village. Then one practice run with a sample sentence.
2. Today: due list (high risk red on top, overdue amber, unconfirmed cards amber), mic button, status chip, "Try a sample" panel.
3. Confirm card overlay (section 9).
4. Person: timeline of visits, next due, risk reasons.
5. Ask: chat-style list of questions and spoken answers.
6. (Added 27 Nov per chat) People (`/app/people`): everyone she looks after, search in either script, filters (all, high risk, pregnant, mothers, children), grouped by village. Phone navigation is a bottom tab bar: Today · Ask · (orb, raised) · People · Me (profile sheet). From 1024 px the header carries the links.

ANM dashboard `/anm` (desktop and tablet):
1. Visits table: date, beneficiary, village, type, BP, month, medicines, danger signs, next date, high risk, confirmed. Filters for high risk and date range.
2. High-risk list at the top with reasons.
3. Register page per beneficiary: a clean printable register-style page (print CSS), clearly marked "Sample data — prototype, not an official form".
4. CSV export button (`GET /api/anm/export.csv`).
5. (Added 27 Nov per chat, redesign) Overview with counts, a 14-day visits chart (high-risk share in red) and risk reasons; a due board (overdue / today / tomorrow); search, sort and date presets on the visits table; a quick-look drawer per person; villages and ASHAs tables.

Use fonts that render every supported script well, bundled via @fontsource (no external font requests). (Changed 27 Nov, redesign) Anek Telugu/Devanagari/Tamil/Kannada/Malayalam, Geist for Latin UI, Instrument Serif for display.

## 12. API (FastAPI, all JSON under `/api`)

- `GET /api/health` → `{status, providers: {stt, tts, extractor}, keys: {sarvam: bool, llm: bool}}`
- `GET /api/profile`, `PUT /api/profile`
- (Added 28 Nov per chat) Person rows and parse candidates carry `name_display` / `relation_display` in the requested language (`?lang=` on GET lists; the parse request's `language`).
- `GET /api/beneficiaries` (each row also carries `last_visit`, `pregnancy_month`, `next_due`, `next_due_kind` for the People list), `POST /api/beneficiaries`, `GET /api/beneficiaries/{id}` (with visits and due items)
- `GET /api/today?date=YYYY-MM-DD` and `GET /api/due?date=` → due list, high risk first
- `POST /api/parse` `{transcript, language, languages, context?}` → intent, candidates, fields (value/source_text/confidence), issues, readback text
- `POST /api/visits` (confirmed visit) → saves, applies risk, creates due item from next date
- `PATCH /api/visits/{id}` (correction) → writes `correction_log`
- `POST /api/ask` `{transcript, language}` → `{answer_text, items}`
  (Added 12–13 Dec per chat) With a key, any question that is not a fixed case (plain today/tomorrow list, advice refusal, incentive, ANM reply) goes to the LLM: it writes a search (`providers/ask_plan.py`), our code selects exactly who matches (`app/ask_select.py`), the LLM only phrases that list; code checks every name is said and that a "not in the register" name is words she said. Rules answer only without a key or when the LLM fails. Decided 13 Dec: no new no-key Ask rules.
- `POST /api/stt` (multipart audio + language) → transcript, or HTTP 503 `{error: "key_not_set"}`
- `POST /api/tts` `{text, language}` → audio, or HTTP 503 `{error: "key_not_set"}`
- `GET /api/anm/visits`, `GET /api/anm/high-risk`, `GET /api/anm/export.csv`
- (Added 27 Nov per chat) `GET /api/anm/summary` → `{date, totals, per_day (14 days: visits, high_risk), risk_reasons, due {overdue, today, tomorrow}, villages, ashas}` for the dashboard overview.
- (Added 12 Dec per chat; changed 12 Dec evening) `POST /api/pair` → `{code (one-time token), url (/app/join/<token>), qr_svg, expires_in}`; `GET /api/pair/{code}/status` → `{valid}`; `POST /api/pair/{code}/join` joins that sandbox once (410 when used/expired); `POST /api/pair/leave` goes back to the previous copy; `GET /api/pair/{code}` only redirects to the join page (DEMO_SANDBOX only). Bad field types on visits/parse context → 422 `bad_type`.
- (Added 12 Dec per chat) `/api/parse` intents also include `ask_other` (a question said into the main orb; the app sends it to `/api/ask`) and `help` (prompt = one-line help). A name with no fields returns issue `no_fields` on field `visit` and a "what did you check?" prompt, never an empty card. `context.candidates` + "no" returns the remaining namesakes; an ordinal ("the second one") picks one. The off-script set (`backend/tests/offscript/`) must stay at zero wrong results.
- (Added 12 Dec per chat) Referral loop: `GET /api/anm/referrals`, `PATCH /api/anm/referrals/{id}` `{outcome, note}` (outcome one of `will_visit`, `come_to_phc`, `seen_at_phc`, `follow_up_done`), `POST /api/referrals/{id}/heard`; `/api/today` adds `replies`; table `referral` (section 6). The ANM picks a fixed outcome; the app never advises.
- (Added 12 Dec per chat, S5) Due houses move, never close by tap: `PATCH /api/due/{id}` `{not_home | due_date}` from the card ("Not today"), `POST /api/due/person/{id}` by voice; parse intent `not_home` ("Lakshmi not at home [, come on the 25th]" → her earliest open due visit moves to that day, else tomorrow; namesakes or an unsure name are asked again). `/api/today` visited rows that are not confirmed carry `readback`; `PATCH /api/visits/{id}` `{confirmed: true}` confirms them later.
- `POST /api/demo/reset` → wipe and reseed (button in the ANM dashboard footer); refused with 403 `demo_off` when no demo mode is on (`DEMO_ROLLING`, `DEMO_DAILY_RESET` and `DEMO_SANDBOX` all off, i.e. a real register; added 12 Dec, review pass). `POST /api/visits` accepts an optional `client_id` made on the phone; a resend with the same id returns the first save (`duplicate: true`).
- (Added 27 Nov per chat, Round 1 promises) `GET /api/incentive?month=YYYY-MM` (+ `/api/incentive/export.csv`) → her monthly claim from confirmed visits, sample rates in `app/templates/incentive.json`; asked by voice (intent `ask_incentive`). `POST /api/visits` also returns `registers_updated` and `learned`; it accepts `heard_name`. `GET /api/dictionary` → names she taught the app.
- (Added 27 Nov) `GET /api/human/challenge`, `POST /api/human/verify {payload}` (sets the `bol_human` cookie), `GET /api/human/status` → `{required, verified}`. Every non-GET `/api/*` except `/api/human/*` returns 403 (changed 28 Nov per chat: the landing demo endpoint `/api/demo/parse` was removed) `{error: "human_check_required"}` without the cookie (unless `HUMAN_CHECK=off`). `GET /api/health` also reports `human_check`.

## 13. Seed data (fake only, never real people)

Seed on first start (and on reset) with dates RELATIVE to the current date, so the demo always has items due today and tomorrow:
- One ASHA profile (languages: Telugu, Hindi, English), village near Anantapur, PHC name.
- 10 beneficiaries, including TWO named Lakshmi with different husbands (Ramesh and Suresh) for the disambiguation demo, one already high risk, a mix of pregnant women at different months, one new mother, one child.
- About 20 past visits and due items so that 3–4 are due today, 3–4 tomorrow, and one is overdue.
Mark the dataset as sample data in the UI footer.

## 14. Privacy and safety notes (README + code comments)

- Prototype uses fake data only.
- Browser speech recognition may send audio to the browser vendor's servers; production would use India-hosted speech providers. Say this in the README.
- No location tracking, no analytics, no health data in notifications or logs.

## 15. README.md (keep it updated as you go)

Must include: one-paragraph pitch; quick start (`git clone …`, `docker compose up --build`, open http://localhost:8000, works with no keys); which browser to use (Chrome or Edge for voice; samples work everywhere); how to try it in 2 minutes (exact sample sentences to say); optional keys and what they improve; architecture diagram in text; folder guide; how to run tests; testing on a phone (microphone needs HTTPS outside localhost: use the live link or a tunnel such as cloudflared); known limitations; privacy notes; team; note that the code was written during the hackathon with AI-assisted coding and Wispr Flow dictation.

## 16. How to work

- Start each session by reading PROGRESS.md. End each session by updating it: what is done, what is next, known bugs, decisions made.
- Work milestone by milestone (section 17). Use plan mode for anything non-trivial and show me the plan before big changes.
- Small, frequent commits with clear messages. Never commit `.env`, databases, or `node_modules`.
- Prefer simple, readable code with short comments over clever code. Keep files under about 300 lines; split when they grow.
- After each milestone: run the tests, run `docker compose up --build` from scratch, check `/api/health`, and click through the flow. Tell me exactly what you verified and what you could not verify (for example, a real microphone).
- Do not add features outside this spec without asking. If something takes far longer than expected, stop and tell me with options.
- If a library or API behaves differently from what this file says, check its docs, choose the simplest working option, and record the decision in PROGRESS.md.

## 17. Milestones and definition of done

- M0 Skeleton: repo layout, FastAPI + SQLite + seed, Vite React app served by FastAPI, Dockerfile, docker-compose.yml, .env.example, `/api/health`, header status chip. Done when a fresh clone starts with one command and shows the Today screen with seeded data and no keys.
- M1 Parser: section 7 complete with 50+ passing tests and `/api/parse`.
- M2 Voice loop: hold-to-talk with browser speech, samples panel, confirm card, read-back with browser TTS, yes saves, Today updates.
- M3 Corrections and errors: single-field correction, field re-ask, ambiguous and unknown person, every case in section 10.
- M4 Ask, risk and ANM: tomorrow/today questions, risk flags end to end, ANM dashboard with table, high-risk list, print page, CSV, demo reset.
- M5 Keyed providers: Sarvam STT/TTS and LLM extractor behind the same interfaces, with automatic fallback. Verify against current docs.
- M6 Polish and ship: i18n complete for te/hi/en, onboarding, offline retry if time allows, accessibility pass, README, live deployment, final fresh-clone test.

Final acceptance test (must pass on a fresh clone with no keys, in Chrome):
1. Today shows seeded due visits with high risk on top.
2. Tapping the golden Telugu sample gives Lakshmi + choice between the two Lakshmis, month 8, BP 130/90, IFA given, next date = next 20th, and a spoken or displayed Telugu read-back.
3. Saying or tapping yes saves it; the person timeline shows it.
4. "కాదు, BP నూట నలభై" changes only BP to 140/90; the visit is high risk (red) and visible on `/anm`. (Decided 27 Nov: the rule stays systolic ≥ 140 OR diastolic ≥ 90, so the golden 130/90 is already red before the correction.)
5. A garbled sample gets the "please say it again" message and saves nothing.
6. "రేపు ఎవరి ఇంటికి వెళ్లాలి?" lists tomorrow's visits, high risk first.
7. The same visit in Hindi works.
8. `/anm` shows the visit, the print page renders, and CSV downloads.

## 18. Redesign (added 27 Nov per chat): premium, minimal, monochrome

- Palette: pure monochrome (ink on paper, hairline rules, light + dark following the system). Red only for high risk, amber only for waiting / not confirmed. Tokens live in `frontend/src/index.css` (`@theme inline`); never hard-code Tailwind palette colours (slate, teal…).
- Landing page at `/` (English): hero with a live demo loop, how it works, ANM, languages, error cases, privacy. Its two buttons open the human check, then morph into `/app` or `/anm`.
  (Added 28 Nov per chat) Also: the problem with linked sources only (no invented figures), who it is for, why voice comes first, every hard case in one line, what it runs on and what happens if a service gets costly or stops, pilot targets (labelled as goals) and the main risk, "Try it in 30 seconds", demo video and deck links (`components/landing/links.ts`), Open Graph tags. Sections below the fold use `.cv-auto`; decoration waits for `useAfterLoad()`.
- Human check: self-hosted ALTCHA (invisible widget + our own orb UI), HttpOnly browser-session cookie (no Max-Age, so each new browser session sees the check once; signed for at most 12 h; changed 28 Nov per chat), replay-protected. No keys, no third party.
- Breathing orb (`components/motion/Orb.tsx`) for every listening/speaking moment: rest = slow breathe, listening = halo follows the mic level, thinking = sheen, speaking = ripples, saved = tick. Only transform/opacity animate (low-cost Android).
- Morphs: cube-motion `Rise`/`Morph`/`Reveal`, and View Transitions for route changes (`lib/navigate.ts`, `lib/MorphLink.tsx`). Respect `prefers-reduced-motion`.
- Illustrations: Hairline figures, lazy-loaded (`components/illustrations/Figure.tsx`), on the landing page and the ANM dashboard.
- e2e scripts pass the human check like a person (`e2e/human.py`); run them with `uv run --with playwright --with altcha`.

