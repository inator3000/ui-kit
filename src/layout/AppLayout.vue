<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  NLayout, NLayoutSider, NLayoutContent, NMenu, NConfigProvider,
  NMessageProvider, NDrawer, NDrawerContent, NIcon, darkTheme,
} from 'naive-ui'
import type { GlobalThemeOverrides, MenuOption } from 'naive-ui'
import type { CSSProperties } from 'vue'
import { MenuOutline } from '@vicons/ionicons5'
import { useMediaQuery } from '../composables/useMediaQuery'
import PullToRefresh from '../components/PullToRefresh.vue'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'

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
})

const emit = defineEmits<{
  (e: 'menu-select', key: string): void
}>()

const router = useRouter()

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
const mobileScrollRef = ref<HTMLElement | null>(null)

const breakpoint = computed(() => props.mobileBreakpoint ?? INATOR_MOBILE_BREAKPOINT)
const isMobile = useMediaQuery(`(max-width: ${breakpoint.value}px)`)
const isCompactHeight = useMediaQuery('(max-height: 540px)')
const immersiveFocus = computed(() => !!props.focusMode && (
  props.desktopFocus || isMobile.value || (props.compactHeightFocus && isCompactHeight.value)
))
const surfaceContent = computed(() => props.contentMode === 'surface')

watch(immersiveFocus, focusMode => {
  if (focusMode) drawerOpen.value = false
})

const userExpandedKeys = ref<string[]>([])
const mergedExpandedKeys = computed(() => {
  const fromProp = props.menuExpandedKeys || []
  const merged = new Set([...fromProp, ...userExpandedKeys.value])
  return [...merged]
})

function onExpandedKeysUpdate(keys: string[]) {
  userExpandedKeys.value = keys
}

function onMobileMenuSelect(key: string) {
  drawerOpen.value = false
  emit('menu-select', key)
}

function setCollapsed(value: boolean) {
  collapsed.value = value
  if (!props.persistSidebar || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(props.sidebarStorageKey, value ? '1' : '0')
  } catch {
    // Storage can be unavailable in private/restricted browser contexts.
  }
}

/** Default surface palette — sider darker than content for clear
 *  visual separation. Caller's `themeOverrides.Layout.*` wins. */
