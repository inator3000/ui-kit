<template>
  <button
    class="ak-action-button"
    :class="[`ak-action-button--${size}`, { 'ak-action-button--loading': loading }]"
    :type="htmlType"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    @click="emit('click', $event)"
  >
    <span v-if="loading" class="ak-action-button__spinner" aria-hidden="true" />
    <span v-else-if="$slots.icon" class="ak-action-button__icon">
      <slot name="icon" />
    </span>
    <span class="ak-action-button__label">
      <slot />
    </span>
  </button>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  disabled?: boolean
  loading?: boolean
  htmlType?: 'button' | 'submit' | 'reset'
  size?: 'small' | 'medium'
}>(), {
  htmlType: 'button',
  size: 'medium',
})

const emit = defineEmits<{
  (event: 'click', value: MouseEvent): void
}>()
</script>

<style scoped>
.ak-action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 34px;
  color: var(--color-brand-fg, #1a1207);
  background: var(--color-brand, #fbbf24);
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0;
  line-height: 1.2;
  padding: 9px 14px;
  transition: background-color .15s, color .15s, opacity .15s;
  user-select: none;
  white-space: nowrap;
}

.ak-action-button:hover:not(:disabled) {
  background: color-mix(in oklab, var(--color-brand, #fbbf24), white 15%);
}

.ak-action-button:focus-visible {
  outline: 2px solid color-mix(in oklab, var(--color-brand, #fbbf24), white 18%);
  outline-offset: 2px;
}

.ak-action-button:disabled {
  color: #7a7a7a;
  background: #3b3a36;
  cursor: not-allowed;
}

.ak-action-button--small {
  min-height: 30px;
  gap: 6px;
  padding: 7px 11px;
  font-size: 12px;
}

.ak-action-button__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
}

.ak-action-button__label {
  min-width: 0;
}

.ak-action-button__spinner {
  width: 13px;
  height: 13px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 999px;
  animation: ak-action-spin .8s linear infinite;
}

@keyframes ak-action-spin {
  to { transform: rotate(360deg); }
}
</style>
