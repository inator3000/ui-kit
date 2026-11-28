import { markRaw, toValue, type Component, type MaybeRefOrGetter } from 'vue'
import { resolveNavIcon } from './navIcons'

/**
 * A live value shown after a nav entry's label (`45%`, `3`): a ref, a getter
 * or a plain string. Empty, `null` or `undefined` shows nothing.
 */
export type MenuBadge = MaybeRefOrGetter<string | null | undefined>

export interface MenuItemOptions {
  /** Short text after the label; see `MenuBadge`. */
  badge?: MenuBadge
  /**
   * One of the phone tab bar's tabs when the nav has more entries than it
   * holds (`AppScaffold`'s `phoneTabs`; at most four count). Ignored while
   * every entry fits. A page inside a `menuGroup` is a tab only when marked;
   * the group keeps its other pages in More.
   */
  phoneTab?: boolean
}

/**
 * An entry of the v2 `AppScaffold`'s nav: plain data, no render functions.
 * A `key` starting with `/` is a link to that route; any other key is an
 * action (`__logout`), a button the scaffold reports as `select`. With
 * `children` it is a group: a button that opens and closes them.
 */
export interface NavItem {
  type?: 'item'
  label: string
  key: string
  /** The icon component; `null` for none. */
  icon: Component | null
  badge?: MenuBadge
  /** See `MenuItemOptions.phoneTab`. */
  phoneTab?: boolean
  children?: NavEntry[]
}

/** A line between two parts of the nav. */
export interface NavDivider {
  type: 'divider'
  key: string
}

export type NavEntry = NavItem | NavDivider

/**
 * The text an entry's badge shows now: its ref or getter read, trimmed;
 * empty for none (`null`, `undefined`, blank). The nav's rows and the
 * account menu read it alike.
 */
export function navBadge(entry: NavItem): string {
  if (entry.badge === undefined) return ''
  const value = toValue(entry.badge)
  return typeof value === 'string' ? value.trim() : ''
}

function entryIcon(label: string, key: string, icon?: Component | null): Component | null {
  const resolved = icon === null ? null : (icon ?? resolveNavIcon(label, key))
  // Plain data an application may keep in a ref: the component stays as given.
  return resolved ? markRaw(resolved) : null
}

/**
 * Build a nav entry. Icon is optional — when omitted, ui-kit looks up
 * `navIcons` by the key's last path segment, then by lowercased label.
 * A key starting with `/` is a link to that route; any other key
 * (`__logout`) is an action button.
 *
 *   menuItem('Dashboard', '/')                       // → HomeOutline
 *   menuItem('Envelopes', '/envelopes')              // → WalletOutline
 *   menuItem('Custom', '/x', SomeIcon)               // explicit
 *   menuItem('No icon', '/y', null)                  // skip lookup, no icon
 *   menuItem('Coffee', '/coffee', undefined, { badge: () => progress.value })
 *
 * `options.badge` is a live short text after the label (`45%`), in the
 * sidebar and the phone drawer; the collapsed sidebar shows a dot on the icon
 * instead. It follows its ref or getter; nothing shows while it is empty.
 */
export function menuItem(label: string, key: string, icon?: Component | null, options: MenuItemOptions = {}): NavItem {
  const item: NavItem = { label, key, icon: entryIcon(label, key, icon) }
  if (options.badge !== undefined) item.badge = options.badge
  if (options.phoneTab) item.phoneTab = true
  return item
}

/** A group: its header is a button that opens and closes `children`. */
export function menuGroup(label: string, key: string, icon: Component | null, children: NavEntry[]): NavItem {
  return { label, key, icon: entryIcon(label, key, icon), children }
}

let dividers = 0

/** A line between two parts of the nav. */
export function menuDivider(): NavDivider {
  dividers += 1
  return { type: 'divider', key: `divider-${dividers}` }
}
