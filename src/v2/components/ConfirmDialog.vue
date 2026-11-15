<template>
  <dialog
    ref="dialog"
    class="ik-confirm"
    :class="[`ik-confirm--${tone}`, { 'ik-confirm--sheet': sheet, 'ik-confirm--open': open }]"
    :aria-labelledby="titleId"
    :aria-describedby="contentId"
    @cancel="onCancel"
    @close="onClose"
    @pointerdown="onPointerdown"
    @click="onClick"
    @keydown="onKeydown"
  >
    <div ref="panel" class="ik-confirm__panel">
      <h2 :id="titleId" class="ik-confirm__title">{{ title }}</h2>
      <button type="button" class="ik-modal__close" aria-label="Close" @click="answer(false)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
      </button>
      <div :id="contentId" class="ik-confirm__content"><slot>{{ content }}</slot></div>
      <div class="ik-confirm__actions">
        <Button ref="cancelButton" size="large" @click="answer(false)">{{ cancelLabel }}</Button>
        <Button ref="confirmButton" variant="primary" :tone="tone === 'danger' ? 'danger' : 'neutral'" size="large" @click="answer(true)">{{ confirmLabel }}</Button>
      </div>
    </div>
  </dialog>
</template>

<script setup lang="ts">
// A question with two answers: Cancel and what the dialog asks ("Discard",
// "Delete"). It opens over whatever is there, a `Modal` included (it sits
// inside the modal's own dialog, so the modal's inertness does not reach
// it). Escape, the ×, a click outside and Cancel all answer `cancel`; the
// focus starts on Cancel, so Enter never confirms by accident, and an arrow
// key moves it to the other answer (Tab still does too). On a phone a
// compact sheet, the confirm button first and 44px tall.
import { computed, useId, useTemplateRef } from 'vue'
import { useDialog } from '../composables/useDialog'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { leavePageHeader } from './pageHeader'
import Button from './Button.vue'

// Opened from a page header's ⋮ or button, still not the header's row.
leavePageHeader()

const props = withDefaults(defineProps<{
  show: boolean
  title: string
  content?: string
  confirmLabel?: string
  cancelLabel?: string
  /** `danger` colours the confirm button red: something is lost or deleted. */
  tone?: 'warning' | 'danger'
  /** On a phone a bottom sheet; `false` keeps a centred dialog there too. */
  mobileSheet?: boolean
}>(), {
  content: '',
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  tone: 'warning',
  mobileSheet: true,
})
const emit = defineEmits<{
  'update:show': [value: boolean]
  confirm: []
  cancel: []
}>()

const titleId = useId()
const contentId = useId()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const panel = useTemplateRef<HTMLElement>('panel')
const cancelButton = useTemplateRef<InstanceType<typeof Button>>('cancelButton')
const confirmButton = useTemplateRef<InstanceType<typeof Button>>('confirmButton')
const isMobile = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const sheet = computed(() => props.mobileSheet && isMobile.value)

let answered = false
function answer(confirmed: boolean) {
  if (!props.show || answered) return
  answered = true
  if (confirmed) emit('confirm')
  else emit('cancel')
  emit('update:show', false)
}

function focusCancel() {
  const element = cancelButton.value?.$el as HTMLElement | undefined
  element?.focus({ preventScroll: true })
}

// Two answers side by side (one above the other on a sheet): any arrow key
// moves focus to the other one, from the ×, either button or the content,
// so the keyboard picks Discard with → Enter instead of Tab. Home and End
// name them outright. A modifier makes it the browser's key again, and in
// a text control in the content (a name to type first) the keys stay the
// control's: they move its caret.
function onKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const from = event.target as HTMLElement | null
  if (from && (from.matches('input, textarea, select') || from.isContentEditable)) return
  const cancel = cancelButton.value?.$el as HTMLElement | undefined
  const confirm = confirmButton.value?.$el as HTMLElement | undefined
  if (!cancel || !confirm) return
  let target: HTMLElement | undefined
  if (event.key === 'Home') target = cancel
  else if (event.key === 'End') target = confirm
  else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) target = document.activeElement === cancel ? confirm : cancel
  if (!target) return
  event.preventDefault()
  target.focus({ preventScroll: true })
}

const { open, onCancel, onClose, onPointerdown, onClick, raise: raiseDialog } = useDialog({
  dialog,
  panel,
  show: () => props.show,
  dismiss: () => answer(false),
  // Shown again after the browser closed it on its own (the Escape Chromium
  // stops honouring): `showModal()` put focus on the ×, and the answer may
  // not be taken (an Escape inside the transition, after one that was: the
  // held-Escape rule in `opened`), so the question stays. Cancel takes the
  // focus first, as on any open; `opened` does not place it again.
  closedByBrowser() {
    focusCancel()
    answer(false)
  },
  // On `shown`, not `opened`: left to the transition's end, the browser's own
  // focus sat on the × for 220ms first, and showed when the keyboard was the
  // last thing used (Escape asked the question, then a click outside did).
  // `shown` also comes on a reopen inside the leave, when focus is still on
  // the × that closed it.
  shown() {
    focusCancel()
  },
  // The answer is taken from the transition's end, as before: an Escape
  // held down (a repeat every 80ms) closed and reopened the question in
  // step with itself when it was taken from the first frame.
  opened() {
    answered = false
  },
})

