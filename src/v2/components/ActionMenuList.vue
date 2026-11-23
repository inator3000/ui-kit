<template>
  <div
    :id="id"
    ref="list"
    class="ik-action-menu__list"
    role="menu"
    :aria-label="label || undefined"
    :data-modality="pointer ? 'pointer' : undefined"
    @keydown="onKeydown"
  >
    <template v-for="segment in segments" :key="segment.key">
      <div v-if="segment.region" ref="region" class="ik-action-menu__region" role="none">
        <ActionMenuEntry
          v-for="row in segment.rows"
          :key="row.key"
          :row="row"
          :glyphs="glyphs"
          :flyout="flyout"
          :expanded="expanded"
          :controls="controls"
          @choose="choose"
          @back="emit('back')"
        />
      </div>
      <template v-else>
        <ActionMenuEntry
          v-for="row in segment.rows"
          :key="row.key"
          :row="row"
          :glyphs="glyphs"
          :flyout="flyout"
          :expanded="expanded"
          :controls="controls"
          @choose="choose"
          @back="emit('back')"
        />
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
// The rows of an `ActionMenu`, in its popover or its phone sheet: the
// `role="menu"` with a `menuitem` per action (a `<button>`, or an `<a>` for
// one with `to`; a `menuitemradio` with a check for one with `checked`; a
// `badge` at the row's end), a
// `separator` for a divider, a heading over a group. An
// item with `children` is a `menuitem` with `aria-haspopup="menu"` and a
// chevron at its end; inside its submenu the first row is Back (a ‹ and
// the menu's `backLabel`) with a line under it. The keyboard moves among
// the enabled items: ArrowDown and ArrowUp (wrapping), Home and End;
// Enter and Space choose the focused one, and on a submenu's row, as
// ArrowRight does, go into it; ArrowLeft is Back; Escape and Tab are the
// menu's (`close`: Escape inside a submenu goes back a level). A disabled
// item is skipped, as the root's sheet skipped it.
//
// `flyout`: the submenus open beside the menu instead (`ActionMenu`'s
// `submenu="flyout"`): a submenu's row says whether its flyout is open
// (`aria-expanded`, and `aria-controls` the flyout's menu while it is),
// and stays lit while it is (`expanded`, its row key). The keys are the
// same; the owner tells the levels apart.
//
// `pointer`: the menu was opened with a click or a tap, so the row focus
// lands on is not lit as the keyboard's until a key is pressed in the
// menu (`keyboard`); a modifier on its own (Shift, Control) is not one.
// Chromium keeps `:focus-visible` on a row focused by a
// script after a click on a button that was already focused from the
// keyboard (an Escape had put focus back on it), so `:focus-visible` alone
// does not tell the two apart.
//
// A label too long for the row (a workspace's 80-character name) is cut
// with an ellipsis and says itself whole in a tooltip (`vCutTitle`).
//
// `region`: the keys of a run of rows that scroll on their own inside the
// menu (AppAccount's long workspace list), so the rows after them stay in
// view. The keyboard goes through them as through any other rows.
import { computed, useTemplateRef } from 'vue'
import { isModifierOnly } from '../modality'
import ActionMenuEntry from './ActionMenuEntry.vue'
import { hasSubmenu, type ActionMenuRow } from './actionMenu'

type ItemRow = Extract<ActionMenuRow, { kind: 'item' }>

const props = defineProps<{
  id: string
  rows: readonly ActionMenuRow[]
  /** The menu's name, when nothing else labels it (the sheet's title does). */
  label?: string
  /** Opened by a pointer, and no key pressed since: the focused row shows no ring. */
  pointer?: boolean
  /** Submenus open beside the menu: their rows carry `aria-expanded`. */
  flyout?: boolean
  /** The row key whose flyout is open. */
  expanded?: string | null
  /** The id of that flyout's menu. */
  controls?: string
  /** Row keys, one run of them, that scroll on their own. */
  region?: readonly string[]
}>()
const emit = defineEmits<{
  /**
   * A row was chosen, its submenu's row as well (the owner goes into it);
   * `navigate` follows its route, for one with `to`, and must be called
   * inside the click.
   */
  choose: [row: ItemRow, navigate?: () => void]
  /** The Back row, or ArrowLeft: up a level. */
  back: []
  /** Escape, or Tab (`byTab`): the menu closes (or, for Escape in a submenu, goes back) and focus returns to its trigger. */
  close: [byTab: boolean]
  /** A key was pressed in the menu: its focus is the keyboard's from now on. */
  keyboard: []
}>()

