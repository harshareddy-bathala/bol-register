// Saved: the whole sheet becomes a calm tick for a moment (red line under it if
// high risk), then the card closes by itself. Below the tick: every register this
// one spoken visit filled ("said once"), so she sees nothing needs writing again.
import { Rise } from 'cube-motion/react'
import { tr } from '../../i18n'
import { BookIcon, CheckIcon } from '../icons'
import Orb from '../motion/Orb'

interface Props { lang: string; risk: boolean; riskText: string; registers?: string[]; learned?: string | null; name?: string }

export default function SavedOverlay({ lang, risk, riskText, registers = [], learned, name }: Props) {
  return (
    <Rise className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-5 overflow-y-auto bg-surface px-8 py-6 text-center" role="status">
      <Orb state="saved" size={registers.length ? 96 : 120} tone={risk ? 'risk' : undefined} />
      <p className="text-[26px] font-semibold text-ink">{tr(lang, 'saved')}</p>
      {risk && <p className="max-w-xs text-lead font-semibold text-risk">{riskText}</p>}
      {registers.length > 0 && (
        <div className="w-full max-w-xs text-left" data-testid="registers-updated">
          <p className="flex items-center gap-2 text-small font-semibold text-ink">
            <BookIcon className="h-4 w-4 shrink-0" />
            {tr(lang, 'registers_title', { n: registers.length })}
          </p>
          <ul className="mt-2 grid grid-cols-1 gap-1.5">
            {registers.map((r) => (
              <li key={r} className={`flex items-center gap-2 text-small ${r === 'high_risk' ? 'font-semibold text-risk' : 'text-ink-2'}`}>
                <CheckIcon className="h-4 w-4 shrink-0" />
                {tr(lang, `reg.${r}`)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {learned && name && (
        <p className="max-w-xs rounded-xl border border-line px-3 py-2 text-small text-ink-2" data-testid="learned">
          {tr(lang, 'learned_line', { heard: learned, name })}
        </p>
      )}
    </Rise>
  )
}
