<script setup lang="ts">
import ActionButton from './ActionButton.vue'
import FloatingActionButton from './FloatingActionButton.vue'

withDefaults(defineProps<{
  label: string
  ariaLabel?: string
  disabled?: boolean
  loading?: boolean
  size?: 'small' | 'medium'
  floatingHidden?: boolean
  floatingCompact?: boolean
  collapseAfter?: number
}>(), {
  ariaLabel: '',
  disabled: false,
  loading: false,
  size: 'medium',
  floatingHidden: false,
  floatingCompact: false,
  collapseAfter: 96,
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()
</script>

<template>
  <ActionButton
    class="inator-responsive-page-action__inline"
    :size="size"
    :disabled="disabled"
    :loading="loading"
    @click="emit('click', $event)"
  >
    <template v-if="$slots.icon" #icon><slot name="icon" /></template>
    {{ label }}
  </ActionButton>

  <FloatingActionButton
    :label="label"
    :aria-label="ariaLabel || label"
    :hidden="floatingHidden"
    :disabled="disabled || loading"
    :compact="floatingCompact"
    :collapse-after="collapseAfter"
    @click="emit('click', $event)"
  >
    <template v-if="$slots.icon" #icon><slot name="icon" /></template>
  </FloatingActionButton>
</template>

<style scoped>
@media (max-width: 767px) {
  :global(.ak-action-button.inator-responsive-page-action__inline) {
    display: none;
  }
}
</style>
