// Bottom sheet on a phone, centred dialog from 640 px. Rises in with
// cube-motion and leaves before it unmounts. Escape and the scrim close it.
import { Rise } from 'cube-motion/react'
import { useEffect, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose?: () => void
  label: string
  children: ReactNode
  testId?: string
  tone?: 'risk'
  wide?: boolean
}

export default function Sheet({ open, onClose, label, children, testId, tone, wide }: Props) {
  useEffect(() => {
    if (!open || !onClose) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, onClose])

  return (
    <Rise show={open} className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="scrim" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        data-testid={testId}
        className={`relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[28px] border bg-surface shadow-[0_-1px_0_var(--line)] sm:rounded-[28px] ${
          wide ? 'sm:max-w-xl' : 'sm:max-w-md'
        } ${tone === 'risk' ? 'border-risk-line' : 'border-line'}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grabber sm:hidden" aria-hidden />
        {children}
      </div>
    </Rise>
  )
}
