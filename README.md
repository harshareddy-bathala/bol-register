# Bol-Register

**Speak the visit. The register writes itself.**

Bol-Register is a voice-first register for ASHA workers, India's village health workers. After a home visit, the ASHA holds one big button and speaks the visit in her own language, often mixed with English: *"లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ"*. The app turns that into a structured register entry, reads it back to her in Telugu, and saves it only when she says "అవును" (yes). It also tells her whose houses are due today, puts high-risk mothers on top in red, and gives her supervising ANM nurse a dashboard with a visits table, a high-risk list, printable register pages and CSV export.

Built for the Scaler HackOS × Wispr "India Runs on Voice" hackathon (Round 2, Healthcare access).

> **Status:** the voice loop works end to end with no keys: speak, type or tap a sample → confirm card → read-back → yes saves → Today and the person's timeline update. The ANM dashboard and keyed Sarvam providers are in progress (see [PROGRESS.md](PROGRESS.md)).

## Quick start (no keys needed)

```bash
git clone https://github.com/harshareddy-bathala/bol-register.git
cd bol-register
docker compose up --build
```

Then open **http://localhost:8000** (ASHA app). The ANM dashboard is at http://localhost:8000/anm.

That's all. The app works fully with **no API keys**: browser speech and a built-in rule-based parser. The header chip shows the active mode: `Voice: browser · Parser: built-in`.

To start over with fresh sample data: `docker compose down -v && docker compose up --build`.

## Languages

The built-in parser fully understands **Telugu, Tamil, Kannada, Malayalam, Hindi and English**, as well as the English words ASHAs mix in (BP, months, tablets, checkup), whether written in Latin or in the regional script. During onboarding the ASHA picks her languages in order, and the app listens for those first. Adding a language is one lexicon file (`backend/app/parser/lexicon/lang/<code>.json`), one read-back file (`backend/app/templates/readback/<code>.json`) and one UI file (`frontend/src/i18n/<code>.json`).

## Which browser

- **Chrome or Edge** for voice (they have the Web Speech API).
- The "Try a sample" panel and "Type instead" work in every browser, Firefox included.

## Try it in 2 minutes

1. Open http://localhost:8000. Today's houses are listed, with the high-risk mother (red) on top.
2. Hold the big mic (Chrome/Edge) and say, or open **Try a sample** and tap:
   *"లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ"*
3. There are two Lakshmis, so the app asks *"రమేష్ భార్య లక్ష్మి ఆ?"*. Say "అవును" or tap the right one.
4. The card shows month 8, BP 130/90, iron given and next date the 20th, and it is read back in Telugu. 130/90 meets the prototype high-risk rule, so the card is red.
5. Say a correction such as *"కాదు, BP నూట నలభై"*: only BP changes. Then say "అవును" or tap ✔. It saves and appears on Today; tap it for her timeline.
6. Try the **garbled** sample: "సరిగ్గా వినపడలేదు, మళ్ళీ చెప్పండి" and nothing is saved. Also try the Hindi, Tamil, English and romanized samples.
7. Try the **new name** sample (సుజాత is not in the register): the app asks *"సుజాత కొత్త వాళ్ళా?"* (someone new?). Say "అవును", add *"రాజు భార్య"* if you like, say "అవును" again, and she is added and the visit continues. Saying *"కొత్త పేరు, గీత, రాజు భార్య"* adds a person without a visit. A visit with no name gets *"ఎవరి ఇంటికి వెళ్ళారు? పేరు చెప్పండి."*, which asks for the name only and keeps the rest.
8. Tap **❓ రేపు ఎవరి ఇంటికి వెళ్లాలి?** (or hold the mic and ask it): the app says *"రేపు 4 ఇళ్ళు: …"* and shows those houses as cards, high risk first. The answer comes only from the register. The **ప్రశ్నలు** (questions) screen keeps a chat-style list of what she asked.
9. Open http://localhost:8000/anm (the ANM nurse's dashboard). It shows the high-risk list on top, including the visit you just saved, then the visits table with filters (high risk only, date range) and **Export CSV**. Click a name for a printable register page. **Reset demo data** in the footer restores the sample data.
10. Turn the network off (DevTools → Network → Offline) and tap a sample: it is kept on the phone as an amber "waiting" card and opens again by itself when the network is back. A visit confirmed while offline is saved on the phone and sent automatically later.

No microphone? Use the samples, or **Type instead (testing)**, which also works for answers on the card.

## Optional keys (better quality, never required)

Copy `.env.example` to `.env` (or export the variables in your shell) and fill in what you have:

