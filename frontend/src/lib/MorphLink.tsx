// A Link whose navigation runs as a View Transition (route morph). If `morph`
// is set, the element marked [data-morph] inside the link gets that shared name
// just before leaving, so it morphs into the element with the same name on the
// next page (e.g. a card's name -> the Person page title).
import type { MouseEvent } from 'react'
import { Link, type LinkProps } from 'react-router'
import { useMorphNavigate } from './navigate'

export default function MorphLink({ morph, onClick, to, ...rest }: LinkProps & { morph?: string; to: string }) {
  const go = useMorphNavigate()
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (morph) {
      const el = e.currentTarget.querySelector<HTMLElement>('[data-morph]')
      if (el) el.style.viewTransitionName = morph
    }
    go(to)
  }
  return <Link to={to} onClick={click} {...rest} />
}
