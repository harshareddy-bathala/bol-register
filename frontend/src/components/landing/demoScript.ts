// Scripted content for the landing page's phone demos, one entry per language.
// Read-backs are the server's real wording (app/templates/readback/<code>.json,
// captured from POST /api/parse); only the date is filled in here.
import { PRACTICE } from '../../samples'

export const DEMO_LANGS = ['te', 'hi', 'ta', 'kn', 'ml', 'en'] as const
export type DemoLang = (typeof DEMO_LANGS)[number]

export const LANG_LABEL: Record<DemoLang, string> = {
  te: 'తెలుగు', hi: 'हिंदी', ta: 'தமிழ்', kn: 'ಕನ್ನಡ', ml: 'മലയാളം', en: 'English',
}
export const LANG_ENGLISH: Record<DemoLang, string> = {
  te: 'Telugu', hi: 'Hindi', ta: 'Tamil', kn: 'Kannada', ml: 'Malayalam', en: 'English',
}

// Fake people from the seed, spelled in each script.
export const NAMES: Record<string, Record<DemoLang, string>> = {
  lakshmi: { te: 'లక్ష్మి', hi: 'लक्ष्मी', ta: 'லட்சுமி', kn: 'ಲಕ್ಷ್ಮಿ', ml: 'ലക്ഷ്മി', en: 'Lakshmi' },
  ramesh: { te: 'రమేష్', hi: 'रमेश', ta: 'ரமேஷ்', kn: 'ರಮೇಶ್', ml: 'രമേഷ്', en: 'Ramesh' },
  anitha: { te: 'అనిత', hi: 'अनीता', ta: 'அனிதா', kn: 'ಅನಿತಾ', ml: 'അനിത', en: 'Anitha' },
  naresh: { te: 'నరేష్', hi: 'नरेश', ta: 'நரேஷ்', kn: 'ನರೇಶ್', ml: 'നരേഷ്', en: 'Naresh' },
  kavitha: { te: 'కవిత', hi: 'कविता', ta: 'கவிதா', kn: 'ಕವಿತಾ', ml: 'കവിത', en: 'Kavitha' },
  srinivas: { te: 'శ్రీనివాస్', hi: 'श्रीनिवास', ta: 'ஸ்ரீனிவாஸ்', kn: 'ಶ್ರೀನಿವಾಸ್', ml: 'ശ്രീനിവാസ്', en: 'Srinivas' },
}

const READBACK: Record<DemoLang, string> = {
  te: '{name}, ఎనిమిది నెలలు, BP 130/90, ఐరన్ మాత్రలు ఇచ్చారు, తదుపరి చెకప్ {date}. సరేనా?',
  hi: '{name}, आठ महीने, BP 130/90, आयरन की गोली दी, अगली जांच {date}. ठीक है?',
  ta: '{name}, எட்டு மாதம், BP 130/90, அயர்ன் மாத்திரை கொடுக்கப்பட்டது, அடுத்த செக்கப் {date}. சரியா?',
  kn: '{name}, ಎಂಟು ತಿಂಗಳು, BP 130/90, ಐರನ್ ಮಾತ್ರೆ ಕೊಟ್ಟಿದ್ದಾರೆ, ಮುಂದಿನ ಚೆಕಪ್ {date}. ಸರಿನಾ?',
  ml: '{name}, എട്ട് മാസം, BP 130/90, അയൺ ഗുളിക കൊടുത്തു, അടുത്ത ചെക്കപ്പ് {date}. ശരിയാണോ?',
  en: '{name}, 8 months, BP 130/90, iron tablets given, next checkup {date}. Is that right?',
}

export const RISK_LINE: Record<DemoLang, string> = {
  te: 'ఇది హై రిస్క్. ఈరోజే ANM కి చెప్పండి.',
  hi: 'यह हाई रिस्क है। आज ही ANM को बताइए।',
  ta: 'இது ஹை ரிஸ்க். இன்றே ANM-இடம் சொல்லுங்கள்.',
  kn: 'ಇದು ಹೈ ರಿಸ್ಕ್. ಇವತ್ತೇ ANM ಗೆ ತಿಳಿಸಿ.',
  ml: 'ഇത് ഹൈ റിസ്ക് ആണ്. ഇന്നുതന്നെ ANM-നെ അറിയിക്കുക.',
  en: 'This is high risk. Tell the ANM today.',
}

