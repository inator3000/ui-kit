<template>
  <span ref="root" class="ik-select-chip" :class="{ 'ik-select-chip--open': shown, 'ik-select-chip--disabled': disabled }" @focusout="onFocusout">
    <button
      ref="trigger"
      type="button"
      class="ik-select-chip__button"
      :disabled="disabled"
      :aria-label="selected ? `${ariaLabel}: ${selected.label}` : ariaLabel"
      :aria-haspopup="sheet ? 'dialog' : 'listbox'"
      :aria-expanded="shown"
      :aria-controls="sheet ? undefined : listId"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <span class="ik-select-chip__label">{{ selected?.label ?? placeholder }}</span>
      <svg class="ik-select-chip__chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <div
      v-if="!sheet"
      ref="popover"
      class="ik-popup ik-select-chip__list"
      popover="manual"
    >
      <div :id="listId" ref="list" class="ik-select-chip__options" role="listbox" :aria-label="ariaLabel" :data-modality="byPointer ? 'pointer' : undefined" @keydown="onListKeydown">
        <button
          v-for="(option, index) in options"
          :key="String(option.value)"
          type="button"
          class="ik-popup__option ik-select-chip__option"
          :class="{ 'ik-popup__option--picked': option.value === modelValue, 'ik-popup__option--disabled': option.disabled }"
          role="option"
          :aria-selected="option.value === modelValue"
          :disabled="option.disabled"
          tabindex="-1"
          :data-index="index"
          @click="choose(option)"
        >
          <span class="ik-select-chip__option-label">{{ option.menuLabel ?? option.label }}</span>
          <svg v-if="option.value === modelValue" class="ik-select-chip__check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
      </div>
    </div>
    <dialog
      v-else
      ref="dialog"
      class="ik-sheet ik-select-chip__sheet"
      :class="{ 'ik-sheet--open': sheetIn }"
      :aria-labelledby="titleId"
      @cancel="onCancel"
      @close="onClose"
      @pointerdown="onPointerdown"
      @click="onClick"
    >
      <div ref="panel" class="ik-sheet__panel">
        <h2 :id="titleId" class="ik-sheet__title">{{ ariaLabel }}</h2>
        <div :id="listId" ref="list" class="ik-select-chip__options" role="listbox" :aria-labelledby="titleId" :data-modality="byPointer ? 'pointer' : undefined" @keydown="onListKeydown">
          <button
            v-for="(option, index) in options"
            :key="String(option.value)"
            type="button"
            class="ik-popup__option ik-select-chip__option"
            :class="{ 'ik-popup__option--picked': option.value === modelValue, 'ik-popup__option--disabled': option.disabled }"
            role="option"
            :aria-selected="option.value === modelValue"
            :disabled="option.disabled"
            tabindex="-1"
            :data-index="index"
            @click="choose(option)"
          >
            <span class="ik-select-chip__option-label">{{ option.menuLabel ?? option.label }}</span>
            <svg v-if="option.value === modelValue" class="ik-select-chip__check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>
        </div>
        <div class="ik-sheet__divider" role="presentation" />
        <button type="button" class="ik-sheet__cancel" @click="close()">{{ cancelLabel }}</button>
      </div>
    </dialog>
  </span>
</template>