const DEFAULT_THEME_OVERRIDES: GlobalThemeOverrides = {
  common: {
    bodyColor: '#18181c',
    // Naive UI derives rgba variants from these values in JavaScript, so
    // they must be concrete colors rather than CSS var() expressions.
    cardColor: '#1d1d20',
    modalColor: '#1d1d20',
    popoverColor: '#1d1d20',
    tableColor: '#18181c',
    baseColor: '#18181c',
  },
  Layout: {
    color: '#18181c',       // content area (lighter)
    siderColor: '#131316',  // sidebar (darker)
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

const viewportHeightStyle: CSSProperties = {
  height: '100dvh',
  maxHeight: '100dvh',
  minHeight: '0',
}

const desktopLayoutStyle: CSSProperties = {
  ...viewportHeightStyle,
  overflow: 'hidden',
  position: 'relative',
}

const siderContentStyle: CSSProperties = {
  ...viewportHeightStyle,
  overflow: 'hidden',
}

const siderFrameStyle: CSSProperties = {
  ...viewportHeightStyle,
  overflow: 'visible',
  position: 'relative',
  zIndex: '20',
}

const menuScrollStyle: CSSProperties = {
  flex: '1',
  minHeight: '0',
  overflowY: 'auto',
  overflowX: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  WebkitOverflowScrolling: 'touch',
}

const mainMenuStyle: CSSProperties = {
  flex: '0 0 auto',
}

const bottomNavStyle: CSSProperties = {
  marginTop: 'auto',
  flexShrink: '0',
}

const mobileDrawerBodyContentStyle: CSSProperties = {
  ...siderContentStyle,
  boxSizing: 'border-box',
  padding: '0',
}

const desktopContentStyle = computed<CSSProperties>(() => ({
  padding: surfaceContent.value ? '0' : '24px',
  height: surfaceContent.value ? '100%' : undefined,
  maxHeight: surfaceContent.value ? '100%' : undefined,
  minWidth: '0',
  minHeight: '0',
  position: 'relative',
  zIndex: '0',
  overflow: surfaceContent.value ? 'hidden' : undefined,
  background: 'var(--inator-app-content-background, #18181c)',
}))

/**
 * `native-scrollbar="false"` makes Naive UI insert an internal
 * `.n-scrollbar-content` element. A percentage-height route cannot resolve
 * through that element unless it also has a definite height. Keep this style
 * on the content prop (rather than the NLayoutContent root) so desktop
 * full-surface routes own the complete viewport at every viewport height.
 */
const desktopContentBodyStyle = computed<CSSProperties | undefined>(() => surfaceContent.value
  ? {
      display: 'flex',
      width: '100%',
      height: '100%',
      minWidth: '0',
      minHeight: '0',
      overflow: 'hidden',
    }
  : undefined)

const contentFrameStyle = computed<CSSProperties>(() => surfaceContent.value
  ? {
      width: '100%',
      height: '100%',
      minWidth: '0',
      minHeight: '0',
      overflow: 'hidden',
    }
  : {
      maxWidth: typeof props.contentMaxWidth === 'number'
        ? `${props.contentMaxWidth}px`
        : (props.contentMaxWidth ?? '1200px'),
      margin: '0 auto',
    })

const mobileContentFrameStyle: CSSProperties = {
  flex: '1',
  minHeight: '0',
  position: 'relative',
}

const mobileContentScrollStyle = computed<CSSProperties>(() => ({
  flex: '1',
  minHeight: '0',
  boxSizing: 'border-box',
  overflowY: surfaceContent.value ? 'hidden' : 'auto',
  overflowX: 'hidden',
  padding: surfaceContent.value ? '0' : '16px',
  WebkitOverflowScrolling: 'touch',
  overscrollBehaviorY: 'contain',
}))

function reloadPage() {
  window.requestAnimationFrame(() => {
    window.setTimeout(() => window.location.reload(), 180)
  })
}

function goHome(closeDrawer = false) {
  if (closeDrawer) drawerOpen.value = false
  void router.push('/')
}
</script>

<template>
  <n-config-provider
    :theme="darkTheme"
    :theme-overrides="mergedThemeOverrides"
    :locale="locale"
    :date-locale="dateLocale"
  >
    <n-message-provider>
      <!-- DESKTOP layout -->
      <n-layout v-if="!isMobile && !immersiveFocus" class="ak-app-layout" has-sider :style="desktopLayoutStyle">
        <n-layout-sider
          class="ak-app-sider"
          bordered
          collapse-mode="width"
          :width="siderWidth ?? 200"
          :collapsed-width="collapsedWidth ?? 64"
          :collapsed="collapsed"
          :content-style="siderContentStyle"
          show-trigger
          @collapse="setCollapsed(true)"
          @expand="setCollapsed(false)"
          :style="siderFrameStyle"
        >
          <div style="display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden">
            <button
              type="button"
              class="ak-app-brand-home ak-app-brand-home--desktop"
              :aria-label="homeAriaLabel"
              @click="goHome()"
            >
              <img
                v-if="collapsed"
                :src="faviconSrc"
                :alt="faviconAlt"
                :width="faviconSize"
                :height="faviconSize"
                class="ak-app-sider__favicon"
              >
              <slot v-else name="brand" :collapsed="false" />
            </button>
            <div :style="menuScrollStyle">
              <n-menu
                :options="menuOptions"
                :value="menuValue"
                :expanded-keys="mergedExpandedKeys"
                :collapsed="collapsed"
                :collapsed-width="collapsedWidth ?? 64"
                :collapsed-icon-size="22"
                @update:value="(key: string) => emit('menu-select', key)"
                @update:expanded-keys="onExpandedKeysUpdate"
                :style="mainMenuStyle"
              />
              <div :style="bottomNavStyle">
                <n-menu
                  v-if="bottomMenuOptions && bottomMenuOptions.length"
                  :options="bottomMenuOptions"
                  :value="menuValue"
                  :collapsed="collapsed"
                  :collapsed-width="collapsedWidth ?? 64"
                  :collapsed-icon-size="22"
                  @update:value="(key: string) => emit('menu-select', key)"
                />
                <div v-if="!collapsed" style="padding: 8px 12px; text-align: center; font-size: var(--inator-brand-footer-font-size, 11px); color: var(--inator-brand-footer-color, #555); line-height: 1.6">
                  <slot name="footer" />
                </div>
              </div>
            </div>
          </div>
        </n-layout-sider>
        <n-layout-content
          :native-scrollbar="false"
          :style="desktopContentStyle"
          :content-style="desktopContentBodyStyle"
        >
          <div class="ak-app-content-frame" :class="{ 'ak-app-content-frame--surface': surfaceContent }" :style="contentFrameStyle">
            <slot />
          </div>
        </n-layout-content>
      </n-layout>

      <!-- MOBILE immersive route content -->
      <main
        v-else-if="immersiveFocus"
        class="ak-app-mobile-focus"
        :style="viewportHeightStyle"
      >
        <div class="ak-app-mobile-focus__content">
          <slot />
        </div>
      </main>

      <!-- MOBILE standard layout -->
      <div
        v-else
        class="ak-app-mobile-layout"
        :style="{ ...viewportHeightStyle, display: 'flex', flexDirection: 'column', overflow: 'hidden' }"
      >
        <header
          style="display: flex; align-items: center; gap: 12px;
                 padding: 10px 14px; border-bottom: 1px solid #2a2a2e;
                 background: var(--inator-app-content-background, #18181c); flex-shrink: 0"
        >
          <button
            type="button"
            aria-label="Open menu"
            @click="drawerOpen = true"
            style="display: inline-flex; align-items: center; justify-content: center;
                   width: 36px; height: 36px; border: 0; background: transparent;
                   color: inherit; cursor: pointer; border-radius: 8px"
          >
            <n-icon :component="MenuOutline" :size="22" />
          </button>
          <button
            type="button"
            class="ak-app-brand-home ak-app-brand-home--mobile"
            :aria-label="homeAriaLabel"
            @click="goHome()"
          >
            <slot name="brand" :collapsed="false" />
          </button>
        </header>
        <div
          ref="mobileScrollRef"
          class="ak-app-mobile-content-scroll"
          :style="{ ...mobileContentFrameStyle, ...mobileContentScrollStyle }"
        >
          <!-- Full-surface routes need an unbroken definite-height chain.
               PullToRefresh intentionally owns only scrollable page content:
               its min-height wrapper would otherwise collapse an absolutely
               positioned surface (maps, consoles, canvases) to zero height. -->
          <div
            v-if="surfaceContent"
            class="ak-app-content-frame ak-app-content-frame--surface"
            :style="contentFrameStyle"
          >
            <slot />
          </div>
          <PullToRefresh
            v-else
            :disabled="pullToRefresh === false"
            :scroll-target="mobileScrollRef"
            indicator-top="64px"
            @refresh="reloadPage"
          >
            <div class="ak-app-content-frame" :class="{ 'ak-app-content-frame--surface': surfaceContent }" :style="contentFrameStyle">
              <slot />
            </div>
          </PullToRefresh>
        </div>
        <n-drawer
          v-model:show="drawerOpen"
          :width="280"
          placement="left"
          :auto-focus="false"
        >
          <n-drawer-content
            :native-scrollbar="false"
            :body-content-style="mobileDrawerBodyContentStyle"
          >
            <div style="display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden">
              <button
                type="button"
                class="ak-app-brand-home ak-app-brand-home--drawer"
                :aria-label="homeAriaLabel"
                @click="goHome(true)"
              >
                <slot name="brand" :collapsed="false" />
              </button>
              <div :style="menuScrollStyle">
                <!-- Keep Naive UI's default mobile menu indent: the breathing
                     room is intentional and makes the drawer feel less dense. -->
                <n-menu
                  :options="menuOptions"
                  :value="menuValue"
                  :expanded-keys="mergedExpandedKeys"
                  @update:value="onMobileMenuSelect"
                  @update:expanded-keys="onExpandedKeysUpdate"
                  :style="mainMenuStyle"
                />
                <div :style="bottomNavStyle">
                  <n-menu
                    v-if="bottomMenuOptions && bottomMenuOptions.length"
                    :options="bottomMenuOptions"
                    :value="menuValue"
                    @update:value="onMobileMenuSelect"
                  />
                  <div style="padding: 12px 12px max(12px, env(safe-area-inset-bottom, 0px)); text-align: center; font-size: var(--inator-brand-footer-font-size, 11px); color: var(--inator-brand-footer-color, #555); line-height: 1.6">
                    <slot name="footer" />
                  </div>
                </div>
              </div>
            </div>
          </n-drawer-content>
        </n-drawer>
      </div>
    </n-message-provider>
  </n-config-provider>
</template>

<style>
.ak-app-sider .n-layout-toggle-button,
.ak-app-sider .n-layout-toggle-bar {
  z-index: 30;
}

.ak-app-sider__favicon {
  display: block;
  margin: 0 auto;
  object-fit: contain;
}

.ak-app-brand-home {
  appearance: none;
  display: block;
  width: 100%;
  min-width: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  user-select: none;
}

.ak-app-brand-home--desktop,
.ak-app-brand-home--drawer {
  padding: 20px 16px;
  text-align: center;
}

.ak-app-brand-home--mobile {
  flex: 1;
  padding: 0;
  text-align: left;
}

.ak-app-brand-home:focus-visible {
  outline: 2px solid var(--color-brand, #fbbf24);
  outline-offset: -2px;
}

.ak-app-mobile-content-scroll {
  overflow-y: auto;
  overscroll-behavior-y: contain;
}

.ak-app-content-frame--surface {
  display: flex;
}

.ak-app-content-frame--surface > * {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

.ak-app-mobile-layout,
.ak-app-mobile-content-scroll {
  background: var(--inator-app-content-background, #18181c);
}

.ak-app-mobile-focus {
  --inator-focus-safe-top: env(safe-area-inset-top, 0px);
  --inator-focus-safe-right: env(safe-area-inset-right, 0px);
  --inator-focus-safe-bottom: env(safe-area-inset-bottom, 0px);
  --inator-focus-safe-left: env(safe-area-inset-left, 0px);

  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  position: relative;
  isolation: isolate;
  background: var(--inator-app-content-background, #18181c);
  padding: var(--inator-focus-safe-top) var(--inator-focus-safe-right)
    var(--inator-focus-safe-bottom) var(--inator-focus-safe-left);
}

.ak-app-mobile-focus__content {
  display: flex;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.ak-app-mobile-focus__content > * {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}
</style>
