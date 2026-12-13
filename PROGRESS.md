# PROGRESS

Deadline: Mon 30 Nov 2026, 23:59 IST.

## Milestones

| M | Scope | Est. h | Status |
|---|---|---|---|
| M0 | Skeleton, seed, Today screen, status chip, Docker, repo | 3 | **Done** (27 Nov) |
| M1 | Parser + `/api/parse` + readback + risk, 50+ tests | 7 | **Done** (27 Nov) |
| M2 | Voice loop: hold-to-talk, samples, confirm card, TTS, save | 6 | **Done** (27 Nov) |
| M3 | Corrections and every section 10 error case | 5 | **Done** (27 Nov) |
| M4 | Ask, risk end to end, ANM dashboard, print, CSV, reset | 5 | **Done** (27 Nov) |
| M5 | Sarvam STT/TTS + LLM extractor with fallback | 4 | **Done** (27 Nov) |
| M6 | i18n, onboarding, a11y, README, live deploy, fresh-clone test | 6 | **Done except live deploy** (27 Nov) |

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

## Done (M2, 27 Nov 2026): voice loop

- Backend:
  - `POST /api/visits` re-validates every field and recomputes risk on the server; the client draft is never trusted. It marks the person high risk, closes today's due items and creates the next one from the spoken date (`source=spoken`). Unconfirmed visits are saved with `confirmed=false` and leave the due item open.
  - `GET /api/beneficiaries`, `GET /api/beneficiaries/{id}` (visits + open due items).
  - `/api/today` also returns `visited` (today's visits; high risk and unconfirmed first).
- Frontend `src/voice/`:
  - `useRecognizer`: hold-to-talk. If Chrome ends recognition while the button is still held, it restarts and appends. `once()` takes a short hands-free answer.
  - `useLevelMeter`: Web Audio RMS meter plus peak/floor stats for silence vs noise.
  - `useSpeak`: speechSynthesis with a matching voice; with no voice, a tone plays and the text shows large.
  - `flowState.ts` + `useVoiceFlow.ts`: the state machine. All transitions go through `go()` and are logged in dev.
- Screens:
  - Today: due list, red/amber cards for visits saved today, samples panel (8 samples), "Type instead".
  - Confirm card overlay: rows with icons and the exact words heard. Red with the risk sentence when high risk. Always-visible footer with ✔ అవును and 🎤 సరిచేయండి (hold or tap to speak).
  - Namesake chooser: tap cards, or yes/no to "రమేష్ భార్య లక్ష్మి ఆ?".
  - Person page: timeline, next due, risk reasons. Due and visited cards link to it.
- Already working ahead of M3:
  - spoken or typed single-field corrections; tap a row to re-say that field
  - re-ask for invalid fields (BP order/range, month, date)
  - "ఏది తప్పు?" after a bare no
  - unclear answer twice → saved as not confirmed (amber)
  - empty vs noisy messages; no_fields twice → one-tap switch to her second language
  - "Voice needs Chrome or Edge" banner
- `e2e/flow.py`: Playwright + installed Chrome. Covers golden sample → choose Lakshmi → Yes → red card on Today → timeline; garbled ×2 → retry and language hint; Hindi sample; typed correction "no, BP 150 over 100" → only BP changes, card turns red. No page errors.

## Done (M3, 27 Nov 2026): people and error cases

- Backend:
  - `POST /api/beneficiaries`: creates a person from what was said. Latin name and phonetic key are derived, village defaults to the ASHA's, category is `pregnant` only if a month was said (else `other`), relation optional (`""` until said).
  - `PATCH /api/visits/{id}`: changes only the fields sent, re-validates, recomputes risk, writes one `correction_log` row per changed field (no row if the value is the same). `confirmed: true` on an unconfirmed visit closes due items and books the next date. Due logic shared with POST (`_update_due`, `_mark_person`).
  - Parser:
    - `context.expect="person"` resolves a bare name answer (intent `person`), keeping all other card fields.
    - `context.expect="new_person"` edits a new person's name and/or relation ("రాజు భార్య" keeps the name, adds the relation).
    - Unknown names carry a relation if one was spoken.
    - New `person_readback` field ("సుజాత, రాజు భార్య. సరేనా?").
    - Hesitation words (ఏం, హలో, अरे, um, hello, …) are never taken as names.
  - Templates: `reask.person` and `person_added` in all six languages.
- Frontend:
  - `voice/personSteps.ts`, with `choosing_person` sub-steps (`personStep`):
    - `pick`: namesakes.
    - `is_new`: "సుజాత కొత్త వాళ్ళా?", plus a "✖ కాదు, వేరే పేరు" button.
    - `confirm_new`: new-person read-back → yes creates her → the visit card continues.
  - Missing name → `asking_field` with `expect='person'`; only the name is asked again. Tapping the name row re-asks the name.
  - "కొత్త పేరు, …" on its own adds a person (standalone, no visit).
  - Offline: `voice/pending.ts` (localStorage queue) and `voice/useRetryPending.ts` (on `online` + every 15 s).
    - A parse that fails on the network becomes an amber "waiting" card. It reopens by itself once `/api/health` answers and the flow is idle.
    - A confirmed visit that fails to save is kept and sent silently later. If the server then refuses it (422), it goes back to "to understand".
  - `useFetch` keeps the last good data on error, so going offline does not blank Today.
  - New sample "New name → add her by voice" (9 samples now; spec says 6–8, one over to make the unknown-person case demoable).
- Tests: **219 pytest passing** (+10 parser person tests, +8 API tests in `tests/test_people.py`).
- `e2e/m3.py` (Playwright, installed Chrome) passed against a fresh `docker compose up --build`:
  - unknown → yes → add relation → yes → visit → saved
  - unknown → "no, another name" → known name
  - missing name → name only
  - standalone new person
  - offline parse → waiting card → auto-reopen
  - offline save → sent on reconnect
  - no page errors
  - `e2e/flow.py` still passes.

## Section 10 status

| Case | Status |
|---|---|
| Silence / empty | done (M2) |
| Noise | done (M2), level-meter thresholds untested on a real phone |
| no_fields twice → second language | done (M2); keyed STT re-run is M5 |
| One field invalid/missing → ask only that field | done (M2); name added in M3 |
| Ambiguous person | done (M2) |
| Unknown person → "కొత్త వాళ్ళా?" → create | done (M3) |
| Unclear answer to "సరేనా?" → repeat once → amber "not confirmed" | done (M2) |
| Network failure → keep, show waiting, retry | done (M3), localStorage |
| Keyed provider fails → fallback | M5 |
| No TTS voice → large text + tone | done (M2) |

## Done (M4, 27 Nov 2026): questions, risk end to end, ANM dashboard

- Backend:
  - `POST /api/ask` (`app/ask.py` + `routes/ask.py`). The answer comes only from the due list.
    - today = everything open up to today (incl. overdue); tomorrow = items due exactly tomorrow
    - high risk first, at most 5 names spoken, then "ఇంకా N మంది"
    - namesakes get their relation ("లక్ష్మి (సురేష్ భార్య)")
    - templates under `ask` in all six read-back files; anything else → a "how to ask" hint
  - `routes/anm.py`:
    - `GET /api/anm/visits?high_risk=&from=&to=`
    - `GET /api/anm/high-risk`: reasons, last visit + BP, next due, most recently flagged first
    - `GET /api/anm/export.csv`: same filters, UTF-8 BOM for Excel, formula-injection safe, no transcripts
    - `POST /api/demo/reset`
  - A confirmed visit with a spoken next date now also closes earlier open due items. She was just seen, so a seeded visit tomorrow is stale.
- Frontend:
  - Today:
    - "❓ రేపు ఎవరి ఇంటికి వెళ్లాలి?" quick button; spoken questions go through the same flow
    - answer panel with the due cards (`AskAnswer`)
    - link to the Ask screen
  - `/ask`: chat-style history (sessionStorage), quick questions, spoken answers, type instead.
  - `/anm` (English, desktop/tablet):
    - high-risk list on top; visits table (red high risk, amber unconfirmed); counts
    - filters: high risk only, from/to; CSV link uses the same filters
    - refreshes on tab focus; footer "Reset demo data" with a confirm step
  - `/anm/register/:id`: A4-landscape printable register page, "Sample data — prototype, not an official form", ANM sign column, print button hidden in print.
- Tests: **236 pytest passing** (+15 in `tests/test_ask_anm.py`, +2 due-item tests).
- `e2e/m4.py` passed against a fresh `docker compose up --build` (acceptance tests 4, 6 and 8):
  - ask tomorrow/today, Ask page
  - golden → Ramesh's Lakshmi → "కాదు, BP నూట నలభై" → 140/90 red → yes → on top of `/anm` high-risk list and table
  - filters, CSV download, register page + PDF in print media, demo reset
  - `flow.py` and `m3.py` still pass; no page errors in any.

## Done (M5, 27 Nov 2026): Sarvam providers with fallback

- I read the docs first (docs.sarvam.ai: STT transcribe, TTS convert, chat completions) and checked the installed `sarvamai` 0.1.49 SDK signatures. Live-tested with the real key.
- Backend `app/providers/`:
  - `sarvam.py`: shared client, `KeyNotSet` / `ProviderError`, no retries, short timeouts.
  - `stt.py`: Saaras v4, `mode=codemix`, her language as BCP-47.
  - `tts.py`: Bulbul v3, speaker `priya`, MP3, 128-entry cache.
  - `llm.py`: strict `json_schema`, every field with `source_text`.
  - `extractor.py`: the VisitExtractor; `/api/parse` uses it.
- `parser/llm_merge.py`:
  - the rules win wherever they found a field; the LLM fills only the gaps
  - an LLM value is kept only if its `source_text` occurs in the transcript; then the same validation, DB name matching, risk and read-back
  - an LLM date is re-derived by `find_date` from its own words when possible
- Routes: `POST /api/stt` (multipart) and `POST /api/tts` (MP3).
  - 503 `{error: "key_not_set"}` without a key; 502 `{error: "provider_failed"}` when Sarvam fails.
  - `Cache-Control: no-store`.
- Failures are logged by exception type only, never content.
- `/api/health` now reports `sarvam` / `llm` when the key is set (`IMPLEMENTED` flipped).
- Frontend:
  - `voice/providers.ts`: cached health plus a runtime fallback store. The status chip shows e.g. `Voice: browser (Sarvam failed) · Parser: built-in (LLM failed)` in amber.
  - `voice/useRecorder.ts` (MediaRecorder, WebM/Opus).
  - `voice/useCapture.ts`:
    - the browser recognizer for live text, plus the recording for Sarvam during a hold or tap
    - Sarvam's transcript wins; the recording runs until release even if the browser recognizer stops early
    - `stt_provider` is saved on the visit
  - `useSpeak`: Bulbul audio first, then browser speechSynthesis, then large text + tone.
  - Keyed no_fields ×2: the same audio is re-sent to Sarvam in her second language before suggesting the switch.
  - With a key, voice works without browser speech recognition (e.g. Firefox).
- Tests: **258 pytest passing**.
  - `tests/test_providers.py`, with Sarvam mocked. It uses real LLM outputs, incl. its mistakes: an invented relation, "बाय" rewritten as "by", and a wrong date.
  - Covers grounding, rules-first merge, date re-derivation, validation, fallback, answers staying on rules, the HTTP 503/502/200 paths, the TTS cache, the MIME fix and health.
- e2e `e2e/m5.py`:
  - `keyed` (real key; Chrome's fake mic plays the Telugu golden sentence spoken by Bulbul): hold-to-talk → Sarvam STT → LLM → namesake choice → Bulbul read-back → save.
  - `badkey` (`SARVAM_API_KEY=invalid`): every Sarvam call fails, the visit is still understood, read back and saved, and the chip shows both fallbacks.
  - Fresh Docker build checked three ways:
    - keyed: m5 keyed ×2, m4 ×3
    - no key forced: flow.py, `/api/stt` → 503
    - flow, m3 and m4 also pass on a no-key local server
- Measured live (27 Nov):
  - STT: ~2–6 s
  - TTS: ~2 s (cached repeats instant)
  - LLM (`sarvam-105b-conversations`): ~0.8–1.1 s

## Done (M6, 27 Nov 2026): languages, onboarding, accessibility, acceptance

- **UI in six languages:** `frontend/src/i18n/{te,ta,kn,ml,hi,en}.json`, all with the same keys (checked by script).
  - Medicine and danger-sign words match the server read-back templates.
  - Names show in her script when stored in it, otherwise in Latin (`nameIn`), so a Tamil ASHA never sees Telugu script. Relation names likewise.
  - Typed text in another of her scripts (e.g. Devanagari) runs that visit in that language (`scriptLang`).
- **Onboarding** (`/welcome`, first run per browser, `localStorage['bol-register.onboarded']`):
  - pick up to 3 languages in order (tiles in their own scripts; the screen switches to the first pick)
  - name and village, saved with `PUT /api/profile`
  - practice run with her language's golden sentence (`/?practice=1`)
  - "Skip — use the sample ASHA"
  - `PUT /api/profile` now validates languages: supported codes, distinct, 1–3.
- **Accessibility:** axe-core 4.14 WCAG 2 A/AA scan is clean on all 8 screens:
  - onboarding ×2, confirm card, Today, Ask, Person, ANM, register page
  - only colour-contrast failures were found and fixed (slate-400/500 → slate-600, status chip on teal-900)
  - the mic already works with Space/Enter, held and released
- **Bug fixed:** tapping ✔ during the read-back (normal on a phone) could leave the card stuck open. The read-back's pending continuation moved "saved" back to "awaiting_answer". Confirm, retry and submit now bump `run` like every other action.
- **Split:** `voice/micControls.ts` (press / release / tap / correct-listen) out of `useVoiceFlow.ts` (now ~305 lines).
- **Debug aid:** `localStorage['bol-register.debug'] = '1'` turns on the flow-transition log in a production build (browser console only).
- **Tests:**
  - **259 pytest passing**
  - e2e: `m6.py` (onboarding, Tamil UI, axe scan) and `acceptance.py` (the 8 final acceptance steps)
  - existing scripts skip onboarding via an init script
- **Final acceptance test, fresh clone, no keys:** `git clone` into an empty folder (no `.env`), `docker compose build --no-cache && up` (88 s). `e2e/acceptance.py`: **8/8 PASS**, no page errors, `/api/tts` → 503 `key_not_set`.
- README: status, onboarding, architecture, folder guide, the acceptance command, limitations.

## Done (27 Nov 2026): Postgres option and deploy setup

- **Optional Postgres:** `DATABASE_URL` (psycopg 3, `psycopg[binary]==3.3.9`). SQLite stays the default for Docker and local runs.
  - `postgres://` and `postgresql://` are rewritten to `postgresql+psycopg://`; the engine uses `pool_pre_ping`.
  - `/api/health` reports `"database": "sqlite" | "postgresql"`.
  - The forward-only column migration now uses the SQLAlchemy inspector (was SQLite `PRAGMA`).
  - Demo reset on Postgres uses `TRUNCATE … RESTART IDENTITY CASCADE`, so IDs start at 1 like on SQLite (the e2e and `/person/1` links rely on that).
  - Tests: `TEST_DATABASE_URL=… pytest` runs the API tests on Postgres. **261 passing on both SQLite and Postgres 17.** `acceptance.py` (8/8), `m3.py` and `m4.py` also pass against a Postgres-backed server.
- **Container:** `backend/entrypoint.sh` makes the SQLite folder writable on root-owned hosted volumes, then drops to the non-root `app` user (`setpriv`). The image listens on `$PORT` (default 8000).
  - Tested: a root-owned volume (DB created as uid 1000), `PORT=10000`, compose healthy, acceptance 8/8.
- **Deploy config:** `fly.toml` (Singapore, 1 GB volume, one Machine, `/api/health` check, auto stop/start) and `render.yaml` (alternative), plus `DEPLOY.md` with step-by-step instructions.
- **Live (27 Nov): https://bol-register.fly.dev**
  - Fly.io `sin`, one Machine, 1 GB volume `bol_data` with SQLite, no Sarvam key (judges' default mode).
  - Built with `fly deploy --ha=false --remote-only`. The remote build first hung because the flyctl agent was down; a local-build push then timed out on this connection. Both are noted in DEPLOY.md.
  - Verified live: health check passing, HTTP→HTTPS redirect, `/` and `/anm` 200, `e2e/acceptance.py` **8/8 PASS** in Chrome against the live URL.
  - The data survived a machine restart (23 visits before and after). The demo was then reset to the fresh seed.

## Done (27 Nov 2026): premium monochrome redesign, landing page, human check

- **Design system** (`frontend/src/index.css`): pure monochrome tokens (paper, surface, ink, mute, hairline lines) in light and dark (follows the system), print always light.
  - Red is used only for high risk and amber only for waiting / not confirmed. No Tailwind palette colours remain in the code.
  - Fonts: Instrument Serif (display), Geist (Latin UI, tabular numbers), and Anek Telugu/Devanagari/Tamil/Kannada/Malayalam. Noto was removed. A phone downloads only the scripts on screen (`unicode-range`).
  - Line icons replace the emoji in the UI. The i18n strings keep their emoji; `plain()` strips them for display.
- **Breathing orb** (`components/motion/Orb.tsx`): CSS only, animating transform/opacity.
  - States: rest, listening (halo follows the mic level), thinking, speaking (needs the new `speaking` flag from `useSpeak`), saved, error, plus a risk tone.
  - Used for the mic dock and desktop panel, the confirm sheet header, Ask answers, the human check, onboarding and the landing page.
- **Motion:** cube-motion `Rise` (sheets, lists, steps), `Morph` via `MorphText` (mic label, correct button, landing language word, hero card values), and `Reveal` (landing sections). View Transitions run through `lib/navigate.ts` + `lib/MorphLink.tsx`: the landing orb morphs into the app orb, and a card's name into the Person title. All respect reduced motion.
- **Routes:** landing `/` (lazy chunk), ASHA app `/app/*`, ANM `/anm/*`, with redirects from the old paths.
- **Human check:** self-hosted ALTCHA (`backend/app/human.py`, `routes/human.py`; widget 3.7.0 invisible + own UI in `components/HumanCheck.tsx`).
  - PoW v2 PBKDF2/SHA-256, cost 5000, 10-minute challenges, a replay guard, and a 7-day HttpOnly signed cookie (`Secure` behind HTTPS).
  - Middleware: every non-GET `/api/*` except `/api/human/*` → 403 `human_check_required` without the cookie. The client treats that like offline (the visit is kept as waiting) and sends her through the check.
  - `HUMAN_CHECK=off` disables it. The secret comes from `HUMAN_CHECK_SECRET`, else a file beside the SQLite DB.
- **Screens:**
  - Today has a mobile dock (samples · orb · questions), a counts row, sections (needs attention / due today / visited), a samples bottom sheet, and two columns on desktop with an orb panel.
  - The confirm card is a bottom sheet with the orb speaking the read-back.
  - Person has a hairline timeline. Ask is chat bubbles with orb answers. Onboarding has step dots and ink tiles. The print page is refined.
- **ANM dashboard:** desktop sidebar or phone top bar; overview with PHC name, stat tiles and a Hairline `Hub` illustration; high-risk cards; a table with a red/amber row edge (cards below 768 px); filter pills; empty state with the `Basket` figure.
- **Landing page:** hero demo loop (the orb listens → the Telugu words write in → the ghost register card fills → read-back → "అవును" → saved), a facts strip, how it works (Hairline figures), the ANM section, six language tiles, error cases with orb states, privacy (`Padlock`), closing call to action, footer.
- **Accessibility:** a sheet makes the page behind it `inert`. axe WCAG 2 A/AA is clean on 10 screens (landing, check, onboarding ×2, confirm, Today, Ask, Person, ANM, register).
- **Tests:**
  - **273 pytest passing** (+12 in `tests/test_human.py`). Other API tests run with `HUMAN_CHECK=off`.
  - e2e: every script passes the check like a person (`e2e/human.py`). API writes from scripts use `api_write()`, which solves the puzzle in Python, so the scripts run with `uv run --with playwright --with altcha`.
  - On a local no-key server with the check on: `acceptance.py` 8/8, `flow.py`, `m3.py`, `m4.py`, `m6.py` all pass with no page errors.
  - Firefox (no speech, no View Transitions) and Chrome with reduced motion: full sample → save → timeline flow works.
- **Live (27 Nov):** deployed to https://bol-register.fly.dev; `/api/health` shows `human_check: true`, writes without the cookie get 403. `e2e/acceptance.py` passed **8/8** against the live URL; the demo was then reset to the fresh seed (20 visits).
- **Bundle:** the app's first load is ~121 KB gzipped JS + 24 KB CSS. Landing (7 KB), ANM (4 KB), ALTCHA (37 KB) and Hairline (49 KB) are lazy chunks.

## UI/UX overhaul (started 27 Nov 2026, per chat)

Seven phases, with a pause for review after each: 1 foundations · 2 landing · 3 voice-guided onboarding · 4 app shell + Today + People list · 5 voice moments (confirm sheet, listening, Ask, Person) · 6 ANM redesign (+ `GET /api/anm/summary`) · 7 ship. Decided in chat: full ANM redesign, voice-guided onboarding, a bottom tab bar with a new People list.

- **Phase 1 (done, 27 Nov):**
  - `components/ui/`: Button (+ `buttonClass` for links), Card, Chip, SectionTitle, Skeleton/SkeletonCards, EmptyState; Sheet moved here.
  - Type scale in `@theme` (`text-micro … text-hero`).
  - `.skeleton` pulse (opacity only).
  - `lib/Reveal.tsx`: cube-motion reveal made safe. Everything shows on print and at the bottom of the page, so a section can never stay blank; the landing page uses it.
  - `e2e/shots.py`: screenshots of every screen (390/1440 px, light/dark, read-only) for design review.
  - Acceptance 8/8 on a local server.

- **Phase 2, landing page (done, 27 Nov):**
  - Split into one file per section (`components/landing/*`).
  - Phone menu sheet. The sheet sits outside the blurred header: `backdrop-filter` makes the header the containing block for `position: fixed`.
  - Hero: a drawn phone (`PhoneFrame`) runs a faithful mini Today screen (`MiniApp`, the app's own i18n). The loop goes listen → think → confirm sheet with the real read-back → yes → red card on top. Each lap moves to the next language; six language pills pick one.
  - New sections:
    - "Try it in two minutes" (replaces the facts strip)
    - "The problem" (her day, no invented statistics)
    - How it works as a scroll story with a sticky phone (cropped phones on mobile)
    - "When it goes wrong": 7 interactive scenes with the app's real Telugu lines and English glosses
    - ANM dashboard miniature
    - language tiles that read the sample aloud (or say there is no voice)
  - Read-backs per language in `landing/demoScript.ts` were captured from `POST /api/parse`.
  - Checks:
    - axe clean on all 10 screens
    - acceptance 8/8
    - menu, tabs, language pick and reduced motion checked
    - no page errors
    - Landing chunk 15 KB gz

- **Phase 2b, landing rebuilt lighter (27 Nov, per chat: "too dense"):**
  - About a third of the text.
  - Sections: hero → a one-sentence problem that lights up word by word as you scroll → three stacking step cards → 7 failure-case cards (pinned and sliding sideways on desktop, swipe on phones) → ANM band with the dashboard tilting into place → language marquee + one listen card → 4 privacy cards → "Try it in two minutes" close.
  - The hero "Say it in ___" follows the phone's language.
  - Scroll motion uses CSS scroll timelines (`sd-word`, `sd-tilt`, `sd-grow`, `sd-grow-phone` in index.css), with static fallbacks.
  - It animates only transform or colour, never opacity, so text keeps AA contrast at every scroll position (axe found this).
  - Removed: TwoMinutes, HerDay, HowItWorks, Scenarios.
  - Checks: axe clean on 10 screens, acceptance 8/8, no page errors.

- **Theme (27 Nov, per chat):** light is the default, whatever the system setting. A moon/sun toggle sits in the landing, app and ANM footers. The choice is stored in `localStorage['bol-register.theme']`, applied before first paint by a tiny inline script in `index.html`, and dark tokens live under `:root[data-theme='dark']`. Print stays light.
- **Phase 3, voice-guided onboarding (done, 27 Nov):** `pages/Onboarding.tsx` is now a shell plus `components/onboarding/*`. The steps:
  - Welcome: "Namaste" morphs through six scripts; one line on what the app does.
  - Languages: tapping a tile says its name in that language.
  - Mic check (new): hold the orb and say anything. The live level and the words show, then "I heard you". Without speech support it explains the samples.
  - Name and village: type, or tap the small orb and say it.
  - Practice: say the sentence (her words go to Today as a spoken visit via sessionStorage) or use the sample.
  - The orb speaks every step's line in her language, with a replay button. Progress bar, back and skip on every step.
  - New `HoldOrb`: hold to talk, or a short tap listens 4.5 s; Space/Enter work.
  - **Coach marks** (`components/Coach.tsx`): after the practice run, three one-time spotlight hints on Today (orb, due cards, samples). Elements opt in with `data-coach`. Shown only after the full onboarding (`bol-register.coached = pending`), never after "skip", so the e2e flows are unaffected.
  - 16 new i18n keys in all six languages (key parity checked).
  - `e2e/m6.py` updated (welcome, mic step, coach). Checks: axe clean on 13 screens incl. welcome, mic step and coach; acceptance 8/8; flow.py passes; no page errors.

- **Phase 4, app shell, Today and People (done, 27 Nov):**
  - **Phone tab bar** (`TabBar`, `AppNav`): Today · Ask · raised orb · People · Me. On Today the centre is the live hold-to-talk orb (`MicButton` variant `bar`); what she says and "say it again" float above the bar. The old dock no longer covers the cards. The bar hides while the confirm card is open. From 1024 px the header carries Today/Ask/People links and a Me button; the right-hand orb panel on Today stays.
  - **Me sheet** (`ProfileSheet`): name, village, PHC, languages in order, voice/parser chip, dark-theme switch, "Change languages" (reruns onboarding), home page.
  - **Today:**
    - greeting + date
    - `TodaySummary` ring ("2 of 5 houses done", still to visit, high risk in red)
    - a "Try a sample" chip next to the tomorrow question
    - skeleton loading and an `EmptyState`
  - **People** (`/app/people`, new):
    - search in either script ("laks" and "లక్ష్మి" both find the two Lakshmis)
    - filter chips with counts
    - grouped by village, high risk first
    - each row shows relation · month (or group), up to two risk reasons and the next due date
  - Backend: `GET /api/beneficiaries` rows add `last_visit`, `pregnancy_month` (latest said), `next_due`, `next_due_kind` (+1 test, **274 passing**).
  - The header's sheet sits outside the blurred header (same containing-block issue as the landing menu).
  - Coach marks keep the hint on screen when the target (the long due list) is taller than the phone.
  - 15 new i18n keys + `cat.*` in all six languages.
  - Checks:
    - axe clean on 14 screens, incl. People and the Me sheet
    - acceptance 8/8; flow, m3 and m4 pass (m3/m4 need fresh demo data; run a reset first)
    - no page errors

- **Phase 5, voice moments (done, 27 Nov):**
  - **Confirm card** (split into `components/confirm/*`):
    - The read-back is a live caption. Spoken words turn ink as the voice reaches them: `useSpeak` tracks `said.upTo` from `onboundary` (browser voice) or `currentTime/duration` (Sarvam audio). With no word timing it stays plain.
    - Fields are 2-column tiles; long values span both columns; red for risk, amber when re-asked. "Heard ▾" shows the exact words for all tiles at once.
    - Clearer red banner.
    - Saving fills the sheet with a calm tick, "Saved" and, if high risk, the red "Tell the ANM today".
  - **Listening strip:** above the tab bar, a live waveform (`motion/LevelBars`, transform only) and her words. "Say it again" notices carry the orb's error state.
  - **Ask:** its own hold-to-ask orb in the tab bar (and a panel on desktop), so questions can be spoken right there; quick questions as chips; `ask_hint` updated in six languages.
  - **Person:** a 9-segment pregnancy bar (latest month said) and a BP trend chart (systolic/diastolic, the 140/90 thresholds dashed red, points over them red; SVG, two or more readings).
  - Checks: acceptance 8/8; flow, m3, m4 and m6 pass; axe clean on 14 screens; no page errors. The saved overlay and listening strip were checked with a fake mic.
  - The word-by-word caption needs a real voice: headless Chrome has none, so it is not verified here.

- **Phase 6, ANM dashboard redesign (done, 27 Nov):**
  - **Backend:** `GET /api/anm/summary`, computed in Python so it works on SQLite and Postgres:
    - totals
    - visits per day for 14 days (all + high risk)
    - open risk reasons
    - due board (overdue / today / tomorrow, high risk first)
    - villages (people, high risk, visits in 30 days)
    - ASHAs (this week, not confirmed, last visit)
  - Visits are not linked to an ASHA yet, so with one ASHA per demo she is credited with all of them. +2 tests, **276 passing**.
  - **Frontend:** `pages/Anm.tsx` is split into `components/anm/*`:
    - `AnmNav`: sidebar / top bar, with reset and theme
    - KPI tiles with a short explanation each
    - `VisitsChart`: stacked columns ≤ 24 px, 2 px gap, 4 px rounded tops, legend, hover readout, screen-reader table. Ink/red pair checked with the dataviz validator: CVD ΔE 8.4 light / 11.2 dark, normal ΔE 23 / 17. The categorical lightness/chroma checks do not apply to a neutral + status pair.
    - `RiskReasons`
    - `DueBoard`
    - `VisitsTable`: sortable headers with `aria-sort`, name/village search, presets All / Today / 7 / 30 days plus the custom range, high risk only, CSV
    - `QuickLook`: right drawer with risk, next due, BP trend, visits, and the register link; any name opens it
    - `VillagesAshas`
  - Checks:
    - axe clean on every screen, plus /anm and the quick look in light and dark
    - m4 passes (filters, CSV, print PDF, reset)
    - acceptance 8/8

- **Phase 7, ship (done, 27 Nov):**
  - **Bundle:** Onboarding, Ask, People and Person are lazy chunks (first-run flags moved to `lib/firstRun.ts`). The app's first load is 125.5 KB gz JS + the 49 KB React chunk + 26 KB CSS. The remaining weight is mostly the six i18n files, which stay eager because every screen can switch language.
  - **Narrow screens and browsers:** 360 px Chrome, Chrome with reduced motion, and Firefox:
    - every screen loads
    - the sample → choose → yes flow works
    - no page errors
    - no horizontal scroll (the register's A4 table now scrolls inside its own box on a phone)
  - **Slow CPU** (Chrome, 6× throttle, 390 px @2x):
    - Today with the breathing orb holds 60 fps
    - the landing hero went from 19 to 40 fps: the fake mic level only re-renders the orb, the demo text is cached, the decorative phones keep a still level, and `usePauseOffscreen` pauses orb and marquee loops in sections that are off screen
    - landing scroll ~34 fps
  - **Fresh clone** from GitHub, no `.env`: `docker compose build --no-cache` (60 s) + up → `/api/health` ok, acceptance **8/8**, no page errors.
  - **Live:** deployed, acceptance **8/8** against https://bol-register.fly.dev, then the demo was reset to the fresh seed.
  - README updated: onboarding, theme, People, Ask by voice, the new ANM dashboard, the folder guide, design notes.

## Done (27 Nov 2026, late): Round 1 promises and the stale-demo fix

A review against the Round 1 Idea/Prompt/Impact texts found four promises missing and one live-demo risk. Fixed:
- **Rolling demo dates** (`app/demo.py`, `DEMO_ROLLING` default on): on the first API request of a new IST day every sample date moves forward, so today/tomorrow always have houses due (before this, the live demo seeded on 27 Nov would show everyone overdue a few days later). Old databases without the anchor row use the profile's creation day. `DEMO_DAILY_RESET` exists but is off everywhere (decided: the live demo keeps judges' visits).
- **Monthly incentive claim** (`app/incentive.py`, `templates/incentive.json` = sample rates, clearly labelled): `GET /api/incentive` (+ CSV), confirmed visits only, pending ones listed. Voice intent `ask_incentive` in six languages ("ఈ నెల నా incentive ఎంత?"). Shown in Ask answers, the Me sheet, a ₹ chip on Today, and on the ANM ASHAs table.
- **Said once → filled N registers**: `POST /api/visits` returns `registers_updated`; the saved sheet lists them. ANM visits have register tabs (ANC, medicines, PNC & newborn, immunisation). Export button says "Export for Excel (CSV)".
- **Personal dictionary** (`app/dictionary.py`, `name_alias`): an unknown spoken name that she then resolves to a known person is learned; matching scores aliases. "Learned: …" on the saved sheet, "Names I learned" in the Me sheet, `GET /api/dictionary`.
- **Installable, opens offline**: manifest + icons + `public/sw.js` (shell and hashed assets cached; API never cached). Today/profile/people keep a phone copy shown when there is no signal.
- **Low STT confidence**: below 0.5 with ≤ 1 field understood → "సరిగ్గా వినపడలేదు, మళ్ళీ చెప్పండి", nothing built or saved. Not verifiable headless (no speech recognition there).
- **Names in her script**: read-backs move a stored Indic name into her script (రేణుక → रेणुका), instead of Latin.
- ANM villages/ASHAs tables scroll inside their card on a phone (390 px had page-wide sideways scroll).
- PIN lock: started, then dropped per chat ("PIN isn't needed").
- Tests: **310 pytest passing**. e2e on a local no-key server with the human check on: acceptance 8/8, flow, m3, m4, m6, and new `claim.py`, `offline.py`, `dictionary.py`, all with no page errors.
- Fresh clone (no `.env`) → `docker compose build --no-cache` (58 s) + up: acceptance 8/8, claim, offline, dictionary pass. axe WCAG 2 A/AA clean on the new screens (claim answer, saved registers sheet, Me sheet, ANM) in light and dark.
- **Live:** deployed to https://bol-register.fly.dev; acceptance 8/8, claim and offline pass against it; the demo was then reset to the fresh seed.
- **Live now has the Sarvam key** (per chat, `fly secrets import`, never committed). `/api/health`: stt sarvam, tts sarvam, extractor llm. Checked live: Bulbul TTS of the golden sentence (4.2 s) → Saaras STT (3.4 s) gave "లక్ష్మికి 8 months, BP 130/90, iron tablets ఇచ్చాను. next checkup 20వ తేదీ." → parse month 8, BP 130/90, next 20 Dec, two Lakshmis. `e2e/m5.py keyed` (Chrome fake mic, real hold-to-talk) passed against the live URL; one LLM call fell back to the rules (llm_failed) and the card was still right. Public traffic now spends Sarvam credits; writes need the human check, but there is no per-visitor cap. After judging: `fly secrets unset SARVAM_API_KEY`.

## Overnight improvement loop (27 Nov 22:42 → 28 Nov 06:00 IST, per chat)

Team of agents: Lead (main session) triages and owns git/deploy; Designer "Meera" and Tester "Ravi" audit and review; Devs "Kiran" (frontend) and "Farah" (backend/full-stack) implement. Each change was reviewed by another agent, then gated by the Lead (pytest, tsc/build, all 8 e2e scripts), deployed, and checked live (acceptance 9/9 every time).

- **Iteration 1 (usability audit in 6 languages):**
  - Profile per browser (friends on the shared link no longer overwrite each other).
  - Onboarding in the browser's language with nothing pre-ticked; hero in the visitor's language with an English gloss.
  - Short docked orb label; double-tap guard; kn/ml samples.
  - Typed text in any script (the parser loads any script's lexicon).
  - Joined number words (நூற்றுப்பத்து), `bp_incomplete` re-ask, name spellings in every script.
  - One card per person per day; phonetic People search (`/api/beneficiaries/search`).
  - Dark-mode band and risk fills.
- **Iteration 2 (landing clarity):** CTA copy "Try a visit — 2 min" + "No sign-up · a one-second check first", phone first viewport, `--section-y` spacing, trust caption, Scenes type, confirm sheet says high risk once.
- **Iteration 3 (the "wow" and new perspectives):**
  - "Say your own visit" on the landing page (`POST /api/demo/parse`: no human check, rules only, never Sarvam, 20/min/IP, writes nothing), "▶ Hear it", a native-script tagline; the whole landing follows the visitor's language.
  - Inline splash for slow networks; no-voice warning in her language with iPhone advice.
  - Skip keeps the visitor's language; not-found pages; focus management/Escape/live regions; Tamil/Kannada/Malayalam suffix stripping.
- **Decision:** a transcript in any supported script loads that script's lexicon (replaces "only her chosen languages"). Romanized forms still follow her languages.
- **Iteration 4 (small):** "Skip to speaking" first Tab stop on Today; browser Back closes the human check; status chip in her language and honest when there is no voice.
- **Iteration 5:** names and relations in her script everywhere: the server adds `name_display` / `relation_display` (parse candidates and person, today, due, beneficiaries, ask, demo parse; `?lang=` on GET lists), and the app shows "सुरेश की पत्नी" instead of "Suresh की पत्नी". Phone copies are kept per language. 534 pytest.
- **Final round (05:00):** typed English on the landing demo is read back in English; landing card uses her-script display names (Tamil "அனிதா · நரேஷ் மனைவி"); balanced H1/tagline wraps; the hero left column no longer jumps; trust caption fits one line on a phone; the landing phone frame, Hear it and status follow the language the result was read in. Tester sweep: no regressions (personas hi/ta/en, typed demo te/hi/ta, 25 rapid calls → 18×200 then 429, keyboard, 320 px, dark).
- Keyboard: when the confirm sheet closes and its opener is gone, focus goes to the visible mic orb.
- **Follow-ups:** the demo rate limit is per IP (people on one Wi-Fi share it).
- **Not verified:** real iPhone Safari (Playwright WebKit cannot start on this machine), and the hero mic path with a real microphone.
- Tests: **534 pytest**.
- **Final check (05:30):** fresh clone of GitHub main (88c6e53), no `.env`, `docker compose build --no-cache` + up → health ok with no keys; acceptance, claim, offline, dictionary all pass. Live https://bol-register.fly.dev: acceptance 9/9 after every deploy, demo reset to the fresh seed.

## Done (28 Nov 2026, afternoon): namesakes, offline screens, mic messages

- **Namesakes:** two people with the same name AND the same relation are asked with the village ("Gonipeta ఊరి రమేష్ భార్య లక్ష్మి ఆ?", template `ambiguous_village` in all six languages). On the chooser she can answer with the village; the app sends `context.candidates` and the server picks the one namesake from that village (never when two share it). Verified in Chrome: typing "గోనిపేట" on the golden chooser picks Suresh's Lakshmi and keeps the other fields.
- **Multi-word names** ("వెంకట సత్య లక్ష్మి", "Venkata Satya Laxmi"): 3- and 2-word windows match the full name first, so a plain "Lakshmi" does not steal it. Anusvara before k/g (వెంకట → vemkata) keys like "Venkata".
- **Offline screens:** the build writes `/asset-list.json`; the service worker (v2) precaches every JS/CSS chunk at install and again after each load. People, Ask, a person and /anm now open offline even if never visited. A screen whose code still cannot load (or crashes) shows a calm message in her language with Today and Reload (`RouteBoundary`), not a blank page. Every ASHA screen sends a browser that never onboarded (and never skipped) to onboarding.
- **Mic messages:** no microphone (`mic_missing`) and no speech service (`speech_network`) get their own words; on Ask an empty listen is never silent. The recognizer stops restarting after three instant empty ends (it could loop ~25×/s while held).
- **Landing:** the language marquee is a still row (nothing moves on its own); the sticky phone CTA hides over the closing section and footer, and the navbar's button hides while it shows; a small orb splash only if fonts take over 250 ms. Human check, field tiles and the register page wrap at 200% zoom.
- `e2e/offline.py` now also checks People offline (never opened) and the fallback with a removed chunk. Acceptance 8/8 + offline pass on a rebuilt image (keyed). **542 pytest.**

## Done (28 Nov 2026, evening): Windows audit fixes, landing gaps, performance

A pre-submission audit on Windows 11 + Docker Desktop (AUDIT.md, kept outside the repo) found one blocker and several point-losers. Fixed:
- **A1 (blocker): Windows clone did not start.** Git for Windows (`core.autocrlf=true`) checked out `entrypoint.sh` with CRLF, so the container looped on `exec /usr/local/bin/entrypoint.sh: no such file or directory`. Added `.gitattributes` (LF everywhere); the Dockerfile also strips CRs and sets the exec bit. Verified: an `autocrlf=true` clone and an old CRLF checkout both start healthy.
- **Serving:** GZip (main bundle 451 → 134 KB), `Cache-Control: immutable` on hashed `/assets`, `no-cache` on the page and service worker, a real `robots.txt` (`tests/test_serving.py`).
- **Landing performance (Lighthouse mobile ~48 → ~87, LCP 6.1 → ~3 s, CLS 0):** `.cv-auto` (content-visibility) on sections below the fold; the page shows once the hero's two Latin fonts are in (not all eight); the hero language chips use the system font until the page is idle, so the five Anek fonts (~630 KB) do not compete with the headline; the hero loop starts after load + idle (`lib/useAfterLoad.ts`). No animation removed or changed.
- **Landing content (judge's 60 seconds):** the problem with linked sources only (Health Policy and Planning 2025: "more than ten different registers", "a single name … in five registers", delayed payments; New Lines 2026: "working until midnight to complete records"; ~10 lakh ASHAs), who it is for (ASHA + ANM), why voice comes first, the real Telugu example with its meaning in How it works, every hard case in one line, what it runs on (no-key default, optional Sarvam, what happens if it gets costly or stops), pilot targets (goals, not results) and the main risk, "Try it in 30 seconds", demo video and deck links (placeholders in `components/landing/links.ts`), "not for clinical use" in the footer, Open Graph tags with a real 1200×630 hero image.
- **30-second path:** onboarding's Skip lands on `/app?samples=1`, which opens the samples sheet (phones; desktop shows them already).
- **Messages:** a flow message in her spoken language gets a small line in the screen's language underneath (`retranslate()` in i18n), so an English screen shows "I couldn't hear clearly, please say it again" under the Telugu.
- **Polish:** whole-word register headers; 44 px targets (landing chips, Hear it, nav and footer links, ANM tabs, ANM high-risk buttons, name hit areas); the header status chip truncates at 360 px; the human check opened by a deep link is English unless this browser set up a language; "Hear it" accessible name matches its text; acceptance script falls back to Playwright's Chromium and documents `tzdata` on Windows.
- Verified on Windows: fresh `autocrlf=true` clone, no `.env`, `docker compose build --no-cache` + up → healthy, `/api/stt` and `/api/tts` → 503 `key_not_set`; **546 pytest**; acceptance 8/8, no page errors; screenshots at 360/390/768/1280/1440 compared with the audit (no regressions, no horizontal scroll).
- Fact check: the PIB page (10.29 lakh ASHAs) could not be fetched from here, so the page says "nearly 10 lakh" (HPP 2025 gives ~9.83 lakh); confirm the PIB figure before quoting it exactly.

## Done (28 Nov 2026, night): landing in plain words, illustrations, footer

Per chat: the page felt like a lot of text in one repeated layout (small label, left heading, cards), text looked cut while loading or scrolling, and the footer should rise over the page.
- **Plain words, varied layouts:** the problem as a ruled strip of three numbers; "Made for two people" with Hairline phone/laptop figures; "Why talk, not type?" as an editorial split; what is saved as chips; the six hard cases as chips in the "noisy doorstep" heading (the separate list is gone); "Free to run. Better with a key." as three illustrated steps (phone, relay, drawer) with Free / With a key pills and a plug for the fallback (replaces four repeating text cards); pilot targets as one ruled strip. Figures load near the screen and play only while on it (`LiveFigure`).
- **No more half-faded text:** cards used cube-motion's reveal (opacity 0 until well inside the screen). Now `.sd-rise` moves them into place with the scroll (CSS view timelines, transform only), so text is always opaque; reduced motion and other browsers get the still layout. `lib/Reveal.tsx` removed.
- **Reload keeps the place:** the scroll position is saved on leave and restored after the page draws (sections lay out once at real height via `.cv-off`).
- **Footer:** the closing section pins at the top while the footer (inverted colours, rounded top corners, bold links, large wordmark) slides over it. Paper focus ring on it.
- Checked: acceptance 8/8, no page errors; 360–1440 px; dark theme; CLS 0; reload at y=8203 returns to 8203. Lighthouse on this PC was noisy tonight (the previous commit, run side by side, scored 50–65 against 65–74 for this one); measure on the live site after deploy.

## Done (29 Nov 2026, early): landing fits every screen, near-real phone, languages marquee

Per chat (tested at 1366x685, the reported laptop, plus 1280x720, 1440x900, 768x1024, 390x844, 360x640):
- **Hero = one screen** on laptops and tablets (two columns from 768 px); phones get a screen of words, then the phone. The phone is scaled as one picture (`zoom`) on short screens so the mini app never overlaps. `--nav-h` / `--screen` tokens; spacing and the headline follow the screen height.
- **Phone mock** looks like a handset (metal rim, side keys, camera island, glass reflection).
- **Pinned "noisy doorstep"** sits below the header (it used to pin at 0, under it) with the heading in a left column; the header is opaque so text is never half visible under it.
- **Languages:** big continuous marquee of the scripts; the card cycles languages every 4.2 s (words rise in), stops on a tap.
- **Closing + footer:** the closing screen fills the view; the footer rises over it, the orb lifts into the strip above, the header slides away; the footer never exceeds the screen (pills on phones). Footer shows the wordmark and highlights the credit and "Team: taumoeba, by Harshavardhan Reddy".
- "Hears her" uses the Hairline dish figure.
- Checked: acceptance 8/8, no console errors, no horizontal scroll at any scroll position on any of the six sizes.

## Done (29 Nov 2026, final pass before submission)

Per chat:
- **"Built for a noisy doorstep":** all seven cards share the tallest card's height while the row slides (473 px desktop, 522 px phone, measured); the "No signal" card's orb rests without moving (new `still` prop on `Orb`, `data-still` turns its animations off).
- **"Made for two people":** the ASHA panel's exploded Hairline `Phone` (its internal layers) is replaced by `illustrations/AshaPhone.tsx`: a closed phone in the same isometric line style with the app on screen (register card filling in, one red BP row, the orb listening) and her Telugu words in a speech bubble. Static SVG, `--hairline-*` tokens, checked in light and dark.
- **Deck:** `frontend/public/bol-register-deck.pdf` (copy of `~/Projects/demo/deck/bol-register-deck.pdf`, 14 pages, 386 KB), served at `/bol-register-deck.pdf` and linked from the hero and footer (`DECK_URL`).
- Checks: 546 pytest pass; acceptance 8/8 locally and on a **fresh GitHub clone with `docker compose up --build`, no keys, no `.env`**; no page errors.
- Deployed to Fly (run by hand). Demo video: https://youtu.be/nHQr-iJVI58 (4K upload), linked from the landing page and README. YouTube thumbnail: `~/Projects/demo/video/thumbnail.jpg`.

## Done (29 Nov 2026, afternoon): Ask anything, focus ring, deck glosses

Per chat:
- **Ask answers any question about her register.** Before, only today / tomorrow / incentive had answers; anything else got the hint.
  - Plain due questions and the incentive stay on the rules (instant, same every time). A question that names a person, a value (BP, month, tablets, danger sign), risk or a count is not treated as the due list.
  - With the key: `providers/ask_llm.py` sends the question plus a compact copy of her register (`ask_data.register()`: each person's *current* values, last 4 visits, open due items, lists by group and village, counts, visit counts per period, this month's incentive) to `sarvam-105b-conversations` with a JSON schema `{answer, person_ids}`. Rules in the prompt: register only, her language, ≤ 2 sentences, never invent, never advise on medicines (→ ANM/doctor), off-topic → "only your register". Unknown ids are dropped; ISO dates and English month names are put into her language. The name matcher's verdict is passed on (both Lakshmis vs the one she named).
  - Measured live against the seed data (29 Nov): ~0.3–0.7 s; correct on last BP (both Lakshmis), next checkup, overdue, counts, village lists, the delivered mother, "nobody refused iron", medicine advice refused, off-topic refused, unknown name ("Meena") not invented. Before the "now"/index/counts fields it read old visits as current and miscounted.
  - No key, or the LLM fails: rule answers for "who is high risk" and one person's last visit (month, BP, danger signs, next checkup; both namesakes), else the due list or the hint. Templates in all six languages.
  - Answers show the people as tap cards (`PersonRowCard`, shared with People) and "Sarvam LLM · from your register only" when the LLM answered. Two new chips: "హై రిస్క్ ఎవరు?", "లక్ష్మి BP ఎంత?" (six languages).
- **Medicine advice is a fixed rule, not the model** (live check: the LLM once answered "give only the medicines recorded"). Advice wording ("what should I give", "ఏ మందు ఇవ్వాలి", "कौन सी दवा दूं", "treatment", "dose"…) always gets "ask the ANM or the doctor" in her language, before any LLM call; fact questions ("what medicine did Kavitha get?") still go through.
  - The register also carries `due_today` / `due_tomorrow` ("what should I do today?" had answered "0 visits", mixing up visits done with houses due).
- **Broken JSON from Sarvam** (seen 1 in 3 on the extractor): one retry on bad JSON only (`llm.json_with_retry`), in the extractor and Ask. The spoken golden visit then used the LLM extractor every time.
- **Focus ring:** the global `:focus-visible` outline was unlayered, so it beat `outline-none` and drew a black square inside the rounded question field (and on the sheet / read-back caption when focused). It now lives in `@layer base`; text fields show their ink border (+ a soft halo on the question pill); buttons and links keep the ring for the keyboard.
- **Deck:** every Telugu phrase has its English meaning or a romanized reading beside it (PDF text extraction breaks Telugu conjuncts), and the Ask line mentions free questions. Rebuilt PDF copied to `frontend/public/`.
- **e2e:** new `e2e/ask.py` (focus, free questions, people cards, LLM note; `keyed|nokey`). `offline.py` now blocks the Ask chunk outright (Chrome's HTTP cache served it offline, so that step failed on the previous build too).
- Checks: 560 pytest; no key: acceptance 8/8, flow, m3, m4, m6, offline, claim, dictionary, ask all pass; keyed: acceptance 8/8, ask, m5 voice (fake mic playing a Bulbul recording of the golden sentence → Saaras → LLM → Bulbul) pass. The fake mic loops its file, so one m5 run caught it mid-sentence; reruns passed.

## Finale sprints (12 Dec 2026)

Plan: `~/.claude/plans/i-got-a-mail-glimmering-spring-of-88ae074b-9177-4820-979f-c09a0b063e01.md` (S0–S6, each sprint demoable; push + deploy after each).

### S0 baseline (12 Dec, 10:00)
- 560 pytest; Docker build; acceptance 8/8 locally. Both Fly apps were down; the deploy waits for the main-account login.

### S1 stage-proof (12 Dec)
- **Per-visitor sandbox** (`DEMO_SANDBOX`, `app/sandbox.py`): `db.get_engine()` reads a context variable set by a middleware from the `bol_ws` cookie; each browser gets its own SQLite file in `/data/ws/`, seeded on first use, pruned beyond 400 files. Health checks and the human check never create one. Reset resets only your copy. Off in compose, on in `fly.toml`.
- **Phone pairing:** "Open on phone" on `/anm` shows a one-time QR code (segno SVG, 10 min, works once); `GET /api/pair/{code}` sets the cookie and lands on `/app`.
- **ANM refreshes every 5 s** while visible, ignores stale responses, and says "New high-risk visit: <name>" when one arrives.
- **Mic always released:** a generation counter in `useLevelMeter` / `useRecorder` closes a stream that arrives after stop/cancel (a quick tap on the permission prompt left the mic on); both release on unmount; Today releases the mic and stops speaking when the page is hidden or left.
- **Honest errors:** only real network failures (fetch error, timeout, 502/503/504, human check) are queued as "waiting"; a 500 says "Something went wrong" and a 422 says "too long" (6 languages); every API call times out after 20 s; the processing pill has Cancel.
- **Server hardening:** `app/field_types.py` type-checks visit fields on POST/PATCH and the parse context (wrong types → 422 `bad_type`, numeric strings accepted); blank names → 422; Sarvam calls share a 50/min budget and fall back at once past it (instead of a per-IP limit, which would hit many mentors on one venue Wi-Fi).
- e2e: new `e2e/pair.py`; `human.adopt_ws` lets scripts read the browser's own sandbox; acceptance opens the dashboard in the same browser context.
- Checked: 570 pytest; acceptance 8/8 and pair.py with `DEMO_SANDBOX=on`.

### S2 no wrong data, even off-script (12 Dec)
- **Off-script set:** `backend/tests/offscript/*.json`, 160 labelled sentences in 6 languages (our own written set, including every sentence that went wrong before these fixes), scored by `tests/offscript/score.py`. `tests/test_offscript.py` asserts **zero wrong results** (a wrong value, a wrong person, a person picked where it must ask, a wrong intent); a missed field is allowed because the app asks again. `scripts/eval_offscript.py [--llm]` prints the numbers: rules only, 0 wrong, 120/121 labelled fields read right.
- **Dates:** in/after N days/weeks/months, next month, weekdays, dd/mm, ISO, in 6 languages; Hindi कल with a past verb is yesterday; a duration is never a pregnancy month.
- **Denials:** a denial covers its own clause ("swelling and no bleeding"), lists after it share it ("no bleeding or swelling"), history ("fits last year") and "mild headache" are not signs; "did not give / no iron given / stock over / nahi liya" → not given; "blood test", "दौरा किया" are not signs.
- **Corrections:** lists change item by item ("30 calcium also" keeps iron); "remove swelling", "no X", "X is not there" take one item off; "no, it's Sunitha" / "పద్మ కాదు, సునీత" changes only the person; "sorry / no wait 140/90" takes the later BP.
- **Names:** near misses (Vanitha ~ Anitha, score < 95) are asked, never matched silently; a relation that contradicts the register → someone new; "W/O Suresh", "Ramesh's Lakshmi", "ki patni", and the village in the same sentence pick a namesake; "new" needs a name after it; "కొత్తపల్లి" is no longer read as "కొత్త" (new) + an ending (Indic prefix match takes at most a 4-letter ending).
- **No empty cards:** a name alone asks "What did you check for Padma?" (issue `no_fields` on field `visit`); "she's fine / no danger signs / అంతా బాగుంది" saves an explicit "no danger signs".
- **Questions and help from the main orb:** a question (who/what/how many…) goes to Ask (intent `ask_other`); "what can you do / మీరు ఏం చేస్తారు" gets a one-line help with an example (intent `help`, 6 languages). A bare "hello" still gets "say it again".
- **Card replies:** wider yes ("ok fine", "that's right", "save it", "haan sahi hai", "అవును సరైనది") and no ("not right", "galat hai"); with 3+ namesakes each "no" moves to the next; "the second one / రెండవది / दूसरी वाली" picks by place.
- **Other people's values:** "Padma BP 120/80, Sunitha iron given" keeps Sunitha's iron off Padma's card and says "I heard Sunitha too: tell her visit after this one"; ages in months are not pregnancy months; grams → kg; "8 point 5" → 8.5.
- **Server:** a correction recomputes her high-risk flag from all her visits (fixing a misheard 150 clears it; a real reason from another visit stays); a confirmed PNC visit moves a pregnant woman to mothers. The LLM merge can't add back a sign she denied, and leaves a two-person sentence to the rules.
- **Ask without a key** (`app/ask_rules.py`): overdue, who I visited today, any date ("day after tomorrow" used to answer tomorrow), weekdays, this week, counts (pregnant/mothers/children/visits), "who is in month 8" (month aged from when it was said). Rules answer these first even with a key: instant and exact.
- e2e: new `e2e/offscript.py` (question, help, name only, answer fills the card, change person). Checked: 854 pytest; Docker with `DEMO_SANDBOX=on`: acceptance 8/8, pair.py, offscript.py.
- Left for later: baby weight is stored as the visit's weight (the visit type says newborn); duplicate-name warning when adding a person.

### S3 referral loop (12 Dec)
- **Model** `Referral` (visit, person, reasons, status open/answered/cancelled, outcome, note, created/answered/heard times); rolled by `DEMO_ROLLING`, wiped by reset; the seed has one answered and heard referral (Lakshmi, Suresh's wife: "bring her to PHC", replied in 2 h).
- **Rules** (`app/referrals.py`): a confirmed high-risk visit opens a referral (one open per person; a new visit updates it); a correction that clears the risk cancels it. The ANM picks one of four fixed outcomes (`will_visit`, `come_to_phc`, `seen_at_phc`, `follow_up_done`) + an optional 200-character note. The app never advises.
- **API:** `GET /api/anm/referrals`, `PATCH /api/anm/referrals/{id}`, `POST /api/referrals/{id}/heard`; `/api/today` returns unheard `replies` (spoken `text` and shown `body`, 6 languages); `/api/anm/high-risk` rows carry their `referral` with the sending visit; `/api/anm/summary.referrals` = open count + median reply minutes. "ANM ఏం చెప్పింది? / what did the ANM say?" (Ask, also from the main orb) reads the latest replies and marks them heard.
- **ANM:** each high-risk card shows "Waiting for your reply · 2 h", what the ASHA said, four reply buttons and a note; answered cards show the reply, how fast, and "ASHA heard it". The header counts replies waiting.
- **ASHA:** Today refreshes quietly every 8 s; a reply card ("ANM replied") sits on top with "Hear it" (read aloud in her language) and "OK, got it" (marks it heard); the phone vibrates when one arrives.
- **Incentive:** a later confirmed visit to a referred mother counts as `referral_followup`, Rs 100 a visit, up to 3 (modelled on E-PMSMA; sample rate, `_source` noted in `incentive.json`).
- e2e: `e2e/pair.py` now runs the whole stage story (pair → high-risk visit on the phone → ANM sees it → replies with a note → the phone shows it in Telugu → OK → ANM sees "ASHA heard it"). Checked: 864 pytest; acceptance 8/8, pair (with referral), offscript, all on Docker with `DEMO_SANDBOX=on`.
- Found: the Sarvam key in the local `.env` is rejected (`invalid_api_key_error`, 403), so local runs use the browser voice and the built-in parser; the fallbacks worked as designed. A valid key is needed for the keyed live demo.

### S4 decks and speaker notes (12 Dec)
- Two decks, built outside the repo with `~/Projects/demo/finale/src/build_rounds.py` (slides in `rounds.py`, notes in `rounds_notes.py`) into `out/stage/round1/` and `round2/`: HTML (P = presenter notes + timer), PDF, PPTX with notes, cue cards.
  - Round 1 (mentors, ~3 min, no business): who, why voice, live loop, built beyond the APIs (864 tests, 0 wrong on 160 off-script sentences), fallback ladder, trust, the referral loop, "try to break it" + QR. 4 backups.
  - Round 2 (jury, 5 min and a 3-minute cut): 11:48 pm, problem with sources, market and who pays, competition, moat, demo, technical depth, risks, pilot goals, the ask. 6 backups. Every figure carries its source; cost and pilot numbers are labelled estimate / goals.
- New dark screenshots of the referral loop (`src/capture_loop.py`).
- Speaker notes: a private page (Claude artifact "Bol-Register finale notes") with both scripts, a 5/3-minute switch, practice timer, demo steps, fallback ladder, mentor try-list, 18 jury answers, the day runbook and links; the same text in `~/Projects/demo/finale/NOTES.md`.
- `frontend/public/bol-register-deck.pdf` and the showcase now serve the Round 2 deck.

### S5 voice-first and UX (12 Dec)
- **Hands-free cue:** when the mic opens by itself for her answer, a short rising tone + buzz and the card's orb shows "listening" (buttons stay live); a saved visit plays two bright notes (`voice/cues.ts`). Speech end polls `speechSynthesis.speaking` with a cap that fits the sentence (Android often never fires `onend`). Releasing the orb shows "thinking" at once.
- **Amber visits:** Today's not-confirmed card carries its read-back: "Hear it" + "Yes, save it" (PATCH `confirmed: true`, closes the due item).
- **"Not today" on a due house:** not at home → tomorrow, or a picked day (`PATCH /api/due/{id}`, `routes/due.py`). Only a confirmed visit closes a due item.
- **The orb works on every page:** pressing it on People / a Person page jumps to `/app?listen=1[&person=id]` and listens at once; on a Person page the visit is hers if no name is heard (a spoken name always wins).
- **"What it heard"** on the confirm card: her words with the words behind each value marked (replaces the old per-tile "Heard" toggle); says whether rules or the LLM understood it.
- Orb usable during "saved"; page loads fall back to the cached app after 4 s on a weak signal (`sw.js`); aria labels translated.
- Tests: `test_due.py`, amber confirm in `test_visits.py`; e2e `later.py` (amber, due move, orb from a person page, what it heard). acceptance 8/8, pair, offscript, later all pass on Docker (`DEMO_SANDBOX=on`, no key).
- Not done: due moves by voice ("Lakshmi not at home"), Ask on keyed STT for Firefox, an axe pass. `e2e/m3.py` and `flow.py` need the Chrome browser itself (not installed here).

### S6 freeze (12 Dec, 14:30 IST)
- Fresh clone of the public repo (`dc7afd1`) in a temp folder, `docker compose up --build` with no `.env` and no keys: `/api/health` ok (browser voice, built-in parser, human check on). acceptance 8/8, offscript and later all pass, no page errors.
- Backup clip: `~/Projects/demo/finale/assets/backup-clip.mp4` (30 s, 1710x844, phone and nurse laptop side by side: golden sentence, two Lakshmis, "no, BP 140", yes, red on /anm, "Bring her to PHC", reply card on the phone). Made by `~/Projects/demo/finale/src/record_clip.py`.

### Handoff (12 Dec, 14:35 IST): what is left
1. Deploy waits for the user: `fly auth whoami` still shows the non-main account; the local Sarvam key is rejected (403). After `fly auth login` (main) + `fly secrets set SARVAM_API_KEY=… HUMAN_CHECK_SECRET=… -a bol-register`: `fly deploy`, check `/api/health`, live acceptance + pair, reset the live demo.
2. Done 14:50: due moves by voice. "Padma not at home" / "పద్మ ఇంట్లో లేరు" / "पद्मा घर पर नहीं" (6 languages, `terms.not_home`) moves her earliest open due visit to the day said, else tomorrow, and says so ("Anitha is not at home. Moved to 13 December."); two Lakshmis → "Which Lakshmi? Say it again with her husband's name."; an unsure or missing name → "Whose house?". Nothing clinical is recorded. Tests: `test_not_home.py`, `test_due.py`; e2e `later.py` step 5. 879 pytest; acceptance 8/8, pair, offscript, later pass.
3. Optional, not done: Ask on keyed STT for Firefox, an axe pass.

### Review and polish pass (12 Dec, evening)
Walked the app as a visitor, an ASHA and a developer, then fixed what was found.
- **Security** (`03841a1`):
  - Sandboxes are only made for people who passed the human check, one per human cookie, at most 30 new a minute, with a hard cap of 1000. Copies idle for 3 h are pruned; recent ones never are. 600 cookieless requests made 0 new files.
  - Size limits: JSON bodies up to 64 KB, audio up to 3 MB (413 `too_large`). Field caps (danger signs must be known codes, at most 10 medicines, short language and label strings). Each register holds at most 300 people and 3000 visits (422 `register_full`).
  - Pairing uses a 128-bit one-time link (`/app/join/<token>`); the phone asks before joining and can go back to its own register. Each visitor gets 20 Sarvam calls a minute (retries counted).
  - Headers: CSP with the inline-script hash, nosniff, DENY framing, Referrer-Policy, Permissions-Policy (microphone only), HSTS behind https. The CSV guard now also catches tab and CR. HEAD works on app routes. Tests: `tests/test_security.py`.
- **One voice** (`7dcd126`):
  - A single speech channel, so a new line always cuts off the last one (voices never overlap).
  - A female Bulbul v3 voice per language: te/hi priya, en/ta ishita, kn neha, ml pooja (`SARVAM_TTS_SPEAKERS` overrides). The browser voice picker prefers natural/online voices.
  - Onboarding speaks from a recorded voice pack (`frontend/public/voice`, 30 clips, 768 KB, from `backend/scripts/make_voice_pack.py`; a text hash skips stale clips).
  - A tile says "Telugu chosen" in Telugu. Each step speaks once. Listen again turns into Stop. Holding an orb silences the prompt.
- **Me sheet** (`5b2a19c`): it scrolls at 360x640. Change languages works inside the sheet (no second onboarding) and switches the whole app at once. The claim card folds and says "your own copy". There is a way back after pairing.
- **Laptop** (`cfdf484`):
  - Hold Space anywhere to talk; Esc cancels. Space in fields and on other buttons is left alone. On an open card, Space answers.
  - A click listens until a pause and shows Stop (a second click also stops).
  - A hint appears on laptops only. Test: `e2e/space.py`.
- **Fly only** (`7c388d9`): the Vercel showcase is deleted (404). The finale decks, posters, cards and notes are rebuilt with https://bol-register.fly.dev; the QR codes were decoded and checked. `/try` and `/try/anm` are short links. The served deck is updated.
- **Sweep** (`772bd93`): 4 widths, light and dark, axe WCAG 2.1 AA: no horizontal scroll and no axe violations in the app. Fixes: the brand tap area, a scroll fade on the chip row, the landing scroller is reachable by keyboard, and calm zero counts on the ANM page. The keyboard flow was checked: Tab order, Enter on a sample opens the card, Esc closes it and focus returns to the orb.
- **Race fix** (`4bff323`): the practice run right after onboarding now uses the language she just chose. The e2e scripts m4 and claim now work with sandboxes.
- **Verified:**
  - 896 pytest.
  - Docker with keys, sandbox and human check on: acceptance 8/8, pair, offscript, later, offline, space, m6, m4, claim and dictionary all pass.
  - Fresh clone with no `.env` and no keys: acceptance 8/8, space and m6 pass, no page errors.
- **Not verified (needs a person):**
  - choosing the Bulbul voices by ear: the audition page is in the job folder, and you can switch with `SARVAM_TTS_SPEAKERS`;
  - Space-to-talk with a real laptop microphone;
  - hold-to-talk on a real Android phone.

## Done (12 Dec 2026, evening): code review fixes

A full-repo review (`/code-review-skill`) found these, each now fixed with a test:

- **Daily roll ran once per request at the day boundary.** A page's first requests of a new IST day each shifted every date again (+5 days with six at once, so today's houses vanished). `demo.ensure_current` now takes a lock and re-checks inside it. Its per-engine cache is keyed by the engine (weakly), not `id()`, so a reopened sandbox never inherits another copy's day.
- **`/api/stt` blocked the server.** It is `async` but called the blocking Sarvam client, so with one worker everyone waited for each recording. It now runs in the thread pool.
- **A corrected next date left the old booking open** (moved earlier, or cleared): the house showed as due twice. The old day's open item is now closed.
- **An offline resend could save a visit twice** (reply lost after the server stored it), with a second incentive line. Each save now carries a `client_id` made on the phone, kept in the offline queue; a resend gets the first save back (`duplicate: true`). New nullable column `visit.client_id`, added on start by `add_missing_columns`.
- Numbers too big for the database (`"1e400"`, an id of 10**30) are a 422, not a 500.
- `POST /api/demo/reset` is refused (403 `demo_off`) when `DEMO_ROLLING`, `DEMO_DAILY_RESET` and `DEMO_SANDBOX` are all off (a real register). The dashboard says the reset is off.
- Row counts use `COUNT`; Hb corrections are logged as numbers (and an unchanged Hb is no longer logged).
- Verified: backend 906 passed; `tsc -b` clean; `npm run build`; e2e `acceptance.py` 8/8 and `offline.py` PASS against a local server with the human check on. Not verified: Docker rebuild, the live Fly deploy, the Sarvam STT path with a real key.

## Done (12 Dec 2026, night): UI / UX audit

Audited with three installed skills (`web-quality-audit` + `accessibility`… from addyosmani/web-quality-skills, Vercel's `web-design-guidelines`, `ui-ux-pro-max`), Lighthouse 13 and axe-core 4.14 in Chromium at 360 px, light and dark.

- **Screens jumped while loading** (found with the API slowed to 1.2 s, as on a weak signal): Today CLS 0.957, People 0.144, Person 0.175. Now 0 on all four app screens. The phone header gives the status chip its own row from the first paint; Today's greeting and header lines hold their height; a same-size placeholder stands in for the progress card; list areas stay tall while loading so the footer never jumps; Person has a loading placeholder.
- **Small text for Indic scripts:** tab labels 11 → 12 px, Speak label 10.5 → 11.5 px, confirm-card word tags 10.5 → 12 px, BP chart text ~9 → ~12 px on screen. Checked in te/hi/en/ta/kn/ml at 360 and 320 px; Tamil is the limit.
- **Missing files are a 404** (llms.txt, sitemap.xml, .well-known/*), not the app page: Lighthouse agentic browsing 50 → 100.
- Polish: `touch-action: manipulation` (no double-tap zoom), close line icon on "No, another name", no `transition-all`, focus rings on search fields, the landing's closing section is a named landmark.
- **Tried and dropped:** preloading the two Latin fonts. It saved ~0.1 s of LCP but moved the dashboard's font swap into view in Lighthouse (CLS 0.002 → 0.64).
- After: Lighthouse (mobile) landing 95/100/100/100, /anm 96/100/100/100, /app 97/100/100/100, agentic 100; axe 0 violations on every screen in both themes; e2e acceptance 8/8, offline and m3 pass.

## Done (12 Dec 2026, late night): audit follow-ups, Fly paused

- Metric-matched fallback fonts (`frontend/scripts/font_fallbacks.py` prints the @font-face rules) and a preload of the two Latin fonts. The dashboard holds its heading, intro and chart space while loading. Dashboard CLS with slow fonts 0.35–0.44 → 0.008–0.073; Lighthouse CLS 0–0.007. Dashboard chart labels 11 → 12 px.
- **Fly paused to stop charges (user's call, 12 Dec night):** machine and volume `bol_data` destroyed; the app `bol-register` (no machines, free) is kept so the name and the QR links stay ours, with its `SARVAM_API_KEY` secret. Five daily volume snapshots (47 MiB) expire on their own within 5 days; flyctl cannot delete them. Redeploy (planned 13 Dec morning): `fly volumes create bol_data -r sin -s 1 -a bol-register` then `fly deploy`. The sample data starts fresh.


- Deploy to Fly once the card is on the main account (`fly auth whoami`, then `fly deploy --ha=false --remote-only`; see DEPLOY.md), then reset the live demo data. Every printed QR already points at bol-register.fly.dev.
- Test on a real Android phone at https://bol-register.fly.dev (not yet verified):
  - hold-to-talk in the tab bar and on Ask
  - the spoken onboarding
  - the word-by-word read-back caption
  - the orb's smoothness
- **Done 27 Nov:** the live machine is always on (`auto_stop_machines = "off"`, `min_machines_running = 1` in fly.toml; Fly reports `autostop: false`). After judging, set them back to `"stop"` / `0` to save cost.
- Native-speaker review of the ta/kn/ml text (needs a person; not something the code can check).

## Done (12 Dec 2026, night): final pre-finale pass

- Checked: 907 pytest; Docker (keys on, sandbox on): acceptance 8/8, pair (with referral) pass; screenshots of every screen at 390 and 1440 px, light and dark: no visible defects. The Sarvam key in `.env` works again (TTS answered; the golden parse takes 0.6–0.75 s with the LLM).
- "Open on phone" now warns when its link is not https or points at localhost (a phone cannot use it); the demo needs the live site or a tunnel.
- `e2e/shots.py`: opening the same `#verify` link twice in one page closed the check sheet, so the script timed out; it now goes to `/` in between (script-only, not a user path).
- Finale kit (outside the repo): Round 1 gets "Every step, by voice" (record, correct, confirm, plan, reschedule, hear the nurse); test counts 864 → 907; notes page has an Omarchy laptop section. Everything for the day is copied into `~/BolRegister-Finale` (`demo.sh` runs the app, tunnel, decks, clip).
- Not verified: browser speech in Arch's Chromium (it has no Google speech service; use Chrome or the Sarvam key), a real phone microphone.

## Done (12 Dec 2026, late night): free questions go to the LLM, and its lists are exact

Asked in chat: "pre defined rules don't work always; what is outside them, the LLM should answer."
Live tests showed the one-step LLM (whole register as JSON) invented or dropped people on list questions
("who got calcium?", "who got iron this month?", "pregnant women in Rapthadu who got calcium").

- With a key, every question that is not a fixed case (plain today/tomorrow due list, advice refusal,
  incentive, ANM reply) now goes to the LLM in three steps:
  1. **Plan** (`providers/ask_plan.py`): the LLM turns the question into filters only (village, group,
     high risk, named people, pregnancy month, medicines given / not given / refused, danger signs,
     visit range, overdue, due range). Strict JSON schema, temperature 0, worked examples in the prompt.
     Our parser checks the filters: every medicine, danger sign and village she said must be in them
     (one retry, then the parser adds what it heard, as "not given" if she said "not"). The name matcher,
     not the model, decides which person she named (namesakes = both).
  2. **Select** (`app/ask_select.py`): code finds exactly who matches, from the database.
  3. **Phrase**: the LLM words the answer from only those people's facts (a code-made one-line summary per
     person so it never reads only the latest visit). Code checks the answer: every person found is named
     (one retry, then a plain "6: names" list), the count leads list answers, ids and field names are never
     read out, dates are formatted by code. "Nobody" answers are built by code from what was searched
     (translated for other languages), because free wording once inverted the meaning.
  If the wording step fails, code reads out the exact list. A question that chooses no people
  ("how many visits this month?") still gets the one-step whole-register answer.
- Without a key: new exact rule answers for one medicine or danger sign ("who got calcium?", "did Padma
  get iron?", "who had swelling?", both Lakshmis when unnamed), templates `item_*` / `sign_*` in all six
  languages. A narrower question (a group, a date, a village as well) is not half-answered by a rule.
- Verified live (Sarvam key, DEMO_SANDBOX=on): 20 questions in en/te/hi/ta, run twice: every list matches
  the register (iron this month = 4, did not get iron = Divya, Padma, both iron and calcium = 6, lowest BP
  = Padma 110/70, etc.), 0.3–2 s each. pytest 933 pass. e2e acceptance 8/8, ask (keyed), offscript, pair pass.
- Known limits: "mothers" is sometimes read as "mothers who have delivered" (the answer then says exactly
  that, "Nobody matches: mothers who have delivered…"). Each answer is 2–4 Sarvam calls, so a visitor
  asking more than ~6 questions a minute hits the 20-calls-a-minute limit and gets the rule answer.
  Telugu-script village names are not checked by the parser (the model's village filter is used as is).

## Done (13 Dec 2026, early morning): edge-case sweep of the whole app

Probed every API with odd input (in-process, no key) and ran every browser script on a no-key build.
Asked in chat: Ask edge cases go to the LLM, no new Ask rules, live tests kept to a few calls.

- Parser: "Padma not at home, come on the 25th / on Monday" lost Padma (read as "not Padma") and the day;
  Telugu "25 న" and Hindi "25 को" are now day-of-month forms; after "not at home" a weekday or bare day is
  the new date. "BP 130 by 90 no 140 by 90" keeps 140/90 ("no" / కాదు / नहीं … as a slip word, only between
  two BP readings). A woman's own weight under 25 kg on an ANC/PNC visit is asked again (a baby's weight
  or a mishearing). "any", "all", "show", "list", "tell" are never names ("any bleeding?" matched Anitha).
- Ask with a key: the plan step also gives `no_signs` ("who had no swelling"), `bp_sys_min/bp_dia_min`
  ("BP above 140", last BP), `month_min` ("7th month or more", "deliver soon") and `unknown_name` ("did Meena
  get iron?" -> "Meena is not in the register.", never another woman's record; ignored when our name matcher
  found her; only accepted when it is 1-3 words she actually said: the model once put its own notes there).
  A negated sign the model missed is repaired as `no_signs`. "2 Lakshmi and Saritha" -> "2: Lakshmi …".
  Live (9 + 2 questions, once): all right against the register. No new no-key Ask rules.
- People list: a pregnant woman's month is the month now (last said, moved on), the same as Ask; before,
  a visit without a month fell back to the registration month. Mothers and children keep the month said.
- Phone: "register full" (300 people / 3000 visits) said "That was too long"; now its own message in all
  six languages. Print page date in IST (it used UTC: wrong between 00:00 and 05:30 IST).
  `/api/incentive?month=9999-12` was a 500; years outside 1900–2099 are a 422.
- e2e/m3.py read people without the browser's cookie (a different sandbox): now through the page.
- Known no-key limits (left as they are, by decision: no new rules): "is Padma high risk?" answers the
  high-risk list, "did Meena get iron?" lists everyone who got iron, "who did I visit yesterday?" answers
  today, "Who got iron in November?" ignores the month, Telugu-script villages are not read.

## Done (13 Dec 2026, morning): end-to-end verification

- Fresh clone of the public repo, `docker compose up --build`, no keys: acceptance 8/8. With `DEMO_SANDBOX=on`:
  acceptance, ask, claim, dictionary, flow, later, m3, m4, m6, offline, offscript, pair, space all pass.
  Live site matched HEAD (same built assets). No secrets in git history; i18n/readback/lexicon keys match in all 6 languages.
- Fix: the sandbox id and tag checks used `match` with `$`, which also accepts a trailing newline (a quoted
  cookie can carry `\012`). Now `fullmatch`, with a test. pytest **957 pass** (decks still say 956).

## Done (13 Dec 2026, finale day): phone polish

- The sideways chip rows (Today quick actions, Ask questions, People filters) hide their scrollbar (`.no-scrollbar` in `index.css`). Mobile browsers flashed one on first open, over the card borders above; the right-edge fade still says "more".
- The dark theme switch is only in the Me sheet now. The ASHA app footer no longer has the moon button. The ANM dashboard and the landing page keep theirs, because neither has a settings sheet.
- Checked at 360 px (Playwright, no keys): no page-level sideways overflow on /app, /app/ask, /app/people; chip rows still scroll; no toggle in any app footer; the Me sheet switch is there.

- People search has a mic inside the field (`components/VoiceSearch.tsx`): tap, say a name, and it fills the search in her first language (the server then matches by sound). A second tap stops early. Silence or a blocked mic shows the usual message and keeps the old search. Hidden where the browser has no speech recognition. A monochrome clear button replaces Chrome's blue one. New strings `people_say`, `people_clear` in all six languages. Checked with a fake recognizer at 360 px (లక్ష్మి → the two Lakshmis; silence → "ఏమీ వినపడలేదు"); `e2e/offline.py` passes.

- Checked against the official finale rules page: README opens with who the user is, what we built vs. what comes from APIs, and what happens if a service fails (the three questions mentors are told to ask). The landing page's deck (`frontend/public/bol-register-deck.pdf`) is now the current Round 2 deck (957 tests; Risks slide says what we don't know yet).

- Polish sweep (e2e/shots.py, every screen at 360/390/768/1366, light and dark, no keys): no console errors, no sideways page overflow. The Ask and People chip rows now fade at the right edge like Today's, since their scrollbar is hidden.

## Next (finale day, Sun 13 Dec 2026)

- State at the end of 12 Dec night: pytest **956 pass**; e2e on a no-key build all pass (acceptance 8/8, ask,
  claim, dictionary, flow, later, m3, m4, m6, offline, offscript, pair, space); keyed live checks done with
  few calls. Decks rebuilt with 956 (finale kit `~/Projects/demo/finale`, day folder `~/BolRegister-Finale`).
- Morning: deploy to Fly (the live site is behind main): `fly volumes create bol_data -r sin -s 1 -a bol-register`
  then `fly deploy --ha=false --remote-only`; open the site, ask one question.
- Laptop: `./demo.sh up` in `~/BolRegister-Finale`; status chip should read "Voice: Sarvam · Parser: LLM".
- During the 5-hour build: no-key Ask limits (see the 13 Dec section) are a known choice: no new Ask rules.

## Known issues

- LCP is 2.6–2.8 s in Lighthouse's slow-4G simulation (target 2.5 s; FCP 0.9 s): the main text is drawn by the script, so only prerendering the first screen would bring it under. Not done.

- No ESLint config in `frontend/`, so the `eslint-disable` comments are inert and lint never runs (found 12 Dec; left as is).

- Left as is (audit polish): the confirm sheet's ~150 ms cross-fade shows Today's text through it; ANM chart bars are 17 px wide on a phone (tap targets for a tooltip only; the same numbers are in the table).
- Incentive rates are sample values; per-ASHA attribution of visits does not exist yet (one ASHA per demo).
- The claim early in a month is small (rolling dates spread the sample visits over the last 70 days).
- Offline: lazy screens need the service worker's first install online (it precaches every chunk then); before that, the fallback screen shows.

- Keyed e2e: the first run right after a rebuild can be slow (cold Bulbul cache), so `e2e/m4.py` waits up to 30 s for the card to close after a high-risk save.
- Not verified with a real microphone or phone in keyed mode either; the fake-mic run exercised the real MediaRecorder → Sarvam path.
- Starlette prints a deprecation warning that TestClient wants `httpx2`; harmless for now.
- **Not verified with a real microphone yet:** hold-to-talk, auto-listen after read-back, the restart-while-held path, the level meter on Android Chrome. Headless Chrome has no speech recognition or TTS voices, so the e2e run exercised the samples/typed path and the "no voice → large text + tone" path. To check on a phone: Chrome on Android over HTTPS (tunnel), then hold and speak the golden sentence.
- ta/kn/ml lexicons were written without a native-speaker review. Fused tens+unit number words are covered for dates (21–31) and common BP/weight values (x5); other fused forms (e.g. ಐವತ್ತಮೂರು = 53) are not yet listed. Spaced forms ("ಐವತ್ತು ಮೂರು") always work.
- Read-backs show names in Latin when the stored name is in another script (e.g. a Telugu name read back in Tamil).

## Decisions

- **Redesign (27 Nov, per chat):** pure monochrome palette (chosen from a preview of four), landing at `/` with the app at `/app`, self-hosted ALTCHA human check, breathing orbs for every speaking/listening moment. The saved tick is ink, not green.
- **Human check scope:** only writes are guarded. Reads stay open (fake data), and the check never blocks the offline queue: a 403 keeps the visit waiting.
- **Samples sheet closes after a pick** so the result is visible; the e2e scripts reopen it.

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
- **Live deployment (changed 27 Nov): a Docker host, not Vercel.** The same image everywhere (no drift between the judges' Docker run and the live site), and an always-on server suits uploads, 2–15 s Sarvam calls and offline retries. No India region on Fly.io, Render or Railway, and Neon has no Mumbai region either (checked 27 Nov). So: Fly.io Singapore, with SQLite on a volume or Supabase Postgres in Mumbai (`ap-south-1`) via `DATABASE_URL`.
- **Risk rule (decided 27 Nov):** keep systolic ≥ 140 OR diastolic ≥ 90. The golden 130/90 is already high risk; acceptance test 4 reworded in CLAUDE.md.
- **Languages (decided 27 Nov):** the South Indian languages (te, ta, kn, ml) + hi + en get the full parser now; other Indian languages later if time allows. Onboarding (M6) lists all and lets her order up to 3; voice uses her first language, then the next.
- **Voice UX:** a press shorter than 400 ms is a tap and listens until she stops talking; a longer press is hold-to-talk. Auto-listen after a read-back only happens when the visit itself was spoken (samples and typing never trigger a mic prompt). While the card is open the floating mic hides and 🎤 సరిచేయండి becomes the mic. "Please say it again" messages float just above the mic.
- **Today after saving:** a visit closes that person's due item. High-risk and unconfirmed visits from today stay on top (red/amber) so "Tell the ANM" stays visible. Normal ones move to "Visited today" at the bottom.
- **Team:** taumoeba (solo), Bathala Harshavardhan Reddy.
- **Per-language lexicons** (`lexicon/lang/<code>.json`), selected by the ASHA's languages. English is always on because ASHAs mix English words in. Romanized Telugu/Hindi live in their language's file.
- **Next-visit date** = the next occurrence strictly after today (saying "27th" on the 27th means next month). "కల్/कल" followed by "से/నుండి/since" is not treated as a date ("since yesterday").
- **A danger sign followed by a negator** ("వాపు లేదు", "no bleeding", "सूजन नहीं") is not recorded.
- **Medicines**: the verb after a group of medicines decides given/not given; otherwise the verb before ("refused iron"); otherwise given, with lower confidence.
- **Visit type**: newborn words → newborn, pregnancy words or month → anc, otherwise from the person's category (pregnant→anc, mother→pnc, child→newborn), else general.
- **Status chip text** stays English (it is a technical indicator for judges).
- **New people (M3):** relation and category are never guessed. If she did not say a relation it stays empty (the ANM can add it). Category is `pregnant` only when a month was said, otherwise `other` (new value, alongside pregnant/mother/child).
- **Ask answers (M4):** "tomorrow" means items due exactly tomorrow (not overdue ones, which "today" already covers). At most 5 names are spoken so the reply stays under ~10 s; the cards show all.
- **ANM dashboard (M4)** is English and has no login. CSV leaves out the verbatim transcript (privacy; the register does not need it).
- **Effects must not return values** (M4): in current Chrome `scrollIntoView()` returns a Promise, and an arrow-bodied `useEffect` handed it to React as a "cleanup" → "l is not a function". Use block bodies.
- **Sarvam (M5, measured live):**
  - LLM model: `sarvam-105b-conversations` (~1 s, correct) instead of `sarvam-105b` (9 s+ or timeouts).
  - Merge: rules first, the LLM fills gaps. The LLM misread "20వ తేదీ" as 30 Nov, and wrote "by" for "बाय".
  - STT MIME: Sarvam rejects `audio/webm;codecs=opus` but accepts `audio/webm`, so the server strips MIME parameters.
  - TTS: MP3, ~2.5× smaller than WAV at the same speed.
  - Short answers on the card use only the browser recognizer and the rules: instant, no network round trip.
- **Offline queue (M3):** localStorage instead of IndexedDB. It is simpler, survives a reload, and is enough for a few pending visits. Items are deleted as soon as the server has them. A queued *spoken* visit reopens its card by itself only when the flow is idle and the item is at least 8 s old, so it never interrupts her and a failing server is not hammered.
