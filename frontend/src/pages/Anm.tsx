// ANM dashboard — route exists from M0 so /anm resolves; the table, high-risk
// list, print page and CSV export arrive in M4.
import { Link } from 'react-router'
import Footer from '../components/Footer'
import StatusChip from '../components/StatusChip'

export default function Anm() {
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="bg-slate-800 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <h1 className="text-xl font-bold">Bol-Register · ANM dashboard</h1>
          <StatusChip />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <p className="text-slate-700">The visits table, high-risk list, register print pages and CSV export are being built.</p>
        <Link to="/" className="mt-4 inline-block text-teal-700 underline">
          ← ASHA app
        </Link>
      </main>
      <Footer />
    </div>
  )
}
