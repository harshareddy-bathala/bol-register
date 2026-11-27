// Header chip showing which providers are active, e.g. "Voice: browser · Parser: built-in"
// or "Voice: Sarvam · Parser: Sarvam LLM", in her language. If a keyed provider fails at
// runtime the chip says so ("Parser: built-in (LLM failed)") and turns amber. With no
// way to listen in this browser it says "No voice here — samples work".
import type { Health } from '../api/types'
import { tr, useT } from '../i18n'
import { speechSupported } from '../voice/speech'
import { useFallbacks, useProviders, type Capability } from '../voice/providers'
import { recorderSupported } from '../voice/useRecorder'

export function chipText(h: Health, fallen: ReadonlySet<Capability> = new Set(), lang = 'en'): string {
  const t = (k: string) => tr(lang, `chip.${k}`)
  const sarvamVoice = h.providers.stt === 'sarvam' || h.providers.tts === 'sarvam'
  const canListen = speechSupported() || (h.providers.stt === 'sarvam' && recorderSupported())
  const voiceDown = sarvamVoice && (fallen.has('stt') || fallen.has('tts'))
  const llm = h.providers.extractor === 'llm'
  const parser = !llm ? t('builtin') : fallen.has('extractor') ? t('llm_failed') : 'Sarvam LLM'
  if (!canListen) return `${t('no_voice')} · ${t('parser')}: ${parser}`
  const voice = !sarvamVoice ? t('browser') : voiceDown ? t('sarvam_failed') : 'Sarvam'
  return `${t('voice')}: ${voice} · ${t('parser')}: ${parser}`
}

/** `lang` overrides the app language (the ANM dashboard is English). */
export default function StatusChip({ lang: forced }: { lang?: string } = {}) {
  const app = useT()
  const lang = forced ?? app.lang
  const data = useProviders()
  const fallen = useFallbacks()
  const keyed = !!data && data.keys.sarvam
  const degraded = keyed && fallen.size > 0
  const warn = data === null || degraded

  let text = '…'
  if (data === null) text = tr(lang, 'chip.offline')
  else if (data) text = chipText(data, fallen, lang)

  return (
    <span
      lang={lang}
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
