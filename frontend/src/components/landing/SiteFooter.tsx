// Landing footer: the opposite colour of the page (ink in light, paper in dark),
// rounded top corners, rising over the pinned closing screen. It stops with a strip
// of the closing screen still showing above it (the orb lifts into that strip), and
// never grows taller than the screen. The wordmark, every link, the notice, and the
// hackathon credit and team, highlighted.
import { ArrowIcon } from '../icons'
import ThemeToggle from '../ThemeToggle'
import { DECK_URL, DEMO_VIDEO_URL, REPO_URL } from './links'
import { NAV } from './NavBar'

// A pill on phones (compact rows), a plain bold link on wide screens.
const PILL = 'inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-paper/25 px-4 underline-offset-4 hover:underline lg:rounded-none lg:border-0 lg:px-0'

// [url, label, short label for phones (keeps the three on one row)]
const EXTERNAL: [string, string, string][] = [
  [REPO_URL, 'Source on GitHub', 'GitHub'],
  [DEMO_VIDEO_URL, 'Demo video', 'Demo'],
  [DECK_URL, 'Pitch deck', 'Deck'],
]
const Label = ({ long, short }: { long: string; short: string }) => (
  <>
    <span className="lg:hidden">{short}</span>
    <span className="max-lg:hidden">{long}</span>
  </>
)

export default function SiteFooter() {
  return (
    <footer className="on-ink relative z-10 -mt-12 flex min-h-[calc(100svh-clamp(150px,26svh,220px))] flex-col overflow-hidden rounded-t-[32px] bg-ink text-paper shadow-[0_-30px_60px_-40px_rgb(0_0_0/0.5)] sm:rounded-t-[48px]">
      <div className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-between gap-[clamp(20px,5svh,56px)] px-[max(5vw,16px)] py-[clamp(24px,6svh,64px)]">
        <div className="grid gap-5 lg:grid-cols-[1.2fr_1.3fr_1fr] lg:gap-12">
          <div>
            <div className="flex items-start justify-between gap-4">
              <a href="/" className="font-display inline-block text-[clamp(40px,5.6vw,80px)] leading-[0.95] tracking-[-0.02em]">Bol-Register</a>
              {/* Phones and tablets: the theme switch sits by the name (wide screens: with the links). */}
              <ThemeToggle inverse className="lg:hidden" />
            </div>
            <p className="mt-3 max-w-sm text-[14px] font-medium text-paper/75 md:mt-4 md:text-[15px]">
              Sample data only. A prototype, not for clinical use. Fake people; not an official register.
            </p>
          </div>
          <ul className="flex flex-wrap content-start gap-2 text-[15px] font-semibold lg:grid lg:grid-cols-2 lg:gap-x-6 lg:gap-y-0 lg:text-[17px]">
            {NAV.map(([href, label]) => (
              <li key={href}><a href={href} className={PILL}>{label}</a></li>
            ))}
          </ul>
          <ul className="flex flex-wrap items-center gap-2 text-[15px] font-semibold lg:flex-col lg:flex-nowrap lg:items-start lg:gap-0 lg:text-[17px]">
            {EXTERNAL.map(([href, label, short]) => (
              <li key={label}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className={`${PILL} gap-1.5`} aria-label={`${label} (opens in a new tab)`}>
                    <Label long={label} short={short} /> <ArrowIcon className="h-4 w-4" />
                  </a>
                ) : (
                  <span className={`${PILL} text-paper/60`} aria-label={`${label}: coming soon`}>
                    <Label long={label} short={short} />&nbsp;(soon)
                  </span>
                )}
              </li>
            ))}
            <li className="flex min-h-11 items-center gap-3 text-[15px] font-medium text-paper/75 max-lg:hidden lg:mt-1">
              <ThemeToggle inverse />
              Theme
            </li>
          </ul>
        </div>

        <div>
          <div className="grid gap-3 rounded-[24px] border border-paper/25 bg-paper/[0.07] p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-8 sm:p-6">
            <p className="text-[clamp(17px,1.7vw,21px)] font-semibold leading-snug">
              Built for the Scaler HackOS × Wispr <span className="whitespace-nowrap">“India Runs on Voice”</span> hackathon
              <span className="mt-1 block text-[15px] font-medium text-paper/75 [@media(max-height:700px)]:hidden">Round 2 · Healthcare access</span>
            </p>
            <p className="text-[clamp(17px,1.7vw,21px)] font-semibold leading-snug sm:text-right">
              Team: taumoeba
              <span className="mt-1 block text-[15px] font-medium text-paper/75">by Harshavardhan Reddy</span>
            </p>
          </div>
          <p className="mt-3 text-[13px] font-medium text-paper/60 [@media(max-height:700px)]:hidden">Built with AI-assisted coding and Wispr Flow dictation.</p>
        </div>
      </div>
    </footer>
  )
}
