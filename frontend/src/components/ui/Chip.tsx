// A selectable pill (filters, language picks, sample tabs). For read-only
// status labels use Tag.
import type { ButtonHTMLAttributes } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  on?: boolean
}

export default function Chip({ on = false, className = '', type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      aria-pressed={on}
      className={`press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-small font-medium ${
        on ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-surface text-ink hover:border-ink'
      } ${className}`}
      {...rest}
    />
  )
}
