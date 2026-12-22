<template>
  <span v-bind="rootAttrs" class="ik-control ik-number" :class="{ 'ik-control--disabled': disabled, 'ik-control--mono': mono }">
    <span v-if="prefix || slots.prefix" class="ik-control__affix ik-control__affix--prefix" aria-hidden="true"><slot name="prefix">{{ prefix }}</slot></span>
    <input
      ref="input"
      v-bind="inputAttrs"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid"
      class="ik-control__input"
      type="text"
      :inputmode="precision === 0 ? 'numeric' : 'decimal'"
      :value="text"
      :placeholder="placeholder || undefined"
      :disabled="disabled"
      :readonly="readonly"
      role="spinbutton"
      :aria-valuemin="Number.isFinite(min) ? min : undefined"
      :aria-valuemax="Number.isFinite(max) ? max : undefined"
      :aria-valuenow="modelValue ?? undefined"
      @beforeinput="onBeforeInput"
      @input="onInput"
      @blur="commit"
      @keydown="onKeydown"
    >
    <span v-if="suffix || slots.suffix" class="ik-control__affix ik-control__affix--suffix" aria-hidden="true"><slot name="suffix">{{ suffix }}</slot></span>
    <button
      v-if="clearable && text !== '' && !disabled && !readonly"
      type="button"
      class="ik-control__button ik-number__clear"
      :aria-label="clearLabel"
      tabindex="-1"
      @click="clear"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
    </button>
    <template v-if="stepper">
      <button type="button" class="ik-control__button" :disabled="disabled || readonly || atMin" :aria-label="decreaseLabel" tabindex="-1" @click="adjust(-1)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
      </button>
      <button type="button" class="ik-control__button" :disabled="disabled || readonly || atMax" :aria-label="increaseLabel" tabindex="-1" @click="adjust(1)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
      </button>
    </template>
  </span>
</template>

<script setup lang="ts">
// A number: a text input that reads what a person types (a comma for the
// decimal point, spaces), holds `null` while empty, and settles to `min`,
// `max` and `precision` when the field is left. Arrow keys step by `step`;
// `stepper` adds − and + buttons (a quantity). A `prefix` or `suffix` (a
// currency, a unit) sits inside the boundary.
//
// What cannot become such a number is not taken while typing: a letter, a
// decimal point when `precision` is 0 (or a digit past `precision`), a
// minus when `min` is not below zero, more whole digits than the bounds
// have (between 1 and 500, a fourth digit). Deleting is always taken.
// `clamp: false` keeps a number past `min` or `max` as typed when the field
// is left, for a form that says why in its `Field`'s error rather than
// changing the number behind the person's back; steps and arrows still
// stop at the bounds. In a `Field`, as a `TextInput`, the caption names the
// input and the error describes it (`aria-invalid` while there is one).
// `clearable` (2.73.0, ui-kit#233) adds an × while there is a number (0
// included): one press back to empty, `null`, the focus left in the field.
import { computed, inject, ref, useAttrs, useSlots, useTemplateRef, watch } from 'vue'
import { splitAttrs } from '../attrs'
import { parseNumber } from '../number'
import { FIELD } from './field'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: number | null
  min?: number
  max?: number
  step?: number
  /** Digits after the point; 0 for a whole number. Unset: as typed. */
  precision?: number
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  prefix?: string
  suffix?: string
  stepper?: boolean
  decreaseLabel?: string
  increaseLabel?: string
  mono?: boolean
  /** Leaving the field brings a number past `min` or `max` back to it. `false`: kept as typed, for the form to say why. */
  clamp?: boolean
  /** An × while there is a number: back to empty (`null`) in one press (2.73.0). */
  clearable?: boolean
  /** The ×'s name for a screen reader. */
  clearLabel?: string
}>(), {
  modelValue: null,
  min: Number.NEGATIVE_INFINITY,
  max: Number.POSITIVE_INFINITY,
  step: 1,
  precision: undefined,
  placeholder: '',
  disabled: false,
  readonly: false,
  prefix: '',
  suffix: '',
  stepper: false,
  decreaseLabel: 'Decrease',
  increaseLabel: 'Increase',
  mono: false,
  clamp: true,
  clearable: false,
  clearLabel: 'Clear',
})
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const slots = useSlots()
const input = useTemplateRef<HTMLInputElement>('input')

// In a `Field`, the caption names the input (unless the application named
// it) and the error describes it.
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

function settle(value: number | null, bounded = true): number | null {
  if (value === null) return null
  let next = bounded ? Math.min(props.max, Math.max(props.min, value)) : value
  if (props.precision !== undefined) next = Number(next.toFixed(props.precision))
  return next
}

/** How many decimals a number is written with (0.1 → 1, 1e-7 → 7, 2 → 0). */
function decimals(value: number): number {
  const text = String(value)
  const exponent = text.indexOf('e-')
  if (exponent >= 0) return Number(text.slice(exponent + 2))
  const point = text.indexOf('.')
  return point >= 0 ? text.length - point - 1 : 0
}

