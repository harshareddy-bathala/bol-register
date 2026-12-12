// A phone opened a pairing QR from the ANM page (DEMO_SANDBOX only). Nothing
// changes until she says yes: then this phone uses the laptop's sample register.
// Her own copy is kept, and the Me sheet offers a way back (PAIRED_KEY).
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../api/client'
import Orb from '../components/motion/Orb'
import Button from '../components/ui/Button'
import { useT } from '../i18n'
import { PAIRED_KEY } from '../lib/firstRun'

export default function Join() {
  const { token = '' } = useParams()
  const { t, lang } = useT()
  const navigate = useNavigate()
  const [state, setState] = useState<'checking' | 'ask' | 'joining'>('checking')

  const expired = () => navigate('/app?pair=expired', { replace: true })

  useEffect(() => {
    let live = true
    api.pairStatus(token).then(
      (r) => live && (r.valid ? setState('ask') : expired()),
      () => live && expired(),
    )
    return () => {
      live = false
    }
  }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  const join = async () => {
    setState('joining')
    try {
      await api.joinPair(token)
      try {
        localStorage.setItem(PAIRED_KEY, '1')
      } catch {
        /* the way back is only a convenience */
      }
      window.location.assign('/app') // a full load, so every screen reads the joined register
    } catch {
      expired()
    }
  }

  return (
    <main lang={lang} className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 bg-paper px-6 text-center" data-testid="join-page">
      <Orb state={state === 'ask' ? 'rest' : 'thinking'} size={88} />
      {state === 'checking' ? (
        <p className="text-body text-ink-2" role="status">{t('join_checking')}</p>
      ) : (
        <>
          <h1 className="font-display text-[34px] leading-tight text-ink">{t('join_title')}</h1>
          <p className="text-body text-ink-2">{t('join_body')}</p>
          <div className="flex w-full flex-col gap-2">
            <Button size="lg" wrap onClick={() => void join()} disabled={state === 'joining'} data-testid="join-yes">{t('join_yes')}</Button>
            <Button variant="ghost" wrap onClick={() => navigate('/app', { replace: true })} data-testid="join-no">{t('join_no')}</Button>
          </div>
        </>
      )}
    </main>
  )
}
