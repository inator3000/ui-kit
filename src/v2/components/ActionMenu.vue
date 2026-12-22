<template>
  <span ref="root" class="ik-action-menu" :class="{ 'ik-action-menu--open': shown, 'ik-action-menu--chevron': trailingChevron }" @focusout="onFocusout">
    <Button
      ref="trigger"
      v-cut-title="label && !title ? (trailingChevron ? '.ik-action-menu__trigger-text' : '.ik-button__label') : false"
      class="ik-action-menu__trigger"
      :class="{ 'ik-action-menu__trigger--chevron': trailingChevron }"
      :variant="variant"
      :size="size"
      :shape="shape"
      :disabled="disabled"
      :icon-only="!label"
      :aria-label="label ? undefined : ariaLabel"
      :aria-describedby="describedBy || undefined"
      :title="title || undefined"
      aria-haspopup="menu"
      :aria-expanded="shown"
      :aria-controls="menuId"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <template v-if="!trailingChevron || $slots.icon" #icon>
        <slot name="icon">
          <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="3" r="1.5" fill="currentColor" /><circle cx="8" cy="8" r="1.5" fill="currentColor" /><circle cx="8" cy="13" r="1.5" fill="currentColor" /></svg>
        </slot>
      </template>
      <template v-if="trailingChevron">
        <span class="ik-action-menu__trigger-text">{{ label }}</span>
        <span class="ik-action-menu__trigger-chevron" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
      </template>
      <template v-else>{{ label }}</template>
    </Button>
    <div
      v-if="!sheet"
      ref="popover"
      class="ik-popup ik-action-menu__menu"
      :style="{ '--ik-action-menu-trigger-width': triggerWidth ? `${triggerWidth}px` : undefined }"
      popover="manual"
      @pointermove="onHover(0, $event)"
      @focusin="onFocusin(0, $event)"
    >
      <ActionMenuList
        ref="list"
        :id="menuId"
        :rows="rows"
        :label="level.parent?.label ?? ariaLabel"
        :pointer="byPointer"
        :flyout="flyoutMode"
        :expanded="flyTrail[0] ?? null"
        :controls="flyoutId(0)"
        @choose="(row, navigate) => choose(row, navigate, 0)"
        @back="onBack(0)"
        @close="byTab => closeFromKeyboard(byTab, 0)"
        @keyboard="byPointer = false"
      />
    </div>
    <dialog
      v-else
      ref="dialog"
      class="ik-sheet ik-action-menu__sheet"
      :class="{ 'ik-sheet--open': sheetIn, 'ik-action-menu__sheet--open': sheetIn }"
      :aria-labelledby="titleId"
      @cancel="onCancel"
      @close="onClose"
      @pointerdown="onPointerdown"
      @click="onClick"
    >
      <div ref="panel" class="ik-sheet__panel ik-action-menu__panel">
        <h2 :id="titleId" class="ik-sheet__title ik-action-menu__title">{{ ariaLabel }}</h2>
        <ActionMenuList
          ref="list"
          :id="menuId"
          :rows="rows"
          :label="level.parent?.label"
          :pointer="byPointer"
          @choose="choose"
          @back="onBack(0)"
          @close="byTab => closeFromKeyboard(byTab, 0)"
          @keyboard="byPointer = false"
        />
        <div class="ik-action-menu__divider" role="presentation" />
        <button type="button" class="ik-sheet__cancel ik-action-menu__cancel" @click="close()">{{ cancelLabel }}</button>
      </div>
    </dialog>
    <div
      v-for="(submenu, place) in flyouts"
      :key="submenu.key"
      :ref="element => setFlyout(place, element as HTMLElement | null)"
      class="ik-popup ik-action-menu__menu ik-action-menu__flyout"
      popover="manual"
      @pointermove="onHover(place + 1, $event)"
      @focusin="onFocusin(place + 1, $event)"
    >
      <ActionMenuList
        :ref="list => setFlyoutList(place, list as InstanceType<typeof ActionMenuList> | null)"
        :id="flyoutId(place)"
        :rows="submenu.rows"
        :label="submenu.parent.label"
        :pointer="byPointer"
        flyout
        :expanded="flyTrail[place + 1] ?? null"
        :controls="flyoutId(place + 1)"
        @choose="(row, navigate) => choose(row, navigate, place + 1)"
        @back="onBack(place + 1)"
        @close="byTab => closeFromKeyboard(byTab, place + 1)"
        @keyboard="byPointer = false"
      />
    </div>
  </span>
