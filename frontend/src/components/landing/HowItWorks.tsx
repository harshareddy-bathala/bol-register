// How it works as a scroll story. Desktop: the phone stays put on the left and
// its screen follows the step being read. Phone-sized pages: each step carries
// its own cropped screen.
import { useEffect, useRef, useState } from 'react'
import { useMedia } from '../../lib/useMedia'
import SectionTitle from '../ui/SectionTitle'
import MiniApp, { type Stage } from './MiniApp'
import PhoneFrame from './PhoneFrame'

const STEPS: { stage: Stage; title: string; text: string; said?: string }[] = [
  {
    stage: 'listen',
    title: 'Hold the orb and speak',
    text: 'At the doorstep, hands busy, she holds the orb and says the visit the way she would tell a friend: Telugu, Hindi, Tamil, Kannada, Malayalam or English, mixed as she likes.',
  },
  {
    stage: 'card',
    title: 'Hear it back',
    text: 'The app finds the name, month, BP, tablets, danger signs and next date, then reads them back in her language in under ten seconds. Every value shows the exact words it came from.',
  },
  {
    stage: 'saved',
    title: 'Say yes. Or fix one thing.',
    text: 'Only “yes” saves. “No, BP 140” changes just the BP. A high-risk visit turns red, goes to the top of her day and reaches the ANM the same day.',
  },
]

export default function HowItWorks() {
  const wide = useMedia('(min-width: 1024px)')
  const [active, setActive] = useState(0)
  const refs = useRef<(HTMLLIElement | null)[]>([])

  // The step crossing the middle of the screen drives the phone.
  useEffect(() => {
    if (!wide) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i))
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    refs.current.forEach((el) => el && io.observe(el))
    return () => io.disconnect()
  }, [wide])

  return (
    <section id="how" className="mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] py-20 md:py-28">
      <SectionTitle kicker="How it works" title="From the doorstep to the register in one breath." />
      <div className="mt-12 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        {wide && (
          <div className="relative">
            <div className="sticky top-[calc(50vh-310px)]">
              <PhoneFrame label={STEPS[active].title}>
                <MiniApp lang="te" stage={STEPS[active].stage} />
              </PhoneFrame>
            </div>
          </div>
        )}
        <ol className="flex flex-col gap-14 lg:gap-0">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              ref={(el) => { refs.current[i] = el }}
              data-i={i}
              className={`flex flex-col lg:min-h-[64vh] lg:justify-center transition-opacity duration-500 ${wide && i !== active ? 'lg:opacity-35' : ''}`}
            >
              <span aria-hidden className="font-display nums text-[64px] leading-none text-mute">0{i + 1}</span>
              <h3 className="font-display mt-3 text-headline">{s.title}</h3>
              <p className="mt-4 max-w-lg text-lead text-ink-2">{s.text}</p>
              {!wide && (
                <PhoneFrame crop label={s.title} className="mt-8">
                  <MiniApp lang="te" stage={s.stage} crop />
                </PhoneFrame>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
