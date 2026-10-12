<template>
  <component
    :is="as"
    class="inator-empty-state"
    :class="[
      `inator-empty-state--${size}`,
      { 'inator-empty-state--interactive': interactive || as === 'button' },
    ]"
    :type="as === 'button' ? 'button' : undefined"
    :aria-label="as === 'button' ? (title || description || undefined) : undefined"
  >
    <div v-if="$slots.icon" class="inator-empty-state__icon" aria-hidden="true">
      <slot name="icon" />
    </div>
    <div v-if="title" class="inator-empty-state__title">{{ title }}</div>
    <div v-if="description" class="inator-empty-state__description">{{ description }}</div>
    <div v-if="$slots.default" class="inator-empty-state__content">
      <slot />
    </div>
    <div v-if="$slots.actions" class="inator-empty-state__actions">
      <slot name="actions" />
    </div>
  </component>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  as?: string
  title?: string
  description?: string
  size?: 'compact' | 'default'
  interactive?: boolean
}>(), {
  as: 'div',
  title: '',
  description: '',
  size: 'default',
  interactive: false,
})
</script>

<style>
.inator-empty-state {
  display: flex;
  width: 100%;
  min-width: 0;
  min-height: 150px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 7px;
  padding: 28px 22px;
  border: 1px dashed var(--color-border, #2a2a2e);
  border-radius: 12px;
  background: color-mix(in srgb, white 1.2%, transparent);
  color: var(--color-text-muted, #a0a0a8);
  font: inherit;
  text-align: center;
}

button.inator-empty-state {
  appearance: none;
}

.inator-empty-state--compact {
  min-height: 88px;
  gap: 5px;
  padding: 18px;
}

.inator-empty-state--interactive {
  cursor: pointer;
  transition: border-color .15s ease, background-color .15s ease, color .15s ease;
}

.inator-empty-state--interactive:hover {
  border-color: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 45%, var(--color-border, #2a2a2e));
  background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 5%, transparent);
  color: var(--color-text-strong, #e2e3e5);
}

.inator-empty-state--interactive:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 58%, transparent);
  outline-offset: 2px;
}

.inator-empty-state__icon {
  display: inline-grid;
  width: 36px;
  height: 36px;
  place-items: center;
  color: var(--color-brand, var(--inator-color-text-muted));
  font-size: 24px;
}

.inator-empty-state--compact .inator-empty-state__icon {
  width: 28px;
  height: 28px;
  font-size: 19px;
}

.inator-empty-state__title {
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-control, 14px);
  font-weight: 700;
}

.inator-empty-state__description,
.inator-empty-state__content {
  max-width: 48ch;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-body, 13px);
}

.inator-empty-state__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
}
</style>
