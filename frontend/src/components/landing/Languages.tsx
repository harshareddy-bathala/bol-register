// Six languages: the scripts in one still, wrapping row, then one card where a visitor
// picks a language, sees the sample visit, and can hear it in the browser's voice.
import { SpeakerIcon } from '../icons'
import Orb from '../motion/Orb'
import { DEMO_LANGS, LANG_ENGLISH, LANG_LABEL, demoFor, type DemoLang } from './demoScript'
import StableText from './StableText'
import { useDemoVoice } from './useDemoVoice'

const noVoiceText = (l: DemoLang) => `No ${LANG_ENGLISH[l]} voice in this browser — here’s the text above.`
const CAPTIONS = DEMO_LANGS.flatMap((l) => [`A visit, spoken in ${LANG_ENGLISH[l]}`, noVoiceText(l)])

interface Props {
  lang: DemoLang // the visitor's language (her pick, else her browser's)
  onChoose: (l: DemoLang) => void
}

export default function Languages({ lang, onChoose }: Props) {
  const voice = useDemoVoice()
  const noVoice = voice.noVoice === lang

  const choose = (l: DemoLang) => {
    voice.stop()
    voice.clear()
    onChoose(l)
  }

  const play = () => {
    if (voice.playing) return voice.stop()
    voice.speak(demoFor(lang).said, lang)
  }

  const names = DEMO_LANGS.map((l) => LANG_LABEL[l])
  return (
    <section data-pausable id="languages" className="cv-auto scroll-mt-20 overflow-hidden py-[var(--section-y)]">
      <div className="mx-auto max-w-2xl px-[max(5vw,16px)] text-center">
        <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">Languages</p>
        <h2 className="font-display mt-3 text-section">Her language. Her English words.</h2>
      </div>

      {/* The six scripts, still (nothing on this page moves on its own) */}
      <p className="mx-auto mt-10 flex max-w-[1000px] flex-wrap justify-center gap-x-6 gap-y-3 px-[max(5vw,16px)]" aria-hidden>
        {DEMO_LANGS.map((l, i) => (
          <span key={l} lang={l} className="text-[clamp(28px,7vw,56px)] font-medium leading-tight text-mute">{names[i]}</span>
        ))}
      </p>

      <div className="sd-grow mx-auto mt-14 max-w-[720px] px-[max(5vw,16px)]">
        <div className="rounded-[32px] border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pick a language">
            {DEMO_LANGS.map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                aria-pressed={l === lang}
                onClick={() => choose(l)}
                className={`press min-h-11 rounded-full px-4 text-[15px] font-medium ${l === lang ? 'bg-ink text-paper' : 'border border-line text-ink-2 hover:border-ink'}`}
              >
                {LANG_LABEL[l]}
              </button>
            ))}
          </div>
          {/* Every language's sentence shares one box: picking another never moves the page. */}
          <p className="mt-8 text-[clamp(20px,2.6vw,26px)] leading-snug text-ink">
            <StableText variants={DEMO_LANGS.map((l) => `“${demoFor(l).said}”`)} langs={[...DEMO_LANGS]} active={DEMO_LANGS.indexOf(lang)} />
          </p>
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-5">
            <p className="text-small text-mute">
              <StableText variants={CAPTIONS} active={CAPTIONS.indexOf(noVoice ? noVoiceText(lang) : `A visit, spoken in ${LANG_ENGLISH[lang]}`)} />
            </p>
            <button
              type="button"
              onClick={play}
              aria-label={`Listen in ${LANG_ENGLISH[lang]}`}
              className="press flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-ink pl-2 pr-5 text-small font-semibold text-paper"
            >
              {voice.playing ? <Orb state="speaking" size={34} icon={null} /> : <span className="grid h-8 w-8 place-items-center"><SpeakerIcon className="h-5 w-5" /></span>}
              Listen
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
