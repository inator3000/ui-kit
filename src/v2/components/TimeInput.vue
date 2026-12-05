<template>
  <span v-bind="rootAttrs" class="ik-control ik-control--mono ik-time" :class="{ 'ik-control--disabled': disabled }">
    <input
      ref="input"
      v-bind="inputAttrs"
      class="ik-control__input ik-time__input"
      type="time"
      :value="shown"
      :min="min"
      :max="max"
      :step="step * 60"
      :disabled="disabled"
      :readonly="readonly"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid"
      @input="onInput"
      @blur="settle"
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
// own 12- or 24-hour way (a model with seconds is shown as "HH:mm" and kept
// as given until edited; an edit sends "HH:mm"). `step` in minutes (1 by default; 15 for quarters), `min` and
// `max` as "HH:mm": the arrows keep to them, and a time typed past them or
// off the step becomes the nearest one allowed when the focus leaves.
// `clearable` adds × for null. In a `Field` the caption names it and the
// error describes it. `focus()` as the other v2 inputs.
import { computed, inject, useAttrs, useTemplateRef } from 'vue'
import { splitAttrs } from '../attrs'
import { FIELD } from './field'
import '../styles/tokens.css'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The time as "HH:mm", or null for none. */
  modelValue?: string | null
  /** The earliest time, "HH:mm"; a time typed before it becomes it when the focus leaves. */
  min?: string
  /** The latest time, "HH:mm"; a time typed after it becomes it when the focus leaves. */
  max?: string
  /** Minutes between times (from `min`): the arrows step by it, and a typed time rounds to it when the focus leaves. */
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

/** "HH:mm" as minutes of the day; null for anything else. */
function minutes(time: string | null | undefined): number | null {
  const match = /^(\d{2}):(\d{2})/.exec(time ?? '')
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}
const hhmm = (total: number) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`

// A model with seconds (a server's "09:30:00") is shown as "HH:mm"; it is
// kept as given until edited, and an edit sends "HH:mm".
const shown = computed(() => props.modelValue?.slice(0, 5) ?? '')

// The field gives "HH:mm" (its step is whole minutes), or "" while a part
// is missing: no time.
// Whether a time was typed since the field was last left: leaving settles
// only that (a read-only or disabled field is never typed in).
let edited = false

function onInput(event: Event) {
  edited = true
  emit('update:modelValue', (event.target as HTMLInputElement).value.slice(0, 5) || null)
}

// The field lets a time past `min` or `max`, or off the step, be typed (the
// browser only marks it invalid): leaving the field after typing takes the
// nearest time it allows, as a NumberInput keeps its number inside its
// bounds. A time only passed through (Tab, a read-only field) is left as it
// is. An overnight range (`min` after `max`, 22:00–02:00) is the browser's
// to judge; nothing is moved.
function settle() {
  const typed = edited ? minutes(props.modelValue) : null
  edited = false
  if (typed === null) return
  const low = minutes(props.min) ?? 0
  const high = minutes(props.max) ?? 24 * 60 - 1
  if (low > high) return
  const step = Math.max(1, Math.round(props.step))
  // Steps count from `min` (the browser's base), the nearest one inside the bounds.
  let next = low + Math.round((Math.min(high, Math.max(low, typed)) - low) / step) * step
  if (next > high) next -= step
  if (next !== typed || props.modelValue !== hhmm(typed)) emit('update:modelValue', hhmm(next))
}

defineExpose({ focus: () => input.value?.focus() })

function clear() {
  emit('update:modelValue', null)
  input.value?.focus()
}
</script>

<style>
.ik-time__input {
  /* The browser's own parts (its clock button, the segment it lights, its
     hour list, a phone's wheel) drawn in the dark, as DateInput's. */
  color-scheme: dark;
  font-variant-numeric: tabular-nums;
}

.ik-time__input::-webkit-calendar-picker-indicator {
  opacity: .6;
  cursor: pointer;
}
</style>
