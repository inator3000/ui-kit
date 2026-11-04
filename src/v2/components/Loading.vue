<template>
  <div class="ik-loading" :class="{ 'ik-loading--compact': compact }" role="status">
    <span class="ik-loading__spinner" aria-hidden="true" />
    <span><slot>{{ label }}</slot></span>
  </div>
</template>

<script setup lang="ts">
// Something is on its way: a small spinner and a word, centred, 64px tall
// (40 when `compact`: inside a list or a dialog body).
withDefaults(defineProps<{
  label?: string
  compact?: boolean
}>(), {
  label: 'Loading…',
  compact: false,
})
</script>

<style>
.ik-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 64px;
  color: var(--color-text-dim);
  font-size: 13px;
}

.ik-loading--compact {
  min-height: 40px;
}

.ik-loading__spinner {
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 999px;
  animation: ik-loading-spin .8s linear infinite;
}

@keyframes ik-loading-spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .ik-loading__spinner {
    animation-duration: 1.6s;
  }
}
</style>
