<template>
  <label class="ik-check" :class="{ 'ik-check--disabled': disabled, 'ik-check--bare': !slots.default }">
    <input
      ref="input"
      v-bind="attrs"
      class="ik-check__input"
      type="checkbox"
      :checked="modelValue"
      :indeterminate.prop="indeterminate"
      :disabled="disabled"
      @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    >
    <span class="ik-check__box" aria-hidden="true" />
    <span v-if="slots.default" class="ik-check__copy">
      <span class="ik-check__label"><slot /></span>
      <span v-if="description" class="ik-check__description">{{ description }}</span>
    </span>
  </label>
</template>

<script setup lang="ts">
// A checkbox: a native input drawn as a 16px box with a 2px radius, filled
// with the brand colour when checked (a dash when `indeterminate`); its
// label in the default slot, a `description` under it. Without a label
// (a column of a table) name it with `aria-label`.
import { useAttrs, useSlots, useTemplateRef } from 'vue'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  modelValue?: boolean
  indeterminate?: boolean
  disabled?: boolean
  description?: string
}>(), {
  modelValue: false,
  indeterminate: false,
  disabled: false,
  description: '',
})
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const attrs = useAttrs()
const slots = useSlots()
const input = useTemplateRef<HTMLInputElement>('input')
defineExpose({ focus: () => input.value?.focus() })
</script>

<style>
.ik-check {
  --ik-check-color: var(--color-brand, var(--color-text-muted));
  position: relative;
  display: inline-flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
  cursor: pointer;
}

.ik-check--bare {
  display: inline-grid;
  place-items: center;
}

.ik-check--disabled {
  cursor: not-allowed;
  opacity: .5;
}

/* Unseen and untouched (the label takes the clicks), but over the whole
   checkbox — the box, and its label when it has one: the browser brings the
   focused element into view, so a Tab shows the box with its ring, not one
   pixel of it (in a DataTable that holds its header, below the header). */
.ik-check__input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  pointer-events: none;
}

.ik-check__box {
  display: inline-grid;
  flex: none;
  place-content: center;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border: 1px solid color-mix(in srgb, var(--color-text-dim) 60%, transparent);
  border-radius: 2px;
  background: var(--color-input-bg, var(--color-surface-2));
  transition: background-color .12s, border-color .12s;
}

.ik-check--bare .ik-check__box {
  margin-top: 0;
}

.ik-check__box::before {
  content: '';
  width: 10px;
  height: 10px;
  background: var(--color-brand-fg, var(--color-surface-0));
  clip-path: polygon(14% 44%, 0 59%, 41% 100%, 100% 23%, 84% 9%, 40% 70%);
  transform: scale(0);
  transition: transform .12s ease;
}

.ik-check__input:indeterminate + .ik-check__box::before {
  height: 2px;
  clip-path: none;
}

.ik-check__input:checked + .ik-check__box,
.ik-check__input:indeterminate + .ik-check__box {
  border-color: var(--ik-check-color);
  background: var(--ik-check-color);
}

.ik-check__input:checked + .ik-check__box::before,
.ik-check__input:indeterminate + .ik-check__box::before {
  transform: scale(1);
}

.ik-check__input:focus-visible + .ik-check__box {
  outline: 2px solid color-mix(in srgb, var(--ik-check-color) 80%, transparent);
  outline-offset: 2px;
}

.ik-check__copy {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.ik-check__label {
  color: var(--color-text-strong);
  font-size: 14px;
  line-height: 20px;
}

.ik-check__description {
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.4;
}
</style>
