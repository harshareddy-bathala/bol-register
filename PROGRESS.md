# PROGRESS

Deadline: Mon 30 Nov 2026, 23:59 IST.

## Milestones

| M | Scope | Est. h | Status |
|---|---|---|---|
| M0 | Skeleton, seed, Today screen, status chip, Docker, repo | 3 | **Done** (27 Nov) |
| M1 | Parser + `/api/parse` + readback + risk, 50+ tests | 7 | Next |
| M2 | Voice loop: hold-to-talk, samples, confirm card, TTS, save | 6 | |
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

## Next (M1)

- `parser/numbers.py`, `dates.py`, `intents.py`, `extract.py`, finish `names.py` (rapidfuzz scoring, relation disambiguation), `lexicon/*.json`.
- `readback.py`, `risk.py` (move `_risk_reasons` out of seed.py), `POST /api/parse`.
- `tests/test_parser.py` with 50+ cases (section 7.6).

## Known issues

- Seed relation names are Latin only, so Telugu cards read "Suresh భార్య". Consider adding a `relation_name_native` display field or transliterating in M6.
- Starlette prints a deprecation warning that TestClient wants `httpx2`; harmless for now.
- The mic button is disabled until M2.

## Decisions

- **Layout additions** (vs CLAUDE.md suggestion): `app/routes/` (one router per area, keeps main.py small), `app/config.py`, `app/timeutil.py`, `app/providers/status.py`; frontend `src/components/`, `src/api/`. CLAUDE.md updated.
- **Timezone:** "today" = Asia/Kolkata via zoneinfo + `tzdata` pip package (slim image has no system tz db).
- **DB path:** `DATABASE_PATH` env (Docker `/data/bol-register.db`). Seed only when empty.
- **ORM:** SQLModel; JSON lists use `sa_column=Column(JSON)`.
- **Risk reasons** are stored as codes (`bp_high`, `swelling`, …) and translated in i18n.
- **LLM "key set"** means `LLM_API_KEY` and `LLM_MODEL` are both non-empty. A whitespace-only key counts as unset.
- **TypeScript 7.0.2** (the native compiler; matches the current create-vite template). `tsc -b` passes.
- **Uvicorn runs with `--no-access-log`** so no request paths or health data end up in logs.
- **Status chip text** stays English (it is a technical indicator for judges).
