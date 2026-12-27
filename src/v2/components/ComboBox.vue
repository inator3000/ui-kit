<template>
  <span
    ref="root"
    v-bind="rootAttrs"
    class="ik-control ik-combo"
    :class="{ 'ik-control--disabled': disabled, 'ik-combo--open': open, 'ik-combo--multiple': multiple, 'ik-combo--collapse': collapse, 'ik-combo--focused': focused }"
    @pointerdown="onControlPointerdown"
    @pointercancel="tapPending = false"
    @mousedown="onControlMousedown"
    @click="onControlClick"
  >
    <span class="ik-combo__field">
      <!-- The input comes first in the DOM (the chips before it by `order`): a
           Field is a label, and a click on it, or on a chip's text, or on the
           list, activates the first labelable element inside, which must be
           the input, not a chip's ×. -->
      <input
        ref="input"
        v-bind="inputAttrs"
        class="ik-combo__input"
        type="text"
        role="combobox"
        autocomplete="off"
        :value="query"
        :placeholder="placeholderShown"
        :disabled="disabled"
        :aria-expanded="open && entries.length > 0"
        :aria-controls="listId"
        :aria-activedescendant="open && active >= 0 ? optionId(active) : undefined"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        @input="onInput"
        @focus="focused = true"
        @blur="onBlur"
        @keydown="onKeydown"
      >
      <template v-if="multiple">
        <span v-for="item in drawn" :key="String(item.value)" class="ik-combo__chip">
          <span class="ik-combo__chip-label">{{ item.label }}</span>
          <button
            v-if="!disabled"
            type="button"
            class="ik-combo__chip-remove"
            :aria-label="`${removeLabel} ${item.label}`"
            tabindex="-1"
            @pointerdown.stop
            @click.stop="unpick(item.value)"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
          </button>
        </span>
        <!-- One line (all but `wrapChips`): the values past it, as "+N" (read out as
             `moreText`, its tooltip the same); not removable here, the
             list ticks them. -->
        <span v-if="hidden.length" class="ik-combo__chip ik-combo__more" :title="moreWords">
          <span aria-hidden="true">+{{ hidden.length }}</span>
          <span class="ik-combo__more-words">{{ moreWords }}</span>
        </span>
        <!-- Every chip at its own width, unseen, for `fit()`; the "+N" last,
             with the most digits it can have. Classes of their own, so a
             query for the chips finds the ones drawn only. -->
        <span v-if="collapse" ref="measure" class="ik-combo__measure" aria-hidden="true">
          <span v-for="item in chosen" :key="String(item.value)" class="ik-combo__copy">
            <span class="ik-combo__copy-label">{{ item.label }}</span>
            <span v-if="!disabled" class="ik-combo__copy-remove" />
          </span>
          <span class="ik-combo__copy ik-combo__copy-more">+{{ chosen.length }}</span>
        </span>
      </template>
      <span v-else-if="single && !query && !open" class="ik-combo__value">{{ single.label }}</span>
    </span>
    <button
      v-if="clearable && hasValue && !disabled"
      type="button"
      class="ik-control__button"
      :aria-label="clearLabel"
      tabindex="-1"
      @pointerdown.stop
      @click.stop="clearAll"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
    </button>
    <!-- The control's click on the chevron itself (not again on the control):
         an element with a click listener of its own is what a browser's
         touch adjustment looks for, so a finger's tap is not moved off it
         onto the input beside it. Its box (below) is what does that in
         Chromium; the listener keeps it so where the listener counts. -->
    <span class="ik-control__affix ik-control__affix--suffix ik-combo__chevron" aria-hidden="true" @click.stop="onControlClick">
      <svg viewBox="0 0 16 16"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </span>
    <div
      :id="listId"
      ref="list"
      class="ik-popup ik-combo__list"
      :class="{ 'ik-combo__list--open': open }"
      :role="entries.length ? 'listbox' : undefined"
      :aria-multiselectable="multiple || undefined"
      popover="manual"
      @pointerdown.prevent
      @click.prevent
    >
      <template v-for="(entry, index) in entries" :key="entry.key">
        <div v-if="entry.kind === 'group'" class="ik-popup__group ik-combo__group">{{ entry.label }}</div>
        <div v-else-if="entry.kind === 'divider'" class="ik-combo__divider" aria-hidden="true" />
        <div
          v-else-if="entry.kind === 'option'"
          :id="optionId(index)"
          class="ik-popup__option ik-combo__option"
          :class="{ 'ik-popup__option--active': index === active, 'ik-combo__option--active': index === active, 'ik-popup__option--picked': isPicked(entry.option.value), 'ik-combo__option--picked': isPicked(entry.option.value), 'ik-popup__option--disabled': entry.option.disabled, 'ik-combo__option--disabled': entry.option.disabled }"
          role="option"
          :aria-selected="isPicked(entry.option.value)"
          :aria-disabled="entry.option.disabled || undefined"
          @pointermove="active = index"
          @click="choose(entry.option)"
        >
          <span class="ik-combo__option-label">{{ entry.option.label }}</span>
          <svg v-if="isPicked(entry.option.value)" class="ik-combo__option-check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </div>
        <div
          v-else
          :id="optionId(index)"
          class="ik-popup__option ik-combo__option ik-combo__option--create"
          :class="{ 'ik-popup__option--active': index === active, 'ik-combo__option--active': index === active }"
          role="option"
          :aria-selected="false"
          @pointermove="active = index"
          @click="create(entry.label)"
        >
          <span class="ik-combo__option-label">{{ createText.replace('{query}', entry.label) }}</span>
        </div>
      </template>
      <div v-if="loading" class="ik-combo__note" role="status">{{ loadingText }}</div>
      <div v-else-if="!entries.length" class="ik-combo__note" role="status">{{ emptyText }}</div>
    </div>
  </span>