| Variable | What it improves |
|---|---|
| `SARVAM_API_KEY` | One key, three upgrades: Sarvam **Saaras v4** speech-to-text (code-mix, 23 Indian languages), **Bulbul** read-back voice, and the **sarvam-105b-conversations** LLM (Sarvam's fast real-time model) that extracts visit fields as strict JSON. Each falls back to the built-in mode on any error. New Sarvam accounts get free credits. |
| `SARVAM_LLM_MODEL` | Optional; a different Sarvam chat model for the extractor (default `sarvam-105b-conversations`) |

If a key is missing or a keyed provider fails, the app falls back to the no-key mode and says so in the status chip (e.g. `Parser: built-in (LLM failed)`).

How the keyed mode works:
- **Speech.** While she holds the mic, the browser still shows live text, and the audio is also recorded (WebM/Opus) and sent to Saaras v4 in code-mix mode. Sarvam's transcript wins; if Sarvam fails, the browser's is used. With a key, voice also works in browsers without speech recognition, such as Firefox.
- **Read-back.** Bulbul (`bulbul:v3`, a female voice, MP3) reads it back. Repeated sentences are cached on the server.
- **Understanding.** The built-in parser always runs. The LLM fills in only what the parser missed, and an LLM value is kept only if its words really occur in what she said; then the same checks run. In testing, the LLM once read "20వ తేదీ" as 30 Nov, so the parser's values win. Short answers on the card ("అవును", "కాదు, BP …") stay on the built-in parser and the browser's recognition, because they must be instant.
- **Second language.** If nothing usable is heard twice, the same recording is sent to Sarvam again in her second language before the app suggests switching.

## Architecture

```
 Phone / browser (React + Vite + Tailwind)
   ├─ Web Speech API (STT, te-IN / hi-IN / en-IN)   ← no-key default
   ├─ speechSynthesis (read-back)                    ← no-key default
   └─ fetch /api/*
          │
 FastAPI (one container, port 8000)
   ├─ /api/health, /api/today, /api/profile, ...
   ├─ rule-based parser (numbers, dates, names, intents; JSON lexicons)
   ├─ providers: SpeechToText / TextToSpeech / VisitExtractor (Sarvam, LLM when keyed)
   ├─ risk rules
   ├─ serves the built React app (SPA fallback)
   └─ SQLite on a named Docker volume (/data/bol-register.db)
```

## Folder guide

```
backend/app/main.py        FastAPI app + static serving
backend/app/routes/        API routers (health, profile, today, ...)
backend/app/models.py      SQLite tables (SQLModel)
backend/app/seed.py        fake sample data, dates relative to today (IST)
backend/app/parser/        rule-based parser + lexicons
backend/app/providers/     STT / TTS / LLM providers with no-key behaviour
backend/tests/             pytest
frontend/src/pages/        screens (Today, Anm, ...)
frontend/src/components/   shared UI (Header, StatusChip, DueCard, MicButton)
frontend/src/i18n/         te.json, hi.json, en.json: every UI string
Dockerfile                 multi-stage: Node builds the UI, Python serves API + UI
docker-compose.yml         one service, port 8000, named volume, optional keys
```

## Running tests and dev servers

End-to-end (samples path, real Chrome) against a fresh `docker compose up`:
`uv run --with playwright python e2e/flow.py /tmp/shots` (golden sample, save, garbled, Hindi, correction) and
`uv run --with playwright python e2e/m3.py /tmp/shots` (new / unknown / missing name, offline parse and offline save) and
`uv run --with playwright python e2e/m4.py /tmp/shots` (questions, correction to 140/90 → red on `/anm`, filters, CSV, print page as PDF, demo reset).
Keyed mode: `uv run --with playwright python e2e/m5.py keyed /tmp/shots http://localhost:8000 speech.wav`. Chrome's fake microphone plays `speech.wav` (any spoken visit, 16–48 kHz WAV), so hold-to-talk → Sarvam STT → LLM → Bulbul runs with no person present. `… m5.py badkey …` against a server started with `SARVAM_API_KEY=invalid` checks every fallback.

```bash
# Backend tests (Python 3.12)
cd backend
python3.12 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q

# Backend dev server
.venv/bin/uvicorn app.main:app --reload --port 8000

# Frontend dev server (proxies /api to :8000)
cd frontend && npm install && npm run dev
```

## Testing on a phone

Browsers only allow the microphone on `https://` or `localhost`. To test on a phone, use the live link (Vercel, coming in M6), or run a tunnel such as `cloudflared tunnel --url http://localhost:8000` and open the https URL it prints.

## Known limitations

- The ANM dashboard is in English only and shows every ASHA's visits (there is one seeded ASHA; no login or per-ASHA filter in the prototype).
- A person stays flagged high risk until reviewed; there is no "reviewed" action yet.
- Keyed mode needs the network for every visit; on a weak signal the built-in mode is faster.
- The offline queue lives in the phone's localStorage (not IndexedDB). It holds what she said until the server has it, then deletes it.
- Browser speech voices vary: many desktops have no Telugu voice, so the read-back is then shown large with a short tone.
- Tamil/Kannada/Malayalam visits are understood and read back, but card labels are in English until the UI translations land.

## Privacy and safety

- **All data is fake sample data.** No real people.
- Browser speech recognition (Chrome/Edge) may send audio to the browser vendor's servers. A production version would use India-hosted speech providers.
- With a Sarvam key, the recorded audio, the transcript and read-back text go to Sarvam AI (an Indian provider). Nothing is stored by the app beyond the saved visit; audio is never stored. The server logs only the kind of failure (e.g. "ReadTimeout"), never content.
- No location tracking, no analytics, and no health data in notifications or logs (the server runs with access logs off).
- **Risk thresholds are for this prototype only** (BP ≥ 140/90 or any danger sign). They must be reviewed against MoHFW guidance by a clinician before any real use. The app never diagnoses or suggests medicines; it only records and flags.

## Team

**taumoeba** (solo): Bathala Harshavardhan Reddy

The code was written during the hackathon with AI-assisted coding (Claude Code) and Wispr Flow dictation.
