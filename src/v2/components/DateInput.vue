<template>
  <span ref="root" v-bind="rootAttrs" class="ik-control ik-date" :class="{ 'ik-control--disabled': disabled, 'ik-date--empty': !modelValue }">
    <input
      ref="input"
      v-bind="inputAttrs"
      class="ik-control__input ik-date__input"
      type="date"
      :value="modelValue ?? ''"
      :min="min"
      :max="max ?? LAST_FOUR_DIGIT_DAY"
      :disabled="disabled"
      :readonly="readonly"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid"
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
    <button
      type="button"
      class="ik-control__affix ik-control__affix--suffix ik-date__icon"
      :aria-label="pickerLabel"
      :aria-expanded="calendarShown"
      tabindex="-1"
      :disabled="disabled || readonly"
      @click="openPicker"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>
    </button>
    <div v-if="calendarShown" ref="popover" class="ik-popup ik-date__popup" popover="manual" role="dialog" :aria-label="pickerLabel" @keydown.esc.stop.prevent="closeCalendar(true)">
      <DateCalendar ref="calendar" :model-value="modelValue" :min="min" :max="max" @pick="onPick" />
    </div>
  </span>
</template>

<script setup lang="ts">
// A calendar date as `yyyy-MM-dd` (or `null`): the browser's own date
// input, which opens the system picker on a phone, in the kit's control.
// The text is typed into as a date input's: a click on it focuses a part of
// the date. The glyph at the end opens the kit's calendar where the pointer
// is fine (a desktop), its week starting on the page's first day of the
// week (Settings → Account → Preferences), and the system picker on a touch
// screen (`showPicker()`); Space on the focused input opens the browser's
// where it does that. `clearable` adds an × while a
// date is set. The placeholder shows while empty (the browser shows its format
// mask only on focus here). With no `max` the input's own is the last day of
// year 9999: Chrome takes a year of up to six digits otherwise, so a date
// typed straight through ("20271111") stayed in the year instead of moving on
// to the month; the kit's calendar keeps the bounds as given. In a `Field`
// the caption names the input and the error describes it, as a `TextInput`.
import { computed, inject, nextTick, ref, useAttrs, useTemplateRef } from 'vue'
import { splitAttrs } from '../attrs'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import DateCalendar from '../datetime/DateCalendar.vue'
import { FIELD } from './field'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

const LAST_FOUR_DIGIT_DAY = '9999-12-31'

withDefaults(defineProps<{
  modelValue?: string | null
  min?: string
  max?: string
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  clearable?: boolean
  clearLabel?: string
  pickerLabel?: string
}>(), {
  modelValue: null,
  min: undefined,
  max: undefined,
  placeholder: '',
  disabled: false,
  readonly: false,
  clearable: false,
  clearLabel: 'Clear the date',
  pickerLabel: 'Open the calendar',
})
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const input = useTemplateRef<HTMLInputElement>('input')

// In a `Field`, the caption names the input (unless the application named
// it), not the whole label with the button's name in it, and the error describes it.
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
const root = useTemplateRef<HTMLElement>('root')
const popover = useTemplateRef<HTMLElement>('popover')
const calendar = useTemplateRef<InstanceType<typeof DateCalendar>>('calendar')
const calendarShown = ref(false)
const anchored = useAnchoredPopover({
  anchor: () => root.value,
  popover,
  align: 'end',
  inside: () => [root.value],
  onDismiss: () => closeCalendar(),
})

function finePointer(): boolean {
  return globalThis.matchMedia?.('(pointer: fine)').matches ?? false
}

function onInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  emit('update:modelValue', value || null)
}
function openPicker() {
  const element = input.value
  if (!element) return
  if (finePointer()) {
    if (calendarShown.value) {
      closeCalendar(true)
      return
    }
    calendarShown.value = true
    void nextTick(() => {
      if (!calendarShown.value) return
      anchored.show()
      calendar.value?.focus()
    })
    return
  }
  element.focus()
  // Needs a user activation (the click gives one) and a browser that has it; without either the focused input opens on Space.
  try { element.showPicker() } catch { /* the input is focused */ }
}
function closeCalendar(refocus = false) {
  if (!calendarShown.value) return
  anchored.hide()
  calendarShown.value = false
  if (refocus) input.value?.focus()
}
function onPick(value: string) {
  emit('update:modelValue', value)
  closeCalendar(true)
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

/* The browser's own calendar button draws nothing and takes no click: the
   kit's glyph at the end of the control opens the picker. */
.ik-date__input::-webkit-calendar-picker-indicator {
  display: none;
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

.ik-date__popup {
  width: max-content;
}

/* The glyph is a button: the affix's place and colour, no chrome. */
.ik-date__icon {
  appearance: none;
  align-self: stretch;
  margin: 0;
  padding-left: 6px;
  border: 0;
  background: transparent;
  cursor: pointer;
  transition: color .15s;
}

.ik-date__icon:disabled {
  cursor: not-allowed;
}

@media (hover: hover) and (pointer: fine) {
  .ik-date__icon:hover:not(:disabled) {
    color: var(--color-text-strong);
  }
}
</style>
