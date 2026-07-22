<script setup lang="ts">
import { computed } from 'vue'
import { EllipsisVerticalOutline } from '@vicons/ionicons5'
import { NDropdown, NIcon, type DropdownOption } from 'naive-ui'
import SoftButton from './SoftButton.vue'
import type { ActionMenuOption, ActionMenuTrigger } from './actionMenu'

type ActionMenuPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'right'
  | 'right-start'
  | 'right-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'

const props = withDefaults(defineProps<{
  options: ActionMenuOption[]
  ariaLabel?: string
  disabled?: boolean
  placement?: ActionMenuPlacement
  trigger?: ActionMenuTrigger
}>(), {
  ariaLabel: 'Actions',
  disabled: false,
  placement: 'bottom-end',
  trigger: 'click',
})

const show = defineModel<boolean>('show', { default: false })

const emit = defineEmits<{
  select: [key: string | number, option: ActionMenuOption]
}>()

// Keep Naive UI vnode types inside ui-kit so linked consumers can resolve
// their own compatible Vue installation.
const dropdownOptions = computed(() => props.options as DropdownOption[])

function select(key: string | number, option: DropdownOption) {
  emit('select', key, option as ActionMenuOption)
}
</script>

<template>
  <n-dropdown
    v-model:show="show"
    :options="dropdownOptions"
    :trigger="trigger"
    :placement="placement"
    :disabled="disabled"
    @select="select"
  >
    <slot name="trigger" :disabled="disabled" :aria-label="ariaLabel">
      <SoftButton icon-only :aria-label="ariaLabel" :disabled="disabled">
        <template #icon><n-icon :component="EllipsisVerticalOutline" /></template>
      </SoftButton>
    </slot>
  </n-dropdown>
</template>
