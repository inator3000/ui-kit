import { h, type Component } from 'vue'
import { NIcon } from 'naive-ui'
import type { MenuOption } from 'naive-ui'
import { resolveNavIcon } from './navIcons'

/**
 * Build a menu entry. Icon is optional — when omitted, ui-kit looks up
 * `navIcons` by the key's last path segment, then by lowercased label.
 *
 *   menuItem('Dashboard', '/')                       // → HomeOutline
 *   menuItem('Envelopes', '/envelopes')              // → WalletOutline
 *   menuItem('Custom', '/x', SomeIcon)               // explicit
 *   menuItem('No icon', '/y', null)                  // skip lookup, no icon
 */
export function menuItem(label: string, key: string, icon?: Component | null): MenuOption {
  const resolved = icon === null ? null : (icon ?? resolveNavIcon(label, key))
  return {
    label,
    key,
    ...(resolved ? { icon: () => h(NIcon, null, { default: () => h(resolved) }) } : {}),
  }
}

export function menuGroup(label: string, key: string, icon: Component | null, children: MenuOption[]): MenuOption {
  const resolved = icon === null ? null : (icon ?? resolveNavIcon(label, key))
  return {
    label,
    key,
    ...(resolved ? { icon: () => h(NIcon, null, { default: () => h(resolved) }) } : {}),
    children,
  }
}

export function menuDivider(): MenuOption {
  return {
    type: 'divider',
    key: `divider-${Date.now()}-${Math.random()}`,
  }
}