</template>

<script setup lang="ts" generic="T extends string | number">
// A choice from a list one types into: one value, or several as chips
// (`multiple`), from `options`; `creatable` offers to add what was typed
// (tags). The list is a popover of the control's own, on the top layer by
// the Popover API, so it is never clipped by a scrolling body and it opens
// inside a `Modal` (it is a child of the dialog, so not inert). A
// combobox for the keyboard: arrows move, Enter picks or creates, Escape
// closes, Backspace on an empty field removes the last chip. The list opens
// on what the user does (a press of the mouse on the control, a tap, typing,
// ArrowDown or ArrowUp, Alt+ArrowDown), not on focus: focus moved by a script
// (a panel or a dialog putting it on its first control) or by Tab leaves the
// list shut, as a native select's, so it does not cover what is beside it
// until asked for. A finger (or a pen) acts on the tap's click, not where it
// goes down: a scroll of the page or the modal starts with the same
// pointerdown, and only a tap ends in a click; so a scroll begun on the
// field neither opens the list nor focuses the input (and raises no
// keyboard). In the same way a finger going down outside an open list
// closes it only once it lifts as a tap: a scroll begun beside the field
// keeps the list, which follows the control. The chevron toggles the list,
// for a finger as for the mouse: its box is the control's height and 39px
// wide (the glyph where it was, 12px of it before the glyph), a target of
// its own; a finger is wider than a 16px glyph, and the browser's touch
// adjustment moved a tap on it onto the input, which only opens (a tap on
// the input keeps an open list for typing). `search` is
// emitted with what was typed; with `filterable` the list filters by label
// on its own as well, without it the list is `options` as given, for an
// application that answers `search` with what the server found (matching
// on anything, not only a label).
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, useTemplateRef, watch } from 'vue'
import { splitAttrs } from '../attrs'
import { naturalHeight } from '../composables/useAnchoredPopover'
import type { SelectOption } from './select'
import '../styles/control.css'
import '../styles/popup.css'

defineOptions({ inheritAttrs: false })

