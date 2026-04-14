<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { NLayout, NLayoutSider, NLayoutContent, NMenu, NConfigProvider, NMessageProvider, darkTheme } from 'naive-ui'
import type { MenuOption } from 'naive-ui'

defineProps<{
  menuOptions: MenuOption[]
  menuValue?: string
  siderWidth?: number
  collapsedWidth?: number
  contentMaxWidth?: number | string
}>()

const emit = defineEmits<{
  (e: 'menu-select', key: string): void
}>()

const collapsed = ref(false)
</script>

<template>
  <n-config-provider :theme="darkTheme">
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
            <router-link to="/" style="display: block; padding: 20px 16px; text-align: center; user-select: none; text-decoration: none; color: inherit">
              <slot name="brand" :collapsed="collapsed" />
            </router-link>
            <n-menu
              :options="menuOptions"
              :value="menuValue"
              :collapsed="collapsed"
              :collapsed-width="collapsedWidth ?? 64"
              :collapsed-icon-size="22"
              @update:value="(key: string) => emit('menu-select', key)"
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