</template>

<script setup lang="ts">
// A button that opens a menu of what can be done to the thing beside it: a
// ⋮ at a row's end, in a page header, in a card's header; or a labelled one
// ("Export"). The trigger is the kit's `Button` (`variant`, `size`, `#icon`;
// a ⋮ and `aria-label` "Actions" by default; `label` gives it words
// instead). The menu is a popover of the kit's list panel (`popup.css`)
// under the button's right end, 4px below it, 160px wide at the least,
// rows 34px, a danger row red, a disabled one dimmed, a heading over a
// group and a line for a divider. It flips above the button where the
// screen below is short, slides left to stay inside the viewport, and
// closes when its button scrolls out of sight (`useAnchoredPopover`, the
// placing every anchored popover of the kit shares). On the top layer, so
// it opens inside a `Modal` and nothing clips it. `align="start"` puts it
// under the button's left end instead (a wide trigger at a nav's start).
// A row's label too long for the menu is cut with an ellipsis, never
// scrolled sideways, and says itself whole in a tooltip; so does a cut
// `label` on the button. `--ik-action-menu-trigger-width` on the menu is
// the button's width while it is open (`min-width` for a menu as wide as
// its button at the least).
//
// A menu for the keyboard: Enter, Space or ArrowDown on the button opens
// it with the first item focused (ArrowUp, the last; the arrows only with
// the focus from the keyboard, see `focusedByKeyboard`); arrows move among the
// items, wrapping, Home and End to the ends; Enter or Space chooses;
// Escape closes it and puts focus back on the button; Tab closes it and
// moves on. A click outside closes it. Choosing closes the menu first, so
// focus is back on the button before the application reacts (a
// `ConfirmDialog` it opens then takes focus from there), then `select` is
// emitted with the key and the item, and the item's own `onSelect` runs.
// Opened with a click or a tap, focus is on the first item all the same
// (the arrows go on from there) but the row is not lit or ringed until a
// key is pressed in the menu: the ring is the keyboard's.
//
// An item with `children` is a submenu ("Mark as" → Wanted, Gone): its
// row has `aria-haspopup="menu"` and a chevron at its end. By default
// (`submenu="flyout"`) its children open beside the menu, which stays
// shown: a second list panel, the same rows, 4px right of the menu's
// panel with its first row level with the submenu's row (the panel's 6px
// padding and 1px border above it), on the left of the menu where the
// right has no room (the roomier side, slid inside, when neither has),
// moved up to stay 8px inside the viewport and never taller than it. It
// opens under the mouse after 150ms on the row, and at once on a click,
// Enter, Space or ArrowRight (those put focus on its first child); the
// row stays lit and says `aria-expanded="true"` while it is open, and the
// flyout is a `role="menu"` named after it. The mouse may cross other rows
// on its way into the flyout: while it heads for it (inside the triangle
// from where it was to the flyout's near corners) the flyout waits 300ms
// before it gives way to the row under it. ArrowLeft or Escape in a
// flyout close it with focus on its row again; Escape closes the
// innermost flyout first, then the menu; Tab closes everything. A child
// chosen closes the menu and its flyouts and emits `select` with the
// child's key. A child with children of its own opens a flyout beside
// its flyout the same way.
//
// `submenu="drill"` shows the children in the same panel instead,
// drilled in: a Back row (‹ and `backLabel`) and a line over them, focus
// on the first child. Back, ArrowLeft or Escape go up a level with focus
// on the submenu's row again (Escape at the top closes, Tab closes from
// any level); the popover is placed again for the new rows. The phone's
// sheet always drills in. The menu opens at the top level each time.
//
// On a phone (767px and under) the menu is an action sheet instead, as the
// root's was: a native `<dialog>` at the bottom of the screen (`sheet.css`,
// the sheet every list of the kit opens on a phone) titled with
// the menu's name, each action a 48px row and a Cancel row last; a tap on
// the scrim, Cancel or Escape slides it out, and the browser gives focus
// back to the button as it closes. A choice closes the dialog at once
// instead (no slide: the action is what matters now), so that focus is on
// the button before `select` is emitted, as in the popover; a dialog the
// application opens on it then records the button as its opener and
// returns focus there, not to a row inside a closed sheet.
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import { naturalHeight, useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useDialog } from '../composables/useDialog'
import { useMediaQuery } from '../composables/useMediaQuery'
import { focusedByKeyboard, lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { vCutTitle } from '../cutTitle'
import Button from './Button.vue'
import ActionMenuList from './ActionMenuList.vue'
import { actionMenuLevel, actionMenuSubmenus, flyoutPlacement, hasSubmenu, headingInto, type ActionMenuItem, type ActionMenuOption, type ActionMenuRow } from './actionMenu'
import '../styles/popup.css'
import '../styles/sheet.css'

const props = withDefaults(defineProps<{
  options: readonly ActionMenuOption[]
  /** The menu's name, and the ⋮ button's: "Thing actions". The sheet's title on a phone. */
  ariaLabel?: string
  /** Words on the button instead of the ⋮ alone; the `#icon` then stands before them. */
  label?: string
  /**
   * A labelled trigger that opens a choice ("Session 12 ⌄", "Tracker · Jordan
   * ⌄"): a chevron after the words instead of the ⋮ before them (an `#icon`
   * still stands before them when given). The words are cut with "…" and the
   * chevron stays; the whole label is then the button's tooltip.
   */
  chevron?: boolean
  /**
   * The button's tooltip ("Add page" on a + alone): on the button, not on
   * the menu's rows. Without it a label cut short says itself whole there.
   */
  title?: string
  /**
   * The button's look; `soft` as any other secondary action, `quiet` at a
   * row's end, `ghost` for a labelled trigger in a heading or a bar (a saved
   * search's "Custom search ▾"). Unset, a ⋮ in a `PageHeader`'s actions is
   * `quiet`, any other `soft`.
   */
  variant?: 'primary' | 'soft' | 'quiet' | 'ghost'
  size?: 'small' | 'medium' | 'large'
  disabled?: boolean
  /** The sheet's last row on a phone, which closes it. */
  cancelLabel?: string
  /** On a phone an action sheet; `false` keeps the popover there too. */
  mobileSheet?: boolean
  /** The first row inside a drilled-in submenu, which goes back up. */
  backLabel?: string
  /**
   * How a submenu opens in the popover: `flyout` beside the menu, which
   * stays shown; `drill` in its place, under a Back row. The phone's sheet
   * always drills in.
   */
  submenu?: 'flyout' | 'drill'
  /** Which end of the button the popover hangs from: its right (`end`) or its left (`start`). */
  align?: 'start' | 'end'
  /** `round`: the button on a full radius (a ⋮ on a disc), as `Button`'s `shape`. */
  shape?: 'default' | 'round'
  /**
   * The id of text that says more about the button (`aria-describedby`):
   * why a row of its menu is off, for a screen reader on the button.
   */
  describedBy?: string
}>(), {
  ariaLabel: 'Actions',
  label: '',
  chevron: false,
  title: '',
  variant: undefined,
  size: 'medium',
  disabled: false,
  cancelLabel: 'Cancel',
  mobileSheet: true,
  backLabel: 'Back',
  submenu: 'flyout',
  align: 'end',
  shape: 'default',
  describedBy: '',
})
const emit = defineEmits<{
  /** An item was chosen: its key, and the item itself. */
  select: [key: string | number, item: ActionMenuItem]
}>()

defineSlots<{
  /** A 16px glyph on the button in the ⋮'s place. */
  icon?(): unknown
}>()

// A chevron after the words: only on a labelled trigger (a ⋮ alone has none).
const trailingChevron = computed(() => props.chevron && Boolean(props.label))
const menuId = useId()
const titleId = useId()
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<InstanceType<typeof Button>>('trigger')
const popover = useTemplateRef<HTMLElement>('popover')
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const panel = useTemplateRef<HTMLElement>('panel')
const list = useTemplateRef<InstanceType<typeof ActionMenuList>>('list')

// The submenus gone into, as row keys from the top; the level shown is the
// deepest of them that still leads somewhere (the options may change).
const trail = ref<string[]>([])
const level = computed(() => actionMenuLevel(props.options, trail.value, props.backLabel))
const rows = computed(() => level.value.rows)
const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const sheet = computed(() => props.mobileSheet && isPhone.value)

/** Whether the menu is open (the popover shown, the sheet up or on its way). */
const shown = ref(false)
// Where focus goes once the menu is up: the first item, or the last for ArrowUp.
let focusLast = false
// What opened the menu, a pointer or the keyboard: the focus goes back to the button as it came.
let openedBy: InputModality | null = null
// Opened with a click or a tap and no key pressed in it since: no ring on the focused row.
const byPointer = ref(false)

const triggerElement = () => trigger.value?.$el as HTMLElement | undefined
// The button's width as the menu opens: `--ik-action-menu-trigger-width`.
const triggerWidth = ref(0)

// The popover: on the top layer, under the button's right end (its right
// edge on the button's), 4px below; above it where the screen below is
// short and there is more room above; slid left or right to stay 8px
// inside the viewport; no taller than the room it has, two rows at the
// least. Placed again as the page scrolls or the window resizes, and
// closed once the button has scrolled out of sight or a press lands
// outside the menu and its button.
const anchored = useAnchoredPopover({
  anchor: triggerElement,
  popover,
  align: props.align,
  minHeight: 2 * 34 + 12,
  inside: () => [root.value],
  onDismiss: () => close(),
})

function open(last = false, pointer = false) {
  if (shown.value || props.disabled) return
  focusLast = last
  byPointer.value = pointer
  openedBy = lastInputModality()
  trail.value = []
  flyTrail.value = []
  shown.value = true
  if (sheet.value) return // the dialog takes it from here (useDialog's `shown`)
  triggerWidth.value = triggerElement()?.offsetWidth ?? 0
  void nextTick(() => {
    if (!shown.value) return
    anchored.show()
    if (focusLast) list.value?.focusLast()
    else list.value?.focusFirst()
  })
}

/** Closes the menu; `refocus` puts focus back on the button (a keyboard close, a choice). */
function close(refocus = false) {
  if (!shown.value) return
  // Before anything hides: what has the focus in it says how it goes back.
  const quiet = returnsQuietly(openedBy, document.activeElement)
  shown.value = false
  flyTrail.value = []
  clearTimeout(hoverTimer)
  if (!sheet.value) {
    anchored.hide()
    const button = triggerElement()
    if (refocus && button) returnFocus(button, quiet)
  }
  // On the sheet the browser returns focus to the button as the dialog closes.
}

// A click from a pointer has a count (`detail`); one the keyboard makes on
// the button (Enter, Space) has none.
function toggle(event?: MouseEvent) {
  if (shown.value) close(true)
  else open(false, (event?.detail ?? 0) > 0)
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    // The focus a pointer left on the button: the arrow is the page's.
    const button = triggerElement()
    if (!shown.value && button && !focusedByKeyboard(button)) return
    event.preventDefault()
    byPointer.value = false
    if (shown.value) {
      if (event.key === 'ArrowDown') list.value?.focusFirst()
      else list.value?.focusLast()
    } else {
      open(event.key === 'ArrowUp')
    }
  } else if (event.key === 'Escape' && shown.value) {
    event.preventDefault()
    close(true)
  }
  // Enter and Space are the button's own click, which toggles.
}

