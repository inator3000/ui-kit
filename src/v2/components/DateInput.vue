<template>
  <span v-bind="rootAttrs" class="ik-control ik-date" :class="{ 'ik-control--disabled': disabled, 'ik-date--empty': !modelValue }">
    <input
      ref="input"
      v-bind="inputAttrs"
      class="ik-control__input ik-date__input"
      type="date"
      :value="modelValue ?? ''"
      :min="min"
      :max="max"
      :disabled="disabled"
      :readonly="readonly"
      @input="onInput"
      @change="onInput"
    >
    <span v-if="!modelValue && placeholder" class="ik-date__placeholder" aria-hidden="true">{{ placeholder }}</span>
    <button
      v-if="clearable && modelValue && !disabled && !readonly"
      type="button"
      class="ik-control__button"
      :aria-label="clearLabel"
      tabindex="-1"
      @click="clear"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
    </button>
    <button
      type="button"
      class="ik-control__affix ik-control__affix--suffix ik-date__icon"
      :aria-label="pickerLabel"
      tabindex="-1"
      :disabled="disabled || readonly"
      @click="openPicker"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>
    </button>
  </span>
</template>

<script setup lang="ts">
// A calendar date as `yyyy-MM-dd` (or `null`): the browser's own date
// input, which opens the system picker on a phone and the browser's
// calendar on a desktop, in the kit's control. The text is typed into as
// a date input's: a click on it focuses a part of the date; the calendar
// opens from the glyph at the end (`showPicker()`), or with Space on the
// focused input where the browser does that. `clearable` adds an × while a
// date is set. The placeholder shows while empty (the browser shows its format
// mask only on focus here).
import { useAttrs, useTemplateRef } from 'vue'
import { splitAttrs } from '../attrs'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  modelValue?: string | null
  min?: string
  max?: string
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  clearable?: boolean
  clearLabel?: string
  pickerLabel?: string
}>(), {
  modelValue: null,
  min: undefined,
  max: undefined,
  placeholder: '',
  disabled: false,
  readonly: false,
  clearable: false,
  clearLabel: 'Clear the date',
  pickerLabel: 'Open the calendar',
})
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const input = useTemplateRef<HTMLInputElement>('input')

function onInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  emit('update:modelValue', value || null)
}
function openPicker() {
  const element = input.value
  if (!element) return
  element.focus()
  // Needs a user activation (the click gives one) and a browser that has it; without either the focused input opens on Space.
  try { element.showPicker() } catch { /* the input is focused */ }
}
function clear() {
  emit('update:modelValue', null)
  input.value?.focus()
}
defineExpose({ focus: () => input.value?.focus() })
</script>

<style>
.ik-date__input {
  position: relative;
  z-index: 1;
  padding-right: 6px;
  color-scheme: dark;
}

/* The browser's own calendar button draws nothing and takes no click: the
   kit's glyph at the end of the control opens the picker. */
.ik-date__input::-webkit-calendar-picker-indicator {
  display: none;
}

/* An empty date input shows "dd.mm.yyyy" in the browser's colour; here it
   is hidden until focus and the placeholder shows in its place. */
.ik-date--empty .ik-date__input:not(:focus) {
  color: transparent;
}

.ik-date__placeholder {
  position: absolute;
  left: var(--ik-control-padding);
  color: var(--ik-control-placeholder);
  pointer-events: none;
}

.ik-date--empty .ik-date__input:focus + .ik-date__placeholder {
  display: none;
}

/* The glyph is a button: the affix's place and colour, no chrome. */
.ik-date__icon {
  appearance: none;
  align-self: stretch;
  margin: 0;
  padding-left: 6px;
  border: 0;
  background: transparent;
  cursor: pointer;
  transition: color .15s;
}

.ik-date__icon:disabled {
  cursor: not-allowed;
}

@media (hover: hover) and (pointer: fine) {
  .ik-date__icon:hover:not(:disabled) {
    color: var(--color-text-strong);
  }
}
</style>
