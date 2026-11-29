// "When it goes wrong" scenes for the landing page. Every line is the app's
// real wording (i18n and the read-back templates, checked against the parser),
// in Telugu with Hindi and Tamil variants, and an English gloss for judges.
import type { OrbState } from '../motion/Orb'

export type Result = 'nothing' | 'nothing_lang' | 'namesakes' | 'new_person' | 'waiting' | 'risk' | 'corrected'

export interface Scenario {
  id: string
  tab: string
  title: string
  text: string
  line: string // one short sentence for the scene card
  said: string // empty = silence
  saidNote?: string
  reply: string
  gloss: string
  orb: OrbState
  tone?: 'risk'
  still?: boolean // a resting orb that does not move
  result: Result
}

export type SceneLang = 'te' | 'hi' | 'ta'
/** Hindi and Tamil versions of what she says and what the app replies (Telugu is the base). */
export const SCENE_ALT: Record<string, Record<Exclude<SceneLang, 'te'>, { said: string; reply: string }>> = {
  silence: {
    hi: { said: '', reply: 'कुछ सुनाई नहीं दिया, फिर से बोलिए' },
    ta: { said: '', reply: 'எதுவும் கேட்கவில்லை, மீண்டும் சொல்லுங்கள்' },
  },
  noise: {
    hi: { said: 'आ... हैलो... सुनाई दे रहा है... क्या', reply: 'ठीक से सुनाई नहीं दिया, फिर से बोलिए' },
    ta: { said: 'ஆ... ஹலோ... கேட்குதா... என்ன', reply: 'சரியாகக் கேட்கவில்லை, மீண்டும் சொல்லுங்கள்' },
  },
  namesakes: {
    hi: { said: 'लक्ष्मी को आठ महीने, बीपी एक सौ तीस बाय नब्बे', reply: 'रमेश की पत्नी लक्ष्मी?' },
    ta: { said: 'லட்சுமிக்கு எட்டு மாதம், பிபி நூற்று முப்பது பை தொண்ணூறு', reply: 'ரமேஷ் மனைவி லக்ஷ்மி ஆ?' },
  },
  new: {
    hi: { said: 'सुजाता को छह महीने, बीपी एक सौ बीस बाय अस्सी', reply: 'क्या सुजाता नई हैं?' },
    ta: { said: 'சுஜாதா ஆறு மாதம், பிபி நூற்று இருபது பை எண்பது', reply: 'சுஜாதா புதியவரா?' },
  },
  fix: {
    hi: { said: 'नहीं, बीपी एक सौ चालीस', reply: 'BP 140/90. ठीक है?' },
    ta: { said: 'இல்லை, பிபி நூற்று நாற்பது', reply: 'BP 140/90. சரியா?' },
  },
  offline: {
    hi: { said: 'लक्ष्मी को आठ महीने, बीपी एक सौ तीस बाय नब्बे…', reply: 'नेटवर्क नहीं है। फ़ोन में सेव किया है, नेटवर्क आने पर भेजा जाएगा।' },
    ta: { said: 'லட்சுமிக்கு எட்டு மாதம், பிபி நூற்று முப்பது பை தொண்ணூறு…', reply: 'நெட்வொர்க் இல்லை. போனில் சேமித்தேன், நெட்வொர்க் வந்ததும் அனுப்பப்படும்.' },
  },
  risk: {
    hi: { said: 'सुरेश की पत्नी लक्ष्मी को पांच महीने, बीपी एक सौ चालीस बाय नब्बे, पैरों में सूजन', reply: 'यह हाई रिस्क है। आज ही ANM को बताइए।' },
    ta: { said: 'சுரேஷ் மனைவி லட்சுமிக்கு ஐந்து மாதம், பிபி நூற்று நாற்பது பை தொண்ணூறு, கால் வீக்கம்', reply: 'இது ஹை ரிஸ்க். இன்றே ANM-இடம் சொல்லுங்கள்.' },
  },
}