function closeFromKeyboard(byTab: boolean, depth = 0) {
  // In the sheet Tab is the dialog's: it moves to the Cancel row and round.
  if (byTab && sheet.value) return
  // Escape closes the innermost flyout, focus on its row; in a drilled-in
  // submenu it goes up a level.
  if (!byTab && openKeys.value.length) {
    closeFlyouts(Math.min(depth, openKeys.value.length - 1), true)
    return
  }
  if (!byTab && level.value.parent) {
    back()
    return
  }
  // Tab: the menu hides first and focus goes to the button, so the browser
  // moves on from there (the hidden items are not in its way).
  close(true)
}

function onFocusout(event: FocusEvent) {
  if (sheet.value) return
  const to = event.relatedTarget as Node | null
  if (!to || root.value?.contains(to)) return
  close()
}

// The menu closes first, so focus is back on the button before the
// application reacts; the route is followed inside the click (RouterLink's
// `navigate` prevents the link's own default); the event and the item's
// handler come a tick later. The sheet is closed now, not after its leave
// transition: the button is inert under a modal dialog and cannot be
// focused while it is open, and the browser's own focus return comes with
// `close()`; `useDialog` hears the dialog's `close` event and settles.
function choose(row: Extract<ActionMenuRow, { kind: 'item' }>, navigate?: () => void, depth = 0) {
  const item = row.item
  if (hasSubmenu(item)) {
    if (flyoutMode.value) openFlyout(depth, row.key, true)
    else enter(row.key)
    return
  }
  if (sheet.value) {
    shown.value = false
    const element = dialog.value
    if (element?.open) element.close()
  } else {
    close(true)
  }
  navigate?.()
  void nextTick(() => {
    emit('select', item.key, item)
    item.onSelect?.(item)
  })
}

