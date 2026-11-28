import type { NavEntry, NavItem } from './nav'

/** The most a phone's tab bar holds, More and the centre action included. */
export const PHONE_TAB_SLOTS = 5

export interface PhoneTabsOptions {
  /** A centre action ("+") takes one of the five slots. */
  action?: boolean
  /**
   * `auto`: every entry is a tab when they all fit, and More only when they
   * do not. `always`: More is the last tab whatever the count, so Settings
   * and the account live in it rather than in the top bar.
   */
  more?: 'auto' | 'always'
}

export interface PhoneTabs {
  /** The entries drawn as tabs, in the nav's order. */
  tabs: NavItem[]
  /** The rest, in the nav's order: the More sheet's top rows. */
  overflow: NavEntry[]
  /** A More tab closes the bar. */
  more: boolean
}

const isRoute = (item: NavItem) => !item.children && item.key.startsWith('/')

/**
 * How `nav` splits between a phone's tab bar and its More sheet. Routes are
 * candidates; groups and actions never take a slot (a group needs its rows,
 * an action is the sheet's). When every candidate fits the slots left by the
 * centre action they are all tabs; otherwise the entries marked `phoneTab`
 * (`menuItem(…, { phoneTab: true })`), or the first ones when none is, fill
 * all but the last slot, which is More. A page inside a group is a tab only
 * when it is marked; the group then keeps its other pages in More, and
 * leaves More when it has none. Settings and Sign out are `bottomNav` and
 * are never counted: they are in the sheet.
 */
export function phoneTabs(nav: readonly NavEntry[], options: PhoneTabsOptions = {}): PhoneTabs {
  const slots = PHONE_TAB_SLOTS - (options.action ? 1 : 0)
  const items = nav.filter((entry): entry is NavItem => entry.type !== 'divider')
  const routes = items.filter(isRoute)
  const fits = routes.length === items.length && routes.length <= slots
  if (fits && options.more !== 'always') {
    return { tabs: routes, overflow: [], more: false }
  }
  // Top-level routes and the pages of groups, in the nav's order.
  const pages = items.flatMap(item =>
    item.children
      ? item.children.filter((child): child is NavItem => child.type !== 'divider' && isRoute(child))
      : isRoute(item) ? [item] : [],
  )
  const marked = pages.filter(item => item.phoneTab)
  const chosen = new Set<NavEntry>((marked.length ? marked : routes).slice(0, slots - 1))
  const tabs = pages.filter(item => chosen.has(item))
  const overflow = nav.flatMap((entry): NavEntry[] => {
    if (chosen.has(entry)) return []
    if (entry.type === 'divider' || !entry.children?.some(child => chosen.has(child))) return [entry]
    const children = entry.children.filter(child => !chosen.has(child))
    return children.some(child => child.type !== 'divider') ? [{ ...entry, children }] : []
  })
  // A divider left first or last, or doubled, separates nothing.
  const tidy: NavEntry[] = []
  for (const entry of overflow) {
    if (entry.type === 'divider' && (!tidy.length || tidy.at(-1)?.type === 'divider')) continue
    tidy.push(entry)
  }
  if (tidy.at(-1)?.type === 'divider') tidy.pop()
  return { tabs, overflow: tidy, more: true }
}
