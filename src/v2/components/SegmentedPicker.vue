<template>
  <div
    class="ik-segments"
    :class="{
      'ik-segments--small': size === 'small',
      'ik-segments--crowded': options.length >= 4,
      'ik-segments--fit-content': fit === 'content',
      'ik-segments--disabled': disabled,
    }"
    :style="{ '--ik-segment-count': String(Math.max(options.length, 1)) }"
    role="radiogroup"
    :aria-label="ariaLabel"
    :aria-disabled="disabled || undefined"
  >
    <button
      v-for="(option, index) in options"
      :key="String(option.value)"
      type="button"
      class="ik-segments__option"
      :class="{ 'ik-segments__option--active': option.value === modelValue }"
      :style="option.tone ? { '--ik-segment-tone': option.tone } : undefined"
      :disabled="disabled || option.disabled"
      role="radio"
      :aria-checked="option.value === modelValue"
      :tabindex="tabIndex(option, index)"
      :data-segment-index="index"
      @click="select(option)"
      @keydown="onKeydown($event, index)"
    >
      <span v-if="option.icon || (option.tone && option.indicator !== false)" class="ik-segments__indicator" aria-hidden="true">
        <component :is="option.icon" v-if="option.icon" />
        <span v-else class="ik-segments__dot" />
      </span>
      <span class="ik-segments__label">{{ option.label }}</span>
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number | null">
// One choice among a few, all shown: a row of segments, the chosen one
// raised. A radiogroup for the keyboard (arrows move the choice). `fit`:
// `equal` gives every segment the same width, `content` each its label's
// width; `tone` colours a segment's indicator dot (a status).
import { nextTick } from 'vue'
import type { SegmentOption } from './segmentedPicker'

const props = withDefaults(defineProps<{
  modelValue: T
  options: readonly SegmentOption<T>[]
  disabled?: boolean
  ariaLabel?: string
  size?: 'small' | 'medium'
  fit?: 'equal' | 'content'
}>(), {
  disabled: false,
  ariaLabel: 'Choose an option',
  size: 'medium',
  fit: 'equal',
})
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

function select(option: SegmentOption<T>) {
  if (props.disabled || option.disabled) return
  emit('update:modelValue', option.value)
}

function tabIndex(option: SegmentOption<T>, index: number) {
  if (props.disabled || option.disabled) return -1
  if (option.value === props.modelValue) return 0
  const hasSelection = props.options.some(item => item.value === props.modelValue && !item.disabled)
  if (hasSelection) return -1
  return props.options.findIndex(item => !item.disabled) === index ? 0 : -1
}

function onKeydown(event: KeyboardEvent, index: number) {
  let direction = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 0
  let from = index
  if (event.key === 'Home') { from = -1; direction = 1 }
  else if (event.key === 'End') { from = props.options.length; direction = -1 }
  else if (!direction) return
  event.preventDefault()
  for (let offset = 1; offset <= props.options.length; offset += 1) {
    const candidate = (from + direction * offset + props.options.length) % props.options.length
    const option = props.options[candidate]
    if (option && !option.disabled) {
      emit('update:modelValue', option.value)
      void nextTick(() => {
        const root = (event.currentTarget as HTMLElement | null)?.parentElement
        root?.querySelector<HTMLElement>(`[data-segment-index="${candidate}"]`)?.focus()
      })
      return
    }
  }
}
</script>

<style>
.ik-segments {
  display: grid;
  grid-template-columns: repeat(var(--ik-segment-count), minmax(0, 1fr));
  gap: 4px;
  box-sizing: border-box;
  width: 100%;
  padding: 4px;
  border-radius: 10px;
  background: rgba(255, 255, 255, .05);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .065);
}

.ik-segments--fit-content {
  grid-template-columns: repeat(var(--ik-segment-count), auto);
  width: auto;
}

.ik-segments__option {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  min-width: 0;
  min-height: 28px;
  padding: 4px 8px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--color-text-muted);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .14s ease, border-color .14s ease, color .14s ease;
}

.ik-segments--small {
  padding: 3px;
  border-radius: 9px;
}

.ik-segments--small .ik-segments__option {
  min-height: 24px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 12.5px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-segments__option:not(:disabled):not(.ik-segments__option--active):hover {
    background: rgba(255, 255, 255, .025);
    color: var(--color-text);
  }
}

.ik-segments__option--active {
  border-color: var(--color-border);
  background: rgba(255, 255, 255, .04);
  color: var(--ik-segment-tone, var(--color-text-strong));
}

.ik-segments__option:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--ik-segment-tone, var(--color-brand, var(--color-text-muted))) 62%, transparent);
  outline-offset: -2px;
}

.ik-segments__option:disabled {
  cursor: not-allowed;
  opacity: .58;
}

.ik-segments--disabled {
  background: rgba(255, 255, 255, .015);
  box-shadow: none;
}

.ik-segments__indicator {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  color: var(--ik-segment-tone, currentColor);
}

.ik-segments__indicator svg {
  width: 100%;
  height: 100%;
}

.ik-segments__dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--ik-segment-tone, currentColor);
}

.ik-segments__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 520px) {
  .ik-segments--crowded .ik-segments__option {
    gap: 4px;
    padding-inline: 3px;
    font-size: 12px;
  }
}
</style>
