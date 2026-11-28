// After the seven scene cards: every hard case in one line, for a reader who
// skims. Same rhythm as the Privacy list (Reveal, hairline rows).
import Reveal from '../../lib/Reveal'

const CASES = [
  ['Noise', 'If it hears more noise than words, it says “please say it again”. Nothing is saved.'],
  ['Accents', 'Speech in her own language (te-IN, hi-IN …), and names are matched by sound: Laxmi, Lakshmi and లక్ష్మి are one person.'],
  ['Mixed languages', 'Telugu with English words is normal, even English written in Telugu script, like బీపీ for BP.'],
  ['Misheard numbers', 'BP 300/90 or month 14 is out of range: it asks for just that number again and keeps the rest.'],
  ['Two people, one name', 'Two Lakshmis? It asks “Ramesh’s wife Lakshmi?” and shows both, with their villages.'],
  ['No internet', 'The visit waits on the phone and is sent when the signal comes back.'],
] as const

export default function RecoveryList() {
  return (
    <section className="cv-auto mx-auto max-w-[1240px] px-[max(5vw,16px)] py-[var(--section-y)]" aria-labelledby="recovery-list">
      <h3 id="recovery-list" className="text-caption font-medium uppercase tracking-[0.12em] text-mute">Every hard case, one line each</h3>
      <Reveal as="dl" targets="children" className="mt-6 grid gap-x-10 border-t border-line md:grid-cols-2">
        {CASES.map(([name, line]) => (
          <div key={name} className="border-b border-line py-4 sm:grid sm:grid-cols-[180px_1fr] sm:gap-6">
            <dt className="text-[16px] font-semibold">{name}</dt>
            <dd className="mt-1 text-small text-ink-2 sm:mt-0">{line}</dd>
          </div>
        ))}
      </Reveal>
    </section>
  )
}