// Into a submenu, focus on its first child; back up, focus on the row that
// led there. The popover is placed again: the rows changed its size.
function enter(key: string) {
  trail.value = [...level.value.trail, key]
  void nextTick(() => {
    if (!shown.value) return
    if (!sheet.value) anchored.place()
    list.value?.focusFirst()
  })
}

function back() {
  const left = level.value.trail.at(-1)
  if (left === undefined) return
  trail.value = level.value.trail.slice(0, -1)
  void nextTick(() => {
    if (!shown.value) return
    if (!sheet.value) anchored.place()
    list.value?.focusRow(left)
  })
}

// ArrowLeft (or Back): a flyout closes, focus on its row; a drilled-in
// submenu goes up a level.
function onBack(depth: number) {
  if (depth > 0) closeFlyouts(depth - 1, true)
  else if (!flyoutMode.value) back()
}

// The flyouts: `flyTrail` names the submenu rows opened, one per level
// beside the menu (the first from the menu's own rows, the next from the
// first flyout's); `flyouts` are those that still exist (the options may
// change). The flyout at place i hangs from the row `flyTrail[i]` of the
// list at depth i (0 the menu, i the flyout at place i - 1).
const flyTrail = ref<string[]>([])
const flyoutMode = computed(() => !sheet.value && props.submenu === 'flyout')
const flyouts = computed(() => (flyoutMode.value && shown.value ? actionMenuSubmenus(props.options, flyTrail.value) : []))
const openKeys = computed(() => flyouts.value.map(submenu => submenu.key))
const flyoutId = (place: number) => `${menuId}-flyout-${place}`
const flyoutElements: (HTMLElement | null)[] = []
const flyoutLists: (InstanceType<typeof ActionMenuList> | null)[] = []
// Only the places below `flyouts.length` are read, each set as it mounts: a
// replaced flyout's `null` may come after its successor's element.
function setFlyout(place: number, element: HTMLElement | null) { if (element) flyoutElements[place] = element }
function setFlyoutList(place: number, list: InstanceType<typeof ActionMenuList> | null) { if (list) flyoutLists[place] = list }
/** The list at `depth`: the menu's own (0), or a flyout's. */
const listAt = (depth: number) => (depth === 0 ? list.value : flyoutLists[depth - 1] ?? null)
/** The panel at `depth`: the menu's popover (0), or a flyout. */
const panelAt = (depth: number) => (depth === 0 ? popover.value : flyoutElements[depth - 1] ?? null)

