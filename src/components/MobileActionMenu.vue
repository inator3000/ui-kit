<script setup lang="ts">
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'

const props = withDefaults(defineProps<{
  options: ActionMenuOption[]
  ariaLabel?: string
  disabled?: boolean
}>(), {
  ariaLabel: 'Page actions',
  disabled: false,
})

const emit = defineEmits<{
  select: [key: string | number]
}>()
</script>

<template>
  <!-- @deprecated Use ActionMenu. Kept as a behavior-compatible alias. -->
  <ActionMenu
    :options="props.options"
    :aria-label="ariaLabel"
    :disabled="disabled"
    @select="emit('select', $event)"
  />
</template>
