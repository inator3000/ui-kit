<template>
  <span class="inator-filter-popover-host">
    <template v-if="sheet">
      <SoftButton
        class="inator-filter-popover__trigger"
        :size="buttonSize"
        aria-haspopup="dialog"
        :aria-expanded="show ? 'true' : 'false'"
        @click="show = !show"
      >
        <template #icon><n-icon aria-hidden="true" :component="FunnelOutline" /></template>
        {{ label }}
        <span v-if="activeCount > 0" class="inator-filter-popover__count">{{ activeCount }}</span>
      </SoftButton>
      <ResponsiveDrawer
        v-model="show"
        placement="bottom"
        :title="label"
        class="inator-filter-popover-sheet"
      >
        <div class="inator-filter-popover" role="group" :aria-label="`${label} panel`">
          <div class="inator-filter-popover__fields">
            <slot />
          </div>
        </div>
        <template #footer>
          <div class="inator-filter-popover__sheet-actions">
            <SoftButton :disabled="activeCount <= 0" @click="emit('reset')">{{ resetLabel }}</SoftButton>
            <ActionButton @click="show = false">{{ doneLabel }}</ActionButton>
          </div>
        </template>
      </ResponsiveDrawer>
    </template>
    <n-popover
      v-else
      v-model:show="show"
      trigger="click"
      :placement="placement"
      :width="width"
      :theme-overrides="filterPopoverThemeOverrides"
    >
      <template #trigger>
        <SoftButton class="inator-filter-popover__trigger" :size="buttonSize">
          <template #icon><n-icon aria-hidden="true" :component="FunnelOutline" /></template>
          {{ label }}
          <span v-if="activeCount > 0" class="inator-filter-popover__count">{{ activeCount }}</span>
        </SoftButton>
      </template>

      <div class="inator-filter-popover" role="group" :aria-label="`${label} panel`">
        <div class="inator-filter-popover__fields">
          <slot />
        </div>
        <SoftButton
          class="inator-filter-popover__reset"
          size="tiny"
          :disabled="activeCount <= 0"
          @click="emit('reset')"
        >
          {{ resetLabel }}
        </SoftButton>
      </div>
    </n-popover>
  </span>
</template>

<script setup lang="ts">
import { computed, provide } from 'vue'
import { FunnelOutline } from '@vicons/ionicons5'
import { NIcon, NPopover } from 'naive-ui'
import { useMediaQuery } from '../composables/useMediaQuery'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'
import ActionButton from './ActionButton.vue'
import { filterSheetKey } from './filterSheet'
import ResponsiveDrawer from './ResponsiveDrawer.vue'
import SoftButton from './SoftButton.vue'

const props = withDefaults(defineProps<{
  activeCount?: number
  label?: string
  resetLabel?: string
  /** The sheet's button that closes it (phones). */
  doneLabel?: string
  width?: number
  placement?: 'bottom-start' | 'bottom-end'
  buttonSize?: 'tiny' | 'small' | 'medium'
  /**
   * Below the kit's mobile breakpoint the filters open in a bottom sheet.
   * `false` keeps the popover on phones too.
   */
  mobileSheet?: boolean
}>(), {
  activeCount: 0,
  label: 'Filters',
  resetLabel: 'Reset filters',
  doneLabel: 'Done',
  width: 320,
  placement: 'bottom-end',
  buttonSize: 'medium',
  mobileSheet: true,
})

const show = defineModel<boolean>('show', { default: false })
const isMobile = useMediaQuery(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`)
const sheet = computed(() => props.mobileSheet && isMobile.value)
provide(filterSheetKey, sheet)

const filterPopoverThemeOverrides = {
  borderRadius: '14px',
  padding: '14px 16px',
}

const emit = defineEmits<{
  (event: 'reset'): void
}>()
</script>

<style>
.inator-filter-popover-host {
  display: inline-flex;
  min-width: 0;
}

.inator-filter-popover-host > .inator-filter-popover__trigger {
  width: 100%;
}

.inator-filter-popover {
  display: grid;
  gap: 14px;
}

.inator-filter-popover__fields {
  display: grid;
  gap: 12px;
}

.inator-filter-popover__fields > div > label,
.inator-filter-popover__fields > label > span:first-child {
  display: block;
  margin-bottom: 6px;
  color: var(--color-text-muted);
  font-family: 'JetBrains Mono', monospace;
  font-size: var(--inator-font-label);
  font-weight: 650;
  letter-spacing: .07em;
  line-height: 1;
  text-transform: uppercase;
}

.inator-filter-popover__reset {
  width: 100%;
}

.inator-filter-popover__sheet-actions {
  display: flex;
  gap: 8px;
}

.inator-filter-popover__sheet-actions > * {
  flex: 1 1 0;
  min-width: 0;
  height: 44px;
  min-height: 44px;
}

.inator-filter-popover__count {
  display: inline-grid;
  box-sizing: border-box;
  min-width: 16px;
  height: 16px;
  margin-left: 1px;
  padding: 0 4px;
  place-items: center;
  border-radius: 999px;
  background: var(--color-brand);
  color: var(--color-brand-fg, #18181c);
  font-family: 'JetBrains Mono', monospace;
  font-size: var(--inator-font-label);
  font-weight: 750;
  line-height: 1;
  vertical-align: text-bottom;
}
</style>
