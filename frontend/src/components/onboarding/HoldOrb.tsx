// A hold-to-talk orb for onboarding: hold and speak (or tap once and speak for
// a few seconds). The halo follows the mic level and the words appear as they
// are heard. Space/Enter work like a press for keyboard users.
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { tr } from '../../i18n'
import { isAppleMobile, speechSupported } from '../../voice/speech'
import { useLevelMeter } from '../../voice/useLevelMeter'
import { useRecognizer } from '../../voice/useRecognizer'
import Orb from '../motion/Orb'
import { MicBlockedToast } from '../FlowBanner'
import { ToastLayer } from '../Toast'

interface Props {
  lang: string
  onText: (text: string) => void
  label: string
  size?: number
  showText?: boolean
  testId?: string
}

const TAP_MS = 400 // shorter than this is a tap: listen for a few seconds instead
const TAP_LISTEN_MS = 4500

export default function HoldOrb({ lang, onText, label, size = 120, showText = true, testId }: Props) {
  const rec = useRecognizer()
  const meter = useLevelMeter()
  const [on, setOn] = useState(false)
  const pressedAt = useRef(0)
  const supported = speechSupported()

  const [blockedOpen, setBlockedOpen] = useState(false)
  const press = () => {
    if (on || !supported) return
    pressedAt.current = Date.now()
    setOn(true)
    setBlockedOpen(true)
    void meter.start()
    void rec.hold(lang).then((text) => {
      meter.stop()
      setOn(false)
      onText(text.trim())
    })
  }
  const release = () => {
    if (!on) return
    if (Date.now() - pressedAt.current < TAP_MS) window.setTimeout(rec.release, TAP_LISTEN_MS)
    else rec.release()
  }

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    press()
  }
  const key = (e: KeyboardEvent<HTMLButtonElement>, isDown: boolean) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (isDown && !e.repeat) press()
    if (!isDown) release()
  }

  const problem = !supported ? (isAppleMobile() ? 'no_speech_ios' : 'no_speech_browser') : rec.error === 'not-allowed' || rec.error === 'audio-capture' ? 'mic_blocked' : null

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        aria-label={label}
        aria-pressed={on}
        disabled={!supported}
        data-testid={testId}
        onPointerDown={down}
        onPointerUp={(e) => { e.preventDefault(); release() }}
        onPointerCancel={release}
        onKeyDown={(e) => key(e, true)}
        onKeyUp={(e) => key(e, false)}
        onContextMenu={(e) => e.preventDefault()}
        className="touch-none select-none rounded-full disabled:cursor-not-allowed"
      >
        <Orb state={!supported ? 'disabled' : on ? 'listening' : 'rest'} level={meter.level} size={size} />
      </button>
      {showText ? (
        // One reserved slot for what she says, the hint, or a problem (no voice, mic
        // blocked), so a message never pushes the "Next" button down.
        <div className="mt-4 flex min-h-[7.5rem] w-full max-w-xs flex-col items-center text-center" aria-live="polite" data-testid="hold-orb-text">
          {problem && !on ? (
            <p className="rounded-2xl border border-wait-line bg-wait-bg px-4 py-3 text-small text-wait" role="status" data-testid="hold-orb-problem">
              {tr(lang, problem)}
            </p>
          ) : (
            <p className="text-body text-ink">
              {on ? rec.interim || <span className="text-mute">{tr(lang, 'listening')}</span> : <span className="text-small text-mute">{label}</span>}
            </p>
          )}
        </div>
      ) : (
        // A small orb beside a field: a blocked mic is told in the toast layer.
        problem === 'mic_blocked' && blockedOpen && (
          <ToastLayer dock={false}>
            <MicBlockedToast lang={lang} onClose={() => setBlockedOpen(false)} />
          </ToastLayer>
        )
      )}
    </div>
  )
}
