<template>
  <span v-bind="rootAttrs" class="ik-control ik-control--mono ik-time" :class="{ 'ik-control--disabled': disabled, 'ik-time--empty': !modelValue }">
    <input
      ref="input"
      v-bind="inputAttrs"
      class="ik-control__input ik-time__input"
      type="time"
      :value="modelValue ?? ''"
      :min="min"
      :max="max"
      :step="step * 60"
      :disabled="disabled"
      :readonly="readonly"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid"
      @input="onInput"
    >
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
  </span>
</template>

<script setup lang="ts">
// A time of day (a task's due time, a schedule's hour): the browser's own
// time field (`<input type="time">`) in a v2 control's box, so it is typed
// hour by minute with the keyboard (arrows step each part), and a phone opens
// its own wheel; nothing of it is drawn on the page's top layer, so it works
// inside a v2 `Modal` (naive's `NTimePicker` panel rendered at the end of
// `<body>`, inert behind the native `<dialog>`). `v-model` the time as
// "HH:mm" (24-hour), or null for none; the field shows it in the browser's
// own 12- or 24-hour way. `step` in minutes (1 by default; 15 for quarters),
// `min` and `max` as "HH:mm", `clearable` adds × for null. In a `Field` the
// caption names it and the error describes it.
import { computed, inject, useAttrs, useTemplateRef } from 'vue'
import { splitAttrs } from '../attrs'
import { FIELD } from './field'
import '../styles/tokens.css'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The time as "HH:mm", or null for none. */
  modelValue?: string | null
  /** The earliest time, "HH:mm". */
  min?: string
  /** The latest time, "HH:mm". */
  max?: string
  /** Minutes between times the arrows step through. */
  step?: number
  disabled?: boolean
  readonly?: boolean
  /** A × that sets null. */
  clearable?: boolean
  clearLabel?: string
}>(), {
  modelValue: null,
  min: undefined,
  max: undefined,
  step: 1,
  disabled: false,
  readonly: false,
  clearable: false,
  clearLabel: 'Clear the time',
})
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const input = useTemplateRef<HTMLInputElement>('input')

const field = inject(FIELD, null)
const labelledBy = computed(() => {
  const own = inputAttrs.value['aria-labelledby']
  if (own !== undefined) return own as string
  return inputAttrs.value['aria-label'] ? undefined : field?.captionId
})
const invalid = computed(() => (inputAttrs.value['aria-invalid'] as 'true' | 'false' | boolean | undefined) ?? (field?.errorId.value ? 'true' : undefined))
const describedBy = computed(() => {
  const ids = [inputAttrs.value['aria-describedby'], field?.errorId.value].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
})

// The field gives "HH:mm" (its step is whole minutes), or "" while a part
// is missing: no time.
function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value || null)
}

function clear() {
  emit('update:modelValue', null)
  input.value?.focus()
}
</script>

<style>
.ik-time__input {
  font-variant-numeric: tabular-nums;
}

/* The browser's clock button, in the muted colour, as the field's other
   buttons. */
.ik-time__input::-webkit-calendar-picker-indicator {
  opacity: .6;
  filter: invert(.8);
  cursor: pointer;
}
</style>
