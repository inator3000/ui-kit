<template>
  <span ref="root" v-bind="rootAttrs" class="ik-control ik-autocomplete" :class="{ 'ik-control--disabled': disabled }">
    <input
      ref="input"
      v-bind="inputAttrs"
      class="ik-control__input"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      aria-haspopup="listbox"
      :aria-labelledby="labelledBy"
      :aria-describedby="describedBy"
      :aria-invalid="invalid"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-activedescendant="open && active >= 0 ? optionId(active) : undefined"
      :aria-busy="loading || undefined"
      :value="modelValue"
      :placeholder="placeholder || undefined"
      :disabled="disabled"
      :readonly="readonly"
      @input="onInput"
      @keydown="onKeydown"
      @focus="focused = true"
      @blur="onBlur"
    >
    <span v-if="loading" class="ik-control__affix ik-control__affix--suffix ik-autocomplete__busy" aria-hidden="true">
      <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="22 13" stroke-linecap="round" /></svg>
    </span>
    <button
      v-if="clearable && modelValue && !disabled && !readonly"
      type="button"
      class="ik-control__button"
      :aria-label="clearLabel"
      tabindex="-1"
      @pointerdown.prevent
      @click="clear"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
    </button>
    <!-- The suggestions: the kit's list panel on the top layer, so it opens
         inside a Modal and is never clipped. A press on it keeps the focus
         in the input. -->
    <div
      :id="listId"
      ref="list"
      class="ik-popup ik-autocomplete__list"
      role="listbox"
      :aria-label="listLabel"
      popover="manual"
      @pointerdown.prevent
    >
      <div
        v-for="(option, index) in items"
        :id="optionId(index)"
        :key="`${index}:${option.value}`"
        class="ik-popup__option ik-autocomplete__option"
        :class="{ 'ik-popup__option--active': index === active }"
        role="option"
        :aria-selected="index === active"
        @pointermove="active = index"
        @click="pick(index)"
      >
        {{ option.label }}
      </div>
    </div>
  </span>
</template>

<script setup lang="ts">
// Free text with suggestions (2.75.0, ui-kit#442; naive `NAutoComplete`):
// the value is whatever is typed (`v-model`, a string), and `options` (the
// owner's, searched as it likes: `@search` says what was typed) are offered
// in a list under it. Picking one (a press, or Enter on the one the arrows
// reached) puts its `value` in the field and says `select`; typing on goes
// on being free text. The list opens as the person types or presses an
// arrow, and closes on Escape (which then does nothing else: a Modal
// around it stays), a pick, leaving the field or a press outside. Unlike a
// `ComboBox`, nothing typed has to match an option. In a `Field` the
// caption names it and the error describes it.
import { computed, inject, nextTick, ref, useAttrs, useId, useTemplateRef, watch } from 'vue'
import { splitAttrs } from '../attrs'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import type { AutoCompleteOption } from './autoComplete'
import { FIELD } from './field'
import '../styles/control.css'
import '../styles/popup.css'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: string | null
  options?: readonly AutoCompleteOption[]
  /** The owner is searching: a turning mark at the end, `aria-busy`. */
  loading?: boolean
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  /** An × while there is text: back to empty in one press. */
  clearable?: boolean
  clearLabel?: string
  /** The list's name for a screen reader. */
  listLabel?: string
}>(), {
  modelValue: '',
  options: () => [],
  loading: false,
  placeholder: '',
  disabled: false,
  readonly: false,
  clearable: false,
  clearLabel: 'Clear',
  listLabel: 'Suggestions',
})
const emit = defineEmits<{
  'update:modelValue': [value: string]
  /** What was typed (not a pick): the owner searches with it. */
  search: [text: string]
  /** A suggestion picked: its value (now in the field) and the option. */
  select: [value: string, option: { label: string; value: string }]
}>()

const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const root = useTemplateRef<HTMLElement>('root')
const input = useTemplateRef<HTMLInputElement>('input')
const list = useTemplateRef<HTMLElement>('list')
const listId = useId()
const optionId = (index: number) => `${listId}-${index}`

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

const items = computed(() => props.options.map(option => (typeof option === 'string' ? { label: option, value: option } : option)))
const focused = ref(false)
// Asked for (typing, an arrow) and not dismissed since.
const wanted = ref(false)
const active = ref(-1)
const open = computed(() => wanted.value && focused.value && items.value.length > 0 && !props.disabled && !props.readonly)

const anchored = useAnchoredPopover({
  anchor: () => root.value,
  popover: list,
  align: 'start',
  minHeight: 80,
  inside: () => [root.value],
  onDismiss: () => { wanted.value = false },
})

watch(open, (shown) => {
  active.value = -1
  if (shown) {
    void nextTick(() => {
      if (!open.value) return
      if (list.value && root.value) list.value.style.minWidth = `${root.value.offsetWidth}px`
      anchored.show()
    })
  } else {
    anchored.hide()
  }
})
// New suggestions while open: none lit, placed again for their height.
watch(items, () => {
  active.value = -1
  if (open.value) void nextTick(() => anchored.place())
})

function onInput(event: Event) {
  const text = (event.target as HTMLInputElement).value
  wanted.value = true
  emit('update:modelValue', text)
  emit('search', text)
}

function pick(index: number) {
  const option = items.value[index]
  if (!option) return
  wanted.value = false
  emit('update:modelValue', option.value)
  emit('select', option.value, option)
}

function move(by: 1 | -1) {
  const count = items.value.length
  if (!count) return
  active.value = active.value < 0 ? (by > 0 ? 0 : count - 1) : (active.value + by + count) % count
  void nextTick(() => document.getElementById(optionId(active.value))?.scrollIntoView({ block: 'nearest' }))
}

function onKeydown(event: KeyboardEvent) {
  if (props.disabled || props.readonly) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!open.value) {
      wanted.value = true
      return
    }
    move(event.key === 'ArrowDown' ? 1 : -1)
  } else if (event.key === 'Enter' && open.value && active.value >= 0) {
    event.preventDefault()
    pick(active.value)
  } else if (event.key === 'Escape' && open.value) {
    // The list's Escape: a dialog around the field stays open.
    event.preventDefault()
    event.stopPropagation()
    wanted.value = false
  }
}

function onBlur() {
  focused.value = false
  wanted.value = false
}

function clear() {
  emit('update:modelValue', '')
  emit('search', '')
  input.value?.focus()
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<style>
.ik-autocomplete__list {
  position: fixed;
  inset: auto;
}

.ik-autocomplete__list:not(:popover-open) {
  display: none;
}

.ik-autocomplete__busy svg {
  width: 14px;
  height: 14px;
  animation: ik-autocomplete-turn .9s linear infinite;
}

@keyframes ik-autocomplete-turn {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .ik-autocomplete__busy svg {
    animation-duration: 2.7s;
  }
}
</style>
