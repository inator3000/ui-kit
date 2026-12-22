<template>
  <dialog
    ref="dialog"
    class="ik-modal"
    :class="[
      `ik-modal--${size}`,
      {
        'ik-modal--sheet': sheet,
        'ik-modal--tall': tall,
        'ik-modal--open': open,
        'ik-modal--dragging': sheet && swipe.dragging.value,
        'ik-modal--busy': busy,
      },
    ]"
    v-bind="attrs"
    :aria-labelledby="hasTitle ? titleId : undefined"
    :aria-busy="busy || undefined"
    @cancel="onCancel"
    @keydown="onKeydown"
    @close="onClose"
    @pointerdown="onPointerdown"
    @click="onClick"
    @focusin="onFocusin"
  >
    <div
      ref="panel"
      class="ik-modal__panel"
      tabindex="-1"
      :style="swipe.offset.value > 0 ? { '--ik-sheet-drag': `${swipe.offset.value}px` } : undefined"
    >
      <header
        v-if="hasHeader"
        class="ik-modal__header"
        @pointerdown="swipe.handlers.onPointerdown"
        @pointermove="swipe.handlers.onPointermove"
        @pointerup="swipe.handlers.onPointerup"
        @pointercancel="swipe.handlers.onPointercancel"
        @touchstart.passive="swipe.handlers.onTouchstart"
        @touchmove="swipe.handlers.onTouchmove"
        @touchend="swipe.handlers.onTouchend"
        @touchcancel="swipe.handlers.onTouchcancel"
      >
        <span v-if="swipeEnabled" class="ik-modal__handle" aria-hidden="true" />
        <div class="ik-modal__heading">
          <h2 v-if="hasTitle" :id="titleId" class="ik-modal__title"><slot name="title">{{ title }}</slot></h2>
          <p v-if="subtitle || slots.subtitle" class="ik-modal__subtitle"><slot name="subtitle">{{ subtitle }}</slot></p>
        </div>
        <!-- Icon actions on the title's line, before the ×. -->
        <div v-if="slots['header-actions']" class="ik-modal__header-actions">
          <slot name="header-actions" />
        </div>
        <button
          v-if="closable"
          type="button"
          class="ik-modal__close"
          aria-label="Close"
          :disabled="busy"
          @click="requestClose"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
        </button>
      </header>
      <div ref="body" class="ik-modal__body">
        <slot :request-close="requestClose" />
      </div>
      <SessionEndedNotice class="ik-modal__session" :active="show && dirty" />
      <footer v-if="slots.footer" ref="footer" class="ik-modal__footer" :class="{ 'ik-modal__footer--divided': scrolls }">
        <slot name="footer" :request-close="requestClose" />
      </footer>
      <ConfirmDialog
        ref="question"
        v-model:show="asking"
        :title="prompt.title"
        :content="prompt.content"
        :confirm-label="prompt.confirmLabel"
        :cancel-label="prompt.cancelLabel"
        tone="danger"
        :mobile-sheet="mobileSheet"
        @confirm="answer(true)"
        @cancel="answer(false)"
      />
    </div>
  </dialog>
</template>

<script setup lang="ts">
// A dialog: a native `<dialog>` the browser opens on its top layer with the
// page behind it inert and the focus kept inside; a centred card on a
// desktop, a bottom sheet on a phone (swipe down to close, kept above the
// keyboard). Its parts: a header (the title, a subtitle, `#header-actions`
// on the title's line before the ×), a body
// that scrolls, a footer that does not (`ModalFooter` with the actions),
// under a line only while the body scrolls (there is more above it); when
// everything fits, no line cuts the card (its pixel is kept, so nothing moves).
// 22px inset throughout (18 on the sheet, 16 under 640px); the title 18px
// from the top. Escape, the ×, a click outside, a swipe and `requestClose`
// (the Cancel button) and the browser's Back all go the same way: never while
// `busy`, and with `dirty` only once "Discard changes?" is answered. Back
// closes the dialog and leaves the page where it is (`shell/dialogBack`). A file input's picker
// dismissed inside it (its `cancel` bubbles to the dialog) is not an
// Escape: the form stays. Focus goes to the first
// control of the body (not the footer: a Delete must not take it); the
// browser gives it back where it was on close.
//
// Everything outside the dialog is inert while it is open: a popover that
// renders itself at the end of `<body>` (naive's select menu, date picker)
// cannot be used inside; v2 controls draw theirs inside the dialog.
import { computed, onBeforeUnmount, onMounted, ref, useAttrs, useId, useSlots, useTemplateRef, watch } from 'vue'
import { firstControl, useDialog } from '../composables/useDialog'
import { DEFAULT_DISCARD_PROMPT, type DiscardPrompt } from '../composables/useDiscardGuard'
import { useKeyboardInset } from '../composables/useKeyboardInset'
import { useMediaQuery } from '../composables/useMediaQuery'
import { useSwipeToClose } from '../composables/useSwipeToClose'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { leavePageHeader } from './pageHeader'
import ConfirmDialog from './ConfirmDialog.vue'
import SessionEndedNotice from './SessionEndedNotice.vue'

