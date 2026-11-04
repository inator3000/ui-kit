<template>
  <span v-bind="rootAttrs" class="ik-control ik-input" :class="{ 'ik-control--disabled': disabled, 'ik-control--mono': mono }">
    <span v-if="slots.prefix" class="ik-control__affix ik-control__affix--prefix" aria-hidden="true"><slot name="prefix" /></span>
    <input
      ref="input"
      v-bind="inputAttrs"
      class="ik-control__input"
      :type="type"
      :value="modelValue ?? ''"
      :placeholder="placeholder || undefined"
      :disabled="disabled"
      :readonly="readonly"
      :maxlength="maxlength"
      :inputmode="inputmode"
      :autocomplete="autocomplete"
      @input="onInput"
      @change="emit('change', ($event.target as HTMLInputElement).value)"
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
    <span v-if="slots.suffix" class="ik-control__affix ik-control__affix--suffix" aria-hidden="true"><slot name="suffix" /></span>
  </span>
</template>

<script setup lang="ts">
// A line of text: a native `<input>` in the kit's control, 36px tall. A
// `prefix` or `suffix` slot (a unit, an icon) sits inside the boundary.
// `clearable` adds an × while there is text. `class` and `style` land on
// the control; attributes not listed (`aria-label`, `name`, `autofocus`,
// `spellcheck`) on the input.
import { useAttrs, useSlots, useTemplateRef } from 'vue'
import { splitAttrs } from '../attrs'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  modelValue?: string | null
  type?: 'text' | 'email' | 'url' | 'password' | 'search' | 'tel'
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  maxlength?: number | string
  inputmode?: 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url' | 'none'
  autocomplete?: string
  clearable?: boolean
  clearLabel?: string
  /** Monospace with tabular figures: an id, a serial number. */
  mono?: boolean
}>(), {
  modelValue: '',
  type: 'text',
  placeholder: '',
  disabled: false,
  readonly: false,
  maxlength: undefined,
  inputmode: undefined,
  autocomplete: undefined,
  clearable: false,
  clearLabel: 'Clear',
  mono: false,
})
const emit = defineEmits<{
  'update:modelValue': [value: string]
  /** The value once the field is left or Enter is pressed. */
  change: [value: string]
}>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const slots = useSlots()
const input = useTemplateRef<HTMLInputElement>('input')

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
function clear() {
  emit('update:modelValue', '')
  input.value?.focus()
}
defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select() })
</script>
