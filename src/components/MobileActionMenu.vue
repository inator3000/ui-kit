<script setup lang="ts">
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption, ActionMenuTrigger } from './actionMenu'

const props = withDefaults(defineProps<{
  options: ActionMenuOption[]
  ariaLabel?: string
  disabled?: boolean
  trigger?: ActionMenuTrigger
}>(), {
  ariaLabel: 'Page actions',
  disabled: false,
  trigger: 'click',
})

const show = defineModel<boolean>('show', { default: false })

const emit = defineEmits<{
  select: [key: string | number]
}>()
</script>

<template>
  <!-- @deprecated Use ActionMenu. Kept as a behavior-compatible alias. -->
  <ActionMenu
    v-model:show="show"
    :options="props.options"
    :aria-label="ariaLabel"
    :disabled="disabled"
    :trigger="trigger"
    @select="emit('select', $event)"
  />
</template>
