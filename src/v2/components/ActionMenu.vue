<template>
  <span ref="root" class="ik-action-menu" :class="{ 'ik-action-menu--open': shown }" @focusout="onFocusout">
    <Button
      ref="trigger"
      class="ik-action-menu__trigger"
      :variant="variant"
      :size="size"
      :disabled="disabled"
      :icon-only="!label"
      :aria-label="label ? undefined : ariaLabel"
      aria-haspopup="menu"
      :aria-expanded="shown"
      :aria-controls="menuId"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <template #icon>
        <slot name="icon">
          <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="3" r="1.5" fill="currentColor" /><circle cx="8" cy="8" r="1.5" fill="currentColor" /><circle cx="8" cy="13" r="1.5" fill="currentColor" /></svg>
        </slot>
      </template>
      {{ label }}
    </Button>
    <div
      v-if="!sheet"
      ref="popover"
      class="ik-popup ik-action-menu__menu"
      popover="manual"
    >
      <ActionMenuList ref="list" :id="menuId" :rows="rows" :label="ariaLabel" @choose="choose" @close="closeFromKeyboard" />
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
        <ActionMenuList ref="list" :id="menuId" :rows="rows" @choose="choose" @close="closeFromKeyboard" />
        <div class="ik-action-menu__divider" role="presentation" />
        <button type="button" class="ik-sheet__cancel ik-action-menu__cancel" @click="close()">{{ cancelLabel }}</button>
      </div>
    </dialog>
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
// it opens inside a `Modal` and nothing clips it.
//
// A menu for the keyboard: Enter, Space or ArrowDown on the button opens
// it with the first item focused (ArrowUp, the last); arrows move among the
// items, wrapping, Home and End to the ends; Enter or Space chooses;
// Escape closes it and puts focus back on the button; Tab closes it and
// moves on. A click outside closes it. Choosing closes the menu first, so
// focus is back on the button before the application reacts (a
// `ConfirmDialog` it opens then takes focus from there), then `select` is
// emitted with the key and the item, and the item's own `onSelect` runs.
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
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useDialog } from '../composables/useDialog'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import Button from './Button.vue'
import ActionMenuList from './ActionMenuList.vue'
import { actionMenuRows, type ActionMenuItem, type ActionMenuOption } from './actionMenu'
import '../styles/popup.css'
import '../styles/sheet.css'

const props = withDefaults(defineProps<{
  options: readonly ActionMenuOption[]
  /** The menu's name, and the ⋮ button's: "Thing actions". The sheet's title on a phone. */
  ariaLabel?: string
  /** Words on the button instead of the ⋮ alone; the `#icon` then stands before them. */
  label?: string
  /** The button's look; `soft` as any other secondary action, `quiet` at a row's end. */
  variant?: 'primary' | 'soft' | 'quiet'
  size?: 'small' | 'medium' | 'large'
  disabled?: boolean
  /** The sheet's last row on a phone, which closes it. */
  cancelLabel?: string
  /** On a phone an action sheet; `false` keeps the popover there too. */
  mobileSheet?: boolean
}>(), {
  ariaLabel: 'Actions',
  label: '',
  variant: 'soft',
  size: 'medium',
  disabled: false,
  cancelLabel: 'Cancel',
  mobileSheet: true,
})
const emit = defineEmits<{
  /** An item was chosen: its key, and the item itself. */
  select: [key: string | number, item: ActionMenuItem]
}>()

defineSlots<{
  /** A 16px glyph on the button in the ⋮'s place. */
  icon?(): unknown
}>()

const menuId = useId()
const titleId = useId()
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<InstanceType<typeof Button>>('trigger')
const popover = useTemplateRef<HTMLElement>('popover')
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const panel = useTemplateRef<HTMLElement>('panel')
const list = useTemplateRef<InstanceType<typeof ActionMenuList>>('list')

const rows = computed(() => actionMenuRows(props.options))
const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const sheet = computed(() => props.mobileSheet && isPhone.value)

/** Whether the menu is open (the popover shown, the sheet up or on its way). */
const shown = ref(false)
// Where focus goes once the menu is up: the first item, or the last for ArrowUp.
let focusLast = false

const triggerElement = () => trigger.value?.$el as HTMLElement | undefined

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
  align: 'end',
  minHeight: 2 * 34 + 12,
  inside: () => [root.value],
  onDismiss: () => close(),
})

function open(last = false) {
  if (shown.value || props.disabled) return
  focusLast = last
  shown.value = true
  if (sheet.value) return // the dialog takes it from here (useDialog's `shown`)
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
  shown.value = false
  if (!sheet.value) {
    anchored.hide()
    if (refocus) triggerElement()?.focus({ preventScroll: true })
  }
  // On the sheet the browser returns focus to the button as the dialog closes.
}

function toggle() {
  if (shown.value) close(true)
  else open()
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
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

function closeFromKeyboard(byTab: boolean) {
  // In the sheet Tab is the dialog's: it moves to the Cancel row and round.
  if (byTab && sheet.value) return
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
function choose(item: ActionMenuItem, navigate?: () => void) {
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

.ik-action-menu__list {
  display: grid;
}

.ik-action-menu__item {
  appearance: none;
  width: 100%;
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
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 40%, transparent);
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
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-danger, var(--color-error, #ff8fa1)) 40%, transparent);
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
  background: var(--color-divider);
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

.ik-action-menu__sheet .ik-action-menu__icon {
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
