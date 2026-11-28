// Monochrome isometric line illustrations (Hairline, MIT). Loaded lazily so they
// never slow the ASHA app's first paint; colours come from --hairline-* tokens.
import { lazy, Suspense } from 'react'

const figures = {
  hub: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Hub }))),
  drawer: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Drawer }))),
  basket: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Basket }))),
  router: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Router }))),
  riffle: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Riffle }))),
  padlock: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Padlock }))),
  plot: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Plot }))),
  relay: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Relay }))),
  phone: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Phone }))),
  laptop: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Laptop }))),
  dish: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Dish }))),
  plug: lazy(() => import('@lucasmarkes/hairline/react').then((m) => ({ default: m.Plug }))),
}

export type FigureName = keyof typeof figures

interface Props {
  name: FigureName
  label: string
  play?: boolean
  intensity?: number
  className?: string
}

export default function Figure({ name, label, play = true, intensity = 0.55, className = '' }: Props) {
  const F = figures[name]
  return (
    <div className={`aspect-[5/4] w-full ${className}`}>
      <Suspense fallback={null}>
        <F play={play} intensity={intensity} label={label} />
      </Suspense>
    </div>
  )
}
