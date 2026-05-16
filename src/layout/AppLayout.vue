<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { NLayout, NLayoutSider, NLayoutContent, NMenu, NConfigProvider, NMessageProvider, darkTheme } from 'naive-ui'
import type { GlobalThemeOverrides, MenuOption } from 'naive-ui'

const props = defineProps<{
  menuOptions: MenuOption[]
  menuValue?: string
  menuExpandedKeys?: string[]
  siderWidth?: number
  collapsedWidth?: number
  contentMaxWidth?: number | string
  themeOverrides?: GlobalThemeOverrides
}>()

const emit = defineEmits<{
  (e: 'menu-select', key: string): void
}>()

const router = useRouter()
const collapsed = ref(false)

// Merge prop-driven expanded keys with user-toggled keys
const userExpandedKeys = ref<string[]>([])
const mergedExpandedKeys = computed(() => {
  const fromProp = props.menuExpandedKeys || []
  const merged = new Set([...fromProp, ...userExpandedKeys.value])
  return [...merged]
})

function onExpandedKeysUpdate(keys: string[]) {
  userExpandedKeys.value = keys
}
</script>

<template>
  <n-config-provider :theme="darkTheme" :theme-overrides="themeOverrides">
    <n-message-provider>
      <n-layout has-sider style="height: 100vh">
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
          <div style="display: flex; flex-direction: column; height: 100%">
            <div @click="router.push('/')" style="display: block; padding: 20px 16px; text-align: center; user-select: none; cursor: pointer; color: inherit">
              <slot name="brand" :collapsed="collapsed" />
            </div>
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
            <div v-if="!collapsed" style="padding: 8px 12px; text-align: center; font-size: 11px; color: #555; line-height: 1.6">
              <slot name="footer" />
            </div>
          </div>
        </n-layout-sider>
        <n-layout-content :native-scrollbar="false" style="padding: 24px">
          <div :style="{ maxWidth: typeof contentMaxWidth === 'number' ? contentMaxWidth + 'px' : (contentMaxWidth ?? '1200px'), margin: '0 auto' }">
            <slot />
          </div>
        </n-layout-content>
      </n-layout>
    </n-message-provider>
  </n-config-provider>
</template>
