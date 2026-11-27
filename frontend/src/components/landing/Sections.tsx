// Landing sections below the hero: how it works, the ANM side, languages,
// what happens when things go wrong, privacy, and the closing call to action.
import { Reveal } from 'cube-motion/react'
import type { ReactNode } from 'react'
import { LANG_NAMES } from '../../i18n'
import { PRACTICE } from '../../samples'
import { ArrowIcon, CheckIcon, DownloadIcon, GridIcon, PrinterIcon, ShieldIcon } from '../icons'
import Figure from '../illustrations/Figure'
import Orb, { type OrbState } from '../motion/Orb'

const band = 'mx-auto w-full max-w-[1240px] px-[max(5vw,16px)]'

function Heading({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="max-w-2xl">
      <h2 className="font-display text-[clamp(34px,5vw,56px)] leading-[1.04] text-ink">{title}</h2>
      {lead && <p className="mt-4 text-[17px] leading-relaxed text-ink-2">{lead}</p>}
    </div>
  )
}

export function Facts() {
  const facts = [
    ['6', 'Indian languages, mixed with English as she speaks'],
    ['0', 'API keys needed: browser voice and a built-in parser'],
    ['1', '"yes" before anything is saved. Never on a guess'],
    ['273', 'automated tests on the parser, risk rules and API'],
  ]
  return (
    <section className="border-y border-line bg-surface">
      <Reveal as="ul" targets="children" className={`${band} grid grid-cols-2 gap-x-6 gap-y-8 py-10 md:grid-cols-4`}>
        {facts.map(([n, text]) => (
          <li key={n} className="min-w-0">
            <p className="font-display nums text-[52px] leading-none text-ink">{n}</p>
            <p className="mt-2 text-[14.5px] leading-snug text-ink-2">{text}</p>
          </li>
        ))}
      </Reveal>
    </section>
  )
}

export function HowItWorks() {
  const steps: { fig: 'router' | 'riffle' | 'drawer'; title: string; text: string }[] = [
    { fig: 'router', title: 'Hold and speak', text: 'At the doorstep, hands busy, she holds the orb and says the visit in her own words: Telugu, Hindi, English, or all three at once.' },
    { fig: 'riffle', title: 'Hear it back', text: 'Bol-Register finds the name, month, BP, tablets, danger signs and next date, and reads them back in her language in under ten seconds.' },
    { fig: 'drawer', title: 'Say yes', text: 'She says yes, or fixes one field by voice. Only then does it go into the register. High-risk visits turn red and reach the ANM the same day.' },
  ]
  return (
    <section id="how" className={`${band} scroll-mt-20 py-20 md:py-28`}>
      <Heading title="From the doorstep to the register in one breath." lead="No forms, no typing on a cracked screen. The ASHA talks the way she already talks; the app does the paperwork and checks it with her." />
      <Reveal as="ol" targets="children" className="mt-12 grid gap-5 md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.title} className="flex flex-col rounded-[28px] border border-line bg-surface p-6">
            <Figure name={s.fig} label={s.title} className="-mx-2" />
            <h3 className="mt-2 text-[21px] font-semibold text-ink">{s.title}</h3>
            <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">{s.text}</p>
          </li>
        ))}
      </Reveal>
    </section>
  )
}

