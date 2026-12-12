// Bottom sheet on a phone, centred dialog from 640 px. Rises in with
// cube-motion and leaves before it unmounts. Escape and the scrim close it.
// Focus moves into it on open, Tab stays inside, and returns to the opener on close.
// Rendered into <body> (a portal): opened from inside a sticky sidebar it would
// otherwise sit under the page content (sticky elements start their own layer).
import { Rise } from 'cube-motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDialogFocus } from '../../lib/useDialogFocus'

interface Props {
  open: boolean
  onClose?: () => void
  label: string
  children: ReactNode
  testId?: string
  tone?: 'risk'
  wide?: boolean
  /** Scroll the content inside the sheet (for sheets that do not bring their own scroll area). */
  scroll?: boolean
}

export default function Sheet({ open, onClose, label, children, testId, tone, wide, scroll }: Props) {
  const box = useRef<HTMLDivElement>(null)
  useDialogFocus(box, open)
  useEffect(() => {
    if (!open || !onClose) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, onClose])

  return createPortal(
    <Rise show={open} className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="scrim" onClick={onClose} aria-hidden />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-testid={testId}
        className={`relative flex outline-none max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[28px] border bg-surface shadow-[0_-1px_0_var(--line)] sm:rounded-[28px] ${
          wide ? 'sm:max-w-xl' : 'sm:max-w-md'
        } ${tone === 'risk' ? 'border-risk-line' : 'border-line'}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grabber sm:hidden" aria-hidden />
        {scroll ? <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div> : children}
      </div>
    </Rise>,
    document.body,
  )
}