const list = useTemplateRef<HTMLElement>('list')
// When one item has a glyph, every item keeps its place: a row without one
// (thinginator's "New workspace" under Settings' cog) has an empty box, so
// the labels stand in one column. A menu with no glyphs has no boxes.
const glyphs = computed(() => props.rows.some(row => row.kind === 'item' && row.item.icon))

// The rows in runs: the `region`'s in a box of their own, the rest as they are.
const segments = computed(() => {
  const inRegion = new Set(props.region ?? [])
  const runs: { key: string; region: boolean; rows: ActionMenuRow[] }[] = []
  for (const row of props.rows) {
    const region = inRegion.has(row.key)
    const last = runs.at(-1)
    if (last && last.region === region) last.rows.push(row)
    else runs.push({ key: `${row.key}~run`, region, rows: [row] })
  }
  return runs
})
const region = useTemplateRef<HTMLElement[]>('region')

/** The items the keyboard can land on, in order. */
function items(): HTMLElement[] {
  return [...(list.value?.querySelectorAll<HTMLElement>(':is([role="menuitem"], [role="menuitemradio"]):not(:disabled)') ?? [])]
}

function focusAt(index: number) {
  const all = items()
  if (!all.length) return
  const target = all[((index % all.length) + all.length) % all.length]
  target?.focus({ preventScroll: true })
  target?.scrollIntoView?.({ block: 'nearest' })
}

// RouterLink's `navigate` prevents the click's default and pushes the route;
// it must run inside the click, so it is handed up as is (the owner closes
// first, then follows it). A modified click on a link is the browser's: a
// new tab, not the menu's choice.
function choose(row: ItemRow, event: MouseEvent, navigate?: (event: MouseEvent) => unknown) {
  if (row.item.disabled) return
  if (navigate && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return
  emit('choose', row, navigate ? () => { void navigate(event) } : undefined)
}

function rowOf(element: HTMLElement | null): ItemRow | undefined {
  const key = element?.dataset.row
  return props.rows.find((row): row is ItemRow => row.kind === 'item' && row.key === key)
}

function onKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || isModifierOnly(event)) return
  if (props.pointer) emit('keyboard')
  const all = items()
  const current = all.indexOf(document.activeElement as HTMLElement)
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      focusAt(current < 0 ? 0 : current + 1)
      return
    case 'ArrowUp':
      event.preventDefault()
      focusAt(current < 0 ? -1 : current - 1)
      return
    case 'Home':
      event.preventDefault()
      focusAt(0)
      return
    case 'End':
      event.preventDefault()
      focusAt(-1)
      return
    case 'ArrowRight': {
      const row = rowOf(event.target as HTMLElement | null)
      if (row && hasSubmenu(row.item) && !row.item.disabled) {
        event.preventDefault()
        emit('choose', row)
      }
      return
    }
    case 'ArrowLeft':
      event.preventDefault()
      emit('back')
      return
    case ' ': {
      // A button answers Space itself; a link does not.
      const target = event.target as HTMLElement | null
      if (target?.matches('a[role="menuitem"]')) {
        event.preventDefault()
        target.click()
      }
      return
    }
    case 'Escape':
      event.preventDefault()
      event.stopPropagation()
      emit('close', false)
      return
    case 'Tab':
      emit('close', true)
      return
    default:
  }
}

defineExpose({
  /** Focus the first enabled item, past a submenu's Back row (ArrowDown or Enter on the trigger, a click, going into a submenu). */
  focusFirst: () => {
    const all = items()
    const first = all.findIndex(element => !element.hasAttribute('data-back'))
    focusAt(first < 0 ? 0 : first)
  },
  /** Focus the last enabled item (ArrowUp on the trigger). */
  focusLast: () => focusAt(-1),
  /** Focus the row with this key (the submenu's row, back from it); the first item when it is not there. */
  focusRow: (key: string) => {
    const all = items()
    const at = all.findIndex(element => element.dataset.row === key)
    focusAt(at < 0 ? 0 : at)
  },
  /**
   * Scroll the `region` so the row with this key is in its view, near its
   * middle, the top on a whole row (so the cut one at the foot is a half,
   * not a sliver); the menu itself does not move.
   */
  revealInRegion: (key: string) => {
    const box = region.value?.[0]
    const target = box?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`)
    if (!box || !target) return
    const top = target.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    const height = target.offsetHeight
    if (top < box.scrollTop || top + height > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, Math.round((top - (box.clientHeight - height) / 2) / height) * height)
    }
  },
})
</script>
