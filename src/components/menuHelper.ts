import { h, type Component } from 'vue'
import { NIcon } from 'naive-ui'
import type { MenuOption } from 'naive-ui'

export function menuItem(label: string, key: string, icon: Component): MenuOption {
  return {
    label,
    key,
    icon: () => h(NIcon, null, { default: () => h(icon) }),
  }
}

export function menuGroup(label: string, key: string, icon: Component, children: MenuOption[]): MenuOption {
  return {
    label,
    key,
    icon: () => h(NIcon, null, { default: () => h(icon) }),
    children,
  }
}

export function menuDivider(): MenuOption {
  return {
    type: 'divider',
    key: `divider-${Date.now()}-${Math.random()}`,
  }
}
