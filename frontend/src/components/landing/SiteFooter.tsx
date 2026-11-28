// Landing footer: the opposite colour of the page (ink in light, paper in dark),
// rounded top corners, sliding up over the pinned closing section. Bold links,
// the sample-data notice, the hackathon credit, and a large wordmark.
import { ArrowIcon } from '../icons'
import ThemeToggle from '../ThemeToggle'
import { DECK_URL, DEMO_VIDEO_URL, REPO_URL } from './links'
import { NAV } from './NavBar'

const EXTERNAL: [string, string][] = [
  [REPO_URL, 'Source on GitHub'],
  [DEMO_VIDEO_URL, 'Demo video'],
  [DECK_URL, 'Pitch deck'],
]

export default function SiteFooter() {
  return (
    <footer className="cv-auto relative z-10 -mt-12 overflow-hidden rounded-t-[32px] bg-ink text-paper on-ink shadow-[0_-30px_60px_-40px_rgb(0_0_0/0.5)] max-sm:pb-24 sm:rounded-t-[48px]">
      <div className="mx-auto max-w-[1240px] px-[max(5vw,16px)] pt-14 sm:pt-20">
        <div className="grid gap-10 md:grid-cols-[1.3fr_1fr_1fr] md:gap-16">
          <div>
            <p className="font-display text-[clamp(34px,4.4vw,52px)] leading-[1.02]">Speak the visit. The register writes itself.</p>
            <p className="mt-5 max-w-md text-[15px] font-medium text-paper/75">
              Sample data only — a prototype, not for clinical use. Fake people; not an official register.
            </p>
          </div>
          <ul className="flex flex-col gap-0.5 text-[17px] font-semibold">
            {NAV.map(([href, label]) => (
              <li key={href}><a href={href} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{label}</a></li>
            ))}
          </ul>
          <ul className="flex flex-col gap-0.5 text-[17px] font-semibold">
            {EXTERNAL.map(([href, label]) => (
              <li key={label}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline">
                    {label} <ArrowIcon className="h-4 w-4" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <span className="inline-flex min-h-11 items-center text-paper/60">{label} (soon)</span>
                )}
              </li>
            ))}
            <li className="mt-3 flex items-center gap-3 text-[15px] font-medium text-paper/75">
              <ThemeToggle inverse />
              Theme
            </li>
          </ul>
        </div>
        <div className="mt-14 flex flex-col gap-1 border-t border-paper/20 pt-6 text-[14px] font-medium text-paper/70 sm:flex-row sm:justify-between">
          <p>Built for the Scaler HackOS × Wispr “India Runs on Voice” hackathon, Round 2: Healthcare access.</p>
          <p>Team: Bathala Harshavardhan Reddy</p>
        </div>
        <p className="mt-2 text-[14px] font-medium text-paper/70">Written during the hackathon with AI-assisted coding and Wispr Flow dictation.</p>
      </div>
      <p className="font-display mt-6 select-none whitespace-nowrap px-[max(5vw,16px)] pb-[0.06em] text-[clamp(64px,17vw,250px)] leading-[0.95] tracking-[-0.03em] text-paper/95 sm:mt-10" aria-hidden>
        Bol-Register
      </p>
    </footer>
  )
}
