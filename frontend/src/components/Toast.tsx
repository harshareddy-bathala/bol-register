// Messages that come and go ("say it again", mic blocked, network) live in one
// fixed layer: on a phone just above the tab bar and the raised orb, on a
// desktop at the bottom left. They never push the page down or cover the orb,
// the tab bar or the main buttons, and each one can be closed.
import { Rise } from 'cube-motion/react'
import type { ReactNode } from 'react'
import { tr } from '../i18n'
import { AlertIcon, CloseIcon } from './icons'

/** Above the phone tab bar (70 px) and the orb raised out of it (top at ~106 px). */
export const DOCK_CLEARANCE = 'calc(114px + env(safe-area-inset-bottom, 0px))'
const PLAIN_CLEARANCE = 'calc(16px + env(safe-area-inset-bottom, 0px))'

/** The fixed layer. Always in the page, so screen readers hear what appears in it. */
export function ToastLayer({ dock, children }: { dock: boolean; children?: ReactNode }) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[45] px-4 lg:inset-x-auto lg:left-8 lg:w-[440px] lg:px-0"
      style={{ bottom: dock ? DOCK_CLEARANCE : PLAIN_CLEARANCE }}
      role="status"
      aria-live="polite"
      data-testid="toast-layer"
    >
      <div className="mx-auto flex max-w-md flex-col gap-2">{children}</div>
    </div>
  )
}

interface ToastProps {
  lang: string
  tone?: 'wait' | 'risk' | 'plain'
  icon?: ReactNode
  onDismiss?: () => void
  children: ReactNode
  action?: ReactNode
  testId?: string
}

/** One message card in the layer: icon, text (scrolls if a long one is taller than the space), close. */
export function Toast({ lang, tone = 'wait', icon, onDismiss, children, action, testId }: ToastProps) {
  const colours =
    tone === 'risk' ? 'border-risk-line bg-risk-bg text-risk' : tone === 'plain' ? 'border-line bg-surface text-ink-2' : 'border-wait-line bg-wait-bg text-wait'
  return (
    <Rise
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-3xl border p-3 pl-3.5 shadow-lg ${colours}`}
      data-testid={testId}
    >
      <span className="mt-0.5 shrink-0">{icon ?? <AlertIcon className="h-5 w-5" />}</span>
      <div className="max-h-[32dvh] min-w-0 flex-1 overflow-y-auto">
        <div className="text-[15px] font-medium leading-snug">{children}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={tr(lang, 'close')}
          className="press -my-1 -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full"
          data-testid={testId ? `${testId}-close` : undefined}
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      )}
    </Rise>
  )
}
