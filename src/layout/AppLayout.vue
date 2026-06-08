<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  NLayout, NLayoutSider, NLayoutContent, NMenu, NConfigProvider,
  NMessageProvider, NDrawer, NDrawerContent, NIcon, darkTheme,
} from 'naive-ui'
import type { GlobalThemeOverrides, MenuOption } from 'naive-ui'
import { MenuOutline } from '@vicons/ionicons5'
import { useMediaQuery } from '../composables/useMediaQuery'

const props = defineProps<{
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
  themeOverrides?: GlobalThemeOverrides
  /** Viewport width at or below which the sider becomes a drawer. */
  mobileBreakpoint?: number
}>()

const emit = defineEmits<{
  (e: 'menu-select', key: string): void
}>()

const router = useRouter()
const collapsed = ref(false)
const drawerOpen = ref(false)

const breakpoint = computed(() => props.mobileBreakpoint ?? 767)
const isMobile = useMediaQuery(`(max-width: ${breakpoint.value}px)`)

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

/** Default surface palette — sider darker than content for clear
 *  visual separation. Caller's `themeOverrides.Layout.*` wins. */
const DEFAULT_THEME_OVERRIDES: GlobalThemeOverrides = {
  common: {
    bodyColor: '#18181c',
    cardColor: '#1c1c20',
    modalColor: '#1c1c20',
    popoverColor: '#1c1c20',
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
</script>

<template>
  <n-config-provider :theme="darkTheme" :theme-overrides="mergedThemeOverrides">
    <n-message-provider>
      <!-- DESKTOP layout -->
      <n-layout v-if="!isMobile" has-sider style="height: 100vh">
        <n-layout-sider
          bordered
          collapse-mode="width"
          :width="siderWidth ?? 200"
          :collapsed-width="collapsedWidth ?? 64"
          :collapsed="collapsed"
          show-trigger
          @collapse="collapsed = true"
          @expand="collapsed = false"
        >
          <div style="display: flex; flex-direction: column; height: 100%; min-height: 0">
            <div @click="router.push('/')" style="display: block; padding: 20px 16px; text-align: center; user-select: none; cursor: pointer; color: inherit">
              <slot name="brand" :collapsed="collapsed" />
            </div>
            <div style="flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column">
              <n-menu
                :options="menuOptions"
                :value="menuValue"
                :expanded-keys="mergedExpandedKeys"
                :collapsed="collapsed"
                :collapsed-width="collapsedWidth ?? 64"
                :collapsed-icon-size="22"
                @update:value="(key: string) => emit('menu-select', key)"
                @update:expanded-keys="onExpandedKeysUpdate"
                style="flex: 1"
              />
              <n-menu
                v-if="bottomMenuOptions && bottomMenuOptions.length"
                :options="bottomMenuOptions"
                :value="menuValue"
                :collapsed="collapsed"
                :collapsed-width="collapsedWidth ?? 64"
                :collapsed-icon-size="22"
                @update:value="(key: string) => emit('menu-select', key)"
              />
              <div v-if="!collapsed" style="padding: 8px 12px; text-align: center; font-size: 11px; color: #555; line-height: 1.6">
                <slot name="footer" />
              </div>
            </div>
          </div>
        </n-layout-sider>
        <n-layout-content :native-scrollbar="false" style="padding: 24px">
          <div :style="{ maxWidth: typeof contentMaxWidth === 'number' ? contentMaxWidth + 'px' : (contentMaxWidth ?? '1200px'), margin: '0 auto' }">
            <slot />
          </div>
        </n-layout-content>
      </n-layout>

      <!-- MOBILE layout -->
      <div v-else style="height: 100vh; display: flex; flex-direction: column">
        <header
          style="display: flex; align-items: center; gap: 12px;
                 padding: 10px 14px; border-bottom: 1px solid #2a2a2e;
                 background: #18181c; flex-shrink: 0"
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
          <div
            @click="router.push('/')"
            style="cursor: pointer; flex: 1; min-width: 0"
          >
            <slot name="brand" :collapsed="false" />
          </div>
        </header>
        <n-layout-content :native-scrollbar="false" style="padding: 16px; flex: 1">
          <div :style="{ maxWidth: typeof contentMaxWidth === 'number' ? contentMaxWidth + 'px' : (contentMaxWidth ?? '1200px'), margin: '0 auto' }">
            <slot />
          </div>
        </n-layout-content>
        <n-drawer
          v-model:show="drawerOpen"
          :width="280"
          placement="left"
          :auto-focus="false"
        >
          <n-drawer-content :native-scrollbar="true" :body-style="{ padding: '0', height: '100%' }">
            <div style="display: flex; flex-direction: column; height: 100%; min-height: 0">
              <div
                @click="() => { drawerOpen = false; router.push('/') }"
                style="padding: 20px 16px; text-align: center; cursor: pointer; user-select: none"
              >
                <slot name="brand" :collapsed="false" />
              </div>
              <div style="flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column">
                <n-menu
                  :options="menuOptions"
                  :value="menuValue"
                  :expanded-keys="mergedExpandedKeys"
                  :root-indent="16"
                  :indent="16"
                  @update:value="onMobileMenuSelect"
                  @update:expanded-keys="onExpandedKeysUpdate"
                  style="flex: 1"
                />
                <n-menu
                  v-if="bottomMenuOptions && bottomMenuOptions.length"
                  :options="bottomMenuOptions"
                  :value="menuValue"
                  :root-indent="16"
                  :indent="16"
                  @update:value="onMobileMenuSelect"
                />
                <div style="padding: 12px; text-align: center; font-size: 11px; color: #555; line-height: 1.6">
                  <slot name="footer" />
                </div>
              </div>
            </div>
          </n-drawer-content>
        </n-drawer>
      </div>
    </n-message-provider>
  </n-config-provider>
</template>
