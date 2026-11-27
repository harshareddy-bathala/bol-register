import { useT } from '../i18n'

// Every screen marks the dataset as fake sample data (CLAUDE.md section 13).
export default function Footer() {
  const { t, lang } = useT()
  return (
    <footer className="px-4 py-6 text-center text-[12.5px] text-mute">
      {t('sample_data')}
      {lang !== 'en' && <span> · Sample data — prototype</span>}
    </footer>
  )
}
