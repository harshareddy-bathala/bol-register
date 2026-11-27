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

  let text = '…'
  let tone = 'bg-white/15 text-white'
  if (data === null) {
    text = 'Server offline'
    tone = 'bg-amber-300 text-amber-950'
  } else if (data) {
    text = chipText(data, fallen)
    if (degraded) tone = 'bg-amber-300 text-amber-950'
    else if (keyed) tone = 'bg-emerald-200 text-emerald-950'
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}
      title={data ? `Sarvam key: ${data.keys.sarvam ? 'set' : 'not set'}` : undefined}
      data-testid="status-chip"
    >
      <span className={`h-2 w-2 rounded-full ${degraded || data === null ? 'bg-amber-700' : 'bg-emerald-400'}`} aria-hidden />
      {text}
    </span>
  )
}
