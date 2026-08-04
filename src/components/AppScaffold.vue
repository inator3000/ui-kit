<template>
  <n-config-provider
    v-if="publicPage || !authenticated"
    :theme="darkTheme"
    :theme-overrides="themeOverrides"
    :locale="locale || enUS"
    :date-locale="dateLocale || dateEnUS"
  >
    <n-message-provider>
      <n-dialog-provider>
        <slot name="public" />
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>

  <AppLayout
    v-else
    :menu-options="menuOptions"
    :bottom-menu-options="bottomMenuOptions"
    :menu-value="menuValue"
    :menu-expanded-keys="menuExpandedKeys"
    :focus-mode="focusMode"
    :desktop-focus="desktopFocus"
    :compact-height-focus="compactHeightFocus"
    :content-mode="contentMode"
    :content-max-width="contentMaxWidth"
    :favicon-src="faviconSrc"
    :favicon-alt="faviconAlt"
    :favicon-size="faviconSize"
    :theme-overrides="themeOverrides"
    :locale="locale || enUS"
    :date-locale="dateLocale || dateEnUS"
    @menu-select="emit('menu-select', $event)"
  >
    <template #brand>
      <slot name="brand"><InatorLogo :name="brandName" :size="20" /></slot>
    </template>
    <template #footer>
      <slot name="footer"><BrandFooter /></slot>
    </template>
    <n-dialog-provider>
      <slot />
    </n-dialog-provider>
  </AppLayout>
</template>

<script setup lang="ts">
import {
  NConfigProvider,
  NDialogProvider,
  NMessageProvider,
  darkTheme,
  dateEnUS,
  enUS,
  type GlobalThemeOverrides,
  type MenuOption,
} from 'naive-ui'
import { AppLayout } from '../layout'
import BrandFooter from './BrandFooter.vue'
import InatorLogo from './InatorLogo.vue'

withDefaults(defineProps<{
  authenticated: boolean
  publicPage?: boolean
  menuOptions: MenuOption[]
  bottomMenuOptions?: MenuOption[]
  menuValue?: string
  menuExpandedKeys?: string[]
  /** Enables AppLayout's responsive immersive route surface. */
  focusMode?: boolean
  /** Extends focus mode to desktop; disabled by default for existing apps. */
  desktopFocus?: boolean
  /** Keeps legacy compact-landscape focus behavior; disable for desktop tools that need navigation. */
  compactHeightFocus?: boolean
  /** Controls whether authenticated content is a padded page or full canvas. */
  contentMode?: 'page' | 'surface'
  contentMaxWidth?: number | string
  /** Cache-bust this URL when the collapsed desktop brand asset changes. */
  faviconSrc?: string
  faviconAlt?: string
  faviconSize?: number
  brandName: string
  themeOverrides?: GlobalThemeOverrides
  locale?: any
  dateLocale?: any
}>(), {
  publicPage: false,
  bottomMenuOptions: () => [],
  menuValue: undefined,
  menuExpandedKeys: () => [],
  focusMode: false,
  desktopFocus: false,
  compactHeightFocus: true,
  contentMode: 'page',
  contentMaxWidth: undefined,
  faviconSrc: '/favicon.svg',
  faviconAlt: 'App icon',
  faviconSize: 32,
  themeOverrides: () => ({}),
  locale: undefined,
  dateLocale: undefined,
})

const emit = defineEmits<{
  'menu-select': [key: string]
}>()
</script>
