<script setup lang="ts">
import { computed, provide, ref, toRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  NConfigProvider,
  NMessageProvider,
  darkTheme,
  type GlobalThemeOverrides,
  type MenuOption,
} from 'naive-ui'
import { useMediaQuery } from '../composables/useMediaQuery'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'
import AppDesktopLayout from './AppDesktopLayout.vue'
import AppFocusLayout from './AppFocusLayout.vue'
import AppMobileLayout from './AppMobileLayout.vue'
import { menuValueKey } from '../components/menuHelper'
import Toaster from '../v2/components/Toaster.vue'
import { installInputModality } from '../v2/modality'
import { installSubmitShortcut } from '../v2/submitShortcut'
import './appLayout.css'

const props = withDefaults(defineProps<{
  menuOptions: MenuOption[]
  /** Secondary nav rendered at the bottom of the sider — settings,
   *  sign-out, etc. Use this instead of a `menuDivider()` + extra items
   *  in `menuOptions` to push utility actions visually below the primary
   *  nav. Optional; if omitted, only the main menu is rendered. */
  bottomMenuOptions?: MenuOption[]
  menuValue?: string
  menuExpandedKeys?: string[]
  siderWidth?: number
  collapsedWidth?: number
  contentMaxWidth?: number | string
  /**
   * `page` keeps the centered, padded document surface used by forms and
   * dashboards. `surface` gives route content the complete available canvas,
   * which is useful for maps, editors and other immersive tools.
   */
  contentMode?: 'page' | 'surface'
  themeOverrides?: GlobalThemeOverrides
  locale?: any
  dateLocale?: any
  /** Viewport width at or below which the sider becomes a drawer. */
  mobileBreakpoint?: number
  /** Enables mobile pull-down page refresh inside the content area. */
  pullToRefresh?: boolean
  /**
   * Renders authenticated route content as an immersive, non-scrolling
   * 100dvh surface on mobile. The global mobile header, navigation drawer,
   * content padding and pull-to-refresh wrapper are omitted. Desktop layout
   * remains unchanged unless `desktopFocus` is explicitly enabled.
   */
  focusMode?: boolean
  /**
   * Extends focus mode to desktop viewports. This is opt-in so applications
   * keep their global sidebar unless they explicitly offer an expanded tool.
   */
  desktopFocus?: boolean
  /**
   * Extends focus mode to viewports at or below 540px high even when they are
   * wider than the mobile breakpoint. Disable this when short desktop windows
   * must retain the global sidebar and navigation.
   */
  compactHeightFocus?: boolean
  /** Icon shown in place of the full brand while the desktop sider is collapsed. */
  faviconSrc?: string
  faviconAlt?: string
  faviconSize?: number
  /** Accessible label for brand controls that navigate to the home route. */
  homeAriaLabel?: string
  /** Persists the desktop sidebar's collapsed state across reloads. */
  persistSidebar?: boolean
  sidebarStorageKey?: string
  /** The name of the × on a toast, for a screen reader ("Dismiss"), for an application on this layout alone. */
  toastDismissLabel?: string
}>(), {
  pullToRefresh: true,
  contentMode: 'page',
  desktopFocus: false,
  compactHeightFocus: true,
  faviconSrc: '/favicon.svg',
  faviconAlt: 'App icon',
  faviconSize: 32,
  homeAriaLabel: 'Go to home',
  persistSidebar: true,
  sidebarStorageKey: 'inator:app-layout:sidebar-collapsed',
  toastDismissLabel: 'Dismiss',
})

const emit = defineEmits<{
  (e: 'menu-select', key: string): void
}>()

const router = useRouter()
// The selected entry of both menus is the page `menuItem`'s link marks current.
provide(menuValueKey, toRef(props, 'menuValue'))

function readCollapsedState() {
  if (!props.persistSidebar || typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(props.sidebarStorageKey) === '1'
  } catch {
    return false
  }
}

const collapsed = ref(readCollapsedState())
const drawerOpen = ref(false)
const breakpoint = computed(() => props.mobileBreakpoint ?? INATOR_MOBILE_BREAKPOINT)
const isMobile = useMediaQuery(`(max-width: ${breakpoint.value}px)`)
const isCompactHeight = useMediaQuery('(max-height: 540px)')
const immersiveFocus = computed(() => !!props.focusMode && (
  props.desktopFocus || isMobile.value || (props.compactHeightFocus && isCompactHeight.value)
))

