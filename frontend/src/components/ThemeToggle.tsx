// Footer button that switches between the light (default) and dark theme.
import { useTheme } from '../lib/theme'
import { MoonIcon, SunIcon } from './icons'

/** inverse: on an ink background (the landing footer). */
export default function ThemeToggle({ className = '', inverse = false }: { className?: string; inverse?: boolean }) {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label="Dark theme"
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      data-testid="theme-toggle"
      className={`press grid h-11 w-11 shrink-0 place-items-center rounded-full border ${inverse ? 'border-paper/40 text-paper hover:border-paper' : 'border-line-strong text-ink hover:border-ink'} ${className}`}
    >
      {dark ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
    </button>
  )
}
