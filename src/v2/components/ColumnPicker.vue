<template>
  <span ref="root" class="ik-column-picker" :class="{ 'ik-column-picker--open': shown }" @keydown.esc="onEscape">
    <button
      ref="trigger"
      type="button"
      class="ik-column-picker__button"
      :aria-expanded="shown"
      :aria-controls="panelId"
      aria-haspopup="dialog"
      @click="shown ? close(true) : open()"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v9h-11zM6.5 3.5v9M10 3.5v9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /></svg>
      <span>{{ label }}</span>
    </button>
    <div :id="panelId" ref="popover" class="ik-popup ik-column-picker__panel" popover="manual" role="dialog" :aria-label="label">
      <h3 class="ik-popup__group">{{ shownLabel }}</h3>
      <ol ref="list" class="ik-column-picker__shown">
        <li
          v-for="(key, index) in ordered.keys"
          :key="key"
          class="ik-column-picker__row"
          :class="{ 'ik-column-picker__row--held': index < ordered.held, 'ik-column-picker__row--pinned': isPinned(key) }"
          :data-key="key"
          v-bind="reorder.item(index)"
        >
          <span v-if="index < ordered.held" class="ik-column-picker__grip ik-column-picker__grip--held" aria-hidden="true" />
          <span v-else class="ik-column-picker__grip" aria-hidden="true" :title="dragLabel">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
          </span>
          <span class="ik-column-picker__name">
            <span class="ik-column-picker__label">
              {{ optionOf(key)?.label ?? key }}
              <span v-if="optionOf(key)?.group" class="ik-column-picker__group">{{ optionOf(key)?.group }}</span>
              <span v-if="optionOf(key)?.badge" class="ik-column-picker__badge">{{ optionOf(key)?.badge }}</span>
            </span>
            <span v-if="optionOf(key)?.note" class="ik-column-picker__note">{{ optionOf(key)?.note }}</span>
          </span>
          <button
            v-if="pinning && index >= ordered.held"
            type="button"
            class="ik-column-picker__tool ik-column-picker__pin"
            data-tool="pin"
            :aria-label="`${pinLabel} ${nameOf(key)}`"
            :aria-pressed="isPinned(key)"
            :aria-disabled="pinFull(key) || undefined"
            :aria-description="pinFull(key) ? pinLimitLabel(maxPinned) : undefined"
            :title="pinFull(key) ? pinLimitLabel(maxPinned) : undefined"
            @click="pin(key)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
          <span v-else-if="pinning" class="ik-column-picker__tool ik-column-picker__tool--spacer ik-column-picker__pin" aria-hidden="true" />
          <button type="button" class="ik-column-picker__tool" data-tool="up" :disabled="index === boundsOf(index)[0]" :aria-label="`Move ${nameOf(key)} up`" @click="move(index, -1, 'up')">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
          <button type="button" class="ik-column-picker__tool" data-tool="down" :disabled="index === boundsOf(index)[1]" :aria-label="`Move ${nameOf(key)} down`" @click="move(index, 1, 'down')">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
          <button v-if="!optionOf(key)?.locked && index >= ordered.held" type="button" class="ik-column-picker__tool" data-tool="remove" :aria-label="`Remove ${nameOf(key)}`" @click="remove(index)">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
          </button>
          <span v-else class="ik-column-picker__tool ik-column-picker__tool--spacer" aria-hidden="true" />
        </li>
      </ol>
      <button v-if="resetLabel" type="button" class="ik-popup__option ik-column-picker__reset" @click="onReset">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6.5h6a3 3 0 0 1 0 6H6M6 4L3.5 6.5 6 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        <span>{{ resetLabel }}</span>
      </button>
      <h3 class="ik-popup__group">{{ addLabel }}</h3>
      <input
        ref="search"
        v-model="query"
        type="search"
        class="ik-column-picker__search"
        :placeholder="searchPlaceholder"
        :aria-label="searchPlaceholder"
        autocomplete="off"
        spellcheck="false"
      >
      <div class="ik-column-picker__addable">
        <template v-for="group in groups" :key="group.name">
          <h4 v-if="group.name" class="ik-popup__group ik-column-picker__heading">{{ group.name }}</h4>
          <button
            v-for="option in group.options"
            :key="option.key"
            type="button"
            class="ik-popup__option ik-column-picker__add"
            :aria-label="addName(option)"
            @click="add(option)"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
            <span class="ik-column-picker__name">
              <span class="ik-column-picker__label">
                {{ option.label }}
                <span v-if="option.badge" class="ik-column-picker__badge">{{ option.badge }}</span>
              </span>
              <span v-if="option.note" class="ik-column-picker__note">{{ option.note }}</span>
            </span>
          </button>
        </template>
        <p v-if="!groups.length" class="ik-column-picker__none">{{ query.trim() ? noMatchLabel : allShownLabel }}</p>
      </div>
    </div>
  </span>
