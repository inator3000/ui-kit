<template>
  <span v-bind="rootAttrs" class="ik-control ik-number" :class="{ 'ik-control--disabled': disabled, 'ik-control--mono': mono }">
    <span v-if="prefix || slots.prefix" class="ik-control__affix ik-control__affix--prefix" aria-hidden="true"><slot name="prefix">{{ prefix }}</slot></span>
    <input
      ref="input"
      v-bind="inputAttrs"
      class="ik-control__input"
      type="text"
      :inputmode="precision === 0 ? 'numeric' : 'decimal'"
      :value="text"
      :placeholder="placeholder || undefined"
      :disabled="disabled"
      :readonly="readonly"
      role="spinbutton"
      :aria-valuemin="min"
      :aria-valuemax="max"
      :aria-valuenow="modelValue ?? undefined"
      @input="onInput"
      @blur="commit"
      @keydown="onKeydown"
    >
    <span v-if="suffix || slots.suffix" class="ik-control__affix ik-control__affix--suffix" aria-hidden="true"><slot name="suffix">{{ suffix }}</slot></span>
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
import { computed, ref, useAttrs, useSlots, useTemplateRef, watch } from 'vue'
import { splitAttrs } from '../attrs'
import { parseNumber } from '../number'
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
})
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const slots = useSlots()
const input = useTemplateRef<HTMLInputElement>('input')

function settle(value: number | null): number | null {
  if (value === null) return null
  let next = Math.min(props.max, Math.max(props.min, value))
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

function onInput(event: Event) {
  text.value = (event.target as HTMLInputElement).value
  emit('update:modelValue', parseNumber(text.value))
}

function commit() {
  const settled = settle(parseNumber(text.value))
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