export function ForAnm({ onOpen }: { onOpen: () => void }) {
  const items: [ReactNode, string, string][] = [
    [<ShieldIcon key="a" className="h-5 w-5" />, 'High risk first', 'Every flagged mother with her reasons, last BP and next visit, at the top.'],
    [<GridIcon key="b" className="h-5 w-5" />, 'Every visit, filterable', 'Date range, high risk only, confirmed or not. Red and amber carry the meaning.'],
    [<PrinterIcon key="c" className="h-5 w-5" />, 'Printable register pages', 'A clean A4 page per beneficiary, ready to file. Clearly marked as sample data.'],
    [<DownloadIcon key="d" className="h-5 w-5" />, 'CSV export', 'The same filters, opened straight in Excel. No transcripts leave the app.'],
  ]
  return (
    <section id="anm" className="scroll-mt-20 bg-ink text-paper">
      <div className={`${band} grid items-center gap-12 py-20 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:py-28`}>
        <div>
          <h2 className="font-display text-[clamp(34px,5vw,56px)] leading-[1.04]">The ANM sees it the same day.</h2>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-paper/75">
            Supervising nurses get a dashboard on a laptop or tablet: what each ASHA recorded, who is high risk, and the register pages to print.
          </p>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2">
            {items.map(([icon, title, text]) => (
              <li key={title} className="flex gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-paper/20">{icon}</span>
                <span>
                  <span className="block text-[16px] font-semibold">{title}</span>
                  <span className="mt-1 block text-[14.5px] leading-relaxed text-paper/70">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onOpen} className="press mt-10 inline-flex min-h-14 items-center gap-2 rounded-full bg-paper px-6 text-[16px] font-semibold text-ink">
            Open the ANM dashboard <ArrowIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="rounded-[32px] border border-paper/15 p-4 [--hairline-edge:#d4d4d4] [--hairline-hi:#ffffff] [--hairline-lo:#2a2a2a] [--hairline-mid:#7a7a7a] [--hairline-plate:var(--ink)]">
          <Figure name="hub" label="ASHAs linked to their ANM" intensity={0.7} />
        </div>
      </div>
    </section>
  )
}

export function Languages() {
  const codes = ['te', 'hi', 'ta', 'kn', 'ml', 'en']
  return (
    <section id="languages" className={`${band} scroll-mt-20 py-20 md:py-28`}>
      <Heading title="Six languages. Her accent. Her English words." lead="Each script gets its own type, drawn to work together. Speech recognition starts with her first language; the parser loads only her languages, with English always on." />
      <Reveal as="ul" targets="children" className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {codes.map((c) => (
          <li key={c} lang={c} className="flex flex-col rounded-[28px] border border-line bg-surface p-6">
            <span className="text-[30px] font-semibold leading-none text-ink">{LANG_NAMES[c]}</span>
            <span className="mt-4 text-[16px] leading-relaxed text-ink-2">“{PRACTICE[c]}”</span>
          </li>
        ))}
      </Reveal>
    </section>
  )
}

export function Recovery() {
  const rows: { state: OrbState; tone?: 'risk'; title: string; text: string }[] = [
    { state: 'error', title: 'Silence', text: '“I didn’t hear anything, please say it again.” Nothing is saved.' },
    { state: 'listening', title: 'Noise at the door', text: 'Children, TV, traffic. A short, unclear transcript gets “I couldn’t hear clearly”, never a guess.' },
    { state: 'speaking', title: 'Two Lakshmis', text: '“Ramesh’s wife Lakshmi?” She answers yes, or taps the right one by husband and village.' },
    { state: 'rest', title: 'Someone new', text: '“Someone new?” She says yes; the app reads the new name and relation back before adding her.' },
    { state: 'thinking', title: 'No signal', text: 'The visit waits on the phone as an amber card and goes through when the network is back.' },
    { state: 'rest', tone: 'risk', title: 'High risk', text: 'BP at or above 140/90, or any danger sign: the card turns red and says “Tell the ANM today”.' },
  ]
  return (
    <section id="recovery" className="scroll-mt-20 border-y border-line bg-surface">
      <div className={`${band} py-20 md:py-28`}>
        <Heading title="Built for when things go wrong." lead="A doorstep is loud and the signal is weak. Every failure has a calm, spoken way out." />
        <Reveal as="ul" targets="children" className="mt-12 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <li key={r.title} className="flex gap-4">
              <Orb state={r.state} tone={r.tone} size={44} icon={null} className="mt-1" />
              <span>
                <span className="block text-[18px] font-semibold text-ink">{r.title}</span>
                <span className="mt-1 block text-[15px] leading-relaxed text-ink-2">{r.text}</span>
              </span>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  )
}

export function Privacy() {
  const points = [
    'Prototype with fake sample data only. Never real people.',
    'No location tracking, no analytics, no health data in logs or notifications.',
    'The human check is self-hosted proof-of-work: no third party, no tracking cookie.',
    'Browser speech recognition may send audio to the browser vendor. Production would use India-hosted speech providers.',
    'It records and flags; it never diagnoses or suggests medicines. Risk thresholds must be reviewed by a clinician against MoHFW guidance.',
  ]
  return (
    <section id="privacy" className={`${band} grid scroll-mt-20 items-center gap-12 py-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:py-28`}>
      <Figure name="padlock" label="Privacy" intensity={0.6} className="mx-auto max-w-[420px]" />
      <div>
        <Heading title="Careful with health data, by default." />
        <ul className="mt-8 flex flex-col gap-4">
          {points.map((p) => (
            <li key={p} className="flex gap-3 text-[16px] leading-relaxed text-ink-2">
              <CheckIcon className="mt-1 h-5 w-5 shrink-0 text-ink" />
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function Closing({ onApp, onAnm }: { onApp: () => void; onAnm: () => void }) {
  return (
    <section className={`${band} flex flex-col items-center py-24 text-center md:py-32`}>
      <Orb state="rest" size={120} />
      <h2 className="font-display mt-8 max-w-3xl text-[clamp(40px,6.5vw,80px)] leading-[1.02] text-ink">Hold the orb. Say the visit.</h2>
      <p className="mt-4 max-w-xl text-[17px] text-ink-2">Works in Chrome or Edge with a microphone. No microphone? The app has sample visits to tap.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onApp} className="press inline-flex min-h-14 items-center gap-2 rounded-full bg-ink px-7 text-[17px] font-semibold text-paper">
          Open the app <ArrowIcon className="h-5 w-5" />
        </button>
        <button type="button" onClick={onAnm} className="press inline-flex min-h-14 items-center rounded-full border border-line-strong px-7 text-[17px] font-medium text-ink hover:border-ink">
          ANM dashboard
        </button>
      </div>
    </section>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className={`${band} grid gap-6 py-10 text-[14px] text-mute md:grid-cols-[auto_1fr_auto] md:items-start`}>
        <p className="font-display text-[24px] leading-none text-ink">Bol-Register</p>
        <div className="flex flex-col gap-1.5 md:px-10">
          <p>Built for the Scaler HackOS × Wispr “India Runs on Voice” hackathon, Round 2: Healthcare access.</p>
          <p>Written during the hackathon with AI-assisted coding and Wispr Flow dictation. Team: Bathala Harshavardhan Reddy.</p>
          <p>Sample data — prototype. Fake people only; not an official register.</p>
        </div>
        <a href="https://github.com/harshareddy-bathala/bol-register" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink underline-offset-4 hover:underline">
          Source on GitHub <ArrowIcon className="h-4 w-4" />
        </a>
      </div>
    </footer>
  )
}