// Opened from a page header's ⋮ or button, still not the header's row.
leavePageHeader()

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  show: boolean
  title?: string
  /** Under the title, muted and monospace: an id, a path, a count. */
  subtitle?: string
  /** The card's width: 480, 560, 680, 760 or 980px (less on a narrow screen). */
  size?: 'narrow' | 'compact' | 'medium' | 'default' | 'wide'
  /** The × in the header. */
  closable?: boolean
  /** A click outside closes. */
  maskClosable?: boolean
  closeOnEsc?: boolean
  /** Saving: nothing closes it, the × is disabled. */
  busy?: boolean
  /** On a phone a bottom sheet; `false` keeps a centred card there too. */
  mobileSheet?: boolean
  /** Unsaved changes: closing asks "Discard changes?" first. */
  dirty?: boolean
  /** The words of that question. */
  discardPrompt?: DiscardPrompt
  /** While open and dirty, a reload or leaving the page asks the browser first. */
  warnOnUnload?: boolean
  /** One height (640px, less on a short screen) whatever the body holds: a list that filters as one types does not jump. */
  tall?: boolean
  /**
   * What takes focus as it opens: the body's first control (`control`), or
   * the dialog itself (`dialog`), for a sheet a finger opened whose first
   * control is a text field: no keyboard comes up over it. Tab still goes
   * to the first control.
   */
  initialFocus?: 'control' | 'dialog'
}>(), {
  title: '',
  subtitle: '',
  size: 'default',
  closable: true,
  maskClosable: true,
  closeOnEsc: true,
  busy: false,
  mobileSheet: true,
  dirty: false,
  discardPrompt: undefined,
  warnOnUnload: true,
  tall: false,
  initialFocus: 'control',
})

const emit = defineEmits<{
  'update:show': [value: boolean]
  /** The dialog is in and its transition over: focus is placed. */
  'after-enter': []
  /** The dialog is out. */
  'after-leave': []
}>()

const slots = useSlots()
const attrs = useAttrs()
const titleId = useId()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const panel = useTemplateRef<HTMLElement>('panel')
const body = useTemplateRef<HTMLElement>('body')
const footer = useTemplateRef<HTMLElement>('footer')
const question = useTemplateRef<InstanceType<typeof ConfirmDialog>>('question')

const isMobile = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const sheet = computed(() => props.mobileSheet && isMobile.value)
const hasTitle = computed(() => Boolean(props.title || slots.title))
const hasHeader = computed(() => hasTitle.value || Boolean(props.subtitle || slots.subtitle) || props.closable || sheet.value)

// "Discard changes?": one question at a time; a second ask while it is open
// resolves false at once, so a sheet swiped and Escaped asks once.
const asking = ref(false)
const prompt = computed(() => ({ ...DEFAULT_DISCARD_PROMPT, ...props.discardPrompt }))
let resolveAnswer: ((discarded: boolean) => void) | null = null
function ask(): Promise<boolean> {
  if (asking.value) return Promise.resolve(false)
  asking.value = true
  return new Promise((resolve) => { resolveAnswer = resolve })
}
function answer(discarded: boolean) {
  const resolve = resolveAnswer
  resolveAnswer = null
  resolve?.(discarded)
}

