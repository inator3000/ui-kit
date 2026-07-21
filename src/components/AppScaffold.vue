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
    :theme-overrides="themeOverrides"
    :locale="locale || enUS"
    :date-locale="dateLocale || dateEnUS"
    @menu-select="emit('menu-select', $event)"
  >
    <template #brand>
      <slot name="brand"><InatorLogo :name="brandName" :size="20" /></slot>
    </template>
    <template #footer>
      <slot name="footer"><BrandFooter :version-display="versionDisplay" /></slot>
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
  /** Enables AppLayout's immersive mobile route surface. */
  focusMode?: boolean
  brandName: string
  themeOverrides?: GlobalThemeOverrides
  locale?: any
  dateLocale?: any
  versionDisplay?: 'full' | 'semver-count'
}>(), {
  publicPage: false,
  bottomMenuOptions: () => [],
  menuValue: undefined,
  menuExpandedKeys: () => [],
  focusMode: false,
  themeOverrides: () => ({}),
  locale: undefined,
  dateLocale: undefined,
  versionDisplay: 'semver-count',
})

const emit = defineEmits<{
  'menu-select': [key: string]
}>()
</script>
