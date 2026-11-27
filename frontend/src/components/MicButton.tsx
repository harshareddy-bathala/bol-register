// The hold-to-talk orb (≥ 88 px) in the bottom third, with the live level in
// the orb's halo and the interim transcript above it. On a phone it is a fixed
// dock with a tool on each side; on desktop it sits in the side panel.
import type { PointerEvent, ReactNode } from 'react'
import { useT } from '../i18n'
import MorphText from './motion/MorphText'
import Orb, { type OrbState } from './motion/Orb'

interface Props {
  listening: boolean
  busy: boolean
  speaking?: boolean
  saved?: boolean
  disabled: boolean
  level: number
  interim: string
  label: string
  onPress: () => void
  onRelease: () => void
  notice?: ReactNode
  left?: ReactNode
  right?: ReactNode
  variant?: 'dock' | 'panel'
}

export default function MicButton(p: Props) {
  const { t } = useT()
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId) // keep the hold even if the finger slides
    p.onPress()
  }
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    p.onRelease()
  }
  const state: OrbState = p.listening
    ? 'listening'
    : p.saved
      ? 'saved'
      : p.busy
        ? 'thinking'
        : p.speaking
          ? 'speaking'
          : p.disabled
            ? 'disabled'
            : 'rest'
  const dock = (p.variant ?? 'dock') === 'dock'

  const inner = (
    <div className={`mx-auto flex w-full flex-col items-center gap-2 ${dock ? 'max-w-md px-4' : ''}`}>
      {p.notice && <div className="pointer-events-auto w-full">{p.notice}</div>}
      {p.listening && (
        <p
          className="pointer-events-auto min-h-6 w-full rounded-2xl border border-line bg-surface px-4 py-2 text-center text-[16px] text-ink"
          aria-live="polite"
        >
          {p.interim || '…'}
        </p>
      )}
      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="pointer-events-auto flex justify-start">{p.left}</div>
        <button
          type="button"
          disabled={p.disabled}
          aria-label={p.label}
          aria-pressed={p.listening}
          data-testid="mic-button"
          data-coach="orb"
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={up}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && p.onPress()}
          onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && p.onRelease()}
          className="pointer-events-auto grid h-[112px] w-[112px] touch-none select-none place-items-center rounded-full disabled:cursor-not-allowed"
        >
          <Orb state={state} size={104} level={p.level} vtName="orb" />
        </button>
        <div className="pointer-events-auto flex justify-end">{p.right}</div>
      </div>
      <span className="text-[16px] font-semibold text-ink">
        <MorphText>{p.label}</MorphText>
      </span>
      <span className="min-h-4 text-[12.5px] text-mute">{p.listening ? t('release_to_stop') : ''}</span>
    </div>
  )

  if (!dock) return <div className="flex flex-col items-center">{inner}</div>
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pt-12"
      style={{
        paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))',
        background: 'linear-gradient(to top, var(--paper) 62%, color-mix(in srgb, var(--paper) 0%, transparent))',
      }}
    >
      {inner}
    </div>
  )
}

/** A small round tool beside the orb (samples, ask). */
export function DockTool({ icon, label, onClick, testId, coach }: { icon: ReactNode; label: string; onClick: () => void; testId?: string; coach?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      data-coach={coach}
      className="press flex min-h-12 max-w-[120px] flex-col items-center gap-1 rounded-2xl px-2 py-1 text-ink-2"
    >
      <span className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-ink">{icon}</span>
      <span className="text-center text-[11.5px] font-medium leading-tight">{label}</span>
    </button>
  )
}
