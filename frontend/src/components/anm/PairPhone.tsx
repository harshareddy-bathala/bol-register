// "Open on phone" (DEMO_SANDBOX only): a one-time QR code that opens this
// browser's own sample register on a phone, so the ASHA phone and this
// dashboard show the same visits. The link works once, for 10 minutes, and the
// phone asks "join?" before anything changes (pages/Join.tsx).
import { useState } from 'react'
import { api } from '../../api/client'
import type { PairResult } from '../../api/types'
import Sheet from '../ui/Sheet'

// A phone cannot reach the laptop's own "localhost", and its microphone needs
// https anyway; warn before someone scans a code that cannot work.
function isLocalOnly(url: string): boolean {
  try {
    const { hostname, protocol } = new URL(url)
    return protocol !== 'https:' || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(hostname)
  } catch {
    return false
  }
}

export default function PairPhone() {
  const [open, setOpen] = useState(false)
  const [pair, setPair] = useState<PairResult | null>(null)
  const [failed, setFailed] = useState(false)

  const show = async () => {
    setOpen(true)
    setPair(null)
    setFailed(false)
    try {
      setPair(await api.pair())
    } catch {
      setFailed(true)
    }
  }

  return (
    <>
      <button type="button" onClick={() => void show()} data-testid="pair-open"
        className="press inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-ink px-4 text-[13.5px] font-medium text-paper">
        Open on phone
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="Open this register on a phone" testId="pair-sheet">
        <div className="flex flex-col items-center gap-4 p-6 text-center" lang="en">
          <h2 className="font-display text-[30px] leading-tight">Scan with the ASHA's phone</h2>
          <p className="max-w-sm text-small text-ink-2">
            The phone opens the ASHA app on this same sample register. Visits saved there appear here within seconds.
          </p>
          <div className="grid h-[244px] w-[244px] place-items-center rounded-[22px] border border-line bg-white p-3">
            {pair ? (
              <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" data-testid="pair-qr"
                // The SVG is drawn on our own server (segno) from our own URL.
                dangerouslySetInnerHTML={{ __html: pair.qr_svg }} />
            ) : failed ? (
              <p className="text-small text-wait">Could not make a code. Try again.</p>
            ) : (
              <p className="text-small text-mute">Making a code…</p>
            )}
          </div>
          {pair && (
            <>
              <p className="max-w-sm break-all text-micro text-mute" data-testid="pair-url">{pair.url}</p>
              {isLocalOnly(pair.url) && (
                <p className="max-w-sm rounded-2xl border border-wait-line bg-wait-bg px-4 py-2.5 text-micro text-wait" data-testid="pair-local-warning">
                  A phone cannot use this link: its microphone needs an https address, and localhost means
                  this computer only. Open this dashboard at its https address (the live site or a tunnel), then
                  make the code again.
                </p>
              )}
              <p className="text-micro text-mute">Works once, for 10 minutes. The phone asks before it joins.</p>
              <p className="max-w-sm rounded-2xl border border-line px-4 py-2.5 text-micro text-ink-2" data-testid="pair-demo-note">
                Demo only: each visitor gets a private sample register, and this code links a phone to yours.
                In real use the ASHA logs in and is linked to her ANM by her sub-centre; there is no QR.
              </p>
            </>
          )}
          <button type="button" onClick={() => setOpen(false)}
            className="press mt-1 inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-[14px]">
            Done
          </button>
        </div>
      </Sheet>
    </>
  )
}
