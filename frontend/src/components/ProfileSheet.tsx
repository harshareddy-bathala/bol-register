// "Me": who is using the app, her languages in order, the voice/parser mode,
// her incentive claim this month, the theme, and a way to change languages (runs onboarding again).
import { api } from '../api/client'
import { useEffect } from 'react'
import { useFetch } from '../api/useFetch'
import { LANG_NAMES, useT } from '../i18n'
import { useMorphNavigate } from '../lib/navigate'
import { useTheme } from '../lib/theme'
import { ArrowIcon, CloseIcon, MoonIcon, SunIcon } from './icons'
import ClaimCard from './ClaimCard'
import { nameIn } from './format'
import StatusChip from './StatusChip'
import Button from './ui/Button'
import Sheet from './ui/Sheet'

export default function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang } = useT()
  const { data: p, reload: reloadProfile } = useFetch(api.profile)
  const { data: claim, reload: reloadClaim } = useFetch(() => api.incentive())
  const { data: words, reload: reloadWords } = useFetch(api.dictionary)
  useEffect(() => {
    if (!open) return
    reloadClaim() // fresh after visits saved since the sheet was mounted
    reloadWords()
    reloadProfile() // this browser's own profile may have changed in onboarding
  }, [open, reloadClaim, reloadWords, reloadProfile])
  const go = useMorphNavigate()
  const { theme, toggle } = useTheme()
  const row = 'flex min-h-14 items-center justify-between gap-3 border-t border-line py-3'

  return (
    <Sheet open={open} onClose={onClose} label={t('tab_me')} testId="profile-sheet">
      <div className="flex items-start justify-between px-5 pt-4">
        <div className="flex items-center gap-3">
          <span className="font-display grid h-14 w-14 place-items-center rounded-full bg-ink text-[26px] text-paper">{p?.name?.[0] ?? '·'}</span>
          <div>
            <p className="text-[20px] font-semibold leading-tight text-ink">{p?.name}</p>
            <p className="text-small text-ink-2">{[p?.village, p?.phc].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label={t('close')} className="press grid h-12 w-12 place-items-center rounded-full hover:bg-sunk">
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>
      <div className="px-5 pb-5 pt-4">
        {claim && <div className="mb-4"><ClaimCard claim={claim} /></div>}
        <div className={row}>
          <span className="text-small text-mute">{t('me_langs')}</span>
          <span className="flex flex-wrap justify-end gap-1.5">
            {p?.languages.map((l, i) => (
              <span key={l} lang={l} className={`rounded-full px-3 py-1 text-small font-medium ${i === 0 ? 'bg-ink text-paper' : 'border border-line-strong text-ink'}`}>
                {LANG_NAMES[l] ?? l}
              </span>
            ))}
          </span>
        </div>
        {!!words?.length && (
          <div className="border-t border-line py-3" data-testid="dictionary">
            <span className="text-small text-mute">{t('dict_title')}</span>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {words.map((w) => (
                <li key={`${w.heard}-${w.beneficiary_id}`} className="rounded-full border border-line-strong px-3 py-1 text-small text-ink">
                  {w.heard} → {nameIn(lang, w.name_native, w.name_latin)[0]}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className={row}>
          <span className="text-small text-mute">{t('mode')}</span>
          <StatusChip />
        </div>
        <div className={row}>
          <span className="text-small text-mute">{t('theme_dark')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label={t('theme_dark')}
            onClick={toggle}
            className={`press flex h-9 w-16 items-center rounded-full border px-1 ${theme === 'dark' ? 'justify-end border-ink bg-ink' : 'justify-start border-line-strong bg-sunk'}`}
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-paper text-ink">
              {theme === 'dark' ? <MoonIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
            </span>
          </button>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <Button size="lg" variant="secondary" onClick={() => { onClose(); go('/app/welcome') }} iconEnd={<ArrowIcon className="h-5 w-5" />}>
            {t('change_langs')}
          </Button>
          <Button variant="ghost" onClick={() => { onClose(); go('/') }}>{t('home_page')}</Button>
        </div>
      </div>
    </Sheet>
  )
}