function format(value: number | null): string {
  if (value === null) return ''
  return props.precision !== undefined ? value.toFixed(props.precision) : String(value)
}

// The text is the person's while they type; it becomes the number's once
// they leave or step.
const text = ref(format(props.modelValue))
watch(() => props.modelValue, (value) => {
  if (parseNumber(text.value) !== value) text.value = format(value)
})

/** The most whole digits a number between `min` and `max` has; unbounded on either side, no limit. */
const wholeDigits = computed(() =>
  Number.isFinite(props.min) && Number.isFinite(props.max)
    ? String(Math.trunc(Math.max(Math.abs(props.min), Math.abs(props.max)))).length
    : Number.POSITIVE_INFINITY,
)
/** Whether `raw` can still become a number this field takes: a start of one, spaces between digits allowed. */
function typable(raw: string): boolean {
  const parts = /^(-?)(\d*)(?:([.,])(\d*))?$/.exec(raw.replace(/\s/g, ''))
  if (!parts) return false
  const [, minus, whole, point, fraction] = parts
  if (minus && !(props.min < 0)) return false
  if (point && props.precision === 0) return false
  if (props.precision !== undefined && (fraction ?? '').length > props.precision) return false
  return whole.length <= wholeDigits.value
}

// Where the text was selected before a change: a change refused after the
// fact puts the selection back there.
let before: [number, number] | null = null
// A key or a paste that would make the text untypable is refused before it
// lands: the text, the selection and the browser's undo stay as they were.
function onBeforeInput(event: InputEvent) {
  const box = event.target as HTMLInputElement
  const start = box.selectionStart ?? box.value.length
  const end = box.selectionEnd ?? start
  before = [start, end]
  // A paste or a drop that carries its text in `dataTransfer` only: judged
  // once it has landed.
  if (!event.inputType.startsWith('insert') || event.data === null) return
  if (typable(box.value.slice(0, start) + event.data + box.value.slice(end))) return
  event.preventDefault()
  // No input follows a refused key: nothing is kept for the next change.
  // (One the browser would not let be refused is judged once it lands.)
  if (event.defaultPrevented) before = null
}

function onInput(event: Event) {
  const box = event.target as HTMLInputElement
  // Refused after the fact (autofill, a drop: no say before): the text goes
  // back as it was, the selection too. A deletion is always taken, so a
  // number shown past the limits can still be edited down.
  const deleting = (event as InputEvent).inputType?.startsWith('delete') ?? false
  const selected = before
  before = null
  if (!deleting && !typable(box.value)) {
    const end = text.value.length
    const [start, stop] = selected ?? [end, end]
    box.value = text.value
    box.setSelectionRange(Math.min(start, end), Math.min(stop, end))
    return
  }
  text.value = box.value
  emit('update:modelValue', parseNumber(text.value))
}

// The ×: empty at once, the focus left in the field for the next number.
function clear() {
  text.value = ''
  if (props.modelValue !== null) emit('update:modelValue', null)
  input.value?.focus()
}

function commit() {
  const settled = settle(parseNumber(text.value), props.clamp)
  text.value = format(settled)
  if (settled !== props.modelValue) emit('update:modelValue', settled)
}

const atMin = computed(() => props.modelValue !== null && props.modelValue <= props.min)
const atMax = computed(() => props.modelValue !== null && props.modelValue >= props.max)

// Steps from what the field shows (the model may be a tick behind); from
// empty, the first step lands on `min` when that is above zero, else on the step.
function adjust(direction: 1 | -1) {
  const shown = parseNumber(text.value)
  const fromMin = shown === null && Number.isFinite(props.min) && props.min > 0
  const base = shown ?? (fromMin ? props.min - props.step : 0)
  let next = base + direction * props.step
  // Without a precision, a step keeps the decimals of the step and of where
  // it started: 0.1 + 0.1 + 0.1 is 0.3, not 0.30000000000000004. From empty
  // the start is `min` itself, not the made-up base (its subtraction is
  // already noise: 0.9 - 0.3 has seventeen decimals).
  if (props.precision === undefined) next = Number(next.toFixed(Math.min(20, Math.max(decimals(props.step), decimals(fromMin ? props.min : base)))))
  const settled = settle(next)
  text.value = format(settled)
  emit('update:modelValue', settled)
}

function onKeydown(event: KeyboardEvent) {
  if (props.disabled || props.readonly) return
  if (event.key === 'ArrowUp') { event.preventDefault(); adjust(1) }
  else if (event.key === 'ArrowDown') { event.preventDefault(); adjust(-1) }
  else if (event.key === 'Enter') commit()
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<style>
.ik-number .ik-control__input {
  font-variant-numeric: tabular-nums;
}
</style>
