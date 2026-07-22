<script setup lang="ts">
import { NSpin } from 'naive-ui'

withDefaults(defineProps<{
  label?: string
  size?: 'compact' | 'default'
}>(), {
  label: 'Loading…',
  size: 'default',
})
</script>

<template>
  <div
    class="inator-loading-state"
    :class="`inator-loading-state--${size}`"
    role="status"
  >
    <n-spin size="small" aria-hidden="true" />
    <span><slot>{{ label }}</slot></span>
  </div>
</template>

<style>
.inator-loading-state {
  display: flex;
  min-height: 64px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-body, 13px);
}

.inator-loading-state--compact {
  min-height: 40px;
}
</style>
