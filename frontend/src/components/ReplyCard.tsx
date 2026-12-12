import { useState } from 'react'
import type { ReferralRow } from '../api/types'
import { useT } from '../i18n'
import { useSpeak } from '../voice/useSpeak'
import { ChatIcon, CheckIcon, SpeakerIcon } from './icons'

// The ANM's reply to a high-risk visit, on top of Today: read it aloud in her
// language, then "OK" marks it heard. The reply is a fixed outcome the ANM
// picked (+ her short note); the app itself never advises.
export default function ReplyCard({ reply, onDone }: { reply: ReferralRow; onDone: (id: number) => void }) {
  const { t, lang } = useT()
  const tts = useSpeak()
  const [busy, setBusy] = useState(false)
  return (
    <li className="rounded-[24px] border border-line-strong bg-surface p-4" data-testid="reply-card">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-paper">
          <ChatIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink-2">{t('anm_replied')}</p>
          <p className="mt-0.5 text-[17px] font-semibold leading-snug text-ink" data-testid="reply-text">{reply.body || reply.text}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => void tts.speak(reply.text, lang)}
          className="press inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-line-strong px-4 text-[15px] font-semibold text-ink"
          data-testid="reply-hear"
        >
          <SpeakerIcon className="h-5 w-5" /> {t('hear_it')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            tts.stop()
            onDone(reply.id)
          }}
          className="press inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-ink px-4 text-[15px] font-semibold text-paper disabled:opacity-50"
          data-testid="reply-ok"
        >
          <CheckIcon className="h-5 w-5" /> {t('got_it')}
        </button>
      </div>
    </li>
  )
}
