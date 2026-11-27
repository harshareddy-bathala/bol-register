// The big hold-to-talk button (≥ 88 px) in the bottom third, with a live level
// meter and the interim transcript while held.
import type { PointerEvent, ReactNode } from 'react'
import { useT } from '../i18n'
import { MicIcon } from './icons'

interface Props {
  listening: boolean
  busy: boolean
  disabled: boolean
  level: number
  interim: string
  label: string
  onPress: () => void
  onRelease: () => void
  notice?: ReactNode
}

export default function MicButton({ listening, busy, disabled, level, interim, label, onPress, onRelease, notice }: Props) {
  const { t } = useT()
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId) // keep the hold even if the finger slides
    onPress()
  }
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    onRelease()
  }
  const ring = listening ? 8 + Math.round(level * 28) : 8

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-slate-100 via-slate-100/95 to-transparent pb-5 pt-10">
      <div className="mx-auto flex max-w-md flex-col items-center gap-2 px-4">
        {notice && <div className="pointer-events-auto w-full">{notice}</div>}
        {listening && (
          <p className="pointer-events-auto min-h-6 w-full rounded-xl bg-white/90 px-3 py-1 text-center text-base text-slate-800 shadow" aria-live="polite">
            {interim || '…'}
          </p>
        )}
        <button
          type="button"
          disabled={disabled}
          aria-label={label}
          aria-pressed={listening}
          data-testid="mic-button"
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={up}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && onPress()}
          onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && onRelease()}
          style={{ boxShadow: `0 0 0 ${ring}px ${listening ? 'rgba(220,38,38,0.25)' : 'rgba(15,118,110,0.15)'}` }}
          className={`pointer-events-auto flex h-24 w-24 touch-none select-none items-center justify-center rounded-full text-white shadow-lg transition-[box-shadow,background-color] duration-75 disabled:opacity-50 ${
            listening ? 'bg-red-600' : busy ? 'bg-teal-500' : 'bg-teal-700 active:bg-teal-800'
          }`}
        >
          <MicIcon className={`h-12 w-12 ${busy ? 'animate-pulse' : ''}`} />
        </button>
        <span className="text-base font-semibold text-slate-800">{label}</span>
        {listening && <span className="text-xs text-slate-500">{t('release_to_stop')}</span>}
      </div>
    </div>
  )
}
