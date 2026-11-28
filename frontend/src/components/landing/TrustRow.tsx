// One quiet line of plain facts under the hero buttons (no statistics), then the
// links a judge looks for: source, demo video, deck. Placeholders (empty URLs in
// links.ts) show as plain "soon" text, never as a dead link.
import { DECK_URL, DEMO_VIDEO_URL, REPO_URL } from './links'

function Ext({ href, children, testId }: { href: string; children: string; testId: string }) {
  if (!href) return <span className="whitespace-nowrap" data-testid={testId}>{children} (soon)</span>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center whitespace-nowrap underline-offset-4 hover:text-ink hover:underline" data-testid={testId}>
      {children} <span aria-hidden>&nbsp;↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

export default function TrustRow() {
  return (
    <>
      <p className="mt-4 text-caption text-mute">6 languages · works offline · runs with no API keys</p>
      <p className="flex flex-wrap items-center gap-x-4 text-caption text-mute">
        <Ext href={REPO_URL} testId="trust-repo">Open source on GitHub</Ext>
        <Ext href={DEMO_VIDEO_URL} testId="trust-video">Demo video</Ext>
        <Ext href={DECK_URL} testId="trust-deck">Pitch deck</Ext>
      </p>
    </>
  )
}
