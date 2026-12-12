// How it works as three stacking cards: each sticks near the top and the next
// slides over it (tablet). On a wide screen, a plain row of three. One line
// of text each; the phone screen does the explaining. On a phone, a row to
// swipe, which keeps the page short.
import type { DemoLang } from './demoScript'
import MiniApp, { type Stage } from './MiniApp'
import PhoneFrame from './PhoneFrame'

const STEPS: { stage: Stage; title: string; line: string }[] = [
  { stage: 'listen', title: 'Hold and speak', line: 'In her language, mixed with English, hands still busy.' },
  { stage: 'card', title: 'Hear it back', line: 'Name, month, BP, tablets, next date, read back in seconds.' },
  { stage: 'saved', title: 'Say yes', line: 'Only “yes” saves. High risk turns red and goes to the top.' },
]

export default function Steps({ lang = 'te' }: { lang?: DemoLang }) {
  return (
    <section data-pausable id="how" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">How it works</p>
        <h2 className="font-display mt-3 text-section">Three steps. No forms.</h2>
      </div>
      {/* The real example (CLAUDE.md §1): what she says, what it means, what is saved. */}
      <figure className="mx-auto mt-10 max-w-2xl rounded-[24px] border border-line bg-surface p-5 sm:rounded-[28px] sm:p-6">
        <p className="text-caption font-medium text-mute">She says, in Telugu and English</p>
        <blockquote lang="te" className="mt-2 text-[19px] leading-snug text-ink sm:text-[21px]">
          “లక్ష్మికి eight months, BP నూట ముప్పై by తొంభై, ఐరన్ టాబ్లెట్స్ ఇచ్చాను, next checkup ఇరవై వ తేదీ”
        </blockquote>
        <figcaption className="mt-3 text-small text-ink-2">
          “Lakshmi is eight months pregnant, BP 130 by 90, I gave iron tablets, next checkup on the 20th.”
          <span className="mt-3 flex flex-wrap gap-1.5" aria-label="Saved as">
            {['Lakshmi', '8 months', 'BP 130/90', 'Iron given', 'Next: the 20th'].map((x) => (
              <span key={x} className="rounded-full border border-line-strong px-2.5 py-1 text-caption font-medium text-ink">{x}</span>
            ))}
            <span className="rounded-full bg-risk-bg px-2.5 py-1 text-caption font-semibold text-risk">High risk</span>
          </span>
        </figcaption>
      </figure>
      <ol tabIndex={0} aria-label="How it works" className="mt-14 flex flex-col gap-6 outline-offset-4 max-sm:-mx-4 max-sm:mt-8 max-sm:snap-x max-sm:snap-mandatory max-sm:flex-row max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-2 lg:grid lg:grid-cols-3">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            className="sd-grow-phone overflow-hidden rounded-[36px] max-sm:w-[82vw] max-sm:shrink-0 max-sm:snap-center max-sm:rounded-[28px] border border-line bg-surface shadow-[0_-24px_48px_-36px_rgb(0_0_0/0.35)] md:sticky lg:static lg:shadow-none"
            style={{ top: `calc(84px + ${i * 22}px)` }}
          >
            <div className="grid h-full items-center gap-8 p-6 max-sm:gap-5 max-sm:p-5 sm:p-10 md:grid-cols-2 md:p-14 lg:grid-cols-1 lg:content-between lg:p-8">
              <div>
                <span className="grid h-12 w-12 place-items-center rounded-full bg-ink text-[18px] font-semibold text-paper">{i + 1}</span>
                <h3 className="font-display mt-6 text-[clamp(32px,4.6vw,60px)] max-sm:mt-4 leading-none lg:text-[44px]">{s.title}</h3>
                <p className="mt-4 max-w-sm text-lead text-ink-2">{s.line}</p>
              </div>
              <PhoneFrame crop label={s.title} className="max-w-[300px] lg:mx-auto lg:max-w-[260px]">
                <MiniApp lang={lang} stage={s.stage} crop />
              </PhoneFrame>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