/** Opens the submenu of row `key` of the list at `depth` beside it (closing any deeper one); `focus` puts focus on its first child. */
function openFlyout(depth: number, key: string, focus = false) {
  clearTimeout(hoverTimer)
  const kept = openKeys.value.slice(0, depth)
  if (openKeys.value[depth] !== key || openKeys.value.length > depth + 1) flyTrail.value = [...kept, key]
  void nextTick(() => {
    showFlyouts()
    if (focus) listAt(depth + 1)?.focusFirst()
  })
}

/** Closes the flyouts from place `place` on; `refocus` puts focus on the row the first of them hung from. */
function closeFlyouts(place: number, refocus = false) {
  clearTimeout(hoverTimer)
  const key = openKeys.value[place]
  if (key === undefined) return
  flyTrail.value = openKeys.value.slice(0, place)
  if (refocus) void nextTick(() => listAt(place)?.focusRow(key))
}

// Each flyout on the top layer, the deeper ones over the shallower, and placed.
function showFlyouts() {
  for (const element of flyoutElements.slice(0, flyouts.value.length)) {
    if (element && typeof element.showPopover === 'function' && !element.matches(':popover-open')) {
      try { element.showPopover() } catch { /* not attached */ }
    }
  }
  placeFlyouts()
}

function placeFlyouts() {
  openKeys.value.forEach((key, place) => {
    const element = flyoutElements[place]
    const menu = panelAt(place)
    const row = [...(menu?.querySelectorAll<HTMLElement>('[data-row]') ?? [])].find(element => element.dataset.row === key)
    if (!element || !menu || !row) return
    const style = getComputedStyle(element)
    const inset = parseFloat(style.paddingTop) + parseFloat(style.borderTopWidth)
    const at = flyoutPlacement(
      row.getBoundingClientRect(),
      menu.getBoundingClientRect(),
      { width: element.offsetWidth, height: naturalHeight(element) },
      { width: window.innerWidth, height: window.innerHeight },
      { inset: Number.isFinite(inset) ? inset : 7 },
    )
    element.style.left = `${at.left}px`
    element.style.top = `${at.top}px`
    element.style.maxHeight = `${at.maxHeight}px`
    element.dataset.side = at.side
  })
}

