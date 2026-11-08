import {
  computed, defineComponent, h, inject, toValue,
  type Component, type InjectionKey, type MaybeRefOrGetter, type PropType, type Ref,
} from 'vue'
import { useRouter } from 'vue-router'
import { NIcon } from 'naive-ui'
import type { MenuOption } from 'naive-ui'
import { resolveNavIcon } from './navIcons'

/** The menu key AppLayout's menus show as selected, for `aria-current`. */
export const menuValueKey: InjectionKey<Readonly<Ref<string | undefined>>> = Symbol('inator-menu-value')

/**
 * A live value shown after a menu entry's label (`45%`, `3`): a ref, a getter
 * or a plain string. Empty, `null` or `undefined` shows nothing.
 */
export type MenuBadge = MaybeRefOrGetter<string | null | undefined>

export interface MenuItemOptions {
  /** Short text after the label; see `MenuBadge`. */
  badge?: MenuBadge
}

const badgeProp = { type: [String, Object, Function] as PropType<MenuBadge>, default: undefined }

function badgeText(badge: MenuBadge | undefined) {
  const value = toValue(badge)
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainClick(event: MouseEvent) {
  // Alt counts as plain: it selected the entry before the label was a link.
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey
}

/**
 * The label of a menu entry, as something the keyboard reaches. A route key
 * (`/…`) is a link to it: a plain (or Alt) click is left to the menu, whose
 * `menu-select` the application navigates on as before, while a Ctrl or Cmd
 * click, a Shift click and a middle click open the page in a new tab or window
 * and select nothing. Any other key (`__logout`, a submenu) is a button. The
 * link or button covers the whole row (`base.css`), and the selected one is
 * `aria-current="page"`. A badge is part of the entry's text, at the row's end.
 */
const MenuEntryLabel = defineComponent({
  name: 'InatorMenuEntryLabel',
  props: {
    label: { type: String, required: true },
    entryKey: { type: String, required: true },
    link: { type: Boolean, default: false },
    badge: badgeProp,
  },
  setup(props) {
    // Optional: a menu outside an application router still renders.
    const router = useRouter() as ReturnType<typeof useRouter> | undefined
    const menuValue = inject(menuValueKey, undefined)
    const current = computed(() => {
      if (!props.link) return undefined
      const value = menuValue ? menuValue.value : router?.currentRoute.value.path
      return value === props.entryKey ? 'page' : undefined
    })
    const href = computed(() => {
      if (!props.link) return undefined
      try {
        return router ? router.resolve(props.entryKey).href : props.entryKey
      } catch {
        return props.entryKey
      }
    })
    function onClick(event: MouseEvent) {
      if (isPlainClick(event)) event.preventDefault()
      // The browser opens the link elsewhere; this page stays where it is.
      else event.stopPropagation()
    }
    function content() {
      // An entry that can carry a badge keeps one layout with or without it.
      if (props.badge === undefined) return props.label
      const badge = badgeText(props.badge)
      return [
        h('span', { class: 'inator-menu-entry__label' }, props.label),
        badge ? h('span', { class: 'inator-menu-badge' }, badge) : null,
      ]
    }
    return () => {
      const className = ['inator-menu-entry', { 'inator-menu-entry--badged': props.badge !== undefined }]
      return props.link
        ? h('a', { class: className, href: href.value, 'aria-current': current.value, onClick }, content())
        : h('button', { class: className, type: 'button' }, content())
    }
  },
})

/**
 * The icon of an entry that can carry a badge. The collapsed sidebar hides the
 * labels, so there a badge shows as a dot on the icon (`base.css`).
 */
const MenuEntryIcon = defineComponent({
  name: 'InatorMenuEntryIcon',
  props: {
    icon: { type: [Object, Function] as PropType<Component>, required: true },
    badge: badgeProp,
  },
  setup(props) {
    return () => h('span', { class: 'inator-menu-icon' }, [
      h(NIcon, { 'aria-hidden': 'true' }, { default: () => h(props.icon) }),
      badgeText(props.badge) ? h('span', { class: 'inator-menu-badge-dot', 'aria-hidden': 'true' }) : null,
    ])
  },
})

function entryLabel(label: string, key: string, link: boolean, badge?: MenuBadge) {
  return () => h(MenuEntryLabel, { label, entryKey: key, link, badge })
}

function entryIcon(label: string, key: string, icon?: Component | null, badge?: MenuBadge) {
  const resolved = icon === null ? null : (icon ?? resolveNavIcon(label, key))
  if (!resolved) return {}
  if (badge !== undefined) return { icon: () => h(MenuEntryIcon, { icon: resolved, badge }) }
  return { icon: () => h(NIcon, { 'aria-hidden': 'true' }, { default: () => h(resolved) }) }
}

/**
 * Build a menu entry. Icon is optional — when omitted, ui-kit looks up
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
export function menuItem(label: string, key: string, icon?: Component | null, options: MenuItemOptions = {}): MenuOption {
  return {
    label: entryLabel(label, key, key.startsWith('/'), options.badge),
    key,
    ...entryIcon(label, key, icon, options.badge),
  }
}

/** A submenu: its header is a button that opens and closes `children`. */
export function menuGroup(label: string, key: string, icon: Component | null, children: MenuOption[]): MenuOption {
  return {
    label: entryLabel(label, key, false),
    key,
    ...entryIcon(label, key, icon),
    children,
  }
}

export function menuDivider(): MenuOption {
  return {
    type: 'divider',
    key: `divider-${Date.now()}-${Math.random()}`,
  }
}
