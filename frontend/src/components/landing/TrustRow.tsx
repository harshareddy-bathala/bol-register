// One hairline row of plain facts under the hero buttons (no statistics).
const FACTS = ['6 languages', 'works offline', 'no API keys']
const REPO = 'https://github.com/harshareddy-bathala/bol-register'

export default function TrustRow() {
  const chip = 'inline-flex min-h-8 items-center rounded-full border border-line px-2.5 text-[12.5px] text-ink-2'
  return (
    <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="At a glance">
      {FACTS.map((f) => (
        <li key={f} className={chip}>{f}</li>
      ))}
      <li>
        <a href={REPO} target="_blank" rel="noopener noreferrer" className={`${chip} hover:border-ink hover:text-ink`} data-testid="trust-repo">
          open source <span aria-hidden className="ml-1">↗</span>
          <span className="sr-only"> (opens GitHub in a new tab)</span>
        </a>
      </li>
    </ul>
  )
}