// The page scrolls or the window resizes under open flyouts: they follow
// their rows (the menu itself follows its button).
function followPage(on: boolean) {
  const method = on ? 'addEventListener' : 'removeEventListener'
  window[method]('scroll', placeFlyouts, true)
  window[method]('resize', placeFlyouts)
}
watch(() => openKeys.value.length > 0, followPage)
onBeforeUnmount(() => {
  followPage(false)
  clearTimeout(hoverTimer)
})

// Focus moved to another row of a list (the arrows, a click): the flyouts
// that hang from another of its rows close.
function onFocusin(depth: number, event: FocusEvent) {
  const key = (event.target as HTMLElement | null)?.dataset?.row
  if (key === undefined) return
  if (openKeys.value.length > depth && openKeys.value[depth] !== key) closeFlyouts(depth)
}

// The mouse over the rows: a submenu's row opens its flyout after a moment
// (150ms), another row closes the flyouts of its list after the same
// moment; while the mouse heads into the open flyout (the safe triangle)
// that waits 300ms from its last move, so a diagonal path across the rows
// below does not lose it. Touch and pen taps are clicks.
const HOVER_MS = 150
const HEADING_MS = 300
let hoverTimer: ReturnType<typeof setTimeout> | undefined
let lastPoint: { x: number; y: number } | null = null
function onHover(depth: number, event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !flyoutMode.value || !shown.value) return
  const point = { x: event.clientX, y: event.clientY }
  const from = lastPoint
  lastPoint = point
  const rowElement = (event.target as Element | null)?.closest<HTMLElement>('[role="menuitem"], [role="menuitemradio"]')
  if (!rowElement || rowElement.closest('.ik-action-menu__menu') !== panelAt(depth)) return
  const key = rowElement.dataset.row
  const row = key === undefined ? undefined : listRows(depth).find(candidate => candidate.kind === 'item' && candidate.key === key)
  const opens = !!row && row.kind === 'item' && hasSubmenu(row.item) && !row.item.disabled
  // Its own row again: what is open beside it stays, deeper flyouts too.
  const wanted = !opens ? openKeys.value.slice(0, depth) : openKeys.value[depth] === key ? openKeys.value : [...openKeys.value.slice(0, depth), key!]
  clearTimeout(hoverTimer)
  if (wanted.length === openKeys.value.length && wanted.every((part, at) => part === openKeys.value[at])) return
  const open = flyoutElements[depth]
  const side = open?.dataset.side === 'left' ? 'left' : 'right'
  const heading = !!from && openKeys.value.length > depth && !!open && headingInto(from, point, open.getBoundingClientRect(), side)
  hoverTimer = setTimeout(() => {
    if (!shown.value) return
    if (opens) openFlyout(depth, key!)
    else closeFlyouts(depth)
  }, heading ? HEADING_MS : HOVER_MS)
}

