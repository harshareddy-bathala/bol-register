// One quiet line of plain facts under the hero buttons (no statistics). Only
// the last one is a link, so the rest do not look tappable.
const REPO = 'https://github.com/harshareddy-bathala/bol-register'

export default function TrustRow() {
  return (
    <p className="mt-4 text-caption text-mute">
      6 languages · works offline · no API keys · best in Chrome or Edge ·{' '}
      <a href={REPO} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-ink hover:underline" data-testid="trust-repo">
        open source <span aria-hidden>↗</span>
        <span className="sr-only"> (opens GitHub in a new tab)</span>
      </a>
    </p>
  )
}
