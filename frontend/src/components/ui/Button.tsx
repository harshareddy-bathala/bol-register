// One button style for the whole product. `buttonClass` also styles links
// (router links, anchors) so they match the buttons beside them.
import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type Variant = 'primary' | 'secondary' | 'ghost' | 'inverse' | 'danger'
export type Size = 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-ink text-paper font-semibold',
  secondary: 'border border-line-strong bg-surface text-ink font-medium hover:border-ink',
  ghost: 'text-ink font-medium hover:bg-sunk',
  inverse: 'bg-on-band text-band font-semibold', // on the dark band (landing ANM section)
  danger: 'bg-risk-fill text-on-risk font-semibold',
}

// Both sizes are at least 48 px tall: a thumb at a doorstep, not a mouse.
const SIZES: Record<Size, string> = {
  md: 'min-h-12 px-5 text-small gap-2',
  lg: 'min-h-14 px-7 text-[17px] gap-2',
}

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra = '', wrap = false) {
  // `wrap`: long labels (Tamil, Malayalam) break onto two lines instead of running off a phone screen.
  const ws = wrap ? 'whitespace-normal text-center leading-tight py-2' : 'whitespace-nowrap'
  return `press inline-flex items-center justify-center ${ws} rounded-full disabled:opacity-35 ${VARIANTS[variant]} ${SIZES[size]} ${extra}`
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  iconEnd?: ReactNode
  wrap?: boolean
}

export default function Button({ variant, size, icon, iconEnd, wrap, className = '', children, type = 'button', ...rest }: Props) {
  return (
    <button type={type} className={buttonClass(variant, size, className, wrap)} {...rest}>
      {icon}
      {children}
      {iconEnd}
    </button>
  )
}
