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
        <li v-for="(key, index) in modelValue" :key="key" class="ik-column-picker__row" :data-key="key" v-bind="reorder.item(index)">
          <span class="ik-column-picker__grip" aria-hidden="true" :title="dragLabel">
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
          <button type="button" class="ik-column-picker__tool" data-tool="up" :disabled="index === 0" :aria-label="`Move ${nameOf(key)} up`" @click="move(index, -1, 'up')">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
          <button type="button" class="ik-column-picker__tool" data-tool="down" :disabled="index === modelValue.length - 1" :aria-label="`Move ${nameOf(key)} down`" @click="move(index, 1, 'down')">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
          <button v-if="!optionOf(key)?.locked" type="button" class="ik-column-picker__tool" data-tool="remove" :aria-label="`Remove ${nameOf(key)}`" @click="remove(index)">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
          </button>
          <span v-else class="ik-column-picker__tool ik-column-picker__tool--spacer" aria-hidden="true" />
        </li>
      </ol>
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
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useReorder } from '../composables/useReorder'
import { lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import { addableGroups, movedColumn, type ColumnPickerOption } from './columnPicker'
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
}>(), {
  label: 'Columns',
  shownLabel: 'Shown',
  addLabel: 'Add a column',
  searchPlaceholder: 'Find a field',
  noMatchLabel: 'No field matches',
  allShownLabel: 'Every column is shown',
  dragLabel: 'Drag to move',
})
const emit = defineEmits<{ 'update:modelValue': [keys: string[]] }>()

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
  onMove: (from, to) => update(movedColumn(props.modelValue, from, to - from)),
  label: index => nameOf(props.modelValue[index] ?? ''),
})

function move(index: number, by: number, tool: 'up' | 'down') {
  const key = props.modelValue[index]
  update(movedColumn(props.modelValue, index, by))
  // The same button of the moved row, or the other one where it reached an end.
  void nextTick(() => {
    const row = popover.value?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key ?? '')}"]`)
    const same = row?.querySelector<HTMLButtonElement>(`[data-tool="${tool}"]`)
    const other = row?.querySelector<HTMLButtonElement>(`[data-tool="${tool === 'up' ? 'down' : 'up'}"]`)
    ;(same && !same.disabled ? same : other)?.focus({ preventScroll: true })
  })
}

function remove(index: number) {
  update(props.modelValue.filter((_key, at) => at !== index))
  void nextTick(() => search.value?.focus({ preventScroll: true }))
}

function add(option: ColumnPickerOption) {
  update([...props.modelValue, option.key])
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

  .ik-column-picker__add:hover {
    background: rgba(255, 255, 255, .07);
  }
}

.ik-column-picker--open .ik-column-picker__button {
  border-color: rgba(255, 255, 255, .18);
  background: rgba(255, 255, 255, .075);
}

.ik-column-picker__button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 40%, transparent);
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
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 16%, transparent);
  color: var(--color-brand, var(--color-text-muted));
  font-size: 11px;
  font-weight: 600;
  vertical-align: 1px;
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

.ik-column-picker__add {
  width: 100%;
  border: 0;
  color: inherit;
  font: inherit;
  text-align: start;
}

.ik-column-picker__add svg {
  width: 14px;
  height: 14px;
  flex: none;
  color: var(--color-text-muted);
}

.ik-column-picker__add:focus-visible {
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