type Entry =
  | { kind: 'group'; key: string; label: string }
  | { kind: 'divider'; key: string }
  | { kind: 'option'; key: string; option: SelectOption<T> }
  | { kind: 'create'; key: string; label: string }

const props = withDefaults(defineProps<{
  modelValue?: T | T[] | null
  options: readonly SelectOption<T>[]
  multiple?: boolean
  /** Typing filters the list by label. Off, the list is `options` as given, and typing only emits `search`: the application filters (the server, on any field). */
  filterable?: boolean
  /** What is typed and not in the list can be added as a value of its own (tags). A created value is the typed string, its own label: `T` is a string here. */
  creatable?: boolean
  placeholder?: string
  disabled?: boolean
  clearable?: boolean
  /** The list is on its way (an application searching the server). */
  loading?: boolean
  emptyText?: string
  loadingText?: string
  /** The create row's words; `{query}` is what was typed. */
  createText?: string
  clearLabel?: string
  removeLabel?: string
  /** The list's most rows seen at once; the rest scroll. */
  maxRows?: number
  /** With `multiple`: the chips wrap onto more lines and the control grows with them. By default (2.43.0) they stay on one line, open or shut: the ones that fit, then "+N" for the rest, so the control is as tall with many values as with none. */
  wrapChips?: boolean
  /** @deprecated One line is the default since 2.43.0, so this changes nothing; `wrapChips` is the way back to wrapping. */
  collapseChips?: boolean
  /** The "+N" chip's words for a screen reader and its tooltip; `{count}` is how many are not drawn, `{names}` their labels. */
  moreText?: string
}>(), {
  modelValue: null,
  multiple: false,
  filterable: true,
  creatable: false,
  placeholder: '',
  disabled: false,
  clearable: false,
  loading: false,
  emptyText: 'Nothing matches.',
  loadingText: 'Looking…',
  createText: 'Add "{query}"',
  clearLabel: 'Clear',
  removeLabel: 'Remove',
  maxRows: 7,
  wrapChips: false,
  collapseChips: undefined,
  moreText: '{count} more: {names}',
})
const emit = defineEmits<{
  'update:modelValue': [value: T | T[] | null]
  /** What was typed, trimmed; empty when cleared. */
  search: [query: string]
  /** A value typed and added with `creatable`, as its label. */
  create: [label: string]
}>()

const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const root = useTemplateRef<HTMLElement>('root')
const input = useTemplateRef<HTMLInputElement>('input')
const list = useTemplateRef<HTMLElement>('list')
const listId = useId()
const optionId = (index: number) => `${listId}-${index}`

const query = ref('')
const open = ref(false)
const active = ref(-1)
// Values picked that the options do not (yet) list: a tag just created, a
// value from the server before its options came. Their label is the value.
const extra = ref(new Map<T, string>()) as { value: Map<T, string> }

const values = computed<T[]>(() => {
  const value = props.modelValue
  if (value === null || value === undefined) return []
  return Array.isArray(value) ? value : [value]
})
const hasValue = computed(() => values.value.length > 0)
function labelOf(value: T): string {
  return props.options.find(option => option.value === value)?.label ?? extra.value.get(value) ?? String(value)
}
const chosen = computed(() => values.value.map(value => ({ value, label: labelOf(value) })))
const single = computed(() => (!props.multiple && chosen.value.length ? chosen.value[0] : null))

