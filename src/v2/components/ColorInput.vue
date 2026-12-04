<template>
  <span v-bind="rootAttrs" class="ik-control ik-control--mono ik-color" :class="{ 'ik-control--disabled': disabled }">
    <input
      ref="input"
      v-bind="inputAttrs"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid"
      class="ik-control__input ik-color__hex"
      type="text"
      :value="text"
      :placeholder="placeholder"
      :disabled="disabled"
      maxlength="7"
      spellcheck="false"
      autocomplete="off"
      autocapitalize="off"
      @input="type"
      @blur="settle"
    >
    <span class="ik-color__swatch" :class="{ 'ik-color__swatch--empty': !modelValue }" :style="{ '--ik-color-value': modelValue ?? 'transparent' }">
      <input
        class="ik-color__picker"
        type="color"
        :value="modelValue ?? '#000000'"
        :disabled="disabled"
        :aria-label="pickerLabel"
        :title="pickerLabel"
        @input="pick"
      >
    </span>
    <button
      v-if="clearable && modelValue && !disabled"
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
// A colour as a hex code (a player's marker, a category's colour): a swatch
// of it and its code in a v2 field. The swatch is the browser's own colour
// picker (`<input type="color">`), so it opens where the browser draws it,
// above a `Modal` too, never inert behind one; the code can also be typed or
// pasted, "#3fa" or "3FAA55" alike, and is taken once it is a whole colour
// (written "#33ffaa"); what is left half-typed goes back to the colour when
// the focus leaves. `v-model` the colour as "#rrggbb", or null for none (the
// swatch then shows a slash); `clearable` adds the × that sets null, and an
// emptied code does the same. No alpha. In a `Field` the caption names the
// code; the swatch is named `pickerLabel`. The code comes first in the DOM
// (the swatch is drawn before it), so the `Field`'s `<label>` hands a click
// on its caption, or anywhere in the box beside the swatch, to the code and
// not to the hidden picker.
import { computed, inject, ref, useAttrs, useTemplateRef, watch } from 'vue'
import { splitAttrs } from '../attrs'
import { FIELD } from './field'
import '../styles/tokens.css'
import '../styles/control.css'

const props = withDefaults(defineProps<{
  /** The colour, "#rrggbb", or null for none. */
  modelValue?: string | null
  disabled?: boolean
  /** A × that sets null, and an emptied code does. */
  clearable?: boolean
  placeholder?: string
  /** The swatch's name: it opens the browser's colour picker. */
  pickerLabel?: string
  clearLabel?: string
}>(), {
  modelValue: null,
  disabled: false,
  clearable: false,
  placeholder: '#rrggbb',
  pickerLabel: 'Pick a colour',
  clearLabel: 'Clear the colour',
})
defineOptions({ inheritAttrs: false })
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

/** A typed code as "#rrggbb", or null when it is not a whole colour yet. */
function hex(raw: string): string | null {
  const code = raw.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(code)) return `#${code}`
  if (/^[0-9a-f]{3}$/.test(code)) return `#${[...code].map(c => c + c).join('')}`
  return null
}

const text = ref(props.modelValue ?? '')
watch(() => props.modelValue, (value) => {
  // The code being typed stays as typed while it means this colour.
  if (hex(text.value) !== (value ?? null)) text.value = value ?? ''
})

function type(event: Event) {
  text.value = (event.target as HTMLInputElement).value
  if (text.value.trim() === '') {
    if (props.clearable && props.modelValue !== null) emit('update:modelValue', null)
    return
  }
  const value = hex(text.value)
  if (value && value !== props.modelValue) emit('update:modelValue', value)
}

function settle() {
  const value = hex(text.value)
  text.value = value ?? (props.clearable && text.value.trim() === '' ? '' : props.modelValue ?? '')
}

function pick(event: Event) {
  const value = hex((event.target as HTMLInputElement).value)
  if (value) {
    text.value = value
    emit('update:modelValue', value)
  }
}

function clear() {
  text.value = ''
  emit('update:modelValue', null)
  input.value?.focus()
}
</script>

<style>
.ik-color {
  gap: 8px;
}

.ik-color__swatch {
  position: relative;
  order: -1;
  display: inline-flex;
  flex: none;
  width: 20px;
  height: 20px;
  margin-inline-start: calc(var(--ik-control-padding) - 2px);
  border: 1px solid var(--ik-control-boundary);
  border-radius: 6px;
  background: var(--ik-color-value);
  overflow: hidden;
}

/* No colour: a slash across the swatch. */
.ik-color__swatch--empty {
  background: linear-gradient(to top right, transparent calc(50% - 1px), var(--color-text-dim, #90909a) 50%, transparent calc(50% + 1px));
}

/* The browser's picker covers the swatch, unseen: a press on the swatch
   opens it, and the keyboard reaches it as the swatch. */
.ik-color__picker {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  cursor: pointer;
}

.ik-color__swatch:has(.ik-color__picker:focus-visible) {
  outline: 2px solid color-mix(in srgb, var(--ik-control-focus) 70%, transparent);
  outline-offset: 2px;
}

.ik-color__hex {
  padding-inline-start: 0;
  text-transform: lowercase;
}
</style>
