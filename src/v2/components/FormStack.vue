<template>
  <component :is="as" class="ik-form-stack" :style="{ '--ik-form-stack-gap': gapValue }">
    <slot />
  </component>
</template>

<script setup lang="ts">
// Fields one under another, 14px apart; `gap` for another distance
// (sections of a long form: 16 or 20). A `<div>` unless `as` says
// otherwise (`form`, `section`).
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  as?: string
  gap?: number | string
}>(), {
  as: 'div',
  gap: 14,
})

const gapValue = computed(() => (typeof props.gap === 'number' ? `${props.gap}px` : props.gap))
</script>

<style>
.ik-form-stack {
  display: grid;
  gap: var(--ik-form-stack-gap, 14px);
  min-width: 0;
}
</style>
