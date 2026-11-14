<template>
  <span v-bind="rootAttrs" class="ik-control ik-input" :class="{ 'ik-control--disabled': disabled, 'ik-control--mono': mono, 'ik-control--small': size === 'small' }">
    <span v-if="slots.prefix" class="ik-control__affix ik-control__affix--prefix" aria-hidden="true"><slot name="prefix" /></span>
    <input
      ref="input"
      v-bind="inputAttrs"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid"
      class="ik-control__input"
      :type="type === 'password' && revealed ? 'text' : type"
      :value="modelValue ?? ''"
      :placeholder="placeholder || (field?.floating.value ? ' ' : undefined)"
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
    <button
      v-if="revealable && type === 'password'"
      type="button"
      class="ik-control__button"
      :aria-label="revealLabel"
      :aria-pressed="revealed"
      :disabled="disabled"
      @click="revealed = !revealed"
    >
      <svg v-if="revealed" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8s2.2-4.5 6-4.5S14 8 14 8s-2.2 4.5-6 4.5S2 8 2 8z M8 6a2 2 0 1 0 0 4a2 2 0 1 0 0-4z M3 13 13 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
      <svg v-else viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8s2.2-4.5 6-4.5S14 8 14 8s-2.2 4.5-6 4.5S2 8 2 8z M8 6a2 2 0 1 0 0 4a2 2 0 1 0 0-4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <span v-if="slots.suffix" class="ik-control__affix ik-control__affix--suffix" aria-hidden="true"><slot name="suffix" /></span>
  </span>
</template>

<script setup lang="ts">
// A line of text: a native `<input>` in the kit's control, 36px tall
// (`size: 'small'`, 30px: a toolbar's, as tall as a small SegmentedPicker). A
// `prefix` or `suffix` slot (a unit, an icon) sits inside the boundary.
// `clearable` adds an × while there is text. `revealable` on a password
// adds an eye that shows the text while pressed on (a toggle button named
// `revealLabel`, "Show password", in the tab order after the input).
// In a `Field` the input is named by its caption alone, described by the
// field's error (after any `aria-describedby` of its own) and
// `aria-invalid` while there is one. In a `floating` field the caption is
// inside the box and the `placeholder` shows only once it has moved up.
// `class` and `style` land on
// the control; attributes not listed (`aria-label`, `name`, `autofocus`,
// `spellcheck`) on the input.
import { computed, inject, ref, useAttrs, useSlots, useTemplateRef } from 'vue'
import { splitAttrs } from '../attrs'
import { FIELD } from './field'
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
  /** On a password: a toggle that shows the text. */
  revealable?: boolean
  revealLabel?: string
  /** `small`: 30px, 13px type, beside a small SegmentedPicker in a toolbar. */
  size?: 'small' | 'medium'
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
  revealable: false,
  revealLabel: 'Show password',
  size: 'medium',
})
const emit = defineEmits<{
  'update:modelValue': [value: string]
  /** The value once the field is left or Enter is pressed. */
  change: [value: string]
}>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const slots = useSlots()
const input = useTemplateRef<HTMLInputElement>('input')
const revealed = ref(false)
// In a `Field`, the caption names the input (unless the application named
// it) and the error describes it.
const field = inject(FIELD, null)
const labelledBy = computed(() => {
  const own = inputAttrs.value['aria-labelledby']
  if (own !== undefined) return own as string
  return inputAttrs.value['aria-label'] ? undefined : field?.captionId
})
// Invalid while its field shows an error, unless the application says otherwise.
const invalid = computed(() => (inputAttrs.value['aria-invalid'] as 'true' | 'false' | boolean | undefined) ?? (field?.errorId.value ? 'true' : undefined))
const describedBy = computed(() => {
  const ids = [inputAttrs.value['aria-describedby'], field?.errorId.value].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
})

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
function clear() {
  emit('update:modelValue', '')
  input.value?.focus()
}
defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select() })
</script>
