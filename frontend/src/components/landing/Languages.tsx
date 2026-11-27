// Six languages as script specimens. Tapping one reads its sample visit aloud
// with the browser's voice for that language, if this browser has one.
import { useEffect, useState } from 'react'
import Reveal from '../../lib/Reveal'
import { bcp47 } from '../../voice/speech'
import { pickVoice } from '../../voice/useSpeak'
import { SpeakerIcon } from '../icons'
import Orb from '../motion/Orb'
import SectionTitle from '../ui/SectionTitle'
import { DEMO_LANGS, LANG_ENGLISH, LANG_LABEL, demoFor, type DemoLang } from './demoScript'

export default function Languages() {
  const [playing, setPlaying] = useState<DemoLang | null>(null)
  const [noVoice, setNoVoice] = useState<DemoLang | null>(null)

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  const play = (l: DemoLang) => {
    const synth = window.speechSynthesis
    synth?.cancel()
    if (playing === l) return setPlaying(null)
    const voice = synth ? pickVoice(l) : null
    if (!synth || !voice) {
      setNoVoice(l)
      setPlaying(null)
      return
    }
    setNoVoice(null)
    const u = new SpeechSynthesisUtterance(demoFor(l).said)
    u.voice = voice
    u.lang = voice.lang || bcp47(l)
    u.rate = 0.95
    u.onend = u.onerror = () => setPlaying((p) => (p === l ? null : p))
    setPlaying(l)
    synth.speak(u)
  }

  return (
    <section id="languages" className="mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] py-20 md:py-28">
      <SectionTitle
        kicker="Languages"
        title="Six languages. Her accent. Her English words."
        lead="Speech recognition starts with her first language; the parser loads only her languages, with English always on, because “BP”, “tablets” and “next checkup” are part of how she talks. Each script has its own typeface."
      />
      <Reveal as="ul" targets="children" className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {DEMO_LANGS.map((l) => (
          <li key={l}>
            <button
              type="button"
              onClick={() => play(l)}
              aria-pressed={playing === l}
              aria-label={`Listen to a visit in ${LANG_ENGLISH[l]}`}
              className={`press flex h-full w-full flex-col rounded-[var(--radius-sheet)] border p-6 text-left ${
                playing === l ? 'border-ink bg-surface' : 'border-line bg-surface hover:border-line-strong'
              }`}
            >
              <span className="flex items-center justify-between gap-3">
                <span lang={l} className="text-[32px] font-semibold leading-none text-ink">{LANG_LABEL[l]}</span>
                {playing === l ? (
                  <Orb state="speaking" size={36} icon={null} />
                ) : (
                  <span className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink-2">
                    <SpeakerIcon className="h-4 w-4" />
                  </span>
                )}
              </span>
              <span className="mt-1 text-caption text-mute">{LANG_ENGLISH[l]}</span>
              <span lang={l} className="mt-4 text-body text-ink-2">“{demoFor(l).said}”</span>
              {noVoice === l && <span className="mt-3 text-caption text-mute">No {LANG_ENGLISH[l]} voice in this browser. The app shows the text large instead.</span>}
            </button>
          </li>
        ))}
      </Reveal>
    </section>
  )
}
