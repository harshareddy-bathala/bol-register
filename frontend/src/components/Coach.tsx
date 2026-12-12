// Three one-time hints on Today after onboarding: the orb, the due cards, the
// samples. A spotlight cut-out around the real element plus a short card.
// Shown once (localStorage COACH_KEY = 'pending' → '1'); any tap can finish it.
import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useT } from '../i18n'
import Button from './ui/Button'

export const COACH_KEY = 'bol-register.coached'
const STEPS = [
  ['orb', 'coach_orb'],
  ['cards', 'coach_cards'],
  ['samples', 'coach_samples'],
] as const

function pending() {
  try {
    return window.localStorage.getItem(COACH_KEY) === 'pending'
  } catch {
    return false
  }
}

/** The first visible element with data-coach=name. */
function find(name: string): HTMLElement | null {
  const els = Array.from(document.querySelectorAll<HTMLElement>(`[data-coach="${name}"]`))
  return els.find((el) => el.getBoundingClientRect().width > 0) ?? null
}

export default function Coach({ ready }: { ready: boolean }) {
  const { t } = useT()
  const [on, setOn] = useState(pending)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)

  const finish = useCallback(() => {
    setOn(false)
    try {
      window.localStorage.setItem(COACH_KEY, '1')
    } catch {
      /* ignore */
    }
  }, [])

  // Measure the current target; skip a step whose target is not on screen.
  const measure = useCallback(() => {
    const el = find(STEPS[i][0])
    if (!el) return i < STEPS.length - 1 ? setI(i + 1) : finish()
    setRect(el.getBoundingClientRect())
  }, [i, finish])

  useLayoutEffect(() => {
    if (!on || !ready) return
    find(STEPS[i][0])?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior })
    measure()
  }, [on, ready, i, measure])

  useEffect(() => {
    if (!on || !ready) return
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, { passive: true })
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure)
    }
  }, [on, ready, measure])

  if (!on || !ready || !rect) return null
  const pad = 10
  // Keep the spotlight on screen (a long list is taller than the phone) and put
  // the hint on whichever side has more room, so it never lands off-screen.
  const vh = window.innerHeight
  const top = Math.max(rect.top, 8)
  const bottom = Math.min(rect.bottom, vh - 8)
  const box = { left: rect.left, width: rect.width, top, height: Math.max(0, bottom - top), bottom }
  const above = top > vh - bottom
  const next = () => (i < STEPS.length - 1 ? setI(i + 1) : finish())

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={t(STEPS[i][1])} data-testid="coach">
      {/* Spotlight: a transparent box whose huge shadow dims everything else */}
      <div
        aria-hidden
        className="pointer-events-none absolute rounded-[28px] transition-[left,top,width,height] duration-300"
        style={{
          left: box.left - pad,
          top: box.top - pad,
          width: box.width + pad * 2,
          height: box.height + pad * 2,
          boxShadow: '0 0 0 9999px rgb(10 10 10 / 0.62)',
        }}
      />
      <div
        className="absolute inset-x-4 mx-auto max-w-sm rounded-[24px] border border-line bg-surface p-5 shadow-xl"
        style={above ? { bottom: Math.min(vh - box.top + pad + 14, vh - 160) } : { top: Math.min(box.bottom + pad + 14, vh - 160) }}
      >
        <p className="text-lead text-ink">{t(STEPS[i][1])}</p>
        <div className="mt-4 flex items-center justify-between">
          <span className="flex gap-1.5" aria-hidden>
            {STEPS.map((_, k) => (
              <span key={k} className={`h-1.5 rounded-full ${k === i ? 'w-5 bg-ink' : 'w-1.5 bg-line-strong'}`} />
            ))}
          </span>
          <Button onClick={next} data-testid="coach-next" autoFocus>
            {i < STEPS.length - 1 ? t('ob_next') : t('coach_ok')}
          </Button>
        </div>
      </div>
    </div>
  )
}
