<template>
  <span
    v-bind="rootAttrs"
    class="ik-slider"
    :class="{ 'ik-slider--empty': modelValue === null, 'ik-slider--disabled': disabled, 'ik-slider--marked': labelled }"
    :style="{ '--ik-slider-fill': String(fill / 100) }"
  >
    <input
      v-bind="inputAttrs"
      class="ik-slider__input"
      type="range"
      :min="min"
      :max="max"
      :step="step"
      :value="shown"
      :disabled="disabled"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid"
      :aria-valuetext="valueText"
      @input="onInput"
      @pointerdown="press"
      @pointerup="takeShown"
      @pointercancel="release"
    >
    <span v-if="ticks.length" class="ik-slider__marks" aria-hidden="true">
      <span
        v-for="mark in ticks"
        :key="mark.value"
        class="ik-slider__mark"
        :class="{ 'ik-slider__mark--on': modelValue !== null && mark.value <= modelValue }"
        :style="{ '--ik-slider-at': `${percent(mark.value)}%` }"
      >
        <span v-if="mark.label" class="ik-slider__mark-label">{{ mark.label }}</span>
      </span>
    </span>
  </span>
</template>

<script setup lang="ts">
// A number picked along a line (a rating from 0 to 10, a volume): a native
// `<input type="range">` in v2's look, so the keyboard (←/→ and ↑/↓ by
// `step`, Page Up/Down, Home/End), a pointer and a finger all work as the
// browser makes them, and a screen reader hears a slider with its value.
// `v-model` a number, or null for no value yet: the thumb then waits in the
// middle, dimmed, and the first move sets a value. `min`, `max`, `step`.
// `marks` puts ticks under the track at given values, with a label each when
// it has one (`{ value: 5, label: '5' }`; a bare number is a tick alone).
// `valueText(value)` is what a screen reader says for a value ("7.5 out of
// 10"); by default the number. In a `Field` the caption names it, as every
// v2 control; otherwise `aria-label`. Geometry: 36px tall (a control's
// height) with a 4px track, the part before the thumb in the brand colour;
// an 18px round thumb; the marks' labels 11px in the kit's monospace, 4px
// under the track (the slider is then 52px tall).
import { computed, inject, useAttrs } from 'vue'
import { splitAttrs } from '../attrs'
import '../styles/tokens.css'
import { FIELD } from './field'
import type { SliderMark } from './slider'

const props = withDefaults(defineProps<{
  /** The value; null for none yet. */
  modelValue?: number | null
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  /** Ticks under the track: a value each, with a label or without. */
  marks?: readonly (number | SliderMark)[]
  /** What a screen reader says for a value; by default the number. */
  valueText?: (value: number) => string
}>(), {
  modelValue: null,
  min: 0,
  max: 100,
  step: 1,
  disabled: false,
  marks: () => [],
  valueText: undefined,
})
defineOptions({ inheritAttrs: false })
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())

// In a `Field`, the caption names the slider (unless the application named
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

const span = computed(() => props.max - props.min)
const percent = (value: number) => (span.value > 0 ? ((Math.min(props.max, Math.max(props.min, value)) - props.min) / span.value) * 100 : 0)
// No value yet: the thumb waits in the middle (the browser puts it on a
// step: 5.5 of 1–10 by 1 shows and sends 6).
const shown = computed(() => props.modelValue ?? props.min + span.value / 2)
const fill = computed(() => (props.modelValue === null ? 0 : percent(props.modelValue)))
const valueText = computed(() => {
  if (props.modelValue === null) return 'Not set'
  return props.valueText ? props.valueText(props.modelValue) : undefined
})
const ticks = computed<SliderMark[]>(() => props.marks.map(mark => (typeof mark === 'number' ? { value: mark } : mark)))
const labelled = computed(() => ticks.value.some(mark => mark.label))

function take(input: HTMLInputElement) {
  const value = Number(input.value)
  if (Number.isFinite(value)) emit('update:modelValue', value)
}

function onInput(event: Event) {
  take(event.target as HTMLInputElement)
}

// A press or a tap on the waiting thumb (no value yet) moves nothing, so
// the browser sends no input: such a press itself takes the value shown.
// Only a primary press that began on the slider, as a native range input
// reacts to (not a right-click, nor a drag from outside let go over it). A
// press that moved the thumb has set a value by then (the input came first
// and the page has rendered it), so it is not taken twice.
let pressed = false

function press(event: PointerEvent) {
  pressed = event.button === 0
}

// A press that ended elsewhere (a touch that turned into a scroll, under
// `touch-action: pan-y`) is over: the next release is not its end.
function release() {
  pressed = false
}

function takeShown(event: PointerEvent) {
  const began = pressed
  pressed = false
  if (began && props.modelValue === null) take(event.target as HTMLInputElement)
}
</script>

