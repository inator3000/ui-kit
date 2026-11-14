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
      @beforeinput="onBeforeInput"
      @paste="onPaste"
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
    <span
      v-if="counterShown && !inField"
      :id="counterId"
      class="ik-control__counter ik-limit-counter"
      :class="{ 'ik-limit-counter--limit': atLimit, 'ik-limit-counter--notice': Boolean(cutHint), 'ik-limit-counter--pulse': pulse === 'motion', 'ik-limit-counter--flash': pulse === 'still' }"
      :data-state="atLimit ? 'limit' : 'near'"
      aria-hidden="true"
    >{{ counterText }}<span class="ik-limit-counter__spoken">{{ counterSpoken }}</span></span>
    <span v-if="limit" class="ik-limit-counter__spoken" role="status" aria-live="polite">{{ said }}</span>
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
//
// With `maxlength`, the browser still keeps the text to it, and the field
// says so without ever changing size: from 80% of it (always with
// `counter`) "n / max" at the right end of its `Field`'s caption line (in a
// floating field, a group or none, in the control's end padding, taken only
// once it shows), in the monospace (the notice in the text's face), muted, amber at the limit, the input
// described by it. A key that would add a letter at the limit makes it
// pulse once (a flash of colour alone under reduced motion); a paste the
// browser cut shows "Cut to 128 characters" in its place for 2 seconds.
// The cut and reaching the limit are said once to a screen reader, not
// every keystroke.
import { computed, inject, onBeforeUnmount, ref, useAttrs, useId, useSlots, useTemplateRef, watch } from 'vue'
import { splitAttrs } from '../attrs'
import { FIELD } from './field'
import '../styles/tokens.css'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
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
  /** With `maxlength`: the "n / max" counter always, not only from 80% of it. */
  counter?: boolean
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
  counter: false,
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
  const ids = [inputAttrs.value['aria-describedby'], field?.errorId.value, counterShown.value ? counterId : undefined].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
})

// The length limit's feedback.
const counterId = `ik-input-count-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const limit = computed(() => {
  const value = Number(props.maxlength)
  return Number.isFinite(value) && value > 0 ? value : 0
})
const length = computed(() => (props.modelValue ?? '').length)
const atLimit = computed(() => limit.value > 0 && length.value >= limit.value)
const showCounter = computed(() => limit.value > 0 && (props.counter || length.value >= limit.value * 0.8))
const pulse = ref<'motion' | 'still' | null>(null)
const cutHint = ref('')
const said = ref('')
let pulseTimer: ReturnType<typeof setTimeout> | undefined
let cutTimer: ReturnType<typeof setTimeout> | undefined
// The cut, when there was one, is what is said; the limit otherwise.
watch(atLimit, (now) => { if (!cutHint.value) said.value = now ? `${limit.value} of ${limit.value} characters, the limit` : '' })
// Shown while near the limit, or for the moment the cut is said.
const counterShown = computed(() => showCounter.value || Boolean(cutHint.value))
const counterText = computed(() => cutHint.value || `${length.value} / ${limit.value}`)
const counterSpoken = computed(() => (cutHint.value ? '' : ' characters'))
// In a Field with a caption line, the field draws it there.
const inField = computed(() => Boolean(field?.counter) && !field?.floating.value)
watch([counterShown, counterText, atLimit, pulse], () => {
  if (!inField.value || !field?.counter) return
  field.counter.value = counterShown.value
    ? { id: counterId, text: counterText.value, spoken: counterSpoken.value, atLimit: atLimit.value, notice: Boolean(cutHint.value), pulse: pulse.value }
    : null
}, { immediate: true })
onBeforeUnmount(() => {
  clearTimeout(pulseTimer)
  clearTimeout(cutTimer)
  if (inField.value && field?.counter) field.counter.value = null
})

const stillMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
// A letter typed (or dropped) at the limit, nothing selected to replace.
function onBeforeInput(event: Event) {
  const { inputType } = event as InputEvent
  const element = event.target as HTMLInputElement
  if (!limit.value || !inputType?.startsWith('insert') || inputType === 'insertFromPaste') return
  if (element.value.length < limit.value || element.selectionStart !== element.selectionEnd) return
  pulse.value = null
  clearTimeout(pulseTimer)
  // A frame later, so the animation starts again on a second key.
  requestAnimationFrame(() => {
    pulse.value = stillMotion() ? 'still' : 'motion'
    pulseTimer = setTimeout(() => { pulse.value = null }, 250)
  })
}
// A paste longer than the room left: the browser keeps what fits, the field says it cut.
function onPaste(event: ClipboardEvent) {
  const element = event.target as HTMLInputElement
  const text = event.clipboardData?.getData('text') ?? ''
  if (!limit.value || !text) return
  const room = limit.value - (element.value.length - Math.abs((element.selectionEnd ?? 0) - (element.selectionStart ?? 0)))
  if (text.length <= room) return
  cutHint.value = `Cut to ${limit.value} characters`
  said.value = cutHint.value
  clearTimeout(cutTimer)
  cutTimer = setTimeout(() => { cutHint.value = '' }, 2000)
}

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
function clear() {
  emit('update:modelValue', '')
  input.value?.focus()
}
defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select() })
</script>

<style>
/* A length counter: on a Field's caption line (Field.vue places it) or in
   the control's end padding, here. Muted, monospace, tabular; amber at the
   limit; a pulse on a refused key, a flash of colour alone under reduced
   motion. */
.ik-limit-counter {
  color: var(--color-text-dim);
  font-family: var(--ik-font-mono, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transform-origin: right center;
}

/* The cut notice is words: the text's face. */
.ik-limit-counter--notice {
  font-family: inherit;
}

.ik-limit-counter--limit {
  color: var(--color-warning, var(--ik-tone-warning-fallback));
}

.ik-limit-counter--pulse {
  animation: ik-limit-pulse 250ms ease-out;
}

.ik-limit-counter--flash {
  animation: ik-limit-flash 250ms linear;
}

@keyframes ik-limit-pulse {
  40% { color: var(--color-warning, var(--ik-tone-warning-fallback)); transform: scale(1.18); }
}

@keyframes ik-limit-flash {
  40% { color: var(--color-text-strong); }
}

.ik-limit-counter__spoken {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* Without a caption line: in the control, at its end, the input narrower by it only while it shows. */
.ik-control__counter {
  display: inline-flex;
  flex: none;
  align-items: center;
  padding-right: var(--ik-control-padding);
  font-size: 11px;
}
</style>
