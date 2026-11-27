// Saved: the whole sheet becomes a calm tick for a moment (red line under it if
// high risk), then the card closes by itself.
import { Rise } from 'cube-motion/react'
import { tr } from '../../i18n'
import Orb from '../motion/Orb'

export default function SavedOverlay({ lang, risk, riskText }: { lang: string; risk: boolean; riskText: string }) {
  return (
    <Rise className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-5 bg-surface px-8 text-center" role="status">
      <Orb state="saved" size={120} tone={risk ? 'risk' : undefined} />
      <p className="text-[26px] font-semibold text-ink">{tr(lang, 'saved')}</p>
      {risk && <p className="max-w-xs text-lead font-semibold text-risk">{riskText}</p>}
    </Rise>
  )
}
