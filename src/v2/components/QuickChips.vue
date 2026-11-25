<template>
  <span class="ik-quick-chips" role="group" :aria-label="label || undefined">
    <button
      v-for="option in options"
      :key="String(option.value)"
      type="button"
      class="ik-quick-chip"
      :aria-label="option.ariaLabel || undefined"
      :title="option.title || undefined"
      :aria-pressed="modelValue === option.value"
      :disabled="disabled || option.disabled"
      @click="pick(option.value)"
    >
      {{ option.label }}
    </button>
    <span v-if="hint" class="ik-quick-chips__hint">{{ hint }}</span>
  </span>
</template>

<script setup lang="ts" generic="T extends string | number">
// Quick picks beside a field: a row of small chips, each setting the field
// to its value in one press ("Today", "Yesterday" under a date; "+1y",
// "+2y" under a warranty's end), the one equal to the field's value pressed
// and in the brand's tint. A chip is a native button (`aria-pressed`) in a
// `group` named `label`: 24px tall at 12px in the kit's monospace, bold, on a
// faint fill with no frame, filled a little more under a mouse and while
// held (the pressed one keeps its tint), the keyboard's ring on focus.
// `hint` is a muted caption after the chips ("counted from today"). They
// wrap with the line. The field stays the control: the chips only fill it
// in, so a value typed into it that no chip holds leaves every chip
// unpressed. Not a filter or a choice among views
// (`SegmentedPicker`, `TextTabs`), not an action (`Button`).
import type { QuickChipOption } from './quickChips'
import '../styles/tokens.css'

const props = withDefaults(defineProps<{
  options: readonly QuickChipOption<T>[]
  /** The field's value: the chip holding it shows pressed. */
  modelValue?: T | null
  /** The group's accessible name ("Quick dates"). */
  label?: string
  /** A muted caption after the chips. */
  hint?: string
  disabled?: boolean
}>(), { modelValue: null, label: '', hint: '', disabled: false })
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

function pick(value: T) {
  if (!props.disabled) emit('update:modelValue', value)
}
</script>

<style>
.ik-quick-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.ik-quick-chip {
  display: inline-flex;
  align-items: center;
  height: 24px;
  margin: 0;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-text-strong) 8%, transparent);
  color: var(--color-text);
  font: inherit;
  font-family: var(--ik-font-mono, inherit);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.12s ease,
    color 0.12s ease;
}
/* The pressed chip keeps its tint under the mouse and while held: a click
   leaves the pointer on the chip just picked. */
@media (hover: hover) and (pointer: fine) {
  .ik-quick-chip:not(:disabled):not([aria-pressed='true']):hover {
    background: color-mix(in srgb, var(--color-text-strong) 14%, transparent);
    color: var(--color-text-strong);
  }
}
.ik-quick-chip:not(:disabled):not([aria-pressed='true']):active {
  background: color-mix(in srgb, var(--color-text-strong) 18%, transparent);
}
.ik-quick-chip:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 2px;
}
.ik-quick-chip[aria-pressed='true'] {
  background: color-mix(in srgb, var(--color-brand) 18%, transparent);
  color: var(--color-brand);
}
.ik-quick-chip:disabled {
  opacity: 0.45;
  cursor: default;
}
@media (prefers-reduced-motion: reduce) {
  .ik-quick-chip {
    transition: none;
  }
}
.ik-quick-chips__hint {
  color: var(--color-text-muted);
  font-size: var(--inator-font-caption, 12px);
}
</style>