/**
 * Closes the dialog the way Escape does: never while busy, and with unsaved
 * changes only once the user chose to discard them. Resolves whether it
 * closed. The default and footer slots get it as `requestClose`, for Cancel.
 */
function requestClose(): Promise<boolean> {
  if (props.busy || !props.show) return Promise.resolve(false)
  if (!props.dirty) {
    emit('update:show', false)
    return Promise.resolve(true)
  }
  return ask().then((discarded) => {
    // The answer took a while: the application may have closed or saved since.
    if (!discarded || !props.show || props.busy) return false
    emit('update:show', false)
    return true
  })
}
defineExpose({ requestClose, placeFocus })

// The control the kit put the focus on (as it opened, or as the body's first
// control arrived), until the user moves on: a re-render that takes it away
// hands the focus to the control that comes (the watch below).
let placed: HTMLElement | null = null
function placeFocus() {
  const root = body.value
  const control = root && props.initialFocus === 'control' ? firstControl(root, footer.value) : null
  placed = control
  if (control) control.focus({ preventScroll: true })
  else panel.value?.focus({ preventScroll: true })
}

// The control the user was in, for a dialog the browser closed on its own:
// focus goes back there, not to the first control.
let lastFocused: HTMLElement | null = null
function onFocusin(event: FocusEvent) {
  const target = event.target as HTMLElement | null
  if (target && target !== panel.value && !question.value?.$el?.contains(target)) lastFocused = target
}
function restoreFocus() {
  const last = lastFocused
  if (last?.isConnected && dialog.value?.contains(last) && !last.matches(':disabled')) last.focus({ preventScroll: true })
  else placeFocus()
}

const { open, onCancel: dialogCancel, onClose, onPointerdown, onClick: dialogClick, isOwn } = useDialog({
  dialog,
  panel,
  show: () => props.show,
  dismiss: () => { void requestClose() },
  // The browser's Back, and Android's back gesture: as Escape, or as the ×
  // for a dialog Escape does not close. One with neither stays, and the page
  // with it. `dirty` asks.
  back: {
    dismiss: () => { if (props.closeOnEsc || props.closable) void requestClose() },
    guarded: () => props.dirty || props.busy || !(props.closeOnEsc || props.closable),
    confirm: async () => {
      if (props.busy || !(props.closeOnEsc || props.closable)) return false
      return !props.dirty || (await ask() && !props.busy)
    },
    close: () => emit('update:show', false),
  },
  // Shown again after the browser closed it. With the question still up, it
  // goes back on top (showing the form again put it under the form) and
  // nothing else: the Escape was for the question. Otherwise focus returns
  // to the control the user was in, then the Escape rule (none with
  // `closeOnEsc` off).
  closedByBrowser() {
    if (asking.value) {
      question.value?.raise()
      return
    }
    restoreFocus()
    if (props.closeOnEsc) void requestClose()
  },
  // Focus on `shown`, before the first frame: left to `opened`, the browser's
  // own focus sat on the × for the length of the transition. A body that is
  // not rendered yet (it comes with the open flag, in the flush after the
  // `show` watcher) leaves it on the panel; the observer below moves it on.
  shown() {
    placeFocus()
  },
  opened() {
    emit('after-enter')
  },
  closed() {
    emit('after-leave')
  },
})

// Escape only: a file input's dismissed picker fires a bubbling `cancel` too.
function onCancel(event: Event) {
  if (!isOwn(event)) return
  if (!props.closeOnEsc) {
    event.preventDefault()
    return
  }
  dialogCancel(event)
}

// Escape in a search field with text in it: Chromium and Safari erase the
// text and leave the dialog open, so the next Escape finds a clean form and
// closes it without a question. Here it is the dialog's Escape at once, the
// text kept. One the field used itself (its list of suggestions) is prevented.
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
  const target = event.target
  if (!(target instanceof HTMLInputElement) || target.type !== 'search' || !target.value) return
  if (target.closest('dialog') !== dialog.value) return
  event.preventDefault()
  if (props.closeOnEsc && !event.repeat) void requestClose()
}

function onClick(event: MouseEvent) {
  if (props.maskClosable) dialogClick(event)
}

