// Answer to "రేపు ఎవరి ఇంటికి వెళ్లాలి?" on Today: the question, the spoken answer
// and the houses as cards (high risk first). Answers come only from the database.
import { Link } from 'react-router'
import type { AskResult } from '../api/types'
import { useT } from '../i18n'
import DueCard from './DueCard'

export default function AskAnswer({ result, onClose }: { result: AskResult; onClose: () => void }) {
  const { t } = useT()
  return (
    <section className="mb-4 rounded-2xl border-2 border-teal-600 bg-teal-50 p-3" data-testid="ask-answer" aria-live="polite">
      <div className="flex items-start gap-2">
        <p className="flex-1 text-lg font-semibold text-teal-900">{result.answer_text}</p>
        <button type="button" onClick={onClose} aria-label={t('close')} className="min-h-12 min-w-12 text-lg text-teal-900">
          ✕
        </button>
      </div>
      {result.items.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2">
          {result.items.map((item) => <DueCard key={item.due_id} item={item} />)}
        </ul>
      )}
      <Link to="/ask" className="mt-2 inline-flex min-h-12 items-center text-sm text-teal-800 underline">
        {t('ask_title')} →
      </Link>
    </section>
  )
}
