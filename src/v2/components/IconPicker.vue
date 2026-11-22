<template>
  <span ref="root" class="ik-icon-picker" @keydown.esc="onEscape" @focusout="onFocusout">
    <Button
      class="ik-icon-picker__button"
      :size="size"
      :disabled="disabled"
      :aria-label="`${label}: ${shownName}`"
      :aria-expanded="shown"
      :aria-controls="shown ? panelId : undefined"
      aria-haspopup="dialog"
      @click="shown ? close(true) : open()"
    >
      <template #icon>
        <span class="ik-icon-picker__current">
          <IconGlyph v-if="current" :value="current" />
          <span v-else class="ik-icon-picker__none" />
        </span>
      </template>
      {{ shownName }}<span class="ik-icon-picker__chevron" aria-hidden="true"><component :is="icons.expand" /></span>
    </Button>
    <div
      v-if="shown"
      :id="panelId"
      ref="popover"
      class="ik-popup ik-icon-picker__panel"
      popover="manual"
      role="dialog"
      :aria-label="label"
    >
      <SearchInput
        ref="search"
        v-model="query"
        size="small"
        :placeholder="searchLabel"
        :aria-label="searchLabel"
        @keydown.down.prevent="focusCell(activeIndex)"
      />
      <div
        ref="grid"
        class="ik-icon-picker__grid"
        role="group"
        :aria-label="gridLabel"
        @keydown="onGridKeydown"
      >
        <button
          v-for="(name, index) in found"
          :key="name"
          type="button"
          class="ik-icon-picker__cell"
          :class="{ 'ik-icon-picker__cell--on': chosen?.kind === 'icon' && chosen.name === name }"
          :aria-pressed="chosen?.kind === 'icon' && chosen.name === name"
          :aria-label="iconLabel(name)"
          :title="iconLabel(name)"
          :tabindex="index === activeIndex ? 0 : -1"
          :data-name="name"
          @focus="active = name"
          @click="pick(name)"
        >
          <component :is="icons[name]" />
        </button>
        <p v-if="!found.length" class="ik-icon-picker__nothing">{{ emptyLabel }}</p>
      </div>
      <div class="ik-icon-picker__foot">
        <label v-if="allowEmoji" class="ik-icon-picker__emoji">
          <span>{{ emojiLabel }}</span>
          <TextInput
            v-model="emoji"
            class="ik-icon-picker__emoji-input"
            size="small"
            :maxlength="ICON_VALUE_MAX"
            :aria-label="emojiName"
            :aria-invalid="emojiProblem ? 'true' : undefined"
            :placeholder="emojiPlaceholder"
            autocomplete="off"
            @keydown.enter.prevent="close(true)"
          />
          <span v-if="emojiProblem" class="ik-icon-picker__problem" role="status">{{ emojiProblem }}</span>
        </label>
        <Button size="small" variant="quiet" :disabled="modelValue == null" @click="pick(null)">{{ defaultLabel }}</Button>
      </div>
    </div>
  </span>
</template>

<script setup lang="ts">
// The icon of a thing of the user's own (a dashboard card, a category): a
// button showing the icon it draws now, its own or the `defaultIcon` the
// thing draws without one, and that icon's name ("Default" while it has
// none). Pressing it opens the kit's popup panel (`popup.css`) as a
// non-modal `role="dialog"` on the top layer under the button's start
// (`useAnchoredPopover`: above where the room below is short, kept inside
// the viewport): a search by name ("wrench" finds Maintenance, a drawing's
// own name too), the registry's subjects in a grid of 36px cells
// (`pickerIcons`: once per drawing, controls such as close and drag left
// out, `suggested` first), an emoji of one's own, and Default to go back
// to `defaultIcon`. The value is a name from `icons`, one emoji, or null.
//
// It opens with focus in the search, or, for a coarse pointer (a finger),
// on the chosen icon, so no on-screen keyboard covers the grid. A pick
// closes the panel and gives focus back to the button; an emoji
// applies as soon as the field holds exactly one, and Enter there closes.
// Escape closes the panel alone (it never reaches a dialog the picker sits
// in) and refocuses the button; a press outside or focus leaving closes it.
// The grid is one Tab stop (the chosen icon, or the first): the arrows move
// by a cell and by a row, Home and End to its ends, ArrowDown from the
// search goes into it and ArrowUp from its first row back. The panel is in
// the page only while open, so a closed picker adds no second dialog.
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import { icons, type IconName } from '../icons/icons'
import { ICON_VALUE_MAX, iconLabel, isEmoji, pickerIcons, resolveIcon, searchIcons } from '../icons/pick'
import Button from './Button.vue'
import IconGlyph from './IconGlyph.vue'
import SearchInput from './SearchInput.vue'
import TextInput from './TextInput.vue'
import '../styles/popup.css'