</template>

<script setup lang="ts">
// Which columns a table shows, and in what order, from a button ("Columns")
// that opens a panel under it on the top layer (the kit's list panel,
// `useAnchoredPopover`: flipped above where the room below is short, slid
// inside the viewport, closed by a press outside or the button scrolling
// away). The panel lists the shown columns in order, each with Move up,
// Move down and Remove (a `locked` one has no Remove), then a search over
// the others and those others as rows grouped under their `group`
// (a class's name), each adding its column at the end. A shown column is
// also dragged to its place by its grip (⋮⋮; a mouse, a pen or a finger at
// once, `useReorder`), Move up and Move down staying the keyboard's way.
// An option's `badge` ("auto") stands beside its name and its `note`
// ("Hidden: all Owned") under it, read with it too. Every change emits
// `update:modelValue` with the whole new order; the picker keeps none of
// it. Focus goes to the search on opening and stays on the moved column's
// button as it moves; Escape closes and puts focus back on the button.
//
// With `pinned` (the keys of the columns held at the table's left edge,
// `v-model:pinned`) each shown column has a pin toggle: a pinned one is
// listed first, before the others, and a pin moves it last among the
// pinned (`update:pinned`, then `update:modelValue` with the new order),
// an unpin first among the rest. At `maxPinned` the others' toggles say
// so and pin nothing. A `held` option (a list's Name) is listed before
// them all, with no toggle and no move: the `DataTable` holds its first
// column anyway. Each part moves and drags inside itself. On a touch
// screen a pin toggle is 44px square.
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useReorder } from '../composables/useReorder'
import { lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import { addableGroups, movedColumn, pinnedBounds, pinnedOrder, togglePin, type ColumnPickerOption } from './columnPicker'
import '../styles/popup.css'

const props = withDefaults(defineProps<{
  /** The keys of the shown columns, in order. */
  modelValue: readonly string[]
  options: readonly ColumnPickerOption[]
  /** The button's words and the panel's name. */
  label?: string
  shownLabel?: string
  addLabel?: string
  searchPlaceholder?: string
  noMatchLabel?: string
  allShownLabel?: string
  /** A shown column's grip, as its tooltip says. */
  dragLabel?: string
  /**
   * The keys of the shown columns held at the table's left edge, after any
   * `held` one (`v-model:pinned`). Left out (`null`), the panel has no pin toggles.
   */
  pinned?: readonly string[] | null
  /** How many columns can be pinned, the `held` ones not counted. */
  maxPinned?: number
  /** The first word of a pin toggle's name ("Pin Status"). */
  pinLabel?: string
  /** What a pin toggle says once `maxPinned` are pinned. */
  pinLimitLabel?: (max: number) => string
  /**
   * The words of a button under the shown columns that emits `reset`
   * ("Reset width", while a `DataTable` column has one set by hand); left
   * out, there is none.
   */
  resetLabel?: string
}>(), {
  label: 'Columns',
  shownLabel: 'Shown',
  addLabel: 'Add a column',
  searchPlaceholder: 'Find a field',
  noMatchLabel: 'No field matches',
  allShownLabel: 'Every column is shown',
  dragLabel: 'Drag to move',
  pinned: null,
  maxPinned: 2,
  pinLabel: 'Pin',
  pinLimitLabel: (max: number) => `At most ${max} pinned`,
  resetLabel: '',
})
const emit = defineEmits<{ 'update:modelValue': [keys: string[]]; 'update:pinned': [keys: string[]]; reset: [] }>()

const panelId = useId()
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const popover = useTemplateRef<HTMLElement>('popover')
const search = useTemplateRef<HTMLInputElement>('search')
const list = useTemplateRef<HTMLElement>('list')
const shown = ref(false)
const query = ref('')

const byKey = computed(() => new Map(props.options.map(option => [option.key, option])))
const groups = computed(() => addableGroups(props.options, props.modelValue, query.value))
const optionOf = (key: string) => byKey.value.get(key)
const pinning = computed(() => props.pinned !== null)
const heldKeys = computed(() => props.options.filter(option => option.held).map(option => option.key))
// The shown columns as the table holds them: held, pinned, the rest.
const ordered = computed(() => pinnedOrder(props.modelValue, props.pinned ?? [], heldKeys.value))
const isPinned = (key: string) => ordered.value.pinned.includes(key)
const pinFull = (key: string) => !isPinned(key) && ordered.value.pinned.length >= props.maxPinned
const boundsOf = (index: number) => pinnedBounds(index, ordered.value.held, ordered.value.pinned.length, ordered.value.keys.length)
// The button goes with what it reset: the focus stays in the panel.
function onReset() {
  emit('reset')
  search.value?.focus({ preventScroll: true })
}
function clampedMove(index: number, by: number): string[] {
  const [low, high] = boundsOf(index)
  const to = Math.max(low, Math.min(high, index + by))
  return movedColumn(ordered.value.keys, index, to - index)
}
function nameOf(key: string): string {
  const option = optionOf(key)
  if (!option) return key
  return option.group ? `${option.group} ${option.label}` : option.label
}
function addName(option: ColumnPickerOption): string {
  const name = option.group ? `Add ${option.group} ${option.label}` : `Add ${option.label}`
  return option.note ? `${name}, ${option.note}` : name
}

const anchored = useAnchoredPopover({
  anchor: () => trigger.value,
  popover,
  align: 'end',
  minHeight: 160,
  inside: () => [root.value],
  onDismiss: () => close(),
})

// What opened the panel, a pointer or the keyboard: the focus goes back to the button as it came.
let openedBy: InputModality | null = null

function open() {
  if (shown.value) return
  openedBy = lastInputModality()
  shown.value = true
  void nextTick(() => {
    if (!shown.value) return
    anchored.show()
    search.value?.focus({ preventScroll: true })
  })
}

function close(refocus = false) {
  if (!shown.value) return
  // Before anything hides: what has the focus in it says how it goes back.
  const quiet = returnsQuietly(openedBy, document.activeElement)
  shown.value = false
  query.value = ''
  anchored.hide()
  if (refocus && trigger.value) returnFocus(trigger.value, quiet)
}

function onEscape(event: KeyboardEvent) {
  if (!shown.value) return
  event.preventDefault()
  close(true)
}

function update(keys: string[]) {
  emit('update:modelValue', keys)
  void nextTick(() => anchored.place())
}

// The panel is on the top layer: the lifted row goes in it, above the page.
const reorder = useReorder({
  container: list,
  handle: '.ik-column-picker__grip',
  onMove: (from, to) => update(clampedMove(from, to - from)),
  label: index => nameOf(ordered.value.keys[index] ?? ''),
})

function move(index: number, by: number, tool: 'up' | 'down') {
  const key = ordered.value.keys[index]
  update(clampedMove(index, by))
  // The same button of the moved row, or the other one where it reached an end.
  void nextTick(() => {
    const row = popover.value?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key ?? '')}"]`)
    const same = row?.querySelector<HTMLButtonElement>(`[data-tool="${tool}"]`)
    const other = row?.querySelector<HTMLButtonElement>(`[data-tool="${tool === 'up' ? 'down' : 'up'}"]`)
    ;(same && !same.disabled ? same : other)?.focus({ preventScroll: true })
  })
}

