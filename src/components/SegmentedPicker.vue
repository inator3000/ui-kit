<template>
  <div
    class="inator-segmented-picker inator-modal-control-surface"
    :class="{
      'inator-segmented-picker--small': size === 'small',
      'inator-segmented-picker--crowded': crowded,
      'inator-segmented-picker--fit-content': fit === 'content',
      'inator-segmented-picker--hide-mobile-indicators': hideIndicatorsOnMobile,
      'inator-segmented-picker--disabled': disabled,
    }"
    :style="rootStyle"
    role="radiogroup"
    :aria-label="ariaLabel"
    :aria-disabled="disabled || undefined"
  >
    <button
      v-for="(option, index) in options"
      :key="String(option.value)"
      type="button"
      class="inator-segmented-picker__option"
      :class="{ 'inator-segmented-picker__option--active': isSelected(option.value) }"
      :style="optionStyle(option)"
      :disabled="disabled || option.disabled"
      role="radio"
      :aria-checked="isSelected(option.value)"
      :tabindex="optionTabIndex(option, index)"
      :data-segment-index="index"
      @click="select(option)"
      @keydown="onKeydown($event, index)"
    >
      <span
        v-if="option.icon || (option.tone && option.indicator !== false)"
        class="inator-segmented-picker__indicator"
        aria-hidden="true"
      >
        <n-icon aria-hidden="true" v-if="option.icon" :component="option.icon" :size="12" />
        <span v-else class="inator-segmented-picker__dot" />
      </span>
      <span class="inator-segmented-picker__label">{{ option.label }}</span>
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends SegmentedPickerValue">
import { computed, nextTick } from 'vue'
import { NIcon } from 'naive-ui'
import type { CSSProperties } from 'vue'
import type { SegmentedPickerOption, SegmentedPickerValue } from './segmentedPicker'

const props = withDefaults(defineProps<{
  modelValue: T
  options: readonly SegmentedPickerOption<T>[]
  disabled?: boolean
  ariaLabel?: string
  hideIndicatorsOnMobile?: boolean
  size?: 'small' | 'medium'
  /**
   * `equal` (default): every segment gets the same width. `content`: each
   * segment is as wide as its label and the segments share what is left, so
   * a long label is not cut off beside short ones on a phone.
   */
  fit?: 'equal' | 'content'
}>(), {
  disabled: false,
  ariaLabel: 'Choose an option',
  hideIndicatorsOnMobile: false,
  size: 'medium',
  fit: 'equal',
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: T): void
}>()

const crowded = computed(() => props.options.length >= 4)
const rootStyle = computed(() => ({
  '--inator-segment-count': String(Math.max(props.options.length, 1)),
}) as CSSProperties)

function isSelected(value: T) {
  return props.modelValue === value
}

function optionStyle(option: SegmentedPickerOption<T>) {
  return option.tone
    ? ({ '--inator-segment-tone': option.tone } as CSSProperties)
    : undefined
}

function select(option: SegmentedPickerOption<T>) {
  if (props.disabled || option.disabled) return
  emit('update:modelValue', option.value)
}

function optionTabIndex(option: SegmentedPickerOption<T>, index: number) {
  if (props.disabled || option.disabled) return -1
  if (isSelected(option.value)) return 0
  const hasSelection = props.options.some(item => isSelected(item.value) && !item.disabled)
  if (hasSelection) return -1
  return props.options.findIndex(item => !item.disabled) === index ? 0 : -1
}

function onKeydown(event: KeyboardEvent, index: number) {
  let direction = ['ArrowRight', 'ArrowDown'].includes(event.key)
    ? 1
    : ['ArrowLeft', 'ArrowUp'].includes(event.key)
      ? -1
      : 0

  let nextIndex = index
  if (event.key === 'Home') {
    nextIndex = -1
    direction = 1
  } else if (event.key === 'End') {
    nextIndex = props.options.length
    direction = -1
  } else if (!direction) return

  event.preventDefault()
  for (let offset = 1; offset <= props.options.length; offset += 1) {
    const candidate = (nextIndex + direction * offset + props.options.length) % props.options.length
    if (!props.options[candidate]?.disabled) {
      const option = props.options[candidate]
      if (!option) return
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

<style scoped>
.inator-segmented-picker {
  display: grid;
  grid-template-columns: repeat(var(--inator-segment-count), minmax(0, 1fr));
  gap: 4px;
  box-sizing: border-box;
  width: 100%;
  padding: 4px;
  border-radius: 10px;
  background: var(--inator-filter-control-background, var(--inator-modal-control-background, rgba(255, 255, 255, .05)));
  box-shadow: inset 0 0 0 1px var(--inator-filter-control-boundary, var(--inator-modal-control-boundary, rgba(255, 255, 255, .065)));
}

.inator-segmented-picker--fit-content {
  grid-template-columns: repeat(var(--inator-segment-count), auto);
}

.inator-segmented-picker__option {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 36px;
  gap: 6px;
  box-sizing: border-box;
  padding: 8px 6px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--color-text-muted, #a0a0a8);
  cursor: pointer;
  font-family: var(--font-sans, Inter, -apple-system, BlinkMacSystemFont, sans-serif);
  font-size: var(--inator-font-body, 13px);
  font-weight: 600;
  letter-spacing: 0;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
  transition: background-color .14s ease, border-color .14s ease, color .14s ease;
}

.inator-segmented-picker--small {
  padding: 3px;
  border-radius: 9px;
}

.inator-segmented-picker--small .inator-segmented-picker__option {
  min-height: 30px;
  padding: 5px 6px;
  border-radius: 6px;
}

.inator-segmented-picker__option:not(:disabled):not(.inator-segmented-picker__option--active):hover {
  background: rgba(255, 255, 255, .025);
  color: var(--color-text, #ccc);
}

.inator-segmented-picker__option--active {
  border-color: var(--color-border, rgba(255, 255, 255, .1));
  background: rgba(255, 255, 255, .04);
  color: var(--inator-segment-tone, var(--color-text-strong, #e2e3e5));
}

.inator-segmented-picker__option:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--inator-segment-tone, var(--color-brand, var(--inator-color-text-muted))) 62%, transparent);
  outline-offset: -2px;
}

.inator-segmented-picker__option:disabled {
  cursor: not-allowed;
  opacity: .58;
}

.inator-segmented-picker--disabled {
  background: var(--inator-filter-control-disabled-background, var(--inator-modal-control-disabled-background, rgba(255, 255, 255, .015)));
  box-shadow: none;
}

.inator-segmented-picker__indicator {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  color: var(--inator-segment-tone, currentColor);
}

.inator-segmented-picker__dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: var(--inator-segment-tone, currentColor);
}

.inator-segmented-picker__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 520px) {
  .inator-segmented-picker--crowded .inator-segmented-picker__option {
    gap: 4px;
    padding-inline: 3px;
    font-size: 12px;
  }

  .inator-segmented-picker--hide-mobile-indicators .inator-segmented-picker__indicator {
    display: none;
  }
}

@media (max-width: 360px) {
  .inator-segmented-picker--crowded .inator-segmented-picker__option {
    gap: 2px;
    padding-inline: 1px;
    font-size: 11px;
  }
}
</style>
