// The ASHA's phone, drawn in the same isometric line style as the Hairline
// figures: a closed phone standing up, the app on its screen (a register card
// filling in, the orb listening) and her spoken words beside it. Static SVG, so
// it costs nothing to load; colours come from the --hairline-* tokens.

// Isometric plane of the phone's front: local x runs along the right-down axis,
// local y runs straight down.
const C = 0.866
const FRONT = (ox: number, oy: number) => `matrix(${C} 0.5 0 1 ${ox} ${oy})`
const W = 124 // phone width (local units)
const H = 238 // phone height
const T = 9 // thickness
const OX = 268 // front face, top-left corner on screen
const OY = 58

const line = { fill: 'none', stroke: 'var(--hairline-edge)', strokeWidth: 1, vectorEffect: 'non-scaling-stroke' } as const
const strong = { ...line, stroke: 'var(--hairline-hi)' }
const faint = { ...line, stroke: 'var(--hairline-lo)' }
const plate = { fill: 'var(--hairline-plate)' }

// One row of the register card: a small icon ring and a value bar.
function Row({ y, w, risk = false }: { y: number; w: number; risk?: boolean }) {
  return (
    <g>
      <circle cx={27} cy={y} r={4.5} {...line} />
      <rect x={37} y={y - 2.5} width={w} height={5} rx={2.5} fill={risk ? 'var(--risk)' : 'var(--hairline-mid)'} />
    </g>
  )
}

export default function AshaPhone({ label, className = '' }: { label: string; className?: string }) {
  return (
    <div className={className}>
      <svg viewBox="26 28 420 336" role="img" aria-label={label} className="aspect-[5/4] h-auto w-full">
        {/* Back of the phone, one thickness behind, so its edge shows on the right and top. */}
        <g transform={FRONT(OX + C * T, OY - 0.5 * T)}>
          <rect x={0} y={0} width={W} height={H} rx={22} {...plate} {...line} />
        </g>
        <g transform={FRONT(OX, OY)}>
          {/* Body and screen */}
          <rect x={0} y={0} width={W} height={H} rx={22} {...plate} {...strong} />
          <rect x={7} y={7} width={W - 14} height={H - 14} rx={16} {...line} />
          <rect x={W / 2 - 13} y={14} width={26} height={6} rx={3} fill="var(--hairline-edge)" />
          {/* Header: title and the status chip */}
          <rect x={18} y={34} width={42} height={6} rx={3} fill="var(--hairline-hi)" />
          <rect x={18} y={45} width={28} height={4} rx={2} fill="var(--hairline-lo)" />
          <rect x={78} y={33} width={28} height={10} rx={5} {...faint} />
          {/* The register card, filled from her words */}
          <rect x={15} y={60} width={W - 30} height={98} rx={12} {...plate} {...line} />
          <Row y={76} w={44} />
          <Row y={94} w={26} />
          <Row y={112} w={38} risk />
          <Row y={130} w={32} />
          <rect x={22} y={142} width={24} height={4} rx={2} fill="var(--hairline-lo)" />
          {/* The orb, listening */}
          <circle cx={W / 2} cy={196} r={24} {...faint} />
          <circle cx={W / 2} cy={196} r={31} {...faint} strokeDasharray="2 4" />
          <circle cx={W / 2} cy={196} r={16} fill="var(--hairline-hi)" />
          <rect x={W / 2 - 3} y={188} width={6} height={10} rx={3} fill="var(--hairline-plate)" />
          <path d={`M${W / 2 - 6} 195a6 6 0 0 0 12 0M${W / 2} 201v4`} fill="none" stroke="var(--hairline-plate)" strokeWidth={1.4} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
        </g>
        {/* What she says, in the same plane, floating to the phone's left. */}
        <g transform={FRONT(OX, OY)}>
          <path
            d="M-194 78H-30a12 12 0 0 1 12 12v40a12 12 0 0 1-12 12H-44l18 18-32-18H-194a12 12 0 0 1-12-12v-40a12 12 0 0 1 12-12z"
            {...plate}
            {...strong}
          />
          <text x={-197} y={105} fontSize={15} textRendering="geometricPrecision" fill="var(--hairline-hi)" fontFamily="'Anek Telugu Variable', 'Geist Variable', sans-serif" lang="te">
            లక్ష్మికి eight months,
          </text>
          <text x={-197} y={128} fontSize={15} textRendering="geometricPrecision" fill="var(--hairline-edge)" fontFamily="'Anek Telugu Variable', 'Geist Variable', sans-serif" lang="te">
            BP నూట ముప్పై by తొంభై…
          </text>
        </g>
      </svg>
    </div>
  )
}