const props = withDefaults(defineProps<{
  /** What the thing draws without an icon of its own; null: nothing. */
  defaultIcon?: IconName | null
  /** The names offered; without it, every subject in the registry. */
  names?: readonly IconName[]
  /** Offered first, in this order (the ones this kind of thing is likely about). */
  suggested?: readonly IconName[]
  /** The "Or an emoji" field. */
  allowEmoji?: boolean
  disabled?: boolean
  /** As a TextInput's: medium 36px, small 30px, so it lines up with the fields beside it. */
  size?: 'small' | 'medium'
  /** The control's name: the panel's, and the button's before the icon's ("Icon: Camera"). */
  label?: string
  searchLabel?: string
  gridLabel?: string
  emptyLabel?: string
  emojiLabel?: string
  /** The emoji field's own name, and the button's word while an emoji is chosen. */
  emojiName?: string
  emojiPlaceholder?: string
  /** Under the emoji field while it holds something other than one emoji. */
  emojiProblemLabel?: string
  defaultLabel?: string
}>(), {
  defaultIcon: null,
  names: undefined,
  suggested: () => [],
  allowEmoji: true,
  disabled: false,
  size: 'medium',
  label: 'Icon',
  searchLabel: 'Find an icon',
  gridLabel: 'Icons',
  emptyLabel: 'No icon is called that',
  emojiLabel: 'Or an emoji',
  emojiName: 'Emoji',
  emojiPlaceholder: '🔧',
  emojiProblemLabel: 'One emoji',
  defaultLabel: 'Default',
})
const model = defineModel<string | null>({ default: null })
const modelValue = computed(() => model.value)

const panelId = useId()
const root = useTemplateRef<HTMLElement>('root')
const popover = useTemplateRef<HTMLElement>('popover')
const search = useTemplateRef<InstanceType<typeof SearchInput>>('search')
const grid = useTemplateRef<HTMLElement>('grid')

const shown = ref(false)
const query = ref('')
const emoji = ref('')
const active = ref<IconName | null>(null)

const chosen = computed(() => {
  const resolved = resolveIcon(model.value)
  if (resolved?.kind === 'emoji' && !props.allowEmoji) return null
  return resolved
})
/** What the button draws: the thing's own icon, else its default. */
const current = computed(() => (chosen.value?.kind === 'emoji' ? chosen.value.text : chosen.value?.name ?? props.defaultIcon))
const shownName = computed(() => {
  if (!chosen.value) return props.defaultLabel
  return chosen.value.kind === 'icon' ? iconLabel(chosen.value.name) : props.emojiName
})
const offered = computed(() => pickerIcons({ names: props.names, suggested: props.suggested }))
const found = computed(() => searchIcons(query.value, offered.value))
/** The grid's one Tab stop: the cell last focused, else the chosen icon, else the first. */
const activeIndex = computed(() => {
  for (const name of [active.value, chosen.value?.kind === 'icon' ? chosen.value.name : null]) {
    const index = name ? found.value.indexOf(name) : -1
    if (index >= 0) return index
  }
  return 0
})
const emojiProblem = computed(() => (emoji.value.trim() && !isEmoji(emoji.value) ? props.emojiProblemLabel : ''))

function button(): HTMLElement | null {
  return root.value?.querySelector<HTMLElement>('.ik-icon-picker__button') ?? null
}

const anchored = useAnchoredPopover({
  anchor: button,
  popover,
  align: 'start',
  minHeight: 220,
  inside: () => [root.value],
  onDismiss: () => close(),
})

// What opened the panel, a pointer or the keyboard: the focus goes back to the button as it came.
let openedBy: InputModality | null = null

function open() {
  if (shown.value || props.disabled) return
  openedBy = lastInputModality()
  shown.value = true
  active.value = null
  emoji.value = chosen.value?.kind === 'emoji' ? chosen.value.text : ''
  void nextTick(() => {
    if (!shown.value) return
    anchored.show()
    // A finger came for the grid: the search's keyboard would rise over it.
    if (window.matchMedia?.('(pointer: coarse)').matches) focusCell(activeIndex.value)
    else search.value?.focus()
  })
}

/** Closes the panel; `refocus` puts focus back on the button (a pick, Escape, Enter). */
function close(refocus = false) {
  if (!shown.value) return
  // Before anything hides: what has the focus in it says how it goes back.
  const quiet = returnsQuietly(openedBy, document.activeElement)
  anchored.hide()
  shown.value = false
  query.value = ''
  const trigger = button()
  if (refocus && trigger) returnFocus(trigger, quiet)
}