/** The rows of the list at `depth`. */
function listRows(depth: number): readonly ActionMenuRow[] {
  return depth === 0 ? rows.value : flyouts.value[depth - 1]?.rows ?? []
}

const { open: sheetIn, onCancel, onClose, onPointerdown, onClick } = useDialog({
  dialog,
  panel,
  show: () => shown.value && sheet.value,
  dismiss: () => close(),
  shown() {
    if (focusLast) list.value?.focusLast()
    else list.value?.focusFirst()
  },
})

// A resize across the breakpoint while the menu is open: close it, since
// the other kind renders in its place.
watch(sheet, () => { if (shown.value) { anchored.hide(); shown.value = false } })
watch(() => props.disabled, (disabled) => { if (disabled) close() })
</script>

<style>
.ik-action-menu {
  display: inline-flex;
  flex: none;
  vertical-align: middle;
}

/* The popover: the kit's list panel, placed by the component. On the top
   layer, so it takes the pointer whatever its parent does: a row's actions
   are `pointer-events: none` until the row is hovered, and the menu is a
   child of theirs. */
.ik-action-menu__menu {
  position: fixed;
  inset: auto;
  width: max-content;
  min-width: 160px;
  max-width: min(320px, calc(100vw - 16px));
  pointer-events: auto;
}

.ik-action-menu__menu:not(:popover-open) {
  display: none;
}

.ik-action-menu__menu::backdrop {
  background: transparent;
}

/* One flipped above the button comes in from 4px down instead. */
.ik-action-menu__menu[data-placement="top"]:not(:popover-open) {
  transform: translateY(4px);
}

@starting-style {
  .ik-action-menu__menu[data-placement="top"]:popover-open {
    transform: translateY(4px);
  }
}

/* One column no wider than the panel: a long label is cut with an
   ellipsis instead of widening the column past the panel (an auto column
   takes its longest word). */
.ik-action-menu__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.ik-action-menu__item {
  appearance: none;
  width: 100%;
  min-width: 0;
  margin: 0;
  border: 0;
  color: var(--color-text-strong);
  font: inherit;
  text-align: left;
  text-decoration: none;
}

.ik-action-menu__item:focus-visible {
  outline: none;
  background: rgba(255, 255, 255, .07);
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
}

@media (hover: hover) and (pointer: fine) {
  .ik-action-menu__item:hover:not(:disabled) {
    background: rgba(255, 255, 255, .07);
  }
}

.ik-action-menu__item:disabled {
  pointer-events: none;
}

