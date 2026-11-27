// Two compact tables: villages (people, high risk, visits in 30 days) and the
// ASHAs reporting to this PHC (visits this week, not confirmed, last visit).
import type { AnmSummary } from '../../api/types'
import { LANG_NAMES } from '../../i18n'
import { dateText } from './labels'

const th = 'py-2.5 pr-3 text-left text-micro font-medium text-mute'
const td = 'py-3 pr-3'

export default function VillagesAshas({ s }: { s: AnmSummary }) {
  return (
    <section id="villages" aria-label="Villages and ASHAs" className="grid scroll-mt-24 gap-4 lg:grid-cols-2">
      <div className="rounded-[24px] border border-line bg-surface p-5">
        <h2 className="font-display text-[26px] leading-none">Villages</h2>
        <table className="mt-3 w-full text-small" data-testid="villages-table">
          <thead className="border-b border-line">
            <tr><th className={th} scope="col">Village</th><th className={th} scope="col">People</th><th className={th} scope="col">High risk</th><th className={th} scope="col">Visits, 30 days</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {s.villages.map((v) => (
              <tr key={v.village}>
                <td className={`${td} font-semibold`}>{v.village}</td>
                <td className={`${td} nums`}>{v.people}</td>
                <td className={`${td} nums ${v.high_risk ? 'font-semibold text-risk' : 'text-mute'}`}>{v.high_risk}</td>
                <td className={`${td} nums`}>{v.visits_30d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-[24px] border border-line bg-surface p-5">
        <h2 className="font-display text-[26px] leading-none">ASHAs</h2>
        <table className="mt-3 w-full text-small" data-testid="ashas-table">
          <thead className="border-b border-line">
            <tr><th className={th} scope="col">ASHA</th><th className={th} scope="col">This week</th><th className={th} scope="col">Not confirmed</th><th className={th} scope="col">Last visit</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {s.ashas.map((a) => (
              <tr key={a.name}>
                <td className={td}>
                  <span className="block font-semibold">{a.name}</span>
                  <span className="block text-micro text-mute">{a.village} · {a.languages.map((l) => LANG_NAMES[l] ?? l).join(', ')}</span>
                </td>
                <td className={`${td} nums`}>{a.visits_7d}</td>
                <td className={`${td} nums ${a.unconfirmed ? 'font-semibold text-wait' : 'text-mute'}`}>{a.unconfirmed}</td>
                <td className={`${td} whitespace-nowrap`}>{dateText(a.last_visit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-micro text-mute">One ASHA in this demo; visits are credited to her.</p>
      </div>
    </section>
  )
}
