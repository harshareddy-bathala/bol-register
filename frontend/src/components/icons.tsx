// Inline SVG icons (no icon library). Icons + colour carry meaning; text is secondary.
type P = { className?: string }
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const MicIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
)

export const PregnantIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <circle cx="11" cy="4.5" r="2" />
    <path d="M10 8c-2 1-2 4-1 6l1 7M12 9c3 0 5 2.5 5 5s-2 3.5-4.5 3.5" />
  </svg>
)

export const BabyIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <circle cx="12" cy="12" r="8" />
    <path d="M9 11h.01M15 11h.01M9.5 15a3.5 3.5 0 0 0 5 0" />
  </svg>
)

export const SyringeIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <path d="m18 2 4 4M17 7l3-3M19 9 8.7 19.3a1 1 0 0 1-1.4 0l-2.6-2.6a1 1 0 0 1 0-1.4L15 5M9 11l4 4M5 19l-3 3" />
  </svg>
)

export const HouseIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6" />
  </svg>
)

export const AlertIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <path d="M12 3 2 21h20L12 3zM12 10v5M12 18h.01" />
  </svg>
)

export const ClockIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)

/** Icon for a due-item kind. */
export function KindIcon({ kind, className }: { kind: string } & P) {
  if (kind === 'anc') return <PregnantIcon className={className} />
  if (kind === 'newborn' || kind === 'pnc') return <BabyIcon className={className} />
  if (kind === 'immunisation') return <SyringeIcon className={className} />
  return <HouseIcon className={className} />
}

export const PersonIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
  </svg>
)

export const HeartIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
    <path d="M7 12h3l1-2 2 4 1-2h3" />
  </svg>
)

export const PillIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-35 12 12)" />
    <path d="m9.5 8.5 5 7" />
  </svg>
)

export const CalendarIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
)

export const ScaleIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="M8 9a5 5 0 0 1 8 0M12 9l1.5-2" />
  </svg>
)

export const CheckIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <path d="M5 12.5 10 17l9-10" />
  </svg>
)

export const DropIcon = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} {...base} aria-hidden>
    <path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" />
  </svg>
)