// Swiping the sheet down closes it, like the mask: never while busy, nor
// when the application keeps the dialog open.
const swipeEnabled = computed(() => sheet.value && !props.busy && props.closable && props.maskClosable)
const swipe = useSwipeToClose(() => swipeEnabled.value, () => {
  void requestClose().then((closed) => {
    // Kept open (an unsaved-changes guard): the sheet springs back.
    if (!closed) swipe.reset()
  })
})
// Closed by the owner (saved, a live update took the record away) while the
// question is up: the question goes with it, unanswered, so nothing modal
// is left over an empty page.
watch(() => props.show, (visible) => {
  if (visible) {
    swipe.reset()
    lastFocused = null
    placed = null
  } else if (asking.value) {
    asking.value = false
    answer(false)
  }
})

// The sheet stays above the on-screen keyboard.
useKeyboardInset(panel, computed(() => props.show && sheet.value))

// Leaving the page with unsaved changes asks the browser first.
function onBeforeUnload(event: BeforeUnloadEvent) {
  if (!props.show || !props.dirty || !props.warnOnUnload) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

// A body that gets its first control later takes focus then, while focus is
// still on the panel: one rendered with the open flag (`<template
// v-if="record">` set together with `show`: the slot re-renders in the same
// flush, after `shown` found nothing, and this runs before the first frame)
// or one still loading. On the element's own `open`, not the transition's:
// that only starts a frame later. The same when the control the kit placed
// the focus on was taken away before the user moved on, and the focus is on
// nothing: a body re-rendered as it opens (the form left from the last time
// swapped for a Loading, a field for another) took it away, and the browser
// dropped the focus to the page's body behind the dialog. A control the user
// moved to and that goes leaves the focus where the browser puts it, as
// before.
// Whether the body scrolls, for the footer's line: measured whenever the
// body or anything in it changes size, and when its children change.
const scrolls = ref(false)
let sizeWatch: ResizeObserver | null = null
let childWatch: MutationObserver | null = null
function measureBody() {
  const element = body.value
  scrolls.value = Boolean(element) && element!.scrollHeight > element!.clientHeight + 1
}
function watchSizes() {
  if (!sizeWatch || !body.value) return
  sizeWatch.disconnect()
  sizeWatch.observe(body.value)
  for (const child of body.value.children) sizeWatch.observe(child)
}
onMounted(() => {
  if (!body.value || typeof ResizeObserver === 'undefined') return
  sizeWatch = new ResizeObserver(measureBody)
  watchSizes()
  if (typeof MutationObserver !== 'undefined') {
    childWatch = new MutationObserver(() => { watchSizes(); measureBody() })
    childWatch.observe(body.value, { childList: true, subtree: true })
  }
})
onBeforeUnmount(() => { sizeWatch?.disconnect(); childWatch?.disconnect() })

let contentWatch: MutationObserver | null = null
onMounted(() => {
  if (typeof MutationObserver === 'undefined' || !body.value) return
  contentWatch = new MutationObserver(() => {
    const active = document.activeElement
    const nowhere = !active || active === document.body || active === document.documentElement
    const takenAway = nowhere && placed !== null && !placed.isConnected && lastFocused === placed
    if (!props.show || !dialog.value?.open || (active !== panel.value && !takenAway)) return
    if (props.initialFocus === 'dialog') return
    const control = body.value ? firstControl(body.value, footer.value) : null
    if (!control) return
    placed = control
    control.focus({ preventScroll: true })
  })
  contentWatch.observe(body.value, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'tabindex'] })
})
onBeforeUnmount(() => contentWatch?.disconnect())
</script>

<style>
.ik-modal {
  /* The side padding of the header, the body and the footer, public: a
     CardRows in the body runs edge to edge by it. 22px on the card, 18px on
     the sheet, 16px on both at 640px and below. */
  --ik-modal-inset: 22px;
  --ik-modal-width: 760px;
  --ik-modal-radius: 14px;
  --ik-modal-title-size: 18px;
  --ik-modal-scrim: rgba(0, 0, 0, .55);
  --ik-modal-sheet-scrim: rgba(0, 0, 0, .62);
  --ik-modal-sheet-divider: var(--color-border-strong, rgba(255, 255, 255, .16));
  --ik-card-inset: var(--ik-modal-inset);
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-strong);
  overflow: visible;
}