// One line (`multiple` without `wrapChips`): how many chips fit on the line before "+N" (null: not
// measured, or no layout, so every chip is drawn). Measured from the unseen
// copies in `measure` against the field's width less the input's least
// width (60px to type in while the input has focus, a caret's room
// otherwise), again whenever the field or the copies change size (a
// narrower pane, a font come in), focus comes or goes, or the values
// change, before a paint. The first chip is drawn cut rather than not at all
// while a few letters of it fit beside "+N"; narrower, "+N" stands alone.
const measure = useTemplateRef<HTMLElement>('measure')
const fitting = ref<number | null>(null)
const focused = ref(false)
const collapse = computed(() => props.multiple && !props.wrapChips)
const drawn = computed(() => (collapse.value && fitting.value !== null ? chosen.value.slice(0, fitting.value) : chosen.value))
const hidden = computed(() => chosen.value.slice(drawn.value.length))
// A function replacer: a label is the application's data, and `$&` in it is
// words, not a pattern.
const moreWords = computed(() => {
  const names = hidden.value.map(item => item.label).join(', ')
  return props.moreText.replaceAll('{count}', () => String(hidden.value.length)).replaceAll('{names}', () => names)
})
const px = (value: string) => Number.parseFloat(value) || 0
function fit() {
  const layer = measure.value
  const field = layer?.parentElement
  const typed = input.value
  if (!layer || !field || !typed || !field.clientWidth) {
    fitting.value = null
    return
  }
  const fieldStyle = getComputedStyle(field)
  const inputStyle = getComputedStyle(typed)
  const gap = px(fieldStyle.columnGap)
  const inputLeast = px(inputStyle.minWidth) + (inputStyle.boxSizing === 'border-box' ? 0 : px(inputStyle.paddingLeft) + px(inputStyle.paddingRight))
  const room = field.clientWidth - px(fieldStyle.paddingLeft) - px(fieldStyle.paddingRight) - inputLeast + 0.5
  const copies = [...layer.children] as HTMLElement[]
  const more = copies.pop()!.getBoundingClientRect().width + gap
  let used = 0
  let count = 0
  for (const [index, copy] of copies.entries()) {
    used += copy.getBoundingClientRect().width + gap
    if (used + (index + 1 < copies.length ? more : 0) > room) break
    count = index + 1
  }
  const first = copies[0]
  const label = first?.querySelector('.ik-combo__copy-label')
  if (!count && first && label) {
    // The chip's frame and ×, and about three letters of its label.
    const labelWidth = label.getBoundingClientRect().width
    const least = first.getBoundingClientRect().width - labelWidth + Math.min(labelWidth, 28) + gap
    if (least + (copies.length > 1 ? more : 0) <= room) count = 1
  }
  fitting.value = count
}
watch(measure, (layer, _, onCleanup) => {
  if (!layer?.parentElement || typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(() => fit())
  observer.observe(layer)
  observer.observe(layer.parentElement)
  onCleanup(() => observer.disconnect())
}, { flush: 'post', immediate: true })
watch([chosen, () => props.disabled, collapse, focused], () => { if (collapse.value) fit() }, { flush: 'post' })
// The field's placeholder while nothing is chosen; with one value, the
// list open, the value's label (what is chosen, while the query replaces
// it); with chips, nothing.
const placeholderShown = computed(() => {
  if (!hasValue.value) return props.placeholder || undefined
  if (!props.multiple && open.value) return single.value?.label
  return undefined
})
function isPicked(value: T) {
  return values.value.includes(value)
}

const entries = computed<Entry[]>(() => {
  const q = query.value.trim().toLocaleLowerCase()
  const shown = props.filterable && q ? props.options.filter(option => option.label.toLocaleLowerCase().includes(q)) : [...props.options]
  const out: Entry[] = []
  let group: string | undefined
  for (const option of shown) {
    if (option.group && option.group !== group) {
      group = option.group
      out.push({ kind: 'group', key: `group:${out.length}:${group}`, label: group })
    } else if (!option.group && group !== undefined) {
      // An option without a group after grouped ones is not the last
      // group's: a line ends that group and an unheaded run starts.
      group = undefined
      out.push({ kind: 'divider', key: `divider:${out.length}` })
    }
    out.push({ kind: 'option', key: `option:${String(option.value)}`, option })
  }
  const typed = query.value.trim()
  if (props.creatable && typed && !props.options.some(option => option.label.toLocaleLowerCase() === typed.toLocaleLowerCase()) && !values.value.some(value => String(value).toLocaleLowerCase() === typed.toLocaleLowerCase())) {
    // What is typed belongs to no group either.
    if (group !== undefined) out.push({ kind: 'divider', key: `divider:${out.length}` })
    out.push({ kind: 'create', key: 'create', label: typed })
  }
  return out
})
const selectable = (index: number) => {
  const entry = entries.value[index]
  return Boolean(entry && entry.kind !== 'group' && entry.kind !== 'divider' && !(entry.kind === 'option' && entry.option.disabled))
}

// Whether the control shows at all: inside the viewport and inside every
// ancestor that clips (a scrolling body, a pane). The top layer is not
// clipped by them, so a list left open would follow its control out of
// the pane and up the screen. The walk ends at the control's nearest
// ancestor on the top layer (an open popover, such as a FilterToolbar's
// panel, or a modal dialog): that box can clip the control, but the boxes
// its DOM parents draw do not, so a clipping card around a toolbar does not
// hide the control in the toolbar's panel below it.
const onTopLayer = (node: Element) => node.matches(':popover-open, :modal')
function controlShows(anchor: HTMLElement, rect: DOMRect): boolean {
  // No box at all means no layout yet (or none, as in a DOM without one):
  // there is nothing to compare, so the control is taken as shown.
  if (rect.width === 0 && rect.height === 0) return true
  let top = 0
  let bottom = window.innerHeight
  let left = 0
  let right = window.innerWidth
  for (let node = anchor.parentElement; node; node = node.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(node)
    const clips = (v: string) => v !== 'visible'
    if (!clips(overflowX) && !clips(overflowY)) {
      if (onTopLayer(node)) break
      continue
    }
    const box = node.getBoundingClientRect()
    if (clips(overflowY)) { top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom) }
    if (clips(overflowX)) { left = Math.max(left, box.left); right = Math.min(right, box.right) }
    if (onTopLayer(node)) break
  }
  return rect.bottom > top && rect.top < bottom && rect.right > left && rect.left < right
}

