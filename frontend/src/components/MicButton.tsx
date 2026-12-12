// The hold-to-talk orb (≥ 88 px) in the bottom third, with the live level in
// the orb's halo and the interim transcript above it. On a phone it is a fixed
// dock with a tool on each side; on desktop it sits in the side panel.
import type { PointerEvent, ReactNode } from 'react'
import { useT } from '../i18n'
import MorphText from './motion/MorphText'
import LevelBars from './motion/LevelBars'
import Orb, { type OrbState } from './motion/Orb'
import { DOCK_CLEARANCE } from './Toast'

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
  variant?: 'dock' | 'panel' | 'bar'
  /** Listening after a click (not a hold): show Stop; it also ends at a pause. */
  tapping?: boolean
  onStop?: () => void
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
  const stopButton = p.listening && p.tapping && p.onStop && (
    <button type="button" onClick={p.onStop} data-testid="mic-stop"
      className="press pointer-events-auto flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-small font-semibold text-paper">
      <span className="h-2.5 w-2.5 rounded-[2px] bg-paper" aria-hidden />
      {t('ob_stop')}
    </button>
  )

  const orbButton = (size: number) => (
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
      // Space is handled page-wide (voice/useSpaceToTalk.ts); Enter works on the focused orb.
      onKeyDown={(e) => e.key === 'Enter' && !e.repeat && p.onPress()}
      onKeyUp={(e) => e.key === 'Enter' && p.onRelease()}
      data-space-talk
      className="pointer-events-auto grid touch-none select-none place-items-center rounded-full disabled:cursor-not-allowed"
      style={{ width: size + 8, height: size + 8 }}
    >
      <Orb state={state} size={size} level={p.level} vtName="orb" />
    </button>
  )

  // In the tab bar: the orb is raised out of the bar; what she is saying floats
  // just above the orb (messages use the toast layer at the same height).
  if (p.variant === 'bar') {
    return (
      <>
        <div className="pointer-events-none fixed inset-x-0 z-40 px-4" style={{ bottom: DOCK_CLEARANCE }}>
          <div className="mx-auto flex max-w-md flex-col gap-2">
            {p.notice && <div className="pointer-events-auto">{p.notice}</div>}
            {p.listening && (
              <div className="flex flex-col items-center gap-2 rounded-[22px] border border-line bg-surface px-4 py-3 shadow-lg">
                <LevelBars level={p.level} />
                <p className="min-h-6 text-center text-[17px] leading-snug text-ink" aria-live="polite">{p.interim || '…'}</p>
                {stopButton}
              </div>
            )}
          </div>
        </div>
        <div className="-mt-10 flex flex-col items-center">
          {orbButton(76)}
          {/* One short word fits between the tab labels in every script; the full
              sentence stays on the button as its aria-label. */}
          <span className="mt-0.5 block w-full max-w-[min(84px,calc(100%-6px))] truncate whitespace-nowrap text-center text-[11.5px] font-semibold leading-tight text-ink max-[359px]:text-[10px]" aria-hidden>
            <MorphText>{p.listening ? t('listening') : p.speaking ? t('speaking') : t('tab_speak')}</MorphText>
          </span>
        </div>
      </>
    )
  }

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
        {orbButton(104)}
        <div className="pointer-events-auto flex justify-end">{p.right}</div>
      </div>
      <span className="text-[16px] font-semibold text-ink">
        <MorphText>{p.label}</MorphText>
      </span>
      {stopButton || <span className="min-h-4 text-[12.5px] text-mute">{p.listening ? t('release_to_stop') : ''}</span>}
      {p.listening && p.tapping && <span className="text-[12.5px] text-mute">{t('tap_hint')}</span>}
      {/* Laptops only (fine pointer, wide screen): the keyboard way to hold the orb. */}
      {!p.listening && !p.disabled && (
        <span className="hidden text-center text-[12.5px] text-mute lg:pointer-fine:block" data-testid="space-hint">
          {t('space_hint')}
        </span>
      )}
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