.ik-modal[open] {
  display: grid;
  place-items: center;
}

.ik-modal::backdrop {
  background: var(--ik-modal-scrim);
  opacity: 0;
  transition: opacity .22s ease;
}

.ik-modal--open::backdrop {
  opacity: 1;
}

.ik-modal--wide { --ik-modal-width: 980px; }
.ik-modal--medium { --ik-modal-width: 680px; }
.ik-modal--compact { --ik-modal-width: 560px; }
.ik-modal--narrow { --ik-modal-width: 480px; }

.ik-modal__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(var(--ik-modal-width), calc(100vw - 28px));
  max-height: min(900px, calc(100dvh - 28px));
  border: 1px solid var(--color-border);
  border-radius: var(--ik-modal-radius);
  background: var(--color-surface-raised);
  box-shadow: 0 30px 80px rgba(0, 0, 0, .55), 0 8px 24px rgba(0, 0, 0, .4);
  outline: none;
  opacity: 0;
  transform: scale(.5); /* from the press that opened it (useDialog sets the origin), as naive's modals grew from their button: half size, so the growth reads */
  transition: opacity .22s ease, transform .22s cubic-bezier(.32, .72, 0, 1);
}

/* The state classes reach the panel and its parts by child combinators: a
   Modal opened inside another one (a picker in a form) must not take the
   outer one's open, sheet or tall look, or its panel neither comes in nor
   goes out. */
.ik-modal--open > .ik-modal__panel {
  opacity: 1;
  transform: none;
}

/* One height whatever the body holds. */
.ik-modal--tall > .ik-modal__panel {
  height: min(640px, calc(100dvh - 28px));
}

.ik-modal__header {
  position: relative;
  display: flex;
  flex: none;
  align-items: flex-start;
  gap: 11px;
  min-width: 0;
  padding: 18px var(--ik-modal-inset) 8px;
}

.ik-modal__heading {
  flex: 1 1 auto;
  min-width: 0;
}

.ik-modal__title {
  margin: 0;
  color: var(--color-text-strong);
  font-size: var(--ik-modal-title-size);
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.ik-modal__subtitle {
  margin: 5px 0 0;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, ui-monospace, monospace);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.45;
}

/* `#header-actions`: quiet icon buttons right-aligned on the title's first
   line, 4px before the ×, which stays the last; a 28px `Button` centred on
   that line as the × is. */
.ik-modal__header-actions {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  height: 32px;
  margin: calc((1.25 * var(--ik-modal-title-size, 18px) - 32px) / 2) -7px 0 0;
}

.ik-modal__header-actions:empty {
  display: none;
}

/* The ×: a bare 18px glyph in a 32px round button, a 40px tap target
   around it, on the title's first line (half the difference between the
   title's line and the button); its glyph 2px in from the inset. */
.ik-modal__close {
  position: relative;
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: calc((1.25 * var(--ik-modal-title-size, 18px) - 32px) / 2) -7px 0 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color .15s, color .15s;
}

.ik-modal__close svg {
  width: 18px;
  height: 18px;
}

.ik-modal__close::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 40px;
  height: 40px;
  transform: translate(-50%, -50%);
}

.ik-modal__close:disabled {
  cursor: not-allowed;
  opacity: .48;
}

@media (hover: hover) and (pointer: fine) {
  .ik-modal__close:hover:not(:disabled) {
    background: color-mix(in srgb, var(--color-text-strong) 9%, transparent);
    color: var(--color-text-strong);
  }
}

.ik-modal__close:active:not(:disabled) {
  background: color-mix(in srgb, var(--color-text-strong) 14%, transparent);
  color: var(--color-text-strong);
}

.ik-modal__close:focus-visible {
  outline: none;
  background: color-mix(in srgb, var(--color-text-strong) 9%, transparent);
  color: var(--color-text-strong);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
}

.ik-modal__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 10px var(--ik-modal-inset) 20px;
}

/* No header: the body starts the inset down. */
.ik-modal__body:first-child {
  padding-top: var(--ik-modal-inset);
}

.ik-modal__body:has(+ .ik-modal__footer) {
  padding-bottom: 22px;
}