// The popover: shown on the top layer, placed under the control (or over
// it when the screen below is short), as wide as the control, and moved
// with it while the page scrolls; closed once the control has scrolled out
// of sight, as the browser's own select closes its list.
function place() {
  const anchor = root.value
  const popover = list.value
  if (!anchor || !popover) return
  const rect = anchor.getBoundingClientRect()
  if (!controlShows(anchor, rect)) {
    hideList()
    return
  }
  const rowHeight = 34
  // `maxRows` rows, the 6px padding above and below and the 1px border: the
  // whole box, as `max-height` caps it (`naturalHeight`).
  const height = Math.min(naturalHeight(popover), props.maxRows * rowHeight + 14)
  const below = window.innerHeight - rect.bottom - 8
  const above = rect.top - 8
  const up = below < height && above > below
  popover.style.left = `${Math.round(rect.left)}px`
  popover.style.width = `${Math.round(rect.width)}px`
  popover.style.maxHeight = `${Math.max(rowHeight * 2, Math.min(height, up ? above : below))}px`
  popover.style.top = up ? '' : `${Math.round(rect.bottom + 4)}px`
  popover.style.bottom = up ? `${Math.round(window.innerHeight - rect.top + 4)}px` : ''
}

function showList() {
  if (open.value || props.disabled) return
  open.value = true
  active.value = -1
  void nextTick(() => {
    if (!open.value) return // hidden again before this ran: nothing goes up
    const popover = list.value
    if (popover && 'showPopover' in popover && typeof popover.showPopover === 'function' && !popover.matches(':popover-open')) {
      try { popover.showPopover() } catch { /* already shown or not attached */ }
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    document.addEventListener('pointerdown', onOutside, true)
    document.addEventListener('pointerup', onOutsideUp, true)
    document.addEventListener('pointercancel', onOutsideCancel, true)
  })
}
function hideList() {
  if (!open.value) return
  open.value = false
  active.value = -1
  const popover = list.value
  if (popover && 'hidePopover' in popover && typeof popover.hidePopover === 'function' && popover.matches(':popover-open')) {
    try { popover.hidePopover() } catch { /* already hidden */ }
  }
  window.removeEventListener('scroll', place, true)
  window.removeEventListener('resize', place)
  document.removeEventListener('pointerdown', onOutside, true)
  document.removeEventListener('pointerup', onOutsideUp, true)
  document.removeEventListener('pointercancel', onOutsideCancel, true)
  touchedOutside = false
}
onBeforeUnmount(hideList)

// A touch or a pen: what it does is known once it lifts (a tap, a click) or
// cancels (a scroll). A mouse, or a pointer of no stated type, acts at once.
const byFinger = (event: PointerEvent) => event.pointerType === 'touch' || event.pointerType === 'pen'
const isOutside = (target: EventTarget | null) => !root.value?.contains(target as Node | null) && !list.value?.contains(target as Node | null)
// A finger went down outside: it closes the list if it lifts without the
// browser taking it for a scroll (a pointercancel). Not on the tap's click:
// WebKit on iOS makes none for a tap on what has no click handler of its own.
let touchedOutside = false
function onOutside(event: PointerEvent) {
  touchedOutside = false
  if (!isOutside(event.target)) return
  if (byFinger(event)) {
    touchedOutside = true
    return
  }
  hideList()
  setQuery('')
}
function onOutsideCancel() {
  touchedOutside = false
}
function onOutsideUp(event: PointerEvent) {
  if (!touchedOutside) return
  touchedOutside = false
  if (!isOutside(event.target)) return
  hideList()
  setQuery('')
}

function setQuery(next: string) {
  if (query.value === next) return
  query.value = next
  emit('search', next.trim())
}

// A press on the control: on the input it opens the list; on the rest (a
// chip's text, the chevron, the padding) it puts focus in the input and
// toggles the list.
function press(target: EventTarget | null) {
  const wasOpen = open.value
  if (target !== input.value) input.value?.focus()
  if (wasOpen && target !== input.value) hideList()
  else showList()
}
// A finger (or a pen) down on the control, not yet a tap: its click acts.
const tapPending = ref(false)
function onControlPointerdown(event: PointerEvent) {
  tapPending.value = false
  if (props.disabled) return
  // The list is a child of the control in the DOM: its own pointerdowns are its.
  if (list.value?.contains(event.target as Node)) return
  if (byFinger(event)) {
    tapPending.value = true
    return
  }
  if (event.target !== input.value) event.preventDefault()
  press(event.target)
}
// The mouse event a tap makes before its click: off the input it would move
// focus out of it (shutting the list) before the click toggles it.
function onControlMousedown(event: MouseEvent) {
  if (tapPending.value && event.target !== input.value) event.preventDefault()
}
function onControlClick(event: MouseEvent) {
  // Only the tap's own click: not a mouse's (its press acted), nor the one
  // the Field's label sends on to the input after it, nor the list's.
  if (!tapPending.value) return
  tapPending.value = false
  if (props.disabled || list.value?.contains(event.target as Node)) return
  press(event.target)
}
function onBlur(event: FocusEvent) {
  focused.value = false
  const to = event.relatedTarget as Node | null
  if (to && (root.value?.contains(to) || list.value?.contains(to))) return
  hideList()
  setQuery('')
}
function onInput(event: Event) {
  setQuery((event.target as HTMLInputElement).value)
  showList()
  active.value = entries.value.findIndex((_, index) => selectable(index))
}

function choose(option: SelectOption<T>) {
  if (option.disabled) return
  if (props.multiple) {
    const next = isPicked(option.value) ? values.value.filter(value => value !== option.value) : [...values.value, option.value]
    emit('update:modelValue', next)
    setQuery('')
    input.value?.focus()
  } else {
    emit('update:modelValue', option.value)
    setQuery('')
    hideList()
  }
}
function unpick(value: T) {
  emit('update:modelValue', values.value.filter(item => item !== value))
  input.value?.focus()
}
function clearAll() {
  emit('update:modelValue', props.multiple ? [] : null)
  setQuery('')
  input.value?.focus()
}
function create(label: string) {
  // The typed string is the value (`creatable` is for tags, where `T` is a string; with numeric options a created value is still a string).
  const value = label as unknown as T
  extra.value.set(value, label)
  emit('create', label)
  if (props.multiple) emit('update:modelValue', [...values.value, value])
  else {
    emit('update:modelValue', value)
    hideList()
  }
  setQuery('')
}

function move(step: 1 | -1) {
  const count = entries.value.length
  if (!count) return
  let index = active.value
  for (let i = 0; i < count; i += 1) {
    index = (index + step + count) % count
    if (selectable(index)) break
  }
  active.value = index
  void nextTick(() => list.value?.querySelector<HTMLElement>(`#${CSS.escape(optionId(index))}`)?.scrollIntoView({ block: 'nearest' }))
}
function onKeydown(event: KeyboardEvent) {
  if (props.disabled) return
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      if (!open.value) {
        showList()
        // Alt+ArrowDown only opens the list, nothing made active (the ARIA combobox pattern).
        if (event.altKey) return
      }
      move(1)
      return
    case 'ArrowUp':
      event.preventDefault()
      if (!open.value) showList()
      move(-1)
      return
    case 'Enter': {
      if (!open.value) return
      const entry = entries.value[active.value]
      if (!entry || entry.kind === 'group' || entry.kind === 'divider') return
      event.preventDefault()
      if (entry.kind === 'option') choose(entry.option)
      else create(entry.label)
      return
    }
    case 'Escape':
      if (!open.value) return
      event.preventDefault()
      event.stopPropagation()
      hideList()
      setQuery('')
      return
    case 'Backspace':
      if (props.multiple && !query.value && values.value.length) unpick(values.value[values.value.length - 1]!)
      return
    case 'Tab':
      hideList()
      return
    default:
  }
}

