// Landing footer: hackathon credit, team, sample-data notice, source link.
import { ArrowIcon } from '../icons'
import ThemeToggle from '../ThemeToggle'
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
            <li key={href}><a href={href} className="inline-flex min-h-9 items-center hover:text-ink">{label}</a></li>
          ))}
        </ul>
        <div className="flex flex-col gap-1">
          <a href="https://github.com/harshareddy-bathala/bol-register" className="inline-flex min-h-9 items-center gap-1.5 font-medium text-ink underline-offset-4 hover:underline">
            Source on GitHub <ArrowIcon className="h-4 w-4" />
          </a>
          <p className="max-w-[220px]">Sample data — prototype. Fake people only; not an official register.</p>
          <div className="mt-3 flex items-center gap-3">
            <ThemeToggle />
            <span>Theme</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