<style>
.ik-slider {
  --ik-slider-track: 4px;
  --ik-slider-thumb: 18px;
  --ik-slider-color: var(--color-brand, var(--color-text-muted, #a0a0a8));
  --ik-slider-rail: rgba(255, 255, 255, .12);
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  box-sizing: border-box;
  min-width: 0;
  min-height: 36px;
}

.ik-slider--marked {
  min-height: 52px;
  justify-content: flex-start;
  padding-top: 9px;
}

.ik-slider__input {
  -webkit-appearance: none;
  appearance: none;
  display: block;
  width: 100%;
  height: var(--ik-slider-thumb);
  margin: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
  touch-action: pan-y;
}

.ik-slider__input:focus { outline: none; }

/* The fill ends under the thumb's centre, which travels the track less half
   a thumb at each end. */
.ik-slider__input::-webkit-slider-runnable-track {
  height: var(--ik-slider-track);
  border-radius: 999px;
  background: linear-gradient(to right, var(--ik-slider-color) calc(var(--ik-slider-thumb) / 2 + (100% - var(--ik-slider-thumb)) * var(--ik-slider-fill)), var(--ik-slider-rail) calc(var(--ik-slider-thumb) / 2 + (100% - var(--ik-slider-thumb)) * var(--ik-slider-fill)));
}

.ik-slider__input::-moz-range-track {
  height: var(--ik-slider-track);
  border-radius: 999px;
  background: linear-gradient(to right, var(--ik-slider-color) calc(var(--ik-slider-thumb) / 2 + (100% - var(--ik-slider-thumb)) * var(--ik-slider-fill)), var(--ik-slider-rail) calc(var(--ik-slider-thumb) / 2 + (100% - var(--ik-slider-thumb)) * var(--ik-slider-fill)));
}

.ik-slider__input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  box-sizing: border-box;
  width: var(--ik-slider-thumb);
  height: var(--ik-slider-thumb);
  margin-top: calc((var(--ik-slider-track) - var(--ik-slider-thumb)) / 2);
  border: 2px solid var(--color-surface-1, #18181c);
  border-radius: 50%;
  background: var(--ik-slider-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, .4);
}

.ik-slider__input::-moz-range-thumb {
  box-sizing: border-box;
  width: var(--ik-slider-thumb);
  height: var(--ik-slider-thumb);
  border: 2px solid var(--color-surface-1, #18181c);
  border-radius: 50%;
  background: var(--ik-slider-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, .4);
}

.ik-slider__input:focus-visible::-webkit-slider-thumb {
  outline: 2px solid color-mix(in srgb, var(--ik-slider-color) 80%, transparent);
  outline-offset: 2px;
}

.ik-slider__input:focus-visible::-moz-range-thumb {
  outline: 2px solid color-mix(in srgb, var(--ik-slider-color) 80%, transparent);
  outline-offset: 2px;
}

/* In a Field with an error: the danger colour, as every v2 control. */
.ik-slider:has(> .ik-slider__input[aria-invalid="true"]) {
  --ik-slider-color: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback)));
}

/* No value yet: the thumb waits in the middle, dimmed, the track unfilled. */
.ik-slider--empty .ik-slider__input::-webkit-slider-runnable-track { background: var(--ik-slider-rail); }
.ik-slider--empty .ik-slider__input::-moz-range-track { background: var(--ik-slider-rail); }

.ik-slider--empty .ik-slider__input::-webkit-slider-thumb {
  background: var(--color-text-dim, #90909a);
  opacity: .6;
}

.ik-slider--empty .ik-slider__input::-moz-range-thumb {
  background: var(--color-text-dim, #90909a);
  opacity: .6;
}

.ik-slider--disabled { opacity: .45; }
.ik-slider--disabled .ik-slider__input { cursor: default; }

/* The marks: positioned along the thumb's travel (the track less half a
   thumb at each end), so a tick stands under the thumb at its value. */
.ik-slider__marks {
  position: relative;
  display: block;
  height: 18px;
  margin: 4px calc(var(--ik-slider-thumb) / 2) 0;
}

.ik-slider__mark {
  position: absolute;
  top: 0;
  left: var(--ik-slider-at);
  display: flex;
  flex-direction: column;
  align-items: center;
  transform: translateX(-50%);
}

.ik-slider__mark::before {
  content: '';
  width: 2px;
  height: 4px;
  border-radius: 1px;
  background: var(--ik-slider-rail);
}

.ik-slider__mark--on::before { background: var(--ik-slider-color); }

.ik-slider__mark-label {
  margin-top: 1px;
  color: var(--color-text-muted, #a0a0a8);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 11px;
  line-height: 13px;
  white-space: nowrap;
}
</style>
