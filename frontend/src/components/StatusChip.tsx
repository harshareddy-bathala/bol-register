// Header chip showing which providers are active, e.g. "Voice: browser · Parser: built-in"
// or "Voice: Sarvam · Parser: Sarvam LLM". If a keyed provider fails at runtime the
// chip says so ("Parser: built-in (LLM failed)") and turns amber.
import type { Health } from '../api/types'
import { useFallbacks, useProviders, type Capability } from '../voice/providers'

export function chipText(h: Health, fallen: ReadonlySet<Capability> = new Set()): string {
  const sarvamVoice = h.providers.stt === 'sarvam' || h.providers.tts === 'sarvam'
  const voiceDown = sarvamVoice && (fallen.has('stt') || fallen.has('tts'))
  const voice = !sarvamVoice ? 'browser' : voiceDown ? 'browser (Sarvam failed)' : 'Sarvam'
  const llm = h.providers.extractor === 'llm'
  const parser = !llm ? 'built-in' : fallen.has('extractor') ? 'built-in (LLM failed)' : 'Sarvam LLM'
  return `Voice: ${voice} · Parser: ${parser}`
}

export default function StatusChip() {
  const data = useProviders()
  const fallen = useFallbacks()
  const keyed = !!data && data.keys.sarvam
  const degraded = keyed && fallen.size > 0
  const warn = data === null || degraded

  let text = '…'
  if (data === null) text = 'Server offline'
  else if (data) text = chipText(data, fallen)

  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium leading-none ${
        warn ? 'border-wait-line bg-wait-bg text-wait' : 'border-line bg-surface text-ink-2'
      }`}
      title={data ? `Sarvam key: ${data.keys.sarvam ? 'set' : 'not set'}` : undefined}
      data-testid="status-chip"
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${warn ? 'bg-wait' : keyed ? 'bg-ink' : 'border border-ink-2'}`}
        aria-hidden
      />
      <span className="truncate">{text}</span>
    </span>
  )
}
