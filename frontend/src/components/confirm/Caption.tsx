// What the app is saying, as a live caption: words already spoken are ink, the
// rest are muted, following the voice's word timing. With no timing (some
// voices) or when not speaking, the whole sentence is plain.
interface Props {
  text: string
  /** Characters already spoken, or 0 if unknown. */
  upTo: number
  active: boolean
  large?: boolean
}

export default function Caption({ text, upTo, active, large }: Props) {
  // Three lines at most, so the fields and the yes button stay in view; with no
  // voice for her language the text is the read-back itself, so it is shown in full.
  const cls = `min-h-12 flex-1 pt-1 leading-snug ${large ? 'text-[22px] font-semibold text-ink' : 'line-clamp-3 text-[19px] font-medium text-ink'}`
  if (!active || upTo <= 0) return <span className={cls}>{text}</span>
  let at = 0
  return (
    <span className={cls}>
      {text.split(/(\s+)/).map((w, i) => {
        const start = at
        at += w.length
        return (
          <span key={i} className={start < upTo ? 'text-ink transition-colors duration-150' : 'text-mute'}>
            {w}
          </span>
        )
      })}
    </span>
  )
}
