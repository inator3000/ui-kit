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
    <span class="ik-control__affix ik-control__affix--suffix ik-date__icon" aria-hidden="true">
      <svg viewBox="0 0 16 16"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>
    </span>
  </span>
</template>

<script setup lang="ts">
// A calendar date as `yyyy-MM-dd` (or `null`): the browser's own date
// input, which opens the system picker on a phone and the browser's
// calendar on a desktop, in the kit's control. `clearable` adds an × while
// a date is set. The placeholder shows while empty (the browser shows its
// format mask only on focus here).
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
}>(), {
  modelValue: null,
  min: undefined,
  max: undefined,
  placeholder: '',
  disabled: false,
  readonly: false,
  clearable: false,
  clearLabel: 'Clear the date',
})
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const input = useTemplateRef<HTMLInputElement>('input')

function onInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  emit('update:modelValue', value || null)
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

/* The browser's calendar button stays (it opens the picker) but draws
   nothing: the kit's own glyph is at the end of the control. */
.ik-date__input::-webkit-calendar-picker-indicator {
  position: absolute;
  inset: 0;
  width: auto;
  height: auto;
  margin: 0;
  opacity: 0;
  cursor: pointer;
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

.ik-date__icon {
  pointer-events: none;
}
</style>
