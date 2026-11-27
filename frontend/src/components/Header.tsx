import { Link } from 'react-router'
import StatusChip from './StatusChip'

export default function Header({ subtitle }: { subtitle?: string }) {
  return (
    <header className="sticky top-0 z-10 bg-teal-700 text-white shadow">
      <div className="mx-auto flex max-w-md flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <Link to="/" className="text-lg font-bold tracking-tight">
            Bol-Register
          </Link>
          {subtitle && <p className="truncate text-xs text-teal-100">{subtitle}</p>}
        </div>
        <StatusChip />
      </div>
    </header>
  )
}
