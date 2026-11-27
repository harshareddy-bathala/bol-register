// "Try a sample": tapping one runs exactly the same flow as speaking it.
// Fake people from the seed data only.
export interface Sample {
  id: string
  lang: string
  label: string // short English hint for judges (shown: i18n `sample.<id>`)
  langOnly?: boolean // the label is just the language name, which the chip already shows
  text: string
}

export const SAMPLES: Sample[] = [
  {
    id: 'golden-te', lang: 'te', label: 'Telugu + English (two Lakshmis)',
    text: 'లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ',
  },
  {
    id: 'relation-te', lang: 'te', label: 'Telugu, says whose wife (high risk)',
    text: 'సురేష్ భార్య లక్ష్మికి ఐదు నెలలు, బీపీ నూట నలభై బై తొంభై, కాళ్ళు వాచాయి, వచ్చే వారం',
  },
  {
    id: 'te-script-english', lang: 'te', label: 'English words in Telugu script',
    text: 'పద్మకి త్రీ మంత్స్, బీపీ నూట పది బై డెబ్బై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, నెక్స్ట్ చెకప్ రేపు',
  },
  {
    id: 'hindi', lang: 'hi', label: 'Hindi', langOnly: true,
    text: 'रेखा को पांच महीने, बीपी एक सौ बीस बटा अस्सी, कैल्शियम की गोली दी, अगली जांच बीस तारीख',
  },
  {
    id: 'english', lang: 'en', label: 'English, medicine not given',
    text: 'Kavitha 6 months, BP 118 over 76, iron tablets not given, next visit on the 15th',
  },
  {
    id: 'tamil', lang: 'ta', label: 'Tamil', langOnly: true,
    text: 'அனிதாவுக்கு ஏழு மாதம், பிபி 110/70, அயர்ன் மாத்திரை கொடுத்தேன், அடுத்த செக்கப் நாளைக்கு',
  },
  {
    id: 'kannada', lang: 'kn', label: 'Kannada', langOnly: true,
    text: 'ಸರಿತಗೆ ಒಂಬತ್ತು ತಿಂಗಳು, ಬಿಪಿ ನೂರ ಇಪ್ಪತ್ತು ಬೈ ಎಂಬತ್ತು, ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆ ಕೊಟ್ಟೆ, ಮುಂದಿನ ವಾರ',
  },
  {
    id: 'malayalam', lang: 'ml', label: 'Malayalam', langOnly: true,
    text: 'സുനിതക്ക് നാല് മാസം, ബിപി നൂറ്റി പത്ത് ബൈ എഴുപത്, അയൺ ഗുളിക കൊടുത്തു, അടുത്ത ചെക്കപ്പ് നാളെ',
  },
  {
    id: 'romanized', lang: 'te', label: 'Romanized Telugu',
    text: 'Sunithaki nalugu nelalu, BP 118/76, iron matralu ichanu, next checkup 25th',
  },
  {
    id: 'unknown-te', lang: 'te', label: 'New name → add her by voice',
    text: 'సుజాతకి ఆరు నెలలు, బీపీ నూట ఇరవై బై ఎనభై, ఐరన్ మాత్రలు ఇచ్చాను',
  },
  {
    id: 'garbled', lang: 'te', label: 'Noisy / garbled',
    text: 'ఆ... హలో... వినపడుతుందా... ఏం',
  },
]

/** Her languages' samples first (in her order), the rest after, each group in list order. */
export function samplesFor(languages: string[]): Sample[] {
  const rank = (l: string) => (languages.includes(l) ? languages.indexOf(l) : languages.length)
  return [...SAMPLES].sort((a, b) => rank(a.lang) - rank(b.lang))
}

/** One practice sentence per language for onboarding (the golden visit). */
export const PRACTICE: Record<string, string> = {
  te: SAMPLES[0].text,
  hi: 'लक्ष्मी को आठ महीने, बीपी एक सौ तीस बाय नब्बे, आयरन की गोली दी, अगली जांच बीस तारीख',
  en: 'Lakshmi eight months, BP 130 by 90, iron tablets given, next checkup on the 20th',
  ta: 'லட்சுமிக்கு எட்டு மாதம், பிபி நூற்று முப்பது பை தொண்ணூறு, அயர்ன் மாத்திரை கொடுத்தேன், அடுத்த செக்கப் இருபதாம் தேதி',
  kn: 'ಲಕ್ಷ್ಮಿಗೆ ಎಂಟು ತಿಂಗಳು, ಬಿಪಿ ನೂರ ಮೂವತ್ತು ಬೈ ತೊಂಬತ್ತು, ಐರನ್ ಮಾತ್ರೆ ಕೊಟ್ಟೆ, ಮುಂದಿನ ಚೆಕಪ್ ಇಪ್ಪತ್ತನೇ ತಾರೀಖು',
  ml: 'ലക്ഷ്മിക്ക് എട്ട് മാസം, ബിപി നൂറ്റി മുപ്പത് ബൈ തൊണ്ണൂറ്, അയൺ ഗുളിക കൊടുത്തു, അടുത്ത ചെക്കപ്പ് ഇരുപതാം തീയതി',
}
