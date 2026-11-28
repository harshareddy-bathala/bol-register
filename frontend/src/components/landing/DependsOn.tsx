// What the app depends on, and what happens if a service gets costly or stops.
// One card per part: the free default, the optional upgrade, the fallback.
import Reveal from '../../lib/Reveal'

const PARTS = [
  ['Speech to text', 'The browser’s own speech recognition (Chrome, Edge).', 'Sarvam Saaras v4, made for Indian languages mixed with English.', 'Back to the browser by itself. Samples and typing always work.'],
  ['Understanding the visit', 'Our built-in parser: word lists for six languages, runs on our server, costs nothing per visit.', 'A Sarvam LLM, checked by the same rules before anything is shown.', 'Back to the built-in parser by itself, on the same visit.'],
  ['Read-back voice', 'The browser’s voice for her language.', 'Sarvam Bulbul, a natural Indian voice.', 'Back to the browser voice. No voice at all: large text and a tone.'],
  ['Server and data', 'One Docker container with SQLite. Optional Postgres.', '—', 'Runs on a small cloud server or a PHC laptop. No lock-in.'],
] as const

export default function DependsOn() {
  return (
    <section data-pausable id="depends" className="cv-auto mx-auto max-w-[1240px] scroll-mt-20 px-[max(5vw,16px)] pb-[var(--section-y)]">
      <div className="max-w-2xl">
        <p className="text-caption font-medium uppercase tracking-[0.12em] text-mute">What it runs on</p>
        <h2 className="font-display mt-3 text-section">Free by default. Better with a key.</h2>
        <p className="mt-4 text-lead text-ink-2">
          With no keys it runs entirely on the browser and our own code. One optional Sarvam key improves speech, understanding and voice.
        </p>
      </div>
      <Reveal as="ul" targets="children" className="mt-12 grid gap-3 sm:gap-4 md:grid-cols-2">
        {PARTS.map(([part, free, keyed, stops]) => (
          <li key={part} className="rounded-[24px] border border-line bg-surface p-5 sm:rounded-[28px] sm:p-6">
            <p className="text-[19px] font-semibold leading-tight">{part}</p>
            <dl className="mt-4 grid gap-3 text-small">
              <div>
                <dt className="text-caption font-medium text-mute">No keys (default)</dt>
                <dd className="text-ink-2">{free}</dd>
              </div>
              <div>
                <dt className="text-caption font-medium text-mute">With a Sarvam key (optional)</dt>
                <dd className="text-ink-2">{keyed}</dd>
              </div>
              <div>
                <dt className="text-caption font-medium text-mute">If it gets costly or stops</dt>
                <dd className="text-ink">{stops}</dd>
              </div>
            </dl>
          </li>
        ))}
      </Reveal>
      <p className="mt-6 max-w-3xl text-small text-ink-2">
        If Sarvam gets costly or goes away, nothing breaks: the app drops to the free browser-and-parser mode and the status
        chip in the header says so. The register data is plain rows (numbers, codes, dates) that export to CSV at any time.
      </p>
    </section>
  )
}