.ik-action-menu__item--danger {
  color: var(--color-danger, var(--color-error, #ff8fa1));
}

.ik-action-menu__item--danger:focus-visible {
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-danger, var(--color-error, #ff8fa1)) 80%, transparent);
}

/* Opened by a pointer: the row focus landed on is neither ringed nor lit
   (the one under the pointer still is) until a key is pressed in the menu. */
.ik-action-menu__list[data-modality="pointer"] .ik-action-menu__item:focus-visible {
  box-shadow: none;
}

.ik-action-menu__list[data-modality="pointer"] .ik-action-menu__item:focus-visible:not(:hover) {
  background: transparent;
}

/* A chevron trigger may be narrower than its words: never past its box. */
.ik-action-menu--chevron {
  min-width: 0;
  max-width: 100%;
}

/* A labelled trigger with a chevron after its words: the words cut with "…"
   on one line, the chevron kept at the end (the button's label box, which
   may shrink, is a row, so the text and not the chevron gives way). */
.ik-action-menu__trigger--chevron .ik-button__label {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ik-action-menu__trigger-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-action-menu__trigger-chevron {
  display: inline-flex;
  flex: none;
  width: 14px;
  height: 14px;
  margin-inline-end: -2px;
  color: var(--color-text-muted, #a0a0a8);
}

.ik-action-menu__trigger-chevron svg {
  width: 100%;
  height: 100%;
}

/* A submenu's row: a chevron at its end, in the muted colour. */
.ik-action-menu__chevron {
  display: inline-flex;
  flex: none;
  width: 16px;
  height: 16px;
  margin-left: 4px;
  margin-right: -4px;
  color: var(--color-text-muted);
}

.ik-action-menu__chevron svg {
  width: 100%;
  height: 100%;
}

/* A flyout fades in beside the menu, without the menu's drop. */
.ik-action-menu__menu.ik-action-menu__flyout:not(:popover-open) {
  transform: none;
}

@starting-style {
  .ik-action-menu__menu.ik-action-menu__flyout:popover-open {
    transform: none;
  }
}

/* Back, over a submenu's rows: muted, its ‹ where a glyph stands. */
.ik-action-menu__item--back {
  color: var(--color-text-muted);
}

/* A badge (`badge`): short text at the row's end, as a nav entry's. */
.ik-action-menu__badge {
  flex: none;
  margin-left: 8px;
  color: var(--color-brand, var(--color-text-muted));
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

/* A checked row (`checked`): a check at its end, in the brand colour. */
.ik-action-menu__check {
  display: inline-flex;
  flex: none;
  width: 16px;
  height: 16px;
  margin-left: 4px;
  color: var(--color-brand, var(--color-text-strong));
}

.ik-action-menu__check svg {
  width: 100%;
  height: 100%;
}

/* A 16px box for the glyph; an `Icon` or a bare `<svg>` sits in its middle. */
.ik-action-menu__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  color: var(--color-text-muted);
}

.ik-action-menu__item--danger .ik-action-menu__icon {
  color: inherit;
}

.ik-action-menu__icon svg {
  width: 100%;
  height: 100%;
}

/* A disabled row's reason: a quiet line under its label. */
.ik-action-menu__reason {
  display: block;
  margin-top: 1px;
  color: var(--color-text-dim);
  font-size: 11.5px;
  font-weight: 400;
  line-height: 15px;
  white-space: normal;
}

.ik-action-menu__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-action-menu__divider {
  height: 1px;
  margin: 6px 4px;
  background: var(--inator-popup-divider, rgba(255, 255, 255, .16));
}

/* The sheet (a phone): the kit's action sheet (`sheet.css`); its rows
   here are 48px, 16px type, a 10px radius, the glyph 20px. */
.ik-action-menu__sheet .ik-action-menu__item {
  gap: 12px;
  min-height: 48px;
  padding: 0 10px;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 550;
}

.ik-action-menu__sheet .ik-action-menu__item:active:not(:disabled) {
  background: rgba(255, 255, 255, .07);
}

.ik-action-menu__sheet :is(.ik-action-menu__icon, .ik-action-menu__chevron) {
  width: 20px;
  height: 20px;
}

.ik-action-menu__sheet .ik-action-menu__heading {
  padding: 12px 10px 4px;
}

@media (prefers-reduced-motion: reduce) {
  .ik-action-menu__menu {
    transition: none;
  }
}
</style>
