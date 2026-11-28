// A small source link under a fact: quiet caption text, opens in a new tab.
export default function SourceLink({ label, url }: { label: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center text-caption text-mute underline decoration-line-strong underline-offset-4 hover:text-ink"
    >
      {label}
      <span aria-hidden>&nbsp;↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}
