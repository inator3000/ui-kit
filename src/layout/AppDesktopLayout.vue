<script setup lang="ts">
import { computed } from 'vue'
import {
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NMenu,
  type MenuOption,
} from 'naive-ui'
import {
  bottomNavStyle,
  desktopLayoutStyle,
  mainMenuStyle,
  menuScrollStyle,
  siderContentStyle,
  siderFrameStyle,
  useAppContentLayout,
} from './useAppContentLayout'

const props = defineProps<{
  menuOptions: MenuOption[]
  bottomMenuOptions?: MenuOption[]
  menuValue?: string
  expandedKeys: string[]
  collapsed: boolean
  siderWidth?: number
  collapsedWidth?: number
  contentMode: 'page' | 'surface'
  contentMaxWidth?: number | string
  faviconSrc: string
  faviconAlt: string
  faviconSize: number
  homeAriaLabel: string
}>()

const emit = defineEmits<{
  'collapsed-change': [value: boolean]
  'expanded-keys-update': [keys: string[]]
  'menu-select': [key: string]
  home: []
}>()

const surfaceContent = computed(() => props.contentMode === 'surface')
const contentMaxWidth = computed(() => props.contentMaxWidth)
const {
  contentFrameStyle,
  desktopContentBodyStyle,
  desktopContentStyle,
} = useAppContentLayout(surfaceContent, contentMaxWidth)
</script>

<template>
  <!-- DESKTOP layout -->
  <n-layout class="ak-app-layout" has-sider :style="desktopLayoutStyle">
    <n-layout-sider
      class="ak-app-sider"
      bordered
      collapse-mode="width"
      :width="siderWidth ?? 200"
      :collapsed-width="collapsedWidth ?? 64"
      :collapsed="collapsed"
      :content-style="siderContentStyle"
      show-trigger
      :style="siderFrameStyle"
      @collapse="emit('collapsed-change', true)"
      @expand="emit('collapsed-change', false)"
    >
      <div style="display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden">
        <button
          type="button"
          class="ak-app-brand-home ak-app-brand-home--desktop"
          :aria-label="homeAriaLabel"
          @click="emit('home')"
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
            :expanded-keys="expandedKeys"
            :collapsed="collapsed"
            :collapsed-width="collapsedWidth ?? 64"
            :collapsed-icon-size="22"
            :style="mainMenuStyle"
            @update:value="(key: string) => emit('menu-select', key)"
            @update:expanded-keys="emit('expanded-keys-update', $event)"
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
      :scrollbar-props="{ containerClass: 'ak-app-desktop-content-scroll' }"
      :style="desktopContentStyle"
      :content-style="desktopContentBodyStyle"
    >
      <div
        class="ak-app-content-frame"
        :class="{ 'ak-app-content-frame--surface': surfaceContent }"
        :style="contentFrameStyle"
      >
        <slot />
      </div>
    </n-layout-content>
  </n-layout>
</template>
