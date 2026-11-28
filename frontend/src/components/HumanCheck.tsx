// "Quick check that you're a person" before the app opens. An invisible ALTCHA
// widget (self-hosted proof-of-work, no third party, no keys) solves a small
// puzzle from /api/human/challenge; the server checks it and sets a cookie.
// Our own UI on top: the orb thinks while the puzzle runs, then morphs to a tick.
import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import { markVerified } from '../api/human'
import { tr } from '../i18n'
import Orb from './motion/Orb'
import { ShieldIcon } from './icons'
import Sheet from './ui/Sheet'

type Step = 'idle' | 'checking' | 'verified' | 'failed' | 'offline'

interface Props {
  open: boolean
  lang: string
  onClose: () => void
  onVerified: () => void
}

type Widget = HTMLElement & { verify: () => Promise<unknown> | void; reset: () => void }

export default function HumanCheck({ open, lang, onClose, onVerified }: Props) {
  const [step, setStep] = useState<Step>('idle')
  const host = useRef<HTMLDivElement>(null)
  const widget = useRef<Widget | null>(null)
  const t = (k: string) => tr(lang, `human.${k}`)
  const en = (k: string) => tr('en', `human.${k}`)

  // Browser Back closes the sheet instead of leaving the site: opening it adds a
  // history entry. Closing it any other way removes that entry again; after a
  // pass it is left alone, so the move into the app is not undone.
  const close = useRef(onClose)
  close.current = onClose
  const passed = useRef(false)
  useEffect(() => {
    if (!open) return
    passed.current = false
    let popped = false
    history.pushState({ ...(history.state ?? {}), bolCheck: true }, '')
    const onPop = () => {
      popped = true
      close.current()
    }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      if (!popped && !passed.current && history.state?.bolCheck) history.back()
    }
  }, [open])

  // Load the widget only when the sheet opens (keeps it out of the app bundle).
  useEffect(() => {
    if (!open) return
    let gone = false
    setStep('idle')
    void import('altcha').then(() => {
      if (gone || !host.current) return
      const w = document.createElement('altcha-widget') as Widget
      w.setAttribute('challenge', '/api/human/challenge')
      w.setAttribute('display', 'invisible')
      w.setAttribute('auto', 'off')
      w.setAttribute('name', 'altcha')
      w.setAttribute('configuration', JSON.stringify({ hideLogo: true, hideFooter: true, minDuration: 600 }))
      w.addEventListener('verified', (ev) => {
        const payload = (ev as CustomEvent<{ payload?: string }>).detail?.payload
        if (payload) void finish(payload)
      })
      w.addEventListener('statechange', (ev) => {
        const state = (ev as CustomEvent<{ state: string }>).detail?.state
        if (state === 'error' || state === 'expired') setStep(navigator.onLine ? 'failed' : 'offline')
      })
      host.current.appendChild(w)
      widget.current = w
    })
    return () => {
      gone = true
      widget.current?.remove()
      widget.current = null
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async (payload: string) => {
    try {
      await api.humanVerify(payload)
      markVerified(true)
      passed.current = true
      setStep('verified')
      window.setTimeout(onVerified, 650) // let the tick land before the page morphs
    } catch {
      setStep(navigator.onLine ? 'failed' : 'offline')
      widget.current?.reset()
    }
  }

  const start = () => {
    if (!navigator.onLine) return setStep('offline')
    if (!widget.current) return setStep('failed')
    setStep('checking')
    try {
      widget.current.reset()
      void widget.current.verify()
    } catch {
      setStep('failed')
    }
  }

  const label =
    step === 'checking' ? t('checking') : step === 'verified' ? t('verified') : step === 'failed' || step === 'offline' ? t('retry') : t('button')
  const orb = step === 'checking' ? 'thinking' : step === 'verified' ? 'saved' : step === 'failed' || step === 'offline' ? 'error' : 'rest'

  return (
    <Sheet open={open} onClose={step === 'checking' ? undefined : onClose} label={t('title')} testId="human-check">
      {/* Scrolls on its own and stays fluid, so the button is reachable even at 200% zoom. */}
      <div className="flex min-h-0 flex-col items-center overflow-y-auto px-4 pb-7 pt-6 text-center sm:px-6">
        <Orb state={orb} size={84} icon={step === 'verified' ? undefined : <ShieldIcon className="orb-icon" />} />
        <h2 className="font-display mt-5 max-w-full text-[28px] leading-tight text-ink [overflow-wrap:anywhere]">{t('title')}</h2>
        {lang !== 'en' && <p className="text-sm text-mute">{en('title')}</p>}
        <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-ink-2">{t('body')}</p>

        <button
          type="button"
          onClick={start}
          disabled={step === 'checking' || step === 'verified'}
          data-testid="human-check-button"
          aria-live="polite"
          className="press mt-6 flex min-h-14 w-full max-w-xs shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-4 py-2 text-[17px] font-medium text-paper disabled:opacity-90 sm:gap-3 sm:px-6"
        >
          <span
            className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-[1.5px] ${step === 'verified' ? 'border-paper bg-paper text-ink' : 'border-paper/70'}`}
            aria-hidden
          >
            {step === 'verified' && (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5 10 17l9-10" />
              </svg>
            )}
            {step === 'checking' && <span className="h-2 w-2 animate-pulse rounded-full bg-paper" />}
          </span>
          {/* Plain text (a morph never wraps): the label must fit at 200% zoom too */}
          <span className="min-w-0 text-balance [overflow-wrap:anywhere]">{label}</span>
        </button>

        <p className="mt-3 min-h-5 text-sm" role="status" data-testid="human-check-status">
          {step === 'failed' && <span className="text-risk">{t('failed')}</span>}
          {step === 'offline' && <span className="text-wait">{t('offline')}</span>}
          {(step === 'idle' || step === 'checking' || step === 'verified') && <span className="text-mute">{t('note')}</span>}
        </p>
        <div ref={host} className="sr-only" aria-hidden />
      </div>
    </Sheet>
  )
}