function remove(index: number) {
  const key = ordered.value.keys[index]
  if (key !== undefined && isPinned(key)) emit('update:pinned', ordered.value.pinned.filter(one => one !== key))
  update(ordered.value.keys.filter((_key, at) => at !== index))
  void nextTick(() => search.value?.focus({ preventScroll: true }))
}

// A press on a pin toggle: pinned or unpinned, the focus staying on it as its row moves.
function pin(key: string) {
  if (pinFull(key)) return
  const next = togglePin(ordered.value.keys, ordered.value.pinned, heldKeys.value, key, !isPinned(key), props.maxPinned)
  emit('update:pinned', next.pinned)
  update(next.keys)
  void nextTick(() => {
    popover.value?.querySelector<HTMLButtonElement>(`[data-key="${CSS.escape(key)}"] [data-tool="pin"]`)?.focus({ preventScroll: true })
  })
}

function add(option: ColumnPickerOption) {
  update([...ordered.value.keys, option.key])
  void nextTick(() => search.value?.focus({ preventScroll: true }))
}
</script>

<style>
.ik-column-picker {
  display: inline-flex;
}

/* The same pill as SelectChip's button, so the two sit side by side in a
   toolbar without differing; its padding mirrored, the icon leading where
   SelectChip's chevron trails. */
.ik-column-picker__button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  height: 28px;
  margin: 0;
  padding: 0 11px 0 9px;
  border: 1px solid rgba(255, 255, 255, .1);
  border-radius: 999px;
  background: rgba(255, 255, 255, .045);
  color: var(--color-text-strong);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .15s, border-color .15s;
}

