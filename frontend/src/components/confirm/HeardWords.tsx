// "What it heard": her own words with the words behind each value marked, so she
// (or a mentor) can see why the card says what it says. A value with no words is
// never shown on the card (the server sends no value without source words).
import type { ParseResult } from '../../api/types'
import { tr } from '../../i18n'

interface Span {
  from: number
  to: number
  field: string
  unsure: boolean
}

function spans(transcript: string, draft: ParseResult): Span[] {
  const low = transcript.toLowerCase()
  const out: Span[] = []
  for (const [field, f] of Object.entries(draft.fields ?? {})) {
    const words = f?.value != null ? f.source_text?.trim() : ''
    if (!words) continue
    let at = low.indexOf(words.toLowerCase())
    while (at >= 0 && out.some((s) => at < s.to && at + words.length > s.from)) at = low.indexOf(words.toLowerCase(), at + 1)
    if (at >= 0) out.push({ from: at, to: at + words.length, field, unsure: (f?.confidence ?? 1) < 0.7 })
  }
  return out.sort((a, b) => a.from - b.from)
}

export default function HeardWords({ transcript, draft, lang }: { transcript: string; draft: ParseResult; lang: string }) {
  const t = (k: string) => tr(lang, k)
  if (!transcript.trim()) return null
  const marks = spans(transcript, draft)
  const parts: React.ReactNode[] = []
  let at = 0
  for (const m of marks) {
    if (m.from > at) parts.push(transcript.slice(at, m.from))
    parts.push(
      <mark
        key={m.from}
        data-field={m.field}
        className={`rounded-md bg-sunk px-1 text-ink underline decoration-2 underline-offset-4 ${m.unsure ? 'decoration-wait' : 'decoration-ink/40'}`}
      >
        {transcript.slice(m.from, m.to)}
        <sup className="ml-0.5 text-[10.5px] font-semibold not-italic text-mute no-underline">{t(`field.${m.field}`)}</sup>
      </mark>,
    )
    at = m.to
  }
  if (at < transcript.length) parts.push(transcript.slice(at))
  return (
    <details className="mt-3 rounded-2xl border border-line px-4 py-1" data-testid="heard-words">
      <summary className="flex min-h-11 cursor-pointer items-center text-[14px] font-semibold text-ink-2">{t('heard.title')}</summary>
      <p className="pb-2 text-[16px] leading-[2.1] text-ink">{parts}</p>
      <p className="pb-3 text-[12.5px] text-mute">{t(draft.extractor === 'llm' ? 'heard.by_llm' : 'heard.by_rules')}</p>
    </details>
  )
}
