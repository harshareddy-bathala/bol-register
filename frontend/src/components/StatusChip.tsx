// Header chip showing which providers are active, e.g. "Voice: browser · Parser: built-in".
import { api } from '../api/client'
import type { Health } from '../api/types'
import { useFetch } from '../api/useFetch'

export function chipText(h: Health): string {
  const voice = h.providers.stt === 'sarvam' ? 'Sarvam' : 'browser'
  const parser = h.providers.extractor === 'llm' ? 'LLM' : 'built-in'
  return `Voice: ${voice} · Parser: ${parser}`
}

export default function StatusChip() {
  const { data, error } = useFetch(api.health)
  const keyed = !!data && (data.keys.sarvam || data.keys.llm)

  let text = '…'
  let tone = 'bg-white/15 text-white'
  if (error) {
    text = 'Server offline'
    tone = 'bg-amber-300 text-amber-950'
  } else if (data) {
    text = chipText(data)
    if (keyed) tone = 'bg-emerald-200 text-emerald-950'
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}
      title={data ? `Keys — Sarvam: ${data.keys.sarvam ? 'set' : 'not set'}, LLM: ${data.keys.llm ? 'set' : 'not set'}` : undefined}
      data-testid="status-chip"
    >
      <span className={`h-2 w-2 rounded-full ${error ? 'bg-amber-700' : 'bg-emerald-400'}`} aria-hidden />
      {text}
    </span>
  )
}