function pick(value: IconName | null) {
  close(true)
  if (value !== model.value) model.value = value
}

// Only while open, and only this picker's: a dialog around it keeps its
// Escape for itself (the native close request is the keydown's default).
function onEscape(event: KeyboardEvent) {
  if (!shown.value) return
  event.preventDefault()
  event.stopPropagation()
  close(true)
}

function onFocusout(event: FocusEvent) {
  const to = event.relatedTarget as Node | null
  if (!shown.value || !to || root.value?.contains(to)) return
  close()
}

function cells(): HTMLElement[] {
  return [...(grid.value?.querySelectorAll<HTMLElement>('.ik-icon-picker__cell') ?? [])]
}

function focusCell(index: number) {
  const all = cells()
  const target = all[Math.max(0, Math.min(index, all.length - 1))]
  target?.focus({ preventScroll: true })
  target?.scrollIntoView?.({ block: 'nearest' })
}

/** Cells on the grid's first line: as many as stand level with the first. */
function columns(all: HTMLElement[]): number {
  const top = all[0]?.offsetTop
  const count = all.findIndex(cell => cell.offsetTop !== top)
  // No layout (a test's DOM): every cell at 0, so one line of them all.
  return count < 0 ? all.length || 1 : count
}

function onGridKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const all = cells()
  const index = all.indexOf(document.activeElement as HTMLElement)
  if (index < 0) return
  const width = columns(all)
  switch (event.key) {
    case 'ArrowRight':
      focusCell(index + 1)
      break
    case 'ArrowLeft':
      focusCell(index - 1)
      break
    case 'ArrowDown':
      if (index + width < all.length) focusCell(index + width)
      break
    case 'ArrowUp':
      if (index - width >= 0) focusCell(index - width)
      else search.value?.focus()
      break
    case 'Home':
      focusCell(0)
      break
    case 'End':
      focusCell(all.length - 1)
      break
    default:
      return
  }
  event.preventDefault()
}

watch(emoji, (text) => {
  if (isEmoji(text) && text.trim() !== model.value) model.value = text.trim()
})
watch(found, () => {
  active.value = null
  void nextTick(() => { if (shown.value) anchored.place() })
})
watch(() => props.disabled, (off) => { if (off) close() })

defineExpose({ open, close })
</script>

<style>
.ik-icon-picker {
  display: inline-flex;
}

/* A form control: as tall as the text field beside it, on its radius
   (control.css: 36px on 9px; small, 30px on 8px), not a button's 32 and 28
   that sat 4px short of a Title field. */
.ik-icon-picker__button.ik-button--medium {
  --ik-button-height: 36px;
  --ik-button-radius: 9px;
}

.ik-icon-picker__button.ik-button--small {
  --ik-button-height: 30px;
  --ik-button-radius: 8px;
}

.ik-icon-picker__current {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
}

.ik-icon-picker__current svg {
  width: 100%;
  height: 100%;
}

.ik-icon-picker__none {
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  border: 1.5px dashed var(--color-text-muted);
  border-radius: 4px;
}

.ik-icon-picker__chevron {
  display: inline-flex;
  width: 14px;
  height: 14px;
  margin-left: 6px;
  color: var(--color-text-muted);
}

.ik-icon-picker__chevron svg {
  width: 100%;
  height: 100%;
}

.ik-popup.ik-icon-picker__panel {
  width: min(320px, calc(100vw - 16px));
  padding: 8px;
}

.ik-icon-picker__panel:popover-open {
  display: grid;
  gap: 8px;
}

.ik-icon-picker__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(36px, 1fr));
  gap: 2px;
  max-height: 196px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.ik-icon-picker__cell {
  display: grid;
  place-items: center;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: none;
  color: var(--color-text);
  cursor: pointer;
}

.ik-icon-picker__cell svg {
  width: 20px;
  height: 20px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-icon-picker__cell:hover {
    background: rgba(255, 255, 255, .07);
  }
}

.ik-icon-picker__cell:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: -2px;
}

.ik-icon-picker__cell--on {
  background: color-mix(in srgb, var(--color-brand) 22%, transparent);
  color: var(--color-text-strong);
}

.ik-icon-picker__nothing {
  grid-column: 1 / -1;
  margin: 0;
  padding: 12px 4px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.ik-icon-picker__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--color-border);
}

.ik-icon-picker__emoji {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: var(--color-text-muted);
  font-size: 13px;
}

.ik-icon-picker__emoji-input {
  width: 64px;
}

/* The emoji at the size it is judged at, not the 13px of the text. */
.ik-icon-picker__emoji-input input {
  font-size: 18px;
  text-align: center;
}

.ik-icon-picker__problem {
  color: var(--color-danger);
  font-size: 12px;
}
</style>
