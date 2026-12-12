// Short sounds + vibration so she knows what the phone is doing without looking at it:
//   listen: the mic just opened by itself (after a read-back) - a quick rising blip
//   saved:  the visit is saved - two bright notes
// One shared AudioContext (Android limits how many a page may open).
let ctx: AudioContext | null = null

function notes(freqs: number[], step: number, gain = 0.12) {
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
    const t0 = ctx.currentTime
    freqs.forEach((f, i) => {
      const osc = ctx!.createOscillator()
      const g = ctx!.createGain()
      const at = t0 + i * step
      osc.frequency.value = f
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(gain, at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, at + step * 1.6)
      osc.connect(g).connect(ctx!.destination)
      osc.start(at)
      osc.stop(at + step * 1.7)
    })
  } catch {
    /* no audio available */
  }
}

const buzz = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* not supported */
  }
}

/** Play a cue; resolves when it has finished, so the mic does not hear it. */
export function cue(kind: 'listen' | 'saved'): Promise<void> {
  if (kind === 'listen') {
    notes([660, 990], 0.07, 0.09)
    buzz(35)
    return new Promise((r) => window.setTimeout(r, 180))
  }
  notes([784, 1175], 0.11)
  buzz([30, 50, 30])
  return Promise.resolve()
}
