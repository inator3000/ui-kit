<script setup lang="ts">
import { computed } from 'vue'
import type { CSSProperties } from 'vue'

const props = withDefaults(defineProps<{
  as?: string
  gap?: number | string
}>(), {
  as: 'div',
  gap: 14,
})

defineSlots<{
  default(): unknown
}>()

const stackStyle = computed<CSSProperties>(() => ({
  '--inator-form-stack-gap': typeof props.gap === 'number'
    ? `${props.gap}px`
    : props.gap,
} as CSSProperties))
</script>

<template>
  <component
    :is="as"
    class="inator-form-stack"
    :style="stackStyle"
  >
    <slot />
  </component>
</template>

<style scoped>
.inator-form-stack {
  display: grid;
  min-width: 0;
  gap: var(--inator-form-stack-gap, 14px);
}

.inator-form-stack :deep(.n-input-number),
.inator-form-stack :deep(.n-date-picker) {
  width: 100%;
}
</style>