/** English glosses of each demo sentence (what she says) and read-back, for visitors. */
const GLOSS: Record<DemoLang, { said: string; readback: string } | null> = {
  te: {
    said: 'Lakshmi is eight months along, BP 130 by 90, I gave iron tablets, next checkup on the 20th',
    readback: 'Lakshmi, eight months, BP 130/90, iron tablets given, next checkup {date}. Okay?',
  },
  hi: {
    said: 'Lakshmi, eight months, BP 130 by 90, gave the iron tablet, next checkup on the 20th',
    readback: 'Lakshmi, eight months, BP 130/90, iron tablet given, next checkup {date}. All right?',
  },
  ta: {
    said: 'Lakshmi is eight months along, BP 130 by 90, I gave iron tablets, next checkup on the 20th',
    readback: 'Lakshmi, eight months, BP 130/90, iron tablets were given, next checkup {date}. Correct?',
  },
  kn: {
    said: 'Lakshmi is eight months along, BP 130 by 90, I gave iron tablets, next checkup on the 20th',
    readback: 'Lakshmi, eight months, BP 130/90, iron tablets have been given, next checkup {date}. Correct?',
  },
  ml: {
    said: 'Lakshmi, eight months, BP 130 by 90, gave iron tablets, next checkup on the 20th',
    readback: 'Lakshmi, eight months, BP 130/90, iron tablets given, next checkup {date}. Is that right?',
  },
  en: null, // already English
}

/** The English line under the hero phone for this stage ('' when there is nothing to gloss). */
export function glossFor(lang: DemoLang, stage: 'idle' | 'listen' | 'think' | 'card' | 'answer' | 'saved'): string {
  const g = GLOSS[lang]
  if (!g || stage === 'idle') return ''
  if (stage === 'listen' || stage === 'think') return `She says: “${g.said}”`
  if (stage === 'saved') return `“${RISK_LINE.en}”`
  const date = nextTwentieth().toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })
  return `It reads back: “${g.readback.replace('{date}', date)}”`
}

/** The visitor's browser language if the demo has it, else Telugu (the primary demo). */
export function visitorDemoLang(): DemoLang {
  const tags = typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language || '']
  for (const tag of tags) {
    const code = tag.toLowerCase().split('-')[0]
    if (code !== 'en' && (DEMO_LANGS as readonly string[]).includes(code)) return code as DemoLang
  }
  return 'te'
}

const locale = (l: DemoLang) => (l === 'en' ? 'en-IN' : `${l}-IN`)

/** The next 20th, never today (the parser's rule for "the 20th"). */
export function nextTwentieth(): Date {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth() + (d.getDate() >= 20 ? 1 : 0), 20)
}

const cache = new Map<string, ReturnType<typeof build>>()

/** The demo text for a language (cached: date formatting is not free on a slow phone). */
export function demoFor(lang: DemoLang) {
  const key = `${lang}:${new Date().toDateString()}`
  let hit = cache.get(key)
  if (!hit) cache.set(key, (hit = build(lang)))
  return hit
}

function build(lang: DemoLang) {
  const next = nextTwentieth()
  const month = next.toLocaleDateString(locale(lang), { month: 'long' })
  const date = lang === 'en' ? `20 ${month}` : `${month} 20`
  return {
    said: PRACTICE[lang],
    words: PRACTICE[lang].split(' '),
    readback: READBACK[lang].replace('{name}', NAMES.lakshmi[lang]).replace('{date}', date),
    risk: RISK_LINE[lang],
    nextDate: next.toLocaleDateString(locale(lang), { day: 'numeric', month: 'long' }),
    today: new Date().toLocaleDateString(locale(lang), { day: 'numeric', month: 'long', weekday: 'long' }),
  }
}
