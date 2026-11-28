// Landing footer: hackathon credit, team, sample-data notice, source link.
import { ArrowIcon } from '../icons'
import ThemeToggle from '../ThemeToggle'
import { DECK_URL, DEMO_VIDEO_URL, REPO_URL } from './links'
import { NAV } from './NavBar'

export default function SiteFooter() {
  return (
    <footer className="border-t border-line max-sm:pb-24">
      <div className="mx-auto grid max-w-[1240px] gap-8 px-[max(5vw,16px)] py-12 text-small text-mute md:grid-cols-[1fr_auto_auto] md:gap-16">
        <div className="max-w-md">
          <p className="font-display text-[26px] leading-none text-ink">Bol-Register</p>
          <p className="mt-3">Built for the Scaler HackOS × Wispr “India Runs on Voice” hackathon, Round 2: Healthcare access.</p>
          <p className="mt-2">Written during the hackathon with AI-assisted coding and Wispr Flow dictation. Team: Bathala Harshavardhan Reddy.</p>
        </div>
        <ul className="flex flex-col gap-1">
          {NAV.map(([href, label]) => (
            <li key={href}><a href={href} className="inline-flex min-h-11 items-center hover:text-ink">{label}</a></li>
          ))}
        </ul>
        <div className="flex flex-col gap-1">
          <a href={REPO_URL} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink underline-offset-4 hover:underline">
            Source on GitHub <ArrowIcon className="h-4 w-4" />
          </a>
          {[[DEMO_VIDEO_URL, 'Demo video'], [DECK_URL, 'Pitch deck']].map(([href, label]) =>
            href ? (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink underline-offset-4 hover:underline">
                {label} <ArrowIcon className="h-4 w-4" />
              </a>
            ) : (
              <span key={label} className="inline-flex min-h-11 items-center">{label} (soon)</span>
            ),
          )}
          <p className="max-w-[240px]">Sample data only — prototype, not for clinical use. Fake people; not an official register.</p>
          <div className="mt-3 flex items-center gap-3">
            <ThemeToggle />
            <span>Theme</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