watch(immersiveFocus, focusMode => {
  if (focusMode) drawerOpen.value = false
})

const userExpandedKeys = ref<string[]>([])
const mergedExpandedKeys = computed(() => {
  const fromProp = props.menuExpandedKeys || []
  return [...new Set([...fromProp, ...userExpandedKeys.value])]
})

function setCollapsed(value: boolean) {
  collapsed.value = value
  if (!props.persistSidebar || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(props.sidebarStorageKey, value ? '1' : '0')
  } catch {
    // Storage can be unavailable in private/restricted browser contexts.
  }
}

function onMobileMenuSelect(key: string) {
  drawerOpen.value = false
  emit('menu-select', key)
}

function goHome(closeDrawer = false) {
  if (closeDrawer) drawerOpen.value = false
  void router.push('/')
}

/** Caller's overrides win over the canonical dark application surfaces.
 * Naive mixes these colours in JS, so they are the hex values of base.css's
 * elevation scale: canvas (surface-0), surface (surface-1), raised
 * (surface-raised) and surface-2, and the sider is the shell chrome
 * (--inator-app-chrome-background). */
const DEFAULT_THEME_OVERRIDES: GlobalThemeOverrides = {
  common: {
    bodyColor: '#131316',
    cardColor: '#18181c',
    modalColor: '#1d1d20',
    popoverColor: '#212125',
    tableColor: '#18181c',
    baseColor: '#18181c',
  },
  Layout: {
    color: '#131316',
    siderColor: '#0f1012',
  },
}

const mergedThemeOverrides = computed<GlobalThemeOverrides>(() => {
  const passed = props.themeOverrides ?? {}
  return {
    ...DEFAULT_THEME_OVERRIDES,
    ...passed,
    common: { ...DEFAULT_THEME_OVERRIDES.common, ...(passed.common ?? {}) },
    Layout: { ...DEFAULT_THEME_OVERRIDES.Layout, ...(passed.Layout ?? {}) },
  }
})

// The focus rings are the keyboard's, not a clicked element's (modality.ts).
installInputModality()
installSubmitShortcut()
</script>

<template>
  <n-config-provider
    :theme="darkTheme"
    :theme-overrides="mergedThemeOverrides"
    :locale="locale"
    :date-locale="dateLocale"
  >
    <n-message-provider>
      <!-- The toasts' column for an application on this layout alone; under
           AppScaffold its own column draws and this one nothing. -->
      <Toaster :dismiss-label="toastDismissLabel" />
      <AppDesktopLayout
        v-if="!isMobile && !immersiveFocus"
        :menu-options="menuOptions"
        :bottom-menu-options="bottomMenuOptions"
        :menu-value="menuValue"
        :expanded-keys="mergedExpandedKeys"
        :collapsed="collapsed"
        :sider-width="siderWidth"
        :collapsed-width="collapsedWidth"
        :content-mode="contentMode"
        :content-max-width="contentMaxWidth"
        :favicon-src="faviconSrc"
        :favicon-alt="faviconAlt"
        :favicon-size="faviconSize"
        :home-aria-label="homeAriaLabel"
        @collapsed-change="setCollapsed"
        @expanded-keys-update="userExpandedKeys = $event"
        @menu-select="emit('menu-select', $event)"
        @home="goHome()"
      >
        <template #brand="{ collapsed: brandCollapsed }">
          <slot name="brand" :collapsed="brandCollapsed" />
        </template>
        <template #footer><slot name="footer" /></template>
        <slot />
      </AppDesktopLayout>

      <AppFocusLayout v-else-if="immersiveFocus">
        <slot />
      </AppFocusLayout>

      <AppMobileLayout
        v-else
        v-model:drawer-open="drawerOpen"
        :menu-options="menuOptions"
        :bottom-menu-options="bottomMenuOptions"
        :menu-value="menuValue"
        :expanded-keys="mergedExpandedKeys"
        :content-mode="contentMode"
        :content-max-width="contentMaxWidth"
        :pull-to-refresh="pullToRefresh"
        :home-aria-label="homeAriaLabel"
        @expanded-keys-update="userExpandedKeys = $event"
        @menu-select="onMobileMenuSelect"
        @home="goHome($event)"
      >
        <template #brand><slot name="brand" :collapsed="false" /></template>
        <template #footer><slot name="footer" /></template>
        <slot />
      </AppMobileLayout>
    </n-message-provider>
  </n-config-provider>
</template>
