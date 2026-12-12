// "Me": who is using the app, her incentive claim this month, her languages in
// order (changed right here, no second onboarding), the voice/parser mode, the
// theme, and the way back to her own register if this phone joined a laptop's.
// The sheet scrolls, so every control is reachable on a 360 x 640 phone.
import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useFetch } from '../api/useFetch'
import { LANG_NAMES, tr, useT } from '../i18n'
import { PAIRED_KEY } from '../lib/firstRun'
import { useMorphNavigate } from '../lib/navigate'
import { localProfile, saveLocalProfile } from '../lib/profile'
import { useTheme } from '../lib/theme'
import { useSpeak } from '../voice/useSpeak'
import ClaimCard from './ClaimCard'
import { nameIn } from './format'
import { ArrowIcon, BackIcon, CloseIcon, MoonIcon, SunIcon } from './icons'
import LanguagesStep from './onboarding/LanguagesStep'
import StatusChip from './StatusChip'
import Button from './ui/Button'
import Sheet from './ui/Sheet'

function paired(): boolean {
  try {
    return localStorage.getItem(PAIRED_KEY) === '1'
  } catch {
    return false
  }
}

export default function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang } = useT()
  const { data: p, reload: reloadProfile } = useFetch(api.profile)
  const { data: claim, reload: reloadClaim } = useFetch(() => api.incentive())
  const { data: words, reload: reloadWords } = useFetch(api.dictionary)
  const [view, setView] = useState<'main' | 'langs'>('main')
  const [draft, setDraft] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  const voice = useSpeak()
  useEffect(() => {
    if (!open) {
      setView('main')
      setNotice('')
      return
    }
    reloadClaim() // fresh after visits saved since the sheet was mounted
    reloadWords()
    reloadProfile() // this browser's own profile may have changed in onboarding
  }, [open, reloadClaim, reloadWords, reloadProfile])
  const go = useMorphNavigate()
  const { theme, toggle } = useTheme()
  const row = 'flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line py-3'

  const editLangs = () => {
    setDraft(p?.languages ?? [])
    setNotice('')
    setView('langs')
  }
  const pick = (code: string) => {
    const on = draft.includes(code)
    setDraft((xs) => (on ? xs.filter((x) => x !== code) : [...xs.slice(0, 2), code]))
    if (on) voice.stop()
    else void voice.speak(tr(code, 'ob_lang_pick'), code, { clip: 'ob_lang_pick', quiet: true })
  }
  const saveLangs = () => {
    if (!draft.length) return
    voice.stop()
    const mine = localProfile()
    // Name and village stay as they are; the screen follows her new first language.
    saveLocalProfile({ name: mine?.name ?? p?.name ?? '', village: mine?.village ?? p?.village ?? '', languages: draft })
    reloadProfile()
    setNotice(tr(draft[0], 'langs_saved', { lang: LANG_NAMES[draft[0]] ?? draft[0] }))
    setView('main')
  }
  const leave = async () => {
    try {
      await api.leavePair()
    } catch {
      /* the way back is gone (old copy pruned): stay */
    }
    try {
      localStorage.removeItem(PAIRED_KEY)
    } catch {
      /* ignore */
    }
    window.location.assign('/app')
  }

  return (
    <Sheet open={open} onClose={onClose} label={t('tab_me')} testId="profile-sheet" scroll>
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        {view === 'langs' ? (
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" onClick={() => setView('main')} aria-label={t('ob_back')} className="press -ml-2 grid h-12 w-12 shrink-0 place-items-center rounded-full hover:bg-sunk">
              <BackIcon className="h-5 w-5" />
            </button>
            <h2 className="font-display text-[26px] leading-tight text-ink">{t('change_langs')}</h2>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-3">
            <span className="font-display grid h-14 w-14 shrink-0 place-items-center rounded-full bg-ink text-[26px] text-paper">{p?.name?.[0] ?? '·'}</span>
            <div className="min-w-0">
              <p className="truncate text-[20px] font-semibold leading-tight text-ink">{p?.name}</p>
              <p className="text-small text-ink-2">{[p?.village, p?.phc].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
        )}
        <button type="button" onClick={onClose} aria-label={t('close')} className="press grid h-12 w-12 shrink-0 place-items-center rounded-full hover:bg-sunk">
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>

      {view === 'langs' ? (
        <div className="px-5 pb-6 pt-2" data-testid="langs-editor">
          <p className="text-body text-ink-2">{t('ob_langs_hint')}</p>
          <LanguagesStep langs={draft} onToggle={pick} label={t('ob_langs')} />
          <div className="mt-6 flex flex-col gap-2">
            <Button size="lg" wrap onClick={saveLangs} disabled={!draft.length} data-testid="langs-save">{t('langs_save')}</Button>
            <Button variant="ghost" wrap onClick={() => setView('main')}>{t('cancel')}</Button>
          </div>
        </div>
      ) : (
        <div className="px-5 pb-6 pt-4">
          {notice && (
            <p className="mb-4 rounded-2xl border border-line-strong bg-sunk px-4 py-3 text-small text-ink" role="status" data-testid="langs-notice">{notice}</p>
          )}
          {claim && <div className="mb-4"><ClaimCard claim={claim} foldable /></div>}
          <div className={row}>
            <span className="text-small text-mute">{t('me_langs')}</span>
            <span className="flex flex-wrap gap-1.5">
              {p?.languages.map((l, i) => (
                <span key={l} lang={l} className={`rounded-full px-3 py-1 text-small font-medium ${i === 0 ? 'bg-ink text-paper' : 'border border-line-strong text-ink'}`}>
                  {LANG_NAMES[l] ?? l}
                </span>
              ))}
            </span>
          </div>
          <Button size="lg" variant="secondary" wrap className="mb-3 w-full" onClick={editLangs} iconEnd={<ArrowIcon className="h-5 w-5" />} data-testid="change-langs">
            {t('change_langs')}
          </Button>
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
            <span className="min-w-0 max-w-full"><StatusChip /></span>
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
          <div className="mt-4 flex flex-col gap-1 border-t border-line pt-3">
            {paired() && (
              <Button variant="secondary" wrap onClick={() => void leave()} data-testid="leave-pair">{t('leave_pair')}</Button>
            )}
            <Button variant="ghost" wrap onClick={() => { onClose(); go('/app/welcome') }} data-testid="redo-setup">{t('redo_setup')}</Button>
            <Button variant="ghost" wrap onClick={() => { onClose(); go('/') }}>{t('home_page')}</Button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
