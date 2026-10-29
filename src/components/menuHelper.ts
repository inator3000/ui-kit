import { computed, defineComponent, h, inject, type Component, type InjectionKey, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { NIcon } from 'naive-ui'
import type { MenuOption } from 'naive-ui'
import { resolveNavIcon } from './navIcons'

/** The menu key AppLayout's menus show as selected, for `aria-current`. */
export const menuValueKey: InjectionKey<Readonly<Ref<string | undefined>>> = Symbol('inator-menu-value')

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
 * `aria-current="page"`.
 */
const MenuEntryLabel = defineComponent({
  name: 'InatorMenuEntryLabel',
  props: {
    label: { type: String, required: true },
    entryKey: { type: String, required: true },
    link: { type: Boolean, default: false },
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
    return () => props.link
      ? h('a', { class: 'inator-menu-entry', href: href.value, 'aria-current': current.value, onClick }, props.label)
      : h('button', { class: 'inator-menu-entry', type: 'button' }, props.label)
  },
})

function entryLabel(label: string, key: string, link: boolean) {
  return () => h(MenuEntryLabel, { label, entryKey: key, link })
}

function entryIcon(label: string, key: string, icon?: Component | null) {
  const resolved = icon === null ? null : (icon ?? resolveNavIcon(label, key))
  return resolved ? { icon: () => h(NIcon, { 'aria-hidden': 'true' }, { default: () => h(resolved) }) } : {}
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
 */
export function menuItem(label: string, key: string, icon?: Component | null): MenuOption {
  return {
    label: entryLabel(label, key, key.startsWith('/')),
    key,
    ...entryIcon(label, key, icon),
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
