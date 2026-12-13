# Bol-Register

**Speak the visit. The register writes itself.**

Bol-Register is a voice-first register for ASHA workers, India's village health workers. After a home visit, the ASHA holds one big button and speaks the visit in her own language, often mixed with English: *"లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ"*. The app turns that into a structured register entry, reads it back to her in Telugu, and saves it only when she says "అవును" (yes). It also tells her whose houses are due today, puts high-risk mothers on top in red, and gives her supervising ANM nurse a dashboard with a visits table, a high-risk list, printable register pages and CSV export.

Built for the Scaler HackOS × Wispr "India Runs on Voice" hackathon (Round 2 and the finale, Healthcare access).

**Live demo:** https://bol-register.fly.dev (landing page at `/` → ASHA app at `/app`, ANM dashboard at `/anm`).
**Demo video:** https://youtu.be/nHQr-iJVI58 · **Pitch deck:** [PDF](frontend/public/bol-register-deck.pdf) (also served at https://bol-register.fly.dev/bol-register-deck.pdf; both links are set in `frontend/src/components/landing/links.ts`). Fake sample data. The live link runs **with a Sarvam key** (Saaras speech-to-text, Bulbul voice, Sarvam LLM), so hold-to-talk works in any browser on a phone; the header chip shows `Voice: Sarvam · Parser: Sarvam LLM`. A fresh `docker compose up` runs with **no keys** (browser voice + built-in parser), and the live app falls back to that by itself if Sarvam fails.

> **Status:** feature-complete prototype. The final acceptance test passes on a fresh clone with no keys (`e2e/acceptance.py`). Optional Sarvam providers are live-tested. See [PROGRESS.md](PROGRESS.md) for details and known issues.

## In one minute: who it is for, what we built, what if a service fails

- **Who the user is.** An ASHA worker: a village woman with school-level education and a basic Android phone. She speaks Telugu (or Hindi, Tamil, Kannada, Malayalam) mixed with English words, at a doorstep, with her hands busy. Her supervisor, the ANM nurse, uses the dashboard.
- **What we built ourselves.** The understanding layer: spoken numbers, dates, names matched by sound, denial ("did not give iron"), corrections by voice ("no, BP 140") and questions, in 6 languages, with read-backs from our own templates. Also the voice flow (listen → read back → "yes" → save), the risk flags, the ANM dashboard, the referral loop back to her phone, the monthly incentive claim, offline sending, and one private sample register per visitor. 957 automated tests, plus 160 off-script sentences we wrote to break it (0 wrong saves).
- **What comes from outside.** Speech to text and the read-back voice: the browser's own (free, the default) or Sarvam Saaras and Bulbul with a key. Sarvam's LLM is optional: it can read a visit or a free question, but our code checks every value it gives, and it never chooses who is in an answer.
- **If the voice or AI service fails.** No key: browser voice plus our own parser run the whole app (that is the default). The LLM is slow, fails or goes over budget: our rules answer at once, and the header chip says so. Paid voice fails: browser voice; with no voice for her language, the read-back shows large with a tone. No signal: her words wait on the phone and are sent later. Nothing is ever saved without her "yes".

## For judges: what was promised in Round 1, and where it is

