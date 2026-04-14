import { h, type Component } from 'vue'
import { NIcon } from 'naive-ui'
import type { MenuOption } from 'naive-ui'
import { RouterLink } from 'vue-router'

export function menuItem(label: string, key: string, icon: Component): MenuOption {
  return {
    label: () => h(RouterLink, { to: key }, () => label),
    key,
    icon: () => h(NIcon, null, { default: () => h(icon) }),
  }
}
