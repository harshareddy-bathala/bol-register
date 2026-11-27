// People: everyone she looks after (GET /api/beneficiaries), searchable by name
// in either script, filtered by group, and grouped by village with high risk
// first. Each row shows the month or age, risk and the next due date.
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import type { PersonRow } from '../api/types'
import { useFetch } from '../api/useFetch'
import AppNav from '../components/AppNav'
import Footer from '../components/Footer'
import { formatDate, nameIn, relationText } from '../components/format'
import Header from '../components/Header'
import { AlertIcon, KindIcon } from '../components/icons'
import PersonCard from '../components/PersonCard'
import Tag from '../components/Tag'
import Chip from '../components/ui/Chip'
import EmptyState from '../components/ui/EmptyState'
import { SkeletonCards } from '../components/ui/Skeleton'
import { useT } from '../i18n'

type Filter = 'all' | 'risk' | 'pregnant' | 'mother' | 'child'
const KIND: Record<string, string> = { pregnant: 'anc', mother: 'pnc', child: 'newborn' }

/** Lowercase, without spaces or marks, so "laks" finds Lakshmi and లక్ష్మి. */
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\s̀-ͯ]/g, '')

export default function People() {
  const { t, lang } = useT()
  const { data, loading, error, reload } = useFetch(() => api.people(lang))
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  // The server matches by sound across scripts ("laxmi" finds లక్ష్మి); the
  // instant substring filter below answers while typing and when offline.
  const [heard, setHeard] = useState<{ q: string; ids: number[] } | null>(null)
  useEffect(() => {
    const query = q.trim()
    if (!query) {
      setHeard(null)
      return
    }
    let live = true
    const id = window.setTimeout(() => {
      api.searchPeople(query).then((r) => live && setHeard({ q: query, ids: r.ids })).catch(() => undefined)
    }, 250)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [q])

  const groups = useMemo(() => {
    const query = norm(q)
    const sound = heard && heard.q === q.trim() ? heard.ids : []
    const rows = (data ?? []).filter((p) => {
      if (filter === 'risk' && !p.high_risk) return false
      if (filter !== 'all' && filter !== 'risk' && p.category !== filter) return false
      if (!query) return true
      return sound.includes(p.id) || [p.name_native, p.name_latin, p.relation_name, p.relation_name_native ?? '', p.name_display ?? '', p.relation_display ?? ''].some((s) => norm(s).includes(query))
    })
    const byVillage = new Map<string, PersonRow[]>()
    for (const p of rows) byVillage.set(p.village, [...(byVillage.get(p.village) ?? []), p])
    for (const list of byVillage.values()) list.sort((a, b) => Number(b.high_risk) - Number(a.high_risk) || a.name_latin.localeCompare(b.name_latin))
    return [...byVillage.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [data, q, filter, heard])

  const count = (f: Filter) => (data ?? []).filter((p) => (f === 'all' ? true : f === 'risk' ? p.high_risk : p.category === f)).length
  const filters: [Filter, string][] = [
    ['all', t('filter_all')],
    ['risk', t('high_risk')],
    ['pregnant', t('cat.pregnant')],
    ['mother', t('cat.mother')],
    ['child', t('cat.child')],
  ]

  return (
    <div className="min-h-dvh bg-paper pb-36 lg:pb-10" lang={lang}>
      <Header />
      <main className="mx-auto max-w-md px-4 pt-5 lg:max-w-3xl lg:px-8">
        <h1 className="font-display text-[36px] leading-[1.05] text-ink lg:text-[44px]">{t('people_title')}</h1>

        <label className="mt-5 block">
          <span className="sr-only">{t('people_search')}</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('people_search')}
            data-testid="people-search"
            className="min-h-14 w-full rounded-full border border-line-strong bg-surface px-5 text-[17px] text-ink outline-none placeholder:text-mute focus:border-ink"
          />
        </label>
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t('people_title')}>
          {filters.map(([f, label]) => (
            <Chip key={f} on={filter === f} onClick={() => setFilter(f)} data-testid={`people-filter-${f}`}>
              {f === 'risk' && <span className={`h-1.5 w-1.5 rounded-full ${filter === f ? 'bg-paper' : 'bg-risk'}`} />}
              {label}
              <span className={`nums text-micro ${filter === f ? 'text-paper/70' : 'text-mute'}`}>{count(f)}</span>
            </Chip>
          ))}
        </div>

        <div className="mt-6">
          {loading && !data && <SkeletonCards count={5} label={t('loading')} />}
          {error && !data && (
            <div className="rounded-3xl border border-wait-line bg-wait-bg p-4 text-wait">
              <p>{t('error_api')}</p>
              <button type="button" onClick={reload} className="press mt-3 min-h-11 rounded-full bg-ink px-5 font-medium text-paper">{t('retry')}</button>
            </div>
          )}
          {/* Always in the page, so a screen reader hears "no one found" as the search narrows to nothing. */}
          <p className="sr-only" aria-live="polite" data-testid="people-live">{data && groups.length === 0 ? t('people_empty') : ''}</p>
          {data && groups.length === 0 && <EmptyState title={t('people_empty')} />}
          {groups.map(([village, list]) => (
            <section key={village} className="mb-7" aria-label={village}>
              <h2 className="mb-2.5 flex items-baseline justify-between text-caption font-semibold text-ink-2">
                {village} <span className="nums font-normal text-mute">{list.length}</span>
              </h2>
              <ul className="flex flex-col gap-2.5" data-testid="people-list">
                {list.map((p) => <Row key={p.id} p={p} />)}
              </ul>
            </section>
          ))}
        </div>
        <Footer />
      </main>
      <AppNav />
    </div>
  )
}

function Row({ p }: { p: PersonRow }) {
  const { t, lang } = useT()
  const [name, also] = nameIn(lang, p.name_native, p.name_latin, p.name_display)
  const relation = relationText(lang, p.relation_type, p.relation_name, p.relation_name_native, p.relation_display)
  const state = p.category === 'pregnant' && p.pregnancy_month ? t('months_n', { n: p.pregnancy_month }) : p.category !== 'other' ? t(`cat.${p.category}`) : ''
  return (
    <PersonCard
      to={`/app/person/${p.id}`}
      personId={p.id}
      tone={p.high_risk ? 'risk' : 'plain'}
      testId="people-row"
      highRisk={p.high_risk}
      icon={p.high_risk ? <AlertIcon className="h-5 w-5" /> : <KindIcon kind={KIND[p.category] ?? 'general'} className="h-5 w-5" />}
      name={name}
      also={also}
      meta={[relation, state].filter(Boolean).join(' · ')}
      tags={
        <>
          {p.high_risk && p.risk_reasons.slice(0, 2).map((r) => <Tag key={r} tone="risk-soft">{t(`risk.${r}`)}</Tag>)}
          {p.next_due && <Tag>{t('next_due')}: {formatDate(p.next_due, lang)}</Tag>}
        </>
      }
    />
  )
}