/* Between the body and the footer, so it is seen wherever the body is scrolled to. */
.ik-modal__session {
  flex: none;
  margin: 4px var(--ik-modal-inset) 8px;
}

/* Rows in the body run edge to edge, their text on the inset. */
.ik-modal__body > .ik-card__rows {
  margin-inline: calc(-1 * var(--ik-modal-inset));
}

.ik-modal__footer {
  flex: none;
  padding: 16px var(--ik-modal-inset) 20px;
  /* A line only while the body scrolls (`--divided`); its pixel is always there. */
  border-top: 1px solid transparent;
}

/* The border colour: the divider is all but the raised panel's own. */
.ik-modal__footer--divided {
  border-top-color: var(--color-border);
}

/* The bottom sheet (a phone): the panel leaves the centred flow and sits on
   the bottom edge, above the on-screen keyboard (useKeyboardInset writes the
   two viewport variables on it); its header is the drag handle. */
.ik-modal--sheet[open] {
  align-items: end;
}

.ik-modal--sheet::backdrop {
  background: var(--ik-modal-sheet-scrim);
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
}

.ik-modal--sheet {
  --ik-modal-inset: 18px;
}

.ik-modal--sheet > .ik-modal__panel {
  width: 100%;
  max-height: min(92dvh, calc(var(--ik-visual-viewport-height, 100dvh) - 12px));
  margin-bottom: var(--ik-keyboard-inset, 0px);
  border-width: 1px 0 0;
  border-radius: 18px 18px 0 0;
  box-shadow: 0 -12px 40px rgba(0, 0, 0, .45);
  opacity: 1;
  transform: translateY(100%);
  transition: transform .28s cubic-bezier(.32, .72, 0, 1);
}

.ik-modal--sheet.ik-modal--open > .ik-modal__panel {
  transform: translateY(var(--ik-sheet-drag, 0px));
}

.ik-modal--sheet.ik-modal--dragging > .ik-modal__panel {
  transition: none;
}

.ik-modal--sheet.ik-modal--tall > .ik-modal__panel {
  height: min(82dvh, 760px);
}

.ik-modal--sheet > :where(.ik-modal__panel) > .ik-modal__header {
  padding: 22px var(--ik-modal-inset) 8px;
  touch-action: none;
  user-select: none;
}

.ik-modal__handle {
  position: absolute;
  top: 8px;
  left: 50%;
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-text-muted) 58%, transparent);
  transform: translateX(-50%);
}

.ik-modal--sheet > :where(.ik-modal__panel) > .ik-modal__body {
  padding: 8px var(--ik-modal-inset) 16px;
}

.ik-modal--sheet > :where(.ik-modal__panel) > .ik-modal__footer {
  padding: 12px var(--ik-modal-inset) max(12px, env(safe-area-inset-bottom, 0px));
}

.ik-modal--sheet > :where(.ik-modal__panel) > .ik-modal__footer--divided {
  border-top-color: var(--ik-modal-sheet-divider);
}

/* The keyboard covers the home indicator: no safe-area gap above it. */
.ik-modal--sheet > .ik-modal__panel[data-ik-keyboard] > .ik-modal__footer {
  padding-bottom: 12px;
}

@media (max-width: 640px) {
  .ik-modal,
  .ik-modal--sheet {
    --ik-modal-inset: 16px;
  }

  .ik-modal:not(.ik-modal--sheet) > .ik-modal__panel {
    width: calc(100vw - 24px);
    max-height: calc(100dvh - 24px);
  }

  .ik-modal:not(.ik-modal--sheet) > :where(.ik-modal__panel) > .ik-modal__header {
    padding: 16px var(--ik-modal-inset) 7px;
  }

  .ik-modal:not(.ik-modal--sheet) > :where(.ik-modal__panel) > .ik-modal__body {
    padding: 9px var(--ik-modal-inset) 16px;
  }

  .ik-modal:not(.ik-modal--sheet) > :where(.ik-modal__panel) > .ik-modal__footer {
    padding-bottom: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ik-modal::backdrop,
  .ik-modal__panel,
  .ik-modal--sheet > .ik-modal__panel {
    transition: none;
  }
}
</style>
