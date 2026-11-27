// Why it exists: the register is written far from where the visit happens.
import Reveal from '../../lib/Reveal'
import Figure from '../illustrations/Figure'
import SectionTitle from '../ui/SectionTitle'

const DAY: [string, string][] = [
  ['Morning', 'She leaves with a cloth bag: registers, a BP machine, iron tablets, a phone with weak signal.'],
  ['At the door', 'A child on her hip, the TV on, a goat in the yard. She takes the BP and remembers the number.'],
  ['Afternoon', 'Five more houses. The numbers live on scraps of paper and in her head.'],
  ['Night', 'After the house is asleep, she copies the whole day into the register, from memory.'],
]

export default function HerDay() {
  return (
    <section className="mx-auto grid max-w-[1240px] items-center gap-12 px-[max(5vw,16px)] py-20 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:py-28">
      <div>
        <SectionTitle
          kicker="The problem"
          title="The register is written hours after the visit."
          lead="An ASHA worker is the health system's first contact in an Indian village. Her paperwork happens at night, far from the doorstep where the facts were."
        />
        <Reveal as="ol" targets="children" className="relative mt-10 flex flex-col gap-6 border-l border-line pl-6">
          {DAY.map(([when, text]) => (
            <li key={when} className="relative">
              <span className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-paper bg-ink" />
              <p className="text-caption font-semibold uppercase tracking-[0.08em] text-mute">{when}</p>
              <p className="mt-1 max-w-xl text-lead text-ink">{text}</p>
            </li>
          ))}
        </Reveal>
        <p className="mt-10 max-w-xl text-lead text-ink-2">
          <span className="font-semibold text-ink">Bol-Register moves the register to the doorstep.</span> She says it once, where it happens, in the words she already uses.
        </p>
      </div>
      <Figure name="relay" label="A message passed along" intensity={0.6} className="mx-auto max-w-[460px]" />
    </section>
  )
}