/** The scene's lines in her language (Hindi, Tamil), else Telugu. */
export function sceneLines(s: Scenario, lang: string): { lang: SceneLang; said: string; reply: string } {
  const alt = lang === 'hi' || lang === 'ta' ? SCENE_ALT[s.id]?.[lang] : undefined
  return alt ? { lang: lang as SceneLang, ...alt } : { lang: 'te', said: s.said, reply: s.reply }
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'silence', tab: 'Silence', title: 'She pressed, but said nothing',
    line: 'Nothing heard? She is asked again, and nothing is saved.',
    text: 'An empty transcript is never turned into a visit. The app asks again, kindly, and saves nothing.',
    said: '', saidNote: '(silence)',
    reply: 'ఏమీ వినపడలేదు, మళ్ళీ చెప్పండి', gloss: 'I didn’t hear anything, please say it again.',
    orb: 'error', result: 'nothing',
  },
  {
    id: 'noise', tab: 'Noise', title: 'Children, TV, a passing tractor',
    line: 'Unclear words are never guessed. Twice? Try her second language.',
    text: 'A high noise floor and a short, unclear transcript get “I couldn’t hear clearly”, never a guess. Twice in a row, it offers her second language with one tap.',
    said: 'ఆ... హలో... వినపడుతుందా... ఏం',
    reply: 'సరిగ్గా వినపడలేదు, మళ్ళీ చెప్పండి', gloss: 'I couldn’t hear clearly, please say it again.',
    orb: 'error', result: 'nothing_lang',
  },
  {
    id: 'namesakes', tab: 'Two Lakshmis', title: 'Two women with the same name',
    line: 'Two Lakshmis? It asks by her husband’s name.',
    text: 'Names are matched by sound (Lakshmi = Laxmi = లక్ష్మి). With two matches it asks using the husband’s name, and shows both as tap cards with their village.',
    said: 'లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై',
    reply: 'రమేష్ భార్య లక్ష్మి ఆ?', gloss: 'Ramesh’s wife Lakshmi?',
    orb: 'speaking', result: 'namesakes',
  },
  {
    id: 'new', tab: 'Someone new', title: 'A name the register has never seen',
    line: 'A new name is read back before she is added.',
    text: 'It asks before adding anyone, reads the new name and relation back, and only then continues with the visit.',
    said: 'సుజాతకి ఆరు నెలలు, బీపీ నూట ఇరవై బై ఎనభై',
    reply: 'సుజాత కొత్త వాళ్ళా?', gloss: 'Sujatha: someone new?',
    orb: 'speaking', result: 'new_person',
  },
  {
    id: 'fix', tab: 'A wrong number', title: 'One field is wrong',
    line: '“No, BP 140” changes only the BP.',
    text: 'She says “no” and the field. Only that field changes, and only that field is read back. The rest of the card stays as it was.',
    said: 'కాదు, BP నూట నలభై',
    reply: 'BP 140/90. సరేనా?', gloss: 'BP 140/90. Is that right?',
    orb: 'speaking', tone: 'risk', result: 'corrected',
  },
  {
    id: 'offline', tab: 'No signal', title: 'The network drops at the door',
    line: 'No signal? The visit waits on the phone and sends later.',
    text: 'The visit waits on the phone as an amber card and goes through on its own when the signal is back. Nothing is lost, nothing is sent twice.',
    said: 'లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై…',
    reply: 'నెట్‌వర్క్ లేదు. ఫోన్‌లో సేవ్ చేశాను, నెట్‌వర్క్ వచ్చాక పంపుతాను.', gloss: 'No network. Saved on the phone; it will be sent when the network is back.',
    orb: 'rest', still: true, result: 'waiting',
  },
  {
    id: 'risk', tab: 'High risk', title: 'BP at 140/90, swollen feet',
    line: 'BP 140/90 or a danger sign: the card turns red.',
    text: 'BP at or above 140/90, or any danger sign, turns the card red. She is told to inform the ANM today, and the mother moves to the top of the ANM’s list.',
    said: 'సురేష్ భార్య లక్ష్మికి ఐదు నెలలు, బీపీ నూట నలభై బై తొంభై, కాళ్ళు వాచాయి',
    reply: 'ఇది హై రిస్క్. ఈరోజే ANM కి చెప్పండి.', gloss: 'This is high risk. Tell the ANM today.',
    orb: 'speaking', tone: 'risk', result: 'risk',
  },
]
