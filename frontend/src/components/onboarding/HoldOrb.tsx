// A hold-to-talk orb for onboarding: hold and speak (or tap once and speak for
// a few seconds). The halo follows the mic level and the words appear as they
// are heard. Space/Enter work like a press for keyboard users.
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { tr } from '../../i18n'
import { isAppleMobile, speechSupported } from '../../voice/speech'
import { hush } from '../../voice/useSpeak'
import { useSpaceToTalk } from '../../voice/useSpaceToTalk'
import { useLevelMeter } from '../../voice/useLevelMeter'
import { recErrorKey, useRecognizer } from '../../voice/useRecognizer'
import Orb from '../motion/Orb'
import { Toast, ToastLayer } from '../Toast'

interface Props {
  lang: string
  onText: (text: string) => void
  label: string
  size?: number
  showText?: boolean
  testId?: string
  /** The step's main orb: hold Space anywhere on a laptop to use it. */
  space?: boolean
}

const TAP_MS = 400 // shorter than this is a tap: listen for a few seconds instead
const TAP_LISTEN_MS = 4500

export default function HoldOrb({ lang, onText, label, size = 120, showText = true, testId, space = false }: Props) {
  const rec = useRecognizer()
  const meter = useLevelMeter()
  const [on, setOn] = useState(false)
  const pressedAt = useRef(0)
  const supported = speechSupported()

  const [blockedOpen, setBlockedOpen] = useState(false)
  const [tapping, setTapping] = useState(false)
  const tapTimer = useRef(0)
  const stop = () => {
    window.clearTimeout(tapTimer.current)
    setTapping(false)
    rec.release()
  }
  const press = () => {
    if (on && tapping) return stop() // a second press ends a tap-listen
    if (on || !supported) return
    hush() // the app stops talking, so the mic hears her, not its own prompt
    pressedAt.current = Date.now()
    setOn(true)
    setBlockedOpen(true)
    void meter.start()
    void rec.hold(lang).then((text) => {
      meter.stop()
      window.clearTimeout(tapTimer.current)
      setTapping(false)
      setOn(false)
      onText(text.trim())
    })
  }
  const release = () => {
    if (!on || tapping) return
    if (Date.now() - pressedAt.current < TAP_MS) {
      setTapping(true)
      tapTimer.current = window.setTimeout(stop, TAP_LISTEN_MS)
    } else rec.release()
  }
  useSpaceToTalk({ press, release, cancel: () => on && stop(), enabled: space && supported })

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    press()
  }
  const key = (e: KeyboardEvent<HTMLButtonElement>, isDown: boolean) => {
    if (e.key === ' ' && space) return // the page-wide Space handler has it
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (isDown && !e.repeat) press()
    if (!isDown) release()
  }

  const problem = !supported ? (isAppleMobile() ? 'no_speech_ios' : 'no_speech_browser') : recErrorKey(rec.error)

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
        data-space-talk={space || undefined}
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
          {on && tapping && (
            <button type="button" onClick={stop} data-testid="hold-orb-stop"
              className="press mt-3 flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-small font-semibold text-paper">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-paper" aria-hidden />
              {tr(lang, 'ob_stop')}
            </button>
          )}
          {space && supported && !on && (
            <span className="mt-2 hidden text-[12.5px] text-mute lg:pointer-fine:block">{tr(lang, 'space_hint')}</span>
          )}
        </div>
      ) : (
        // A small orb beside a field: a blocked mic is told in the toast layer.
        problem && supported && blockedOpen && (
          <ToastLayer dock={false}>
            <Toast lang={lang} onDismiss={() => setBlockedOpen(false)} testId="mic-blocked">
              {tr(lang, problem)}
            </Toast>
          </ToastLayer>
        )
      )}
    </div>
  )
}
