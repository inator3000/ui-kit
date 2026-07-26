<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  tone?: 'info' | 'warning' | 'error'
  role?: 'status' | 'alert'
}>(), {
  tone: 'warning',
  role: undefined,
})

defineSlots<{
  default(): unknown
  action?(): unknown
}>()

const resolvedRole = computed(() => (
  props.role ?? (props.tone === 'error' ? 'alert' : 'status')
))
</script>

<template>
  <div
    class="inator-inline-notice"
    :class="`inator-inline-notice--${tone}`"
    :role="resolvedRole"
    aria-atomic="true"
  >
    <div class="inator-inline-notice__content">
      <slot />
    </div>
    <div v-if="$slots.action" class="inator-inline-notice__action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.inator-inline-notice {
  --inator-inline-notice-tone: var(--color-warning, #fbbf24);
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 8px 12px;
  border: 1px solid color-mix(in srgb, var(--inator-inline-notice-tone) 32%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--inator-inline-notice-tone) 7%, transparent);
  color: var(--color-text-dim);
  font-size: var(--inator-font-caption);
}

.inator-inline-notice--info {
  --inator-inline-notice-tone: var(--color-info, #7dd3fc);
}

.inator-inline-notice--error {
  --inator-inline-notice-tone: var(--color-danger, #ff8fa1);
}

.inator-inline-notice__content {
  min-width: 0;
  flex: 1 1 240px;
  overflow-wrap: anywhere;
}

.inator-inline-notice__action {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}
</style>
