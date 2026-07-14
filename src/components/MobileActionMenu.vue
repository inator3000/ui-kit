<script setup lang="ts">
import { computed } from 'vue'
import { EllipsisVerticalOutline } from '@vicons/ionicons5'
import { NDropdown, NIcon, type DropdownOption } from 'naive-ui'
import SoftButton from './SoftButton.vue'

type MobileActionOption = {
  key: string | number
  label?: unknown
  icon?: () => unknown
  disabled?: boolean
  [key: string]: unknown
}

const props = withDefaults(defineProps<{
  options: MobileActionOption[]
  ariaLabel?: string
  disabled?: boolean
}>(), {
  ariaLabel: 'Page actions',
  disabled: false,
})

const emit = defineEmits<{
  select: [key: string | number]
}>()

// Keep Vue/Naive vnode types private to ui-kit. Consumers may resolve their
// own equivalent Vue installation when ui-kit is linked during development.
const dropdownOptions = computed(() => props.options as DropdownOption[])
</script>

<template>
  <n-dropdown :options="dropdownOptions" trigger="click" placement="bottom-end" :disabled="disabled" @select="emit('select', $event)">
    <SoftButton icon-only :aria-label="ariaLabel" :disabled="disabled">
      <template #icon><n-icon :component="EllipsisVerticalOutline" /></template>
    </SoftButton>
  </n-dropdown>
</template>
