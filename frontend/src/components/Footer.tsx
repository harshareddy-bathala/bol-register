import { useT } from '../i18n'
import ThemeToggle from './ThemeToggle'

// Every screen marks the dataset as fake sample data (CLAUDE.md section 13).
export default function Footer() {
  const { t, lang } = useT()
  return (
    <footer className="flex items-center justify-center gap-3 px-4 py-6 text-center text-micro text-mute">
      <span>
        {t('sample_data')}
        {lang !== 'en' && <span> · Sample data — prototype</span>}
      </span>
      <ThemeToggle />
    </footer>
  )
}
