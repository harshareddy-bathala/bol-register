// Footer button that switches between the light (default) and dark theme.
import { useTheme } from '../lib/theme'
import { MoonIcon, SunIcon } from './icons'

export default function ThemeToggle({ className = '' }: { className?: string }) {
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
      className={`press grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line-strong text-ink hover:border-ink ${className}`}
    >
      {dark ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
    </button>
  )
}
