// Today screen: houses due today (and overdue), high risk on top.
// The server already sorts: high risk → overdue → date → name.
import { api } from '../api/client'
import { useFetch } from '../api/useFetch'
import DueCard from '../components/DueCard'
import Footer from '../components/Footer'
import Header from '../components/Header'
import MicButton from '../components/MicButton'
import { useT } from '../i18n'
import type { Profile } from '../api/types'

function formatDate(iso: string, lang: string): string {
  const locale = lang === 'en' ? 'en-IN' : `${lang}-IN`
  return new Date(`${iso}T00:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
}

export default function Today({ profile }: { profile: Profile | null }) {
  const { t, lang } = useT()
  const { data, error, loading, reload } = useFetch(() => api.today())

  return (
    <div className="min-h-dvh bg-slate-100 pb-48">
      <Header subtitle={profile ? `${profile.name} · ${profile.village}` : undefined} />

      <main className="mx-auto max-w-md px-4 pt-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h1 className="text-2xl font-bold text-slate-900">{t('today_title')}</h1>
          {data && <span className="text-sm font-medium text-slate-600">{t('due_count', { n: data.items.length })}</span>}
        </div>
        {data && <p className="-mt-2 mb-3 text-sm text-slate-500">{formatDate(data.date, lang)}</p>}

        {loading && <p className="py-8 text-center text-slate-500">{t('loading')}</p>}

        {error && (
          <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 text-amber-900">
            <p>{t('error_api')}</p>
            <button type="button" onClick={reload} className="mt-3 min-h-12 rounded-xl bg-amber-600 px-4 font-semibold text-white">
              {t('retry')}
            </button>
          </div>
        )}

        {data && data.items.length === 0 && <p className="py-8 text-center text-slate-600">{t('nothing_due')}</p>}

        {data && data.items.length > 0 && (
          <ul className="flex flex-col gap-3" data-testid="due-list">
            {data.items.map((item) => (
              <DueCard key={item.due_id} item={item} />
            ))}
          </ul>
        )}

        <Footer />
      </main>

      <MicButton />
    </div>
  )
}
