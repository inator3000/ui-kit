<template>
  <component
    :is="as"
    :type="as === 'button' ? 'button' : undefined"
    class="inator-tone-chip"
    :class="[
      `inator-tone-chip--${tone}`,
      {
        'inator-tone-chip--compact': compact,
        'inator-tone-chip--interactive': as === 'button' || as === 'a',
      },
    ]"
    :style="color ? { '--inator-tone-chip-color': color } : undefined"
  >
    <span v-if="$slots.leading || dot" class="inator-tone-chip__leading" aria-hidden="true">
      <slot name="leading"><span class="inator-tone-chip__dot" /></slot>
    </span>
    <span class="inator-tone-chip__label"><slot /></span>
  </component>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  as?: string
  tone?: 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger'
  dot?: boolean
  compact?: boolean
  color?: string
}>(), {
  as: 'span',
  tone: 'neutral',
  dot: false,
  compact: false,
  color: '',
})
</script>

<style>
.inator-tone-chip {
  --inator-tone-chip-tone: var(--color-text-muted, #a0a0a8);
  --inator-tone-chip-active-color: var(--inator-tone-chip-color, var(--inator-tone-chip-tone));
  display: inline-flex;
  max-width: 100%;
  min-height: 24px;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border: 1px solid color-mix(in srgb, var(--inator-tone-chip-active-color) 28%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--inator-tone-chip-active-color) 11%, transparent);
  color: var(--inator-tone-chip-active-color);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label, 11px);
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
}

.inator-tone-chip--brand { --inator-tone-chip-tone: var(--color-brand, var(--inator-color-text-muted)); }
.inator-tone-chip--info { --inator-tone-chip-tone: var(--color-info, #7dd3fc); }
.inator-tone-chip--success { --inator-tone-chip-tone: var(--color-success, #5be7a9); }
.inator-tone-chip--warning { --inator-tone-chip-tone: var(--color-warning, #fbbf24); }
.inator-tone-chip--danger { --inator-tone-chip-tone: var(--color-danger, #ff8fa1); }

.inator-tone-chip--compact {
  min-height: 20px;
  gap: 5px;
  padding: 3px 7px;
  font-size: 10px;
}

.inator-tone-chip--interactive {
  cursor: pointer;
  text-decoration: none;
}

button.inator-tone-chip {
  appearance: none;
}

.inator-tone-chip--interactive:focus-visible {
  outline: 2px solid var(--color-brand, var(--inator-color-text-muted));
  outline-offset: 2px;
}

.inator-tone-chip__leading {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
}

.inator-tone-chip__dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
  box-shadow: 0 0 0 2px color-mix(in srgb, currentColor 16%, transparent);
}

.inator-tone-chip__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