.ik-column-picker__button svg {
  width: 14px;
  height: 14px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-column-picker__button:hover {
    border-color: rgba(255, 255, 255, .18);
    background: rgba(255, 255, 255, .075);
  }

  .ik-column-picker__row:hover {
    background: rgba(255, 255, 255, .05);
  }

  .ik-column-picker__tool:hover:not(:disabled) {
    background: rgba(255, 255, 255, .08);
    color: var(--color-text-strong);
  }

  .ik-column-picker__add:hover,
  .ik-column-picker__reset:hover {
    background: rgba(255, 255, 255, .07);
  }
}

.ik-column-picker--open .ik-column-picker__button {
  border-color: rgba(255, 255, 255, .18);
  background: rgba(255, 255, 255, .075);
}

.ik-column-picker__button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
}

.ik-column-picker__panel {
  width: min(340px, calc(100vw - 16px));
}

.ik-column-picker__shown {
  margin: 0 0 4px;
  padding: 0;
  list-style: none;
}

.ik-column-picker__row {
  --ik-reorder-radius: 7px;
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 34px;
  padding: 0 4px 0 0;
  border-radius: 7px;
}

/* The row's handle: a press here drags it, a finger's at once (no scroll). */
.ik-column-picker__grip {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 28px;
  flex: none;
  color: var(--color-text-dim);
  cursor: grab;
  touch-action: none;
}

.ik-column-picker__grip svg {
  width: 14px;
  height: 14px;
}

.ik-column-picker__name {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.ik-column-picker__label,
.ik-column-picker__note {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-column-picker__badge {
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 14%, transparent);
  color: var(--color-brand, var(--color-text-muted));
  font-size: 11px;
  font-weight: 600;
  vertical-align: 1px;
}

/* 4.5:1 or more on its tint, as the main button's label (Button.vue). */
@supports (color: oklch(from red l c h)) {
  .ik-column-picker__badge {
    color: oklch(from var(--color-brand, var(--color-text-muted)) max(l, .705) c h);
  }
}

.ik-column-picker__note {
  color: var(--color-text-dim);
  font-size: 12px;
  line-height: 1.3;
}

.ik-column-picker__group {
  margin-left: 6px;
  color: var(--color-text-dim);
  font-size: 12px;
}

.ik-column-picker__tool {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}

.ik-column-picker__tool svg {
  width: 14px;
  height: 14px;
}

.ik-column-picker__tool:disabled {
  opacity: .3;
  cursor: default;
}

.ik-column-picker__tool:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: -2px;
}

.ik-column-picker__tool--spacer {
  cursor: default;
}

/* A held row (a list's Name) has no grip: its place is kept, empty. */
.ik-column-picker__grip--held {
  cursor: default;
}

.ik-column-picker__pin[aria-pressed="true"] {
  color: var(--color-brand, var(--color-text-strong));
}

.ik-column-picker__pin[aria-pressed="true"] svg path {
  fill: currentColor;
  fill-opacity: .3;
}

.ik-column-picker__pin[aria-disabled="true"] {
  opacity: .3;
  cursor: default;
}

/* A finger's target: the whole 44px square (WCAG 2.5.5), not the 28px glyph box. */
@media (pointer: coarse) {
  .ik-column-picker__pin {
    width: 44px;
    height: 44px;
  }
}

.ik-column-picker__search {
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  margin: 2px 0 6px;
  padding: 0 10px;
  border: 1px solid var(--color-border);
  border-radius: 7px;
  background: var(--color-surface-1);
  color: var(--color-text-strong);
  font: inherit;
  font-size: 14px;
}

.ik-column-picker__search:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: -1px;
}

.ik-column-picker__add,
.ik-column-picker__reset {
  width: 100%;
  border: 0;
  color: inherit;
  font: inherit;
  text-align: start;
}

.ik-column-picker__add svg,
.ik-column-picker__reset svg {
  width: 14px;
  height: 14px;
  flex: none;
  color: var(--color-text-muted);
}

.ik-column-picker__add:focus-visible,
.ik-column-picker__reset:focus-visible {
  background: rgba(255, 255, 255, .07);
  outline: none;
}

.ik-column-picker__heading {
  margin: 0;
}

.ik-column-picker__none {
  margin: 0;
  padding: 8px 10px;
  color: var(--color-text-dim);
}

.ik-column-picker .ik-popup__group,
.ik-column-picker__panel h3 {
  margin: 0;
}
</style>
