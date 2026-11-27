// Answer to "రేపు ఎవరి ఇంటికి వెళ్లాలి?" on Today: the spoken answer next to a
// small orb, and the houses as cards (high risk first). Only from the database.
import { Rise } from 'cube-motion/react'
import type { AskResult } from '../api/types'
import { useT } from '../i18n'
import MorphLink from '../lib/MorphLink'
import ClaimCard from './ClaimCard'
import DueCard from './DueCard'
import { ArrowIcon, CloseIcon } from './icons'
import Orb from './motion/Orb'

export default function AskAnswer({ result, onClose, speaking }: { result: AskResult; onClose: () => void; speaking?: boolean }) {
  const { t } = useT()
  return (
    <Rise as="section" className="mb-5 rounded-[24px] border border-line bg-surface p-4" data-testid="ask-answer" aria-live="polite">
      <div className="flex items-start gap-3">
        <Orb state={speaking ? 'speaking' : 'rest'} size={40} icon={null} />
        <p className="flex-1 pt-1.5 text-[18px] font-semibold leading-snug text-ink">{result.answer_text}</p>
        <button type="button" onClick={onClose} aria-label={t('close')} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-sunk">
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>
      {result.claim && <div className="mt-3"><ClaimCard claim={result.claim} /></div>}
      {result.items.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2.5">
          {result.items.map((item) => <DueCard key={item.due_id} item={item} />)}
        </ul>
      )}
      <MorphLink to="/app/ask" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink-2 underline-offset-4 hover:underline">
        {t('ask_title')} <ArrowIcon className="h-4 w-4" />
      </MorphLink>
    </Rise>
  )
}