watch(() => props.options, () => { if (open.value) void nextTick(place) })
watch(entries, () => { if (open.value) void nextTick(place) })

defineExpose({ focus: () => input.value?.focus() })
</script>

<style>
/* The control does not wrap: its chips and input wrap inside the field
   (by default they keep to one line, below; `wrapChips` wraps them),
   and the clear button and chevron stay on the first line at its end. */
.ik-combo {
  min-height: var(--ik-control-height);
  cursor: text;
}

.ik-combo__field {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 0 0 0 var(--ik-control-padding);
}

.ik-combo--multiple .ik-combo__field {
  padding: 3px 0 3px 5px;
}

/* The one value's label, drawn over the (empty) input: bounded by the
   field, so it ends before the clear × and the chevron and a long label
   is cut with an ellipsis instead of wrapping out of the 36px box. */
.ik-combo__value {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: var(--ik-control-padding);
  display: flex;
  align-items: center;
  overflow: hidden;
  color: var(--color-text-strong);
  white-space: nowrap;
  text-overflow: ellipsis;
  pointer-events: none;
}

/* A placeholder longer than the field is cut with an ellipsis, as the one
   value's label is, not clipped mid-letter. */
.ik-combo__input {
  flex: 1 1 60px;
  min-width: 60px;
  height: calc(var(--ik-control-height) - 2px);
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-strong);
  font: inherit;
  text-overflow: ellipsis;
  outline: none;
}

