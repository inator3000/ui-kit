<script setup lang="ts">
import { computed, ref } from 'vue'
import { NDrawer, NDrawerContent, NIcon, NMenu, type MenuOption } from 'naive-ui'
import { MenuOutline } from '@vicons/ionicons5'
import PullToRefresh from '../components/PullToRefresh.vue'
import {
  bottomNavStyle,
  mainMenuStyle,
  menuScrollStyle,
  mobileContentFrameStyle,
  mobileDrawerBodyContentStyle,
  useAppContentLayout,
  viewportHeightStyle,
} from './useAppContentLayout'

const props = defineProps<{
  drawerOpen: boolean
  menuOptions: MenuOption[]
  bottomMenuOptions?: MenuOption[]
  menuValue?: string
  expandedKeys: string[]
  contentMode: 'page' | 'surface'
  contentMaxWidth?: number | string
  pullToRefresh: boolean
  homeAriaLabel: string
}>()

const emit = defineEmits<{
  'update:drawerOpen': [value: boolean]
  'expanded-keys-update': [keys: string[]]
  'menu-select': [key: string]
  home: [closeDrawer: boolean]
}>()

const mobileScrollRef = ref<HTMLElement | null>(null)
const drawerBodyRef = ref<HTMLElement | null>(null)
const surfaceContent = computed(() => props.contentMode === 'surface')
const contentMaxWidth = computed(() => props.contentMaxWidth)
const { contentFrameStyle, mobileContentScrollStyle } = useAppContentLayout(
  surfaceContent,
  contentMaxWidth,
)
const drawerVisible = computed({
  get: () => props.drawerOpen,
  set: (value: boolean) => emit('update:drawerOpen', value),
})

function selectMenu(key: string) {
  drawerVisible.value = false
  emit('menu-select', key)
}

function goHome(closeDrawer: boolean) {
  if (closeDrawer) drawerVisible.value = false
  emit('home', closeDrawer)
}

// naive-ui's own auto-focus skips <button> elements and parks focus on a
// hidden sentinel, so the drawer moves focus to its first control itself.
// Closing it returns focus to "Open menu" (naive-ui's focus trap does that).
function focusDrawer() {
  drawerBodyRef.value
    ?.querySelector<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ?.focus()
}

function reloadPage() {
  window.requestAnimationFrame(() => {
    window.setTimeout(() => window.location.reload(), 180)
  })
}
</script>

<template>
  <!-- MOBILE standard layout -->
  <div
    class="ak-app-mobile-layout"
    :style="{ ...viewportHeightStyle, display: 'flex', flexDirection: 'column', overflow: 'hidden' }"
  >
    <header
      style="display: flex; align-items: center; gap: 12px;
             padding: 10px 14px; border-bottom: 1px solid var(--color-border, #26262b);
             background: var(--inator-app-chrome-background, #18181c); flex-shrink: 0"
    >
      <button
        type="button"
        aria-label="Open menu"
        style="display: inline-flex; align-items: center; justify-content: center;
               width: 36px; height: 36px; border: 0; background: transparent;
               color: inherit; cursor: pointer; border-radius: 8px"
        @click="drawerVisible = true"
      >
        <n-icon aria-hidden="true" :component="MenuOutline" :size="22" />
      </button>
      <button
        type="button"
        class="ak-app-brand-home ak-app-brand-home--mobile"
        :aria-label="homeAriaLabel"
        @click="goHome(false)"
      >
        <slot name="brand" />
      </button>
    </header>
    <div
      ref="mobileScrollRef"
      class="ak-app-mobile-content-scroll"
      :style="{ ...mobileContentFrameStyle, ...mobileContentScrollStyle }"
    >
      <!-- Full-surface routes need an unbroken definite-height chain.
           PullToRefresh owns only scrollable page content. -->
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
        <div class="ak-app-content-frame" :style="contentFrameStyle">
          <slot />
        </div>
      </PullToRefresh>
    </div>
    <n-drawer
      v-model:show="drawerVisible"
      :width="280"
      placement="left"
      :auto-focus="false"
      aria-label="Menu"
      @after-enter="focusDrawer"
    >
      <n-drawer-content
        :native-scrollbar="false"
        :body-content-style="mobileDrawerBodyContentStyle"
      >
        <div ref="drawerBodyRef" style="display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden">
          <button
            type="button"
            class="ak-app-brand-home ak-app-brand-home--drawer"
            :aria-label="homeAriaLabel"
            @click="goHome(true)"
          >
            <slot name="brand" />
          </button>
          <div :style="menuScrollStyle">
            <!-- Keep Naive UI's default mobile menu indent: the breathing
                 room is intentional and makes the drawer feel less dense. -->
            <n-menu
              :options="menuOptions"
              :value="menuValue"
              :expanded-keys="expandedKeys"
              :style="mainMenuStyle"
              @update:value="selectMenu"
              @update:expanded-keys="emit('expanded-keys-update', $event)"
            />
            <div :style="bottomNavStyle">
              <n-menu
                v-if="bottomMenuOptions && bottomMenuOptions.length"
                :options="bottomMenuOptions"
                :value="menuValue"
                @update:value="selectMenu"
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
</template>
