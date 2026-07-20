<template>
  <span class="inator-filter-popover-host">
    <n-popover
      v-model:show="show"
      trigger="click"
      :placement="placement"
      :width="width"
    >
      <template #trigger>
        <SoftButton class="inator-filter-popover__trigger" :size="buttonSize">
          <template #icon><n-icon :component="FunnelOutline" /></template>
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
import { FunnelOutline } from '@vicons/ionicons5'
import { NIcon, NPopover } from 'naive-ui'
import SoftButton from './SoftButton.vue'

withDefaults(defineProps<{
  activeCount?: number
  label?: string
  resetLabel?: string
  width?: number
  placement?: 'bottom-start' | 'bottom-end'
  buttonSize?: 'tiny' | 'small' | 'medium'
}>(), {
  activeCount: 0,
  label: 'Filters',
  resetLabel: 'Reset filters',
  width: 320,
  placement: 'bottom-end',
  buttonSize: 'medium',
})

const show = defineModel<boolean>('show', { default: false })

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
  --inator-filter-control-background: rgba(255,255,255,.05);
  --inator-filter-control-disabled-background: rgba(255,255,255,.015);
  --inator-filter-control-boundary: rgba(255,255,255,.065);
  --inator-filter-control-placeholder: rgba(255,255,255,.5);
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

.inator-filter-popover .n-input {
  border-radius: 9px;
  background: var(--inator-filter-control-background);
}

.inator-filter-popover .n-base-selection {
  border-radius: 9px;
}

.inator-filter-popover .n-base-selection-label,
.inator-filter-popover .n-base-selection-tags {
  background-color: var(--inator-filter-control-background);
}

.inator-filter-popover .n-input:not(.n-input--disabled),
.inator-filter-popover .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-label,
.inator-filter-popover .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-tags {
  box-shadow: inset 0 0 0 1px var(--inator-filter-control-boundary);
}

.inator-filter-popover .n-input:not(.n-input--disabled) .n-input__placeholder,
.inator-filter-popover .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-placeholder,
.inator-filter-popover .n-base-selection:not(.n-base-selection--disabled) .n-base-suffix__arrow {
  color: var(--inator-filter-control-placeholder);
}

.inator-filter-popover .n-input.n-input--disabled,
.inator-filter-popover .n-base-selection.n-base-selection--disabled .n-base-selection-label,
.inator-filter-popover .n-base-selection.n-base-selection--disabled .n-base-selection-tags {
  background-color: var(--inator-filter-control-disabled-background);
}

.inator-filter-popover__reset {
  width: 100%;
}

.inator-filter-popover__count {
  display: inline-grid;
  min-width: 18px;
  height: 18px;
  margin-left: 1px;
  padding: 0 5px;
  place-items: center;
  border-radius: 999px;
  background: var(--color-brand);
  color: var(--color-brand-fg, #18181c);
  font-family: 'JetBrains Mono', monospace;
  font-size: var(--inator-font-label);
  font-weight: 750;
  line-height: 1;
}
</style>