.ik-combo--multiple .ik-combo__input {
  height: 28px;
  padding-left: 6px;
}

.ik-combo__input::placeholder {
  color: var(--ik-control-placeholder);
  opacity: 1;
}

.ik-combo__chip,
.ik-combo__copy {
  display: inline-flex;
  order: -1;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  height: 28px;
  padding: 0 4px 0 9px;
  border-radius: 7px;
  background: rgba(255, 255, 255, .08);
  color: var(--color-text-strong);
  font-size: 13px;
}

.ik-combo__chip-label {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* A finger's target as high as the chip, from the label's end to the chip's
   edge; the margins give the chip back the 20px it is drawn in, as the unseen
   copies measure it. */
.ik-combo__chip-remove {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 26px;
  height: 28px;
  margin: 0 -4px 0 -2px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}

.ik-combo__chip-remove svg {
  width: 12px;
  height: 12px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-combo__chip-remove:hover {
    background: rgba(255, 255, 255, .1);
    color: var(--color-text-strong);
  }
}

/* One line (all but `wrapChips`), whatever is chosen. The chips that fit (the
   component counts them), then "+N"; a first chip too wide for the line
   alone gives way and cuts its label, the input keeps its least width. The
   unseen copies overflow the field, which clips them without scrolling. */
.ik-combo--collapse .ik-combo__field {
  flex-wrap: nowrap;
  overflow: clip;
  /* Its width is the control's, never its chips': drawn on one line they
     would add up to the control's own least and natural width, so a place
     sizing it to content took them all, was measured, lost the chips past
     "+N" and narrowed again (a layout loop). */
  contain: inline-size;
}

/* A caret's room for the input until it has focus, then 60px to type in:
   the line's height does not change, only how many chips it holds. */
.ik-combo--collapse .ik-combo__input {
  flex: 1 1 8px;
  min-width: 8px;
}

.ik-combo--collapse.ik-combo--focused .ik-combo__input {
  flex-basis: 60px;
  min-width: 60px;
}

.ik-combo--collapse .ik-combo__chip {
  flex: 0 1 auto;
  min-width: 0;
}

.ik-combo--collapse .ik-combo__chip.ik-combo__more,
.ik-combo__copy-more {
  flex: none;
  padding: 0 9px;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.ik-combo__more-words {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ik-combo__measure {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  width: max-content;
  visibility: hidden;
  pointer-events: none;
}

.ik-combo__measure > .ik-combo__copy {
  flex: none;
  max-width: none;
}

.ik-combo__copy-label {
  white-space: nowrap;
}

.ik-combo__copy-remove {
  display: inline-flex;
  width: 20px;
  height: 20px;
}

/* The chevron's box: the control's height, 12px before the glyph and the
   control's padding after it, so a finger's tap lands on it (above). */
.ik-combo__chevron {
  align-self: stretch;
  padding-left: 12px;
  cursor: pointer;
}

/* Disabled: the value, the input and the chips in the control's muted
   colour (control.css), no chevron: nothing opens. */
.ik-control--disabled .ik-combo__value,
.ik-control--disabled .ik-combo__input,
.ik-control--disabled .ik-combo__chip {
  color: inherit;
}

.ik-control--disabled .ik-combo__chevron {
  display: none;
}

/* The glyph turns (its transition is popup.css's), not the affix: that has
   the inset on one side only, so turning it moved the glyph sideways. */
.ik-combo--open .ik-combo__chevron svg {
  transform: rotate(180deg);
}

/* The list: a popover on the top layer, placed by the component; its look
   (and its fade) is the kit's list panel, `popup.css`. */
.ik-combo__list {
  position: fixed;
  inset: auto;
}

.ik-combo__list:not(:popover-open) {
  display: none;
}

.ik-combo__list::backdrop {
  background: transparent;
}

/* The end of a group before options of none: the menu's line. */
.ik-combo__divider {
  height: 1px;
  margin: 6px 4px;
  background: var(--inator-popup-divider, rgba(255, 255, 255, .16));
}


.ik-combo__option-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-combo__option-check {
  flex: none;
  width: 16px;
  height: 16px;
}

.ik-combo__option--create {
  color: var(--color-brand, var(--color-text-strong));
}

.ik-combo__note {
  padding: 10px;
  color: var(--color-text-muted);
  font-size: 13px;
}
</style>
