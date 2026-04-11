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