<script setup lang="ts" generic="T extends string | number | null">
// One choice among a few, shown as a pill with the chosen one's word and a
// chevron: a sort ("Name", "Added"), a scope, a relation. The pill is 28px
// tall in the kit's monospace at 12px, bold, on a faint fill with a 1px
// frame, lit a little under a mouse pointer. Pressing it opens the kit's
// list panel (`popup.css`) as a popover on the top layer under the pill's
// right end, 4px below, 160px wide at the least, 34px rows with the chosen
// one in the brand colour and a check at its end (`useAnchoredPopover`:
// flipped above where the screen below is short, slid inside the
// viewport, closed when the pill scrolls away or a press lands outside). A
// `listbox` of `option`s for the keyboard: Enter, Space, ArrowDown or
// ArrowUp on the pill open it with the chosen option focused (the first
// without one; the arrows only with the focus from the keyboard, see
// `focusedByKeyboard`); arrows move, wrapping and skipping a disabled option, Home
// and End; Enter or Space chooses; Escape closes and puts focus back on
// the pill; Tab closes and moves on. Choosing closes the list first, so
// focus is back on the pill before `update:modelValue` is emitted (and
// nothing is emitted for the option already chosen). Opened with a click
// or a tap, the focused option is neither ringed nor lit until a key is
// pressed in the list (Chromium keeps `:focus-visible` on it after a click
// on a pill that had keyboard focus), as in `ActionMenu`.
//
// On a phone (767px and under) the list is the kit's action sheet instead
// (`sheet.css`): a native `<dialog>` at the bottom of the screen titled
// with the chip's name, 48px rows at 16px, a Cancel row last; Cancel, the
// scrim and Escape slide it out, a choice closes it at once, and the
// browser gives focus back to the pill. `mobileSheet: false` keeps the
// popover there too. An option's `menuLabel` is its row's words when the
// pill's word is short for them ("Recently added" for "Added").
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useDialog } from '../composables/useDialog'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { focusedByKeyboard, isModifierOnly, lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import type { SelectChipOption } from './selectChip'
import '../styles/popup.css'
import '../styles/sheet.css'

const props = withDefaults(defineProps<{
  /** One of the options' values. */
  modelValue: NoInfer<T>
  options: readonly SelectChipOption<T>[]
  /** The chip's name for a screen reader ("Sort by"), and the sheet's title. */
  ariaLabel?: string
  /** On the pill while no option has the value. */
  placeholder?: string
  disabled?: boolean
  /** The sheet's last row on a phone, which closes it. */
  cancelLabel?: string
  /** On a phone an action sheet; `false` keeps the popover there too. */
  mobileSheet?: boolean
}>(), {
  ariaLabel: 'Choose an option',
  placeholder: '',
  disabled: false,
  cancelLabel: 'Cancel',
  mobileSheet: true,
})
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

const listId = useId()
const titleId = useId()
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const popover = useTemplateRef<HTMLElement>('popover')
const list = useTemplateRef<HTMLElement>('list')
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const panel = useTemplateRef<HTMLElement>('panel')

const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const sheet = computed(() => props.mobileSheet && isPhone.value)
const selected = computed(() => props.options.find(option => option.value === props.modelValue))

const shown = ref(false)
// Where focus goes once the list is up: the chosen option, or the last for ArrowUp.
let focusLast = false
// What opened the list, a pointer or the keyboard: the focus goes back to the pill as it came.
let openedBy: InputModality | null = null
// Opened with a click or a tap and no key pressed in it since: no ring on the focused option.
const byPointer = ref(false)

const anchored = useAnchoredPopover({
  anchor: () => trigger.value,
  popover,
  align: 'end',
  minHeight: 2 * 34 + 12,
  inside: () => [root.value],
  onDismiss: () => close(),
})

/** The options the keyboard can land on, in order. */
function focusable(): HTMLElement[] {
  return [...(list.value?.querySelectorAll<HTMLElement>('[role="option"]:not(:disabled)') ?? [])]
}

function focusAt(index: number) {
  const all = focusable()
  if (!all.length) return
  const target = all[((index % all.length) + all.length) % all.length]
  target?.focus({ preventScroll: true })
  target?.scrollIntoView?.({ block: 'nearest' })
}

function focusChosen() {
  if (focusLast) {
    focusAt(-1)
    return
  }
  const all = focusable()
  const picked = all.findIndex(element => element.getAttribute('aria-selected') === 'true')
  focusAt(picked < 0 ? 0 : picked)
}

function open(last = false, pointer = false) {
  if (shown.value || props.disabled) return
  focusLast = last
  byPointer.value = pointer
  openedBy = lastInputModality()
  shown.value = true
  if (sheet.value) return // the dialog takes it from here (useDialog's `shown`)
  void nextTick(() => {
    if (!shown.value) return
    anchored.show()
    focusChosen()
  })
}

/** Closes the list; `refocus` puts focus back on the pill (a keyboard close, a choice). */
function close(refocus = false) {
  if (!shown.value) return
  // Before anything hides: what has the focus in it says how it goes back.
  const quiet = returnsQuietly(openedBy, document.activeElement)
  shown.value = false
  if (!sheet.value) {
    anchored.hide()
    if (refocus && trigger.value) returnFocus(trigger.value, quiet)
  }
  // On the sheet the browser returns focus to the pill as the dialog closes.
}

// A click from a pointer has a count (`detail`); Enter or Space on the pill makes one without.
function toggle(event: MouseEvent) {
  if (shown.value) close(true)
  else open(false, event.detail > 0)
}

// The list closes first, so focus is back on the pill before the
// application reacts; the sheet is closed now, not after its slide (the
// pill is inert under a modal dialog until it closes). Nothing is emitted
// for the option already chosen.
function choose(option: SelectChipOption<T>) {
  if (option.disabled) return
  if (sheet.value) {
    shown.value = false
    const element = dialog.value
    if (element?.open) element.close()
  } else {
    close(true)
  }
  if (option.value === props.modelValue) return
  void nextTick(() => emit('update:modelValue', option.value))
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    // The focus a pointer left on the pill: the arrow is the page's.
    if (!shown.value && trigger.value && !focusedByKeyboard(trigger.value)) return
    event.preventDefault()
    byPointer.value = false
    if (shown.value) {
      if (event.key === 'ArrowDown') focusAt(0)
      else focusAt(-1)
    } else {
      open(event.key === 'ArrowUp')
    }
  } else if (event.key === 'Escape' && shown.value) {
    event.preventDefault()
    close(true)
  }
  // Enter and Space are the button's own click, which toggles.
}

function onListKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || isModifierOnly(event)) return
  byPointer.value = false
  const all = focusable()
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
    case 'Escape':
      event.preventDefault()
      event.stopPropagation()
      close(true)
      return
    case 'Tab':
      // In the sheet Tab is the dialog's: it moves to the Cancel row and round.
      if (!sheet.value) close(true)
      return
    default:
  }
}

function onFocusout(event: FocusEvent) {
  if (sheet.value) return
  const to = event.relatedTarget as Node | null
  if (!to || root.value?.contains(to)) return
  close()
}

const { open: sheetIn, onCancel, onClose, onPointerdown, onClick } = useDialog({
  dialog,
  panel,
  show: () => shown.value && sheet.value,
  dismiss: () => close(),
  shown: focusChosen,
})

// A resize across the breakpoint while the list is open: close it, since
// the other kind renders in its place.
watch(sheet, () => { if (shown.value) { anchored.hide(); shown.value = false } })
watch(() => props.disabled, (disabled) => { if (disabled) close() })
</script>

<style>
.ik-select-chip {
  display: inline-flex;
  flex: none;
  max-width: 100%;
  vertical-align: middle;
}

/* The pill: 28px, monospace 12px bold, a faint fill under a 1px frame. */
.ik-select-chip__button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  max-width: 100%;
  height: 28px;
  margin: 0;
  padding: 0 8px 0 11px;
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

@media (hover: hover) and (pointer: fine) {
  .ik-select-chip__button:hover:not(:disabled) {
    border-color: rgba(255, 255, 255, .18);
    background: rgba(255, 255, 255, .075);
  }
}

.ik-select-chip--open .ik-select-chip__button {
  border-color: rgba(255, 255, 255, .18);
  background: rgba(255, 255, 255, .075);
}

.ik-select-chip__button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
}

.ik-select-chip__button:disabled {
  cursor: not-allowed;
  opacity: .48;
}

.ik-select-chip__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ik-select-chip__chevron {
  flex: none;
  width: 13px;
  height: 13px;
  color: var(--color-text-muted);
  transition: transform .15s;
}

.ik-select-chip--open .ik-select-chip__chevron {
  transform: rotate(180deg);
}

/* The popover: the kit's list panel, placed by the component. On the top
   layer, so it takes the pointer whatever its parent does (a toolbar's
   trailing part, a row's actions). */
.ik-select-chip__list {
  position: fixed;
  inset: auto;
  width: max-content;
  min-width: 160px;
  max-width: min(320px, calc(100vw - 16px));
  pointer-events: auto;
}

.ik-select-chip__list:not(:popover-open) {
  display: none;
}

.ik-select-chip__list::backdrop {
  background: transparent;
}

.ik-select-chip__list[data-placement="top"]:not(:popover-open) {
  transform: translateY(4px);
}

@starting-style {
  .ik-select-chip__list[data-placement="top"]:popover-open {
    transform: translateY(4px);
  }
}

.ik-select-chip__options {
  display: grid;
}

.ik-select-chip__option {
  appearance: none;
  width: 100%;
  margin: 0;
  border: 0;
  color: var(--color-text-strong);
  font: inherit;
  text-align: left;
}

.ik-select-chip__option:focus-visible {
  outline: none;
  background: rgba(255, 255, 255, .07);
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
}

@media (hover: hover) and (pointer: fine) {
  .ik-select-chip__option:hover:not(:disabled) {
    background: rgba(255, 255, 255, .07);
  }
}

/* Opened by a pointer: the option focus landed on is neither ringed nor lit
   (the one under the pointer still is) until a key is pressed in the list. */
.ik-select-chip__options[data-modality="pointer"] .ik-select-chip__option:focus-visible {
  box-shadow: none;
}

.ik-select-chip__options[data-modality="pointer"] .ik-select-chip__option:focus-visible:not(:hover) {
  background: transparent;
}

.ik-select-chip__option:disabled {
  pointer-events: none;
}

/* The chosen row in the brand colour, as the kit's list panel lights its picked row. */
.ik-select-chip__option.ik-popup__option--picked {
  color: var(--color-brand, var(--color-text-strong));
}

.ik-select-chip__option-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-select-chip__check {
  flex: none;
  width: 16px;
  height: 16px;
}

/* The sheet's rows: 48px, 16px type, a 10px radius, the check 20px. */
.ik-select-chip__sheet .ik-select-chip__option {
  gap: 12px;
  min-height: 48px;
  padding: 0 10px;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 550;
}

.ik-select-chip__sheet .ik-select-chip__option:active:not(:disabled) {
  background: rgba(255, 255, 255, .07);
}

.ik-select-chip__sheet .ik-select-chip__check {
  width: 20px;
  height: 20px;
}

@media (prefers-reduced-motion: reduce) {
  .ik-select-chip__list,
  .ik-select-chip__chevron {
    transition: none;
  }
}
</style>