/** Back on top, Cancel focused: for an owner shown again over it. */
function raise() {
  raiseDialog()
  focusCancel()
}
defineExpose({ raise })
</script>

<style>
.ik-confirm {
  --ik-confirm-inset: 22px;
  position: fixed;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text);
  overflow: visible;
}

.ik-confirm[open] {
  display: grid;
  place-items: center;
}

.ik-confirm::backdrop {
  background: rgba(0, 0, 0, .45);
  opacity: 0;
  transition: opacity .22s ease;
}

.ik-confirm--open::backdrop {
  opacity: 1;
}

.ik-confirm__panel {
  position: relative;
  width: min(480px, calc(100vw - 28px));
  max-height: calc(100dvh - 28px);
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-surface-raised);
  box-shadow: 0 30px 80px rgba(0, 0, 0, .55), 0 8px 24px rgba(0, 0, 0, .4);
  opacity: 0;
  transform: scale(.5); /* from the press that asked (useDialog sets the origin): half size, so the growth reads */
  transition: opacity .22s ease, transform .22s cubic-bezier(.32, .72, 0, 1);
}

.ik-confirm--open > .ik-confirm__panel {
  opacity: 1;
  transform: none;
}

.ik-confirm__title {
  margin: 0;
  padding: 18px 56px 0 var(--ik-confirm-inset);
  color: var(--color-text-strong);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
  /* A name that is one long word (a URL) wraps, whole: a confirm names exactly what it removes, and never scrolls sideways. */
  overflow-wrap: anywhere;
}

/* The × on the title's first line: the title's top padding plus half its
   line, less half the button. */
.ik-confirm__panel > .ik-modal__close {
  position: absolute;
  top: calc(18px + (1.25 * 18px - 32px) / 2);
  right: 10px;
  margin: 0; /* not the Modal header's −7px: that put its tap target past the panel's edge, and the panel scrolled sideways */
}

.ik-confirm__content {
  margin: 0;
  display: block;
  padding: 10px var(--ik-confirm-inset) 18px;
  color: var(--color-text-muted);
  font-size: 14px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

/* Rich words (the default slot, `useConfirmAction`'s `body`): paragraphs and
   a list 8px apart, a list indented as text is. */
.ik-confirm__content > :is(p, ul, ol) {
  margin: 0;
}

.ik-confirm__content > :is(p, ul, ol) + :is(p, ul, ol) {
  margin-top: 8px;
}

.ik-confirm__content :is(ul, ol) {
  padding-left: 20px;
}

.ik-confirm__content strong {
  color: var(--color-text-strong);
}

.ik-confirm__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  /* No line over the actions: in a card this small it cut it in two. The
     space alone sets them apart, 26px under the text. */
  padding: 8px var(--ik-confirm-inset) 20px;
}

/* The compact sheet (a phone). */
.ik-confirm--sheet[open] {
  align-items: end;
}

.ik-confirm--sheet > .ik-confirm__panel {
  width: 100%;
  max-height: min(92dvh, calc(100dvh - 12px));
  border-width: 1px 0 0;
  border-radius: 18px 18px 0 0;
  box-shadow: 0 -12px 40px rgba(0, 0, 0, .45);
  transform: translateY(100%);
  transition: transform .28s cubic-bezier(.32, .72, 0, 1);
}

.ik-confirm--sheet.ik-confirm--open > .ik-confirm__panel {
  opacity: 1;
  transform: none;
}

.ik-confirm--sheet .ik-confirm__title {
  padding: 20px 56px 0 18px;
}

.ik-confirm--sheet .ik-confirm__panel > .ik-modal__close {
  top: calc(20px + (1.25 * 18px - 32px) / 2);
}

.ik-confirm--sheet .ik-confirm__content {
  padding: 8px 18px 16px;
}

/* The confirm button first, nearest the thumb; the DOM keeps Cancel first. */
.ik-confirm--sheet .ik-confirm__actions {
  flex-direction: column-reverse;
  align-items: stretch;
  padding: 8px 18px max(14px, env(safe-area-inset-bottom, 0px));
}

.ik-confirm--sheet .ik-confirm__actions > .ik-button {
  --ik-button-height: 44px;
}

@media (max-width: 520px) {
  .ik-confirm:not(.ik-confirm--sheet) > .ik-confirm__panel {
    width: calc(100vw - 24px);
  }

  .ik-confirm:not(.ik-confirm--sheet) .ik-confirm__actions > * {
    flex: 1 1 0;
  }
}

@media (max-width: 420px) {
  .ik-confirm:not(.ik-confirm--sheet) .ik-confirm__actions {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ik-confirm::backdrop,
  .ik-confirm__panel,
  .ik-confirm--sheet > .ik-confirm__panel {
    transition: none;
  }
}
</style>
