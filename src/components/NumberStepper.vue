<template>
  <div
    class="inator-number-stepper"
    :class="{ 'inator-number-stepper--disabled': disabled }"
    role="group"
    :aria-label="ariaLabel"
  >
    <span v-if="prefix" class="inator-number-stepper__prefix" aria-hidden="true">{{ prefix }}</span>
    <input
      class="inator-number-stepper__input"
      type="number"
      inputmode="numeric"
      :value="modelValue ?? ''"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      :aria-label="ariaLabel"
      @change="commitInput"
      @keydown.enter="commitInput"
    >
    <button
      type="button"
      class="inator-number-stepper__button"
      :disabled="disabled || atMinimum"
      :aria-label="decreaseLabel"
      @click="adjust(-step)"
    >
      <n-icon aria-hidden="true" :component="RemoveOutline" />
    </button>
    <button
      type="button"
      class="inator-number-stepper__button"
      :disabled="disabled || atMaximum"
      :aria-label="increaseLabel"
      @click="adjust(step)"
    >
      <n-icon aria-hidden="true" :component="AddOutline" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { AddOutline, RemoveOutline } from '@vicons/ionicons5'
import { NIcon } from 'naive-ui'

const props = withDefaults(defineProps<{
  modelValue: number | null
  min?: number
  max?: number
  step?: number
  prefix?: string
  ariaLabel?: string
  decreaseLabel?: string
  increaseLabel?: string
  disabled?: boolean
}>(), {
  min: 0,
  max: Number.MAX_SAFE_INTEGER,
  step: 1,
  prefix: '',
  ariaLabel: 'Number',
  decreaseLabel: 'Decrease',
  increaseLabel: 'Increase',
  disabled: false,
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: number): void
}>()

const normalizedValue = computed(() => clamp(props.modelValue ?? props.min))
const atMinimum = computed(() => normalizedValue.value <= props.min)
const atMaximum = computed(() => normalizedValue.value >= props.max)

function clamp(value: number): number {
  if (!Number.isFinite(value)) return props.min
  return Math.min(props.max, Math.max(props.min, value))
}

function adjust(delta: number): void {
  emit('update:modelValue', clamp(normalizedValue.value + delta))
}

function commitInput(event: Event): void {
  const input = event.currentTarget as HTMLInputElement
  const value = clamp(Number(input.value))
  input.value = String(value)
  emit('update:modelValue', value)
}
</script>

<style scoped>
.inator-number-stepper {
  display: inline-grid;
  grid-template-columns: auto minmax(28px, 1fr) 30px 30px;
  align-items: stretch;
  min-width: 0;
  height: 32px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, .1);
  border-radius: 8px;
  background: rgba(255, 255, 255, .045);
  color: var(--color-text-strong, #e2e3e5);
  transition: border-color .15s ease, background-color .15s ease, opacity .15s ease;
}

.inator-number-stepper:focus-within {
  border-color: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 48%, transparent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 14%, transparent);
}

.inator-number-stepper--disabled { opacity: .48; }

.inator-number-stepper__prefix {
  display: inline-flex;
  align-items: center;
  padding-left: 9px;
  color: var(--color-text-muted, #a1a1aa);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  font-weight: 700;
}

.inator-number-stepper__input {
  width: 100%;
  min-width: 0;
  padding: 0 5px;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  font-weight: 700;
  text-align: center;
  -moz-appearance: textfield;
}

.inator-number-stepper__input::-webkit-inner-spin-button,
.inator-number-stepper__input::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.inator-number-stepper__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-left: 1px solid rgba(255, 255, 255, .08);
  background: transparent;
  color: var(--color-text-muted, #a1a1aa);
  cursor: pointer;
  font-size: 15px;
  transition: background-color .15s ease, color .15s ease, opacity .15s ease;
}

.inator-number-stepper__button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 44%, transparent);
  outline-offset: -3px;
}

.inator-number-stepper__button:disabled {
  cursor: not-allowed;
  opacity: .32;
}

@media (hover: hover) and (pointer: fine) {
  .inator-number-stepper:hover:not(.inator-number-stepper--disabled) {
    border-color: rgba(255, 255, 255, .16);
    background: rgba(255, 255, 255, .06);
  }

  .inator-number-stepper__button:hover:not(:disabled) {
    background: rgba(255, 255, 255, .07);
    color: var(--color-text-strong, #e2e3e5);
  }
}
</style>