| Round 1 promise | Where to see it |
|---|---|
| One big button; speak the visit in Telugu + English | Hold the orb on Today, or **Try a sample** → golden Telugu sentence |
| Read back in her language; saved only on "అవును" | The confirm sheet; nothing is saved without yes |
| Correct one field by voice ("కాదు, BP నూట నలభై") | Say or type it on the card: only BP changes |
| High risk (BP ≥ 140/90 or a danger sign) → "tell the ANM today" | Red card + spoken warning; the mother tops the ANM high-risk list |
| "రేపు ఎవరి ఇంటికి వెళ్లాలి?" | The question chip on Today, or the Ask tab |
| **Ask anything about her register** ("Lakshmi's last BP?", "how many pregnant women?", "who is overdue?") | Ask tab: speak or type. With the Sarvam key (the live link) the Sarvam LLM turns the question into a search (village, tablets, signs, dates, risk, month), our code runs it on her register and finds exactly who matches, and the LLM only words that list in her language; the people show as cards. A name not in her register gets "not in the register". With no key, rules answer the common questions (who is due, overdue, high risk, one person's last visit, who got a tablet). It never gives medical advice |
| **Say it once, fill many registers** | After saving: "Said once — filled in 6 registers". ANM → Visits → register tabs (ANC, medicines, PNC & newborn, immunisation) |
| **Monthly incentive claim fills itself** | Ask "ఈ నెల నా incentive ఎంత?" (chip on Today), the Me tab, ANM → ASHAs (claim + CSV). Confirmed visits only; **sample rates** |
| Names matched by sound; **personal dictionary** | Laxmi = Lakshmi = లక్ష్మి. A name it didn't know, once she says who she meant, is understood next time (Me → "Names I learned") |
| Noise / low confidence → "మళ్ళీ చెప్పండి", save nothing | The garbled sample; low browser STT confidence does the same |
| **Works offline**, syncs later | Installable app (manifest + service worker): opens with no signal, shows the last due list, and queued visits are sent when signal returns |
| ANM dashboard: table, high-risk list, printable register, Excel export | `/anm` |
| Starts with no keys | `docker compose up --build`; Sarvam is optional and falls back automatically |

The live demo's sample data follows the calendar (`DEMO_ROLLING`), so there are always houses due today and tomorrow, whatever day you open it.

## Quick start (no keys needed)

```bash
git clone https://github.com/harshareddy-bathala/bol-register.git
cd bol-register
docker compose up --build
```

No `.env` is needed. It works the same on Linux, macOS and Windows (Docker Desktop): `.gitattributes` keeps every file LF, so Git for Windows' default `core.autocrlf=true` no longer breaks the container's entrypoint.

Then open **http://localhost:8000**. The landing page (`/`) says what this is, the problem, why voice, how it works, what it depends on and the pilot targets, and has two doors: **Try a visit** (the ASHA app at `/app`) and **See the ANM dashboard** (`/anm`). Both go through a one-tap **human check** first ("I'm not a robot", about a second); after that the browser goes straight in until the browser session ends (at most 12 hours).

That's all. The app works fully with **no API keys**: browser speech and a built-in rule-based parser. The header chip shows the active mode: `Voice: browser · Parser: built-in`.

The first visit in a browser opens a short, **voice-guided onboarding**. The orb speaks each step in her language, with a replay button:
1. welcome
2. pick up to 3 languages in order (tapping a tile says its name; the screen switches to the first one)
3. a mic check that teaches hold-to-talk
4. name and village, typed or spoken
5. one practice visit, said or tapped

Three one-time hints on Today follow. Tap **Skip** to use the sample ASHA (Saraswathi, Telugu · Hindi · English).

The app is **light by default**; the moon button in any footer (or **Me → Dark theme**) switches to dark, and the browser remembers it.

To start over with fresh sample data: `docker compose down -v && docker compose up --build`.

### Human check (bot check), no keys

The check is self-hosted [ALTCHA](https://altcha.org) proof-of-work: the server signs a small puzzle, the browser solves it in a web worker, the server verifies it once (replays are refused) and sets a signed, HttpOnly session cookie. There is no third party, no tracking cookie and no key to set. Every API **write** (parse, visits, people, profile, ask, speech, demo reset) needs the cookie, which protects the live demo's data and any Sarvam credits from scripts; reads stay open because the data is fake. `HUMAN_CHECK=off` turns it off (e.g. for local scripts); `HUMAN_CHECK_SECRET` optionally fixes the signing secret (otherwise a random one is kept next to the SQLite file).

## Languages

The built-in parser fully understands **Telugu, Tamil, Kannada, Malayalam, Hindi and English**, as well as the English words ASHAs mix in (BP, months, tablets, checkup), whether written in Latin or in the regional script. During onboarding the ASHA picks her languages in order, and the app listens for those first. Adding a language is one lexicon file (`backend/app/parser/lexicon/lang/<code>.json`), one read-back file (`backend/app/templates/readback/<code>.json`) and one UI file (`frontend/src/i18n/<code>.json`).

## Which browser

- **Chrome or Edge** for voice (they have the Web Speech API).
- **On a laptop:** hold **Space** anywhere to talk and let go to stop, or click the circle once (it listens until you pause, or press **Stop**). Esc cancels.
- The "Try a sample" panel and "Type instead" work in every browser, Firefox included.

## Try it in 30 seconds

1. Open http://localhost:8000 and tap **Try a visit — 30 s**, then **I'm not a robot**.
2. Tap **Skip — use the sample ASHA**. Today opens with the samples already showing.
3. Tap the first sample (Telugu + English, two Lakshmis), pick a Lakshmi, and tap **Yes / అవును**. Or, in Chrome or Edge, hold the orb and speak.

It runs with no keys, on fake sample data only.

## Try it in 2 minutes

1. Open http://localhost:8000, tap **Try a visit**, then **I'm not a robot**. Tap **Skip** on the first-run screen (or pick your languages). Today's houses are listed, with the high-risk mother (red) on top; after Skip the samples sheet is already open.
2. Hold the breathing orb (Chrome/Edge) and say, or tap **Try a sample** beside it and pick:
   *"లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ"*
3. There are two Lakshmis, so the app asks *"రమేష్ భార్య లక్ష్మి ఆ?"*. Say "అవును" or tap the right one.
4. The card shows month 8, BP 130/90, iron given and next date the 20th, and it is read back in Telugu. 130/90 meets the prototype high-risk rule, so the card is red.
5. Say a correction such as *"కాదు, BP నూట నలభై"*: only BP changes. Then say "అవును" or tap **అవును**. It saves and appears on Today; tap it for her timeline.
6. Try the **garbled** sample: "సరిగ్గా వినపడలేదు, మళ్ళీ చెప్పండి" and nothing is saved. Also try the Hindi, Tamil, English and romanized samples.
7. Try the **new name** sample (సుజాత is not in the register): the app asks *"సుజాత కొత్త వాళ్ళా?"* (someone new?). Say "అవును", add *"రాజు భార్య"* if you like, say "అవును" again, and she is added and the visit continues. Saying *"కొత్త పేరు, గీత, రాజు భార్య"* adds a person without a visit. A visit with no name gets *"ఎవరి ఇంటికి వెళ్ళారు? పేరు చెప్పండి."*, which asks for the name only and keeps the rest.
8. Tap **రేపు ఎవరి ఇంటికి వెళ్లాలి?** (or hold the mic and ask it): the app says *"రేపు 4 ఇళ్ళు: …"* and shows those houses as cards, high risk first. The answer comes only from the register. The **ప్రశ్నలు** (questions) tab keeps a chat-style list of what she asked; hold its orb to ask by voice there. Other questions work too: *"లక్ష్మి BP ఎంత?"* answers for both Lakshmis, *"హై రిస్క్ ఎవరు?"* lists who is high risk. With a Sarvam key any other question about her register goes to the LLM ("which pregnant women in Rapthadu got calcium?", "who did not get iron tablets?", "whose BP is above 140?", "who will deliver soon?"), marked "Sarvam LLM · from your register only". The LLM never picks the people: it writes a search, our code finds who matches (`app/ask_select.py`), and the LLM only phrases the answer; code checks every name is said (`app/providers/ask_plan.py`).
9. The **వ్యక్తులు** (People) tab lists everyone she looks after, grouped by village, high risk first, with search in either script ("laks" or "లక్ష్మి") and filters. A person's page shows a pregnancy progress bar, a BP trend with the 140/90 lines, and her visits.
10. Open http://localhost:8000/anm (the ANM nurse's dashboard; on a phone it becomes stacked cards). It shows:
    - counts and a 14-day visits chart (high risk in red), and why mothers are high risk
    - the high-risk list, including the visit you just saved
    - a due board (overdue / today / tomorrow)
    - the visits table (sort by any column, search, date presets, high risk only, **Export for Excel (CSV)**), with **register tabs**: the same visits as the ANC register, medicines, PNC & newborn and immunisation registers
    - villages and ASHAs, with each ASHA's **incentive claim** this month (and its CSV)

    Click any name for a **quick look** (risk, BP trend, visits) and the printable register page. **Reset demo data** (sidebar, or the top bar on a phone) restores the sample data.
11. Ask **"ఈ నెల నా incentive ఎంత?"** (the ₹ chip on Today, or say it): her claim for this month, built from confirmed visits only, with unconfirmed visits shown as pending. Rates are **sample rates** in `backend/app/templates/incentive.json`; real ASHA incentive rates are set by NHM and each state.
12. Teach it a name: type *"సుమలతకి ఆరు నెలలు, బీపీ నూట పది బై డెబ్బై"*, tap **✖ కాదు, వేరే పేరు**, say *"పద్మ"*, and save. The saved sheet says what it learned; say the same sentence again and it goes straight to Padma. **Me → Names I learned** lists it.
13. Turn the network off (DevTools → Network → Offline) and tap a sample: it is kept on the phone as an amber "waiting" card and opens again by itself when the network is back. A visit confirmed while offline is saved on the phone and sent automatically later. The app is installable (Chrome → "Add to home screen"), and once opened it loads with no network at all, showing the last due list.

No microphone? Use the samples, or **Type instead (testing)**, which also works for answers on the card. Typed text in another of her scripts (e.g. Devanagari) runs that visit in that language.

## Optional keys (better quality, never required)

Copy `.env.example` to `.env` (or export the variables in your shell) and fill in what you have:

| Variable | What it improves |
|---|---|
| `SARVAM_API_KEY` | One key, three upgrades: Sarvam **Saaras v4** speech-to-text (code-mix, 23 Indian languages), **Bulbul** read-back voice, and the **sarvam-105b-conversations** LLM (Sarvam's fast real-time model) that extracts visit fields as strict JSON. Each falls back to the built-in mode on any error. New Sarvam accounts get free credits. |
| `SARVAM_LLM_MODEL` | Optional; a different Sarvam chat model for the extractor (default `sarvam-105b-conversations`) |
| `DATABASE_URL` | Optional Postgres (e.g. a managed database for a hosted demo). Empty = SQLite on the Docker volume. `/api/health` shows which one is in use. |

If a key is missing or a keyed provider fails, the app falls back to the no-key mode and says so in the status chip (e.g. `Parser: built-in (LLM failed)`).

How the keyed mode works:
- **Speech.** While she holds the mic, the browser still shows live text, and the audio is also recorded (WebM/Opus) and sent to Saaras v4 in code-mix mode. Sarvam's transcript wins; if Sarvam fails, the browser's is used. With a key, voice also works in browsers without speech recognition, such as Firefox.
- **Read-back.** Bulbul (`bulbul:v3`, a female voice, MP3) reads it back. Repeated sentences are cached on the server.
- **Understanding.** The built-in parser always runs. The LLM fills in only what the parser missed, and an LLM value is kept only if its words really occur in what she said; then the same checks run. In testing, the LLM once read "20వ తేదీ" as 30 Nov, so the parser's values win. Short answers on the card ("అవును", "కాదు, BP …") stay on the built-in parser and the browser's recognition, because they must be instant.
- **Second language.** If nothing usable is heard twice, the same recording is sent to Sarvam again in her second language before the app suggests switching.

## Architecture

```
 Phone / browser (React + Vite + Tailwind)   landing /  ·  ASHA app /app  ·  ANM dashboard /anm
   ├─ human check: ALTCHA widget (invisible) solves /api/human/challenge → signed cookie
   ├─ Web Speech API (live text; the STT without a key)
   ├─ MediaRecorder → /api/stt          (with a key: Sarvam Saaras v4, code-mix)
   ├─ /api/tts → audio, else speechSynthesis, else large text + tone
   ├─ voice state machine: idle → listening → processing → confirming → awaiting_answer → saved
   ├─ offline queue (localStorage), retried when the network is back
   └─ service worker: app shell cached, opens offline (the API is never cached)
          │  JSON over /api/*
 FastAPI (one container, port 8000)
   ├─ /api/parse ─ VisitExtractor: rule-based parser (numbers, dates, names, intents; JSON lexicons)
   │                └─ with a key: Sarvam LLM fills gaps, kept only if grounded in the transcript
   ├─ /api/visits (returns the registers filled), /api/beneficiaries, /api/today, /api/ask, /api/profile
   ├─ /api/incentive (+ CSV): her monthly claim from confirmed visits · /api/dictionary: names she taught it
   ├─ /api/anm/visits · /api/anm/high-risk · /api/anm/export.csv · /api/demo/reset
   ├─ /api/human/challenge · /api/human/verify · /api/human/status; writes need the cookie
   ├─ read-back templates per language · risk rules
   ├─ serves the built React app (SPA fallback)
   └─ SQLite on a named Docker volume (/data/bol-register.db)
```

## Folder guide

```
backend/app/main.py        FastAPI app + static serving
backend/app/routes/        API routers (health, profile, today, parse, visits, beneficiaries, ask, anm, voice, human)
backend/app/human.py       human check: ALTCHA puzzles, replay guard, signed session cookie
backend/app/models.py      SQLite tables (SQLModel)
backend/app/seed.py        fake sample data, dates relative to today (IST)
backend/app/parser/        rule-based parser + lexicons (lexicon/lang/<code>.json) + LLM merge
backend/app/templates/     read-back sentences per language (readback/<code>.json)
backend/app/providers/     STT / TTS / LLM providers with no-key behaviour
backend/tests/             pytest (parser, API, providers with Sarvam mocked)
frontend/src/pages/        screens: Landing, Onboarding, Today, People, Person, Ask, Anm, AnmRegisterPrint
frontend/src/components/   shared UI (Header, TabBar, ProfileSheet, StatusChip, PersonCard, MicButton, ConfirmCard, Coach, HumanCheck)
frontend/src/components/ui/          building blocks: Button, Card, Chip, Sheet, Skeleton, EmptyState, SectionTitle
frontend/src/components/landing/     landing sections, the drawn phone (PhoneFrame) and its mini app
frontend/src/components/onboarding/  voice-guided onboarding steps and the hold-to-talk orb
frontend/src/components/confirm/     confirm card parts: live caption, field tiles, saved moment
frontend/src/components/anm/         ANM dashboard: chart, due board, table, quick look, villages/ASHAs
frontend/src/components/motion/  the breathing Orb and MorphText (cube-motion)
frontend/src/components/illustrations/  Hairline line illustrations, loaded lazily
frontend/src/components/person/      pregnancy bar and BP trend
frontend/src/index.css     design tokens (monochrome, light + dark), orb CSS, view transitions
frontend/src/voice/        voice flow state machine, mic, recorder, read-back, offline queue
frontend/src/i18n/         te, ta, kn, ml, hi, en .json: every UI string
e2e/                       Playwright checks in real Chrome (acceptance.py = the final test)
Dockerfile                 multi-stage: Node builds the UI, Python serves API + UI
backend/entrypoint.sh      makes the SQLite folder writable, then runs as non-root
docker-compose.yml         one service, port 8000, named volume, optional keys
fly.toml, render.yaml      hosted deploys of the same image (see DEPLOY.md)
```

## Running tests and dev servers

Final acceptance test (CLAUDE.md section 17, no keys, real Chrome) against a fresh `docker compose up --build`:
`uv run --with playwright --with altcha --with tzdata python e2e/acceptance.py /tmp/shots` (tzdata is needed on Windows; without Chrome installed it uses Playwright's Chromium). It runs the 8 acceptance steps in order and prints PASS/FAIL for each.

More end-to-end checks:
`uv run --with playwright --with altcha python e2e/flow.py /tmp/shots` (golden sample, save, garbled, Hindi, correction) and
`uv run --with playwright --with altcha python e2e/m3.py /tmp/shots` (new / unknown / missing name, offline parse and offline save) and
`uv run --with playwright --with altcha python e2e/m4.py /tmp/shots` (questions, correction to 140/90 → red on `/anm`, filters, CSV, print page as PDF, demo reset).
`uv run --with playwright --with altcha python e2e/claim.py /tmp/shots` (saved sheet lists the registers filled, the incentive claim by voice, Me sheet, ANM claim and register tabs),
`… e2e/dictionary.py …` (a name taught once is understood next time), `… e2e/offline.py …` (manifest, service worker, offline reload shows the due list, a sample said offline waits and reopens).
`uv run --with playwright --with altcha python e2e/m6.py /tmp/shots http://localhost:8000 axe.min.js` (onboarding, Tamil UI, and an axe-core WCAG 2 A/AA scan of every screen; get `axe.min.js` with `npm pack axe-core`).
Keyed mode: `uv run --with playwright --with altcha python e2e/m5.py keyed /tmp/shots http://localhost:8000 speech.wav`. Chrome's fake microphone plays `speech.wav` (any spoken visit, 16–48 kHz WAV), so hold-to-talk → Sarvam STT → LLM → Bulbul runs with no person present. `… m5.py badkey …` against a server started with `SARVAM_API_KEY=invalid` checks every fallback.

```bash
# Backend tests (Python 3.12)
cd backend
python3.12 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q
# The same tests on Postgres (any empty database; tables are recreated per test)
TEST_DATABASE_URL=postgresql://user:pw@localhost:5432/test .venv/bin/python -m pytest -q

# Backend dev server
.venv/bin/uvicorn app.main:app --reload --port 8000

# Frontend dev server (proxies /api to :8000)
cd frontend && npm install && npm run dev
```

## Testing on a phone

Browsers only allow the microphone on `https://` or `localhost`. To test on a phone, use the live link https://bol-register.fly.dev, deploy your own (see below), or run a tunnel such as `cloudflared tunnel --url http://localhost:8000` and open the https URL it prints.

## Deploying (live link)

The same Docker image runs on a container host. One HTTPS URL serves the ASHA app, the ANM dashboard and the API. [DEPLOY.md](DEPLOY.md) has step-by-step instructions:
- Fly.io in Singapore with SQLite on a volume (`fly.toml`), or with Postgres in Mumbai (Supabase) via `DATABASE_URL`.
- Render as an alternative (`render.yaml`).

None of these hosts has an India region yet.

## Design

Premium, minimal and monochrome: ink on paper with hairline rules. Light by default, dark with the footer toggle. Colour only carries meaning: **red = high risk**, **amber = waiting / not confirmed**.

- **The orb.** One living element: the mic is a breathing orb. It breathes at rest, its halo follows the live mic level while she speaks, it shimmers while the app understands, and it ripples while the app reads back. It's pure CSS (only `transform` and `opacity` animate, no blur), so it stays smooth on low-cost Android phones.
- **Morphs.** Labels morph letter by letter (hold to speak → listening), sheets rise in and leave ([cube-motion](https://www.npmjs.com/package/cube-motion)), and pages morph with the View Transitions API: the landing orb becomes the app's mic, and a person's name flies from her card to her page. Everything respects *reduce motion*.
- **Type.** A premium face per script, all bundled: Instrument Serif for display, Geist for Latin UI and numbers, and Anek Telugu / Devanagari / Tamil / Kannada / Malayalam, one family drawn for all the Indian scripts. A phone downloads only the scripts on screen.
- **Illustrations.** Monochrome isometric line figures ([Hairline](https://www.npmjs.com/package/@lucasmarkes/hairline), MIT) on the landing page and the ANM dashboard, loaded lazily so they never slow the ASHA app.
- **Mobile first.** On a phone a tab bar (Today · Ask · raised orb · People · Me) keeps the orb under her thumb, with bottom sheets for everything else. Desktop has header links and two columns with the orb and samples in a side panel. The ANM dashboard has a sidebar on desktop and stacked cards on a phone.
- **Landing page.** A drawn phone plays a real visit in six languages; the problem sentence lights up as you scroll; step cards stack; the failure cases slide sideways; the dashboard tilts into place. These use CSS scroll timelines (Chrome/Edge; other browsers get the finished page) and pause when off screen, so a slow phone stays smooth.

## Known limitations

- The ANM dashboard is in English only and shows every ASHA's visits (there is one seeded ASHA; no login or per-ASHA filter in the prototype).
- A person stays flagged high risk until reviewed; there is no "reviewed" action yet.
- Incentive amounts use **sample rates** (`backend/app/templates/incentive.json`). Real ASHA incentives are set by NHM and each state and must replace that file before any real use.
- Demo dates roll forward each day (`DEMO_ROLLING=on`, so the sample due list never goes stale). A real deployment must set it to `off`.
- Keyed mode needs the network for every visit; on a weak signal the built-in mode is faster.
- The offline queue lives in the phone's localStorage (not IndexedDB). It holds what she said until the server has it, then deletes it.
- Browser speech voices vary: many desktops have no Telugu voice, so the read-back is then shown large with a short tone.
- The Tamil, Kannada and Malayalam lexicons, read-backs and UI text were written without a native-speaker review.
- Onboarding is remembered per browser (localStorage). There is one ASHA profile on the server.
- The human check needs JavaScript and Web Crypto (every modern browser). If the server is unreachable, the app still opens and visits wait in the offline queue until the check can be passed.
- Not yet tested with a real microphone on an Android phone. The e2e checks use samples, typed text and Chrome's fake microphone.

## Privacy and safety

- **All data is fake sample data.** No real people.
- Browser speech recognition (Chrome/Edge) may send audio to the browser vendor's servers. A production version would use India-hosted speech providers.
- With a Sarvam key, the recorded audio, the transcript and read-back text go to Sarvam AI (an Indian provider). Nothing is stored by the app beyond the saved visit; audio is never stored. The server logs only the kind of failure (e.g. "ReadTimeout"), never content.
- No location tracking, no analytics, and no health data in notifications or logs (the server runs with access logs off).
- The human check is self-hosted: no third-party captcha, no fingerprinting service; its only cookie is the signed "verified" session cookie.
- Hardening for a public demo: strict Content-Security-Policy and security headers, request size limits, field and register caps, a per-visitor Sarvam budget, one private sample register per verified visitor (never for bots), and phone pairing by a one-time 128-bit link that asks before joining (`backend/tests/test_security.py`).
- **Risk thresholds are for this prototype only** (BP ≥ 140/90 or any danger sign). They must be reviewed against MoHFW guidance by a clinician before any real use. The app never diagnoses or suggests medicines; it only records and flags.

## Team

**taumoeba** (solo): Bathala Harshavardhan Reddy

The code was written during the hackathon with AI-assisted coding (Claude Code) and Wispr Flow dictation.
