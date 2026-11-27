<template>
  <n-modal
    v-bind="{ ...labelAttrs, ...$attrs }"
    :data-inator-modal-card="cardId"
    tabindex="-1"
    :show="show"
    preset="card"
    :title="ownHeader ? undefined : title"
    :closable="!busy && closable"
    :mask-closable="!busy && maskClosable"
    :close-on-esc="!busy && closeOnEsc"
    :aria-busy="busy ? 'true' : undefined"
    class="inator-modal-card"
    :class="[
      `inator-modal-card--${size}`,
      {
        'inator-modal-card--sheet': sheet,
        'inator-modal-card--dragging': sheet && swipe.dragging.value,
      },
    ]"
    @update:show="onUpdateShow"
    @after-enter="onAfterEnter"
  >
    <template v-if="ownHeader" #header>
      <div
        ref="heading"
        class="inator-modal-card__heading"
        @pointerdown="swipe.handlers.onPointerdown"
        @pointermove="swipe.handlers.onPointermove"
        @pointerup="swipe.handlers.onPointerup"
        @pointercancel="swipe.handlers.onPointercancel"
        @touchstart.passive="swipe.handlers.onTouchstart"
        @touchmove.passive="swipe.handlers.onTouchmove"
        @touchend="swipe.handlers.onTouchend"
        @touchcancel="swipe.handlers.onTouchcancel"
      >
        <span v-if="swipeEnabled" class="inator-modal-card__handle" aria-hidden="true" />
        <div
          :id="hasTitle ? titleId : undefined"
          class="inator-modal-card__title"
          :role="hasTitle ? 'heading' : undefined"
          :aria-level="hasTitle ? 2 : undefined"
        >
          <slot name="title">{{ title }}</slot>
        </div>
        <div v-if="subtitle || $slots.subtitle" class="inator-modal-card__subtitle">
          <slot name="subtitle">{{ subtitle }}</slot>
        </div>
      </div>
    </template>
    <slot :request-close="requestClose" />
    <!-- Below the scrolling body on the centred card and on the sheet, so a
         long form never scrolls its actions away. Content that renders
         nothing (a `v-if` that is false) leaves no footer. -->
    <template v-if="$slots.footer" #footer>
      <slot name="footer" :request-close="requestClose" />
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useAttrs, useId, useSlots, useTemplateRef, watch } from 'vue'
import { NModal } from 'naive-ui'
import { useDiscardGuard, type DiscardPrompt } from '../composables/useDiscardGuard'
import { useKeyboardInset } from '../composables/useKeyboardInset'
import { useMediaQuery } from '../composables/useMediaQuery'
import { useSwipeToClose } from '../composables/useSwipeToClose'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  show: boolean
  title?: string
  subtitle?: string
  size?: 'narrow' | 'compact' | 'medium' | 'default' | 'wide'
  closable?: boolean
  maskClosable?: boolean
  closeOnEsc?: boolean
  busy?: boolean
  /**
   * Below the kit's mobile breakpoint the card is a bottom sheet. `false`
   * keeps this one a centred dialog on phones too.
   */
  mobileSheet?: boolean
  /**
   * The form holds unsaved changes: Escape, a click on the mask, the close
   * button, a swipe down and `requestClose` (the Cancel button) ask
   * "Discard changes?" first, and closing is up to the answer.
   */
  dirty?: boolean
  /** The words of that question (title, content, confirm and cancel labels). */
  discardPrompt?: DiscardPrompt
  /** While open and dirty, a reload or leaving the page asks the browser first. */
  warnOnUnload?: boolean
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
})

// `after-enter` is declared so an application's listener runs after the
// kit's focus instead of falling through to NModal next to it.
const emit = defineEmits<{
  'update:show': [value: boolean]
  'after-enter': []
}>()

const slots = useSlots()
const attrs = useAttrs()
const isMobile = useMediaQuery(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`)
const sheet = computed(() => props.mobileSheet && isMobile.value)
const hasRichHeader = computed(() => !!props.subtitle || !!slots.title || !!slots.subtitle)
// A sheet always draws its own header: it carries the grab handle.
const ownHeader = computed(() => sheet.value || hasRichHeader.value)

// The dialog is announced by its title unless the application names it.
const titleId = useId()
const hasTitle = computed(() => !!props.title || !!slots.title)
const labelAttrs = computed(() => {
  if (attrs['aria-label'] || attrs['aria-labelledby']) return {}
  if (ownHeader.value) return hasTitle.value ? { 'aria-labelledby': titleId } : {}
  return props.title ? { 'aria-label': props.title } : {}
})

const discard = useDiscardGuard({
  dirty: () => props.dirty,
  active: () => props.show,
  prompt: () => props.discardPrompt,
  warnOnUnload: () => props.warnOnUnload,
})

/**
 * Closes the dialog the way Escape does: never while busy, and with unsaved
 * changes only once the user chose to discard them. Resolves whether it
 * closed. The default and footer slots get it as `requestClose`, for Cancel.
 */
function requestClose(): Promise<boolean> {
  if (props.busy || !props.show) return Promise.resolve(false)
  // Nothing to lose: close at once, in the same tick as before the guard.
  if (!discard.guarding()) {
    emit('update:show', false)
    return Promise.resolve(true)
  }
  return discard.confirmDiscard().then((discarded) => {
    // The answer took a while: the application may have closed or saved since.
    if (!discarded || !props.show || props.busy) return false
    emit('update:show', false)
    return true
  })
}

defineExpose({ requestClose })

function onUpdateShow(value: boolean) {
  if (value) emit('update:show', true)
  else void requestClose()
}

// Swiping the sheet down closes it, like the mask: never while busy, nor
// when the application keeps the dialog open.
const swipeEnabled = computed(() => sheet.value && !props.busy && props.closable && props.maskClosable)
const swipe = useSwipeToClose(() => swipeEnabled.value, () => {
  onUpdateShow(false)
  // `show` is the application's: when it keeps the sheet open (an
  // unsaved-changes guard), the sheet springs back instead of staying
  // where the finger let go.
  void nextTick(() => {
    if (props.show) swipe.reset()
  })
})
watch(() => props.show, (visible) => {
  if (visible) swipe.reset()
})

// The sheet stays above the on-screen keyboard.
const cardElement = shallowRef<HTMLElement | null>(null)
const heading = useTemplateRef<HTMLElement>('heading')
watch(heading, (element) => {
  cardElement.value = element?.closest<HTMLElement>('.inator-modal-card') ?? null
})
useKeyboardInset(cardElement, computed(() => props.show && sheet.value))

// naive-ui's focus trap looks for a control as the dialog starts to open.
// A dialog whose content comes later (still loading) or one opened over
// another dialog (a delete confirmation) is left with focus on the trap's
// own sentinel, outside the card, so Tab and a screen reader start from
// nowhere. Once the card is in, focus goes to the first control of its body,
// else to the card itself. The footer's actions do not count: a Delete must
// not take focus while the form above it is still loading. Until the body has
// a control the card watches its content and moves focus to the first one
// that appears, while focus is still on the card or outside it; focus given
// back to the card (a confirmation over it closed) goes on to that control
// too. It never takes focus from something already focused inside, and only
// the topmost dialog moves focus, so the trap of a dialog over this one is
// never fought. A dialog opened with naive's `auto-focus` off places focus
// itself.
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
const cardId = useId()
let contentWatch: MutationObserver | null = null
let watchedCard: HTMLElement | null = null

function findCard() {
  return document.querySelector<HTMLElement>(`[data-inator-modal-card="${cardId}"]`)
}

// naive-ui's card header and its inner wrapper both say `role="heading"`,
// with no level, and the outer one holds the close button: a screen reader
// heard «Title close», «Title» and, on a sheet, the title a third time. The
// dialog has one heading, its title, at level 2: the wrapper that holds the
// title when naive draws it, else the kit's own title element (the sheet,
// a subtitle). Written on the elements after each render of the header.
function settleHeading() {
  const header = findCard()?.querySelector<HTMLElement>(':scope > .n-card-header')
  if (!header) return
  header.removeAttribute('role')
  const main = header.querySelector<HTMLElement>(':scope > .n-card-header__main')
  if (!main) return
  if (!ownHeader.value && props.title) {
    main.setAttribute('role', 'heading')
    main.setAttribute('aria-level', '2')
  } else {
    main.removeAttribute('role')
    main.removeAttribute('aria-level')
  }
}
// Not during setup: a server render has no document.
// naive draws its header for a title or a close button: `busy` and `closable`
// can rebuild it.
watch([() => props.show, () => props.title, () => props.busy, () => props.closable, ownHeader], () => {
  if (props.show) void nextTick(settleHeading)
}, { flush: 'post' })
onMounted(() => {
  if (props.show) void nextTick(settleHeading)
})

function firstControl(card: HTMLElement) {
  const controls = card.querySelector('.n-card-content')?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []
  return [...controls].find(control => !control.closest('.inator-modal-footer')) ?? null
}

// naive teleports a dialog once, on its first show, and stacks it by the
// z-index it gets on every show, so the document order is not the stacking
// order: the outermost z-index is.
function layer(element: Element) {
  let z = 0
  for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
    const value = Number.parseInt(getComputedStyle(node).zIndex, 10)
    if (!Number.isNaN(value)) z = value
  }
  return z
}

function isTopmost(card: HTMLElement) {
  const own = layer(card)
  return [...document.querySelectorAll('[aria-modal="true"]')].every((dialog) => {
    if (dialog === card || card.contains(dialog)) return true
    const other = layer(dialog)
    return other < own || (other === own && !(card.compareDocumentPosition(dialog) & Node.DOCUMENT_POSITION_FOLLOWING))
  })
}

/** Moves focus in when it should; true once there is nothing left to do. */
function focusInside(card: HTMLElement) {
  const active = document.activeElement
  if (active !== card && card.contains(active)) return true
  if (!isTopmost(card)) return false
  const control = firstControl(card)
  if (control) {
    control.focus({ preventScroll: true })
    return true
  }
  if (active !== card) card.focus({ preventScroll: true })
  return false
}

function dialogLeaving() {
  return [...document.querySelectorAll('[aria-modal="true"]')]
    .some(dialog => [...dialog.classList].some(name => name.endsWith('-leave-active')))
}

// Focus given back to the card comes from a dialog over it as that one
// starts to leave (and once more when it is gone). The card moves focus on
// once that dialog is gone, checking each frame for about two seconds.
function onCardFocus(event: FocusEvent) {
  if (event.target !== event.currentTarget) return
  const card = event.currentTarget as HTMLElement
  let frames = 0
  const retry = () => {
    if (watchedCard !== card || !props.show) return
    if (focusInside(card)) stopFocusing()
    else if (document.activeElement === card && dialogLeaving() && ++frames < 120) requestAnimationFrame(retry)
  }
  requestAnimationFrame(retry)
}

function stopFocusing() {
  contentWatch?.disconnect()
  contentWatch = null
  watchedCard?.removeEventListener('focusin', onCardFocus)
  watchedCard = null
}

const ownFocus = computed(() => attrs.autoFocus === false || attrs['auto-focus'] === false)

function onAfterEnter() {
  settleHeading()
  stopFocusing()
  const card = findCard()
  if (props.show && !ownFocus.value && card && !focusInside(card)) {
    contentWatch = new MutationObserver(() => {
      if (!props.show || focusInside(card)) stopFocusing()
    })
    contentWatch.observe(card, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'tabindex'] })
    watchedCard = card
    card.addEventListener('focusin', onCardFocus)
  }
  emit('after-enter')
}

// As the dialog starts to open, naive's trap parks focus on its own sentinel
// when the body has no control yet. A dialog opened over this one before it
// is in (a confirmation on a slow machine) remembers that sentinel as where
// to give focus back, and naive gives it back twice, as the confirmation
// starts to leave and once more when it is gone: the second time focus moves
// from this card's first field to the sentinel, which the trap reads as
// Shift+Tab and sends to the last field. The card itself takes focus from
// the start, so what is remembered is the card, which passes focus on to
// its control. The control itself still waits for the card to be in: one
// focused while the card grows could open its tip (an InfoTip opens on a
// visible focus) where the control was, half its size, over the control.
watch(() => props.show, (visible) => {
  if (!visible) {
    stopFocusing()
    return
  }
  void nextTick(() => {
    const card = findCard()
    if (!props.show || ownFocus.value || !card || card.contains(document.activeElement) || !isTopmost(card)) return
    card.focus({ preventScroll: true })
  })
})
onBeforeUnmount(stopFocusing)

// The sheet follows the finger. Written on the element, like the keyboard
// variables, so a re-render of the card's own style never drops it.
watch([cardElement, swipe.offset], ([element, offset]) => {
  if (!element) return
  if (offset > 0) element.style.setProperty('--inator-sheet-drag', `${offset}px`)
  else element.style.removeProperty('--inator-sheet-drag')
})
</script>

<style>
.inator-modal-card {
  --inator-select-menu-rows: 5.5;
  --inator-select-menu-max-height: 38vh;
  --inator-select-menu-max-height: 38dvh;
  --inator-modal-control-background: rgba(255,255,255,.05);
  --inator-modal-control-disabled-background: rgba(255,255,255,.015);
  --inator-modal-control-boundary: rgba(255,255,255,.065);
  --inator-modal-control-placeholder: rgba(255,255,255,.5);
  /* The body's side padding, public: a row runs edge to edge with
     `margin-inline: calc(-1 * var(--inator-modal-body-inset))`. 22px on the
     card, 18px on the sheet, 16px on both at 640px and below. */
  --inator-modal-body-inset: 22px;
  width: min(760px, calc(100vw - 28px));
  max-height: min(900px, calc(100vh - 28px));
  max-height: min(900px, calc(100dvh - 28px));
  display: flex;
  flex-direction: column;
  /* Never clipped: naive teleports every popover opened in a modal (select
     menu, calendar, dropdown, tooltip) into this card, so a clip here cuts
     off whatever reaches past the card's edge. The body scrolls instead. */
  overflow: visible;
  border: 1px solid var(--color-border);
  border-radius: var(--inator-page-card-radius);
  background: var(--color-surface-raised);
  color: var(--color-text-strong);
  box-shadow: 0 30px 80px rgba(0,0,0,.55), 0 8px 24px rgba(0,0,0,.4);
}

/* The card itself takes focus only while it has no control yet. */
.inator-modal-card:focus { outline: none; }

.inator-modal-card--wide { width: min(980px, calc(100vw - 28px)); }
.inator-modal-card--medium { width: min(680px, calc(100vw - 28px)); }
.inator-modal-card--compact { width: min(560px, calc(100vw - 28px)); }
.inator-modal-card--narrow { width: min(480px, calc(100vw - 28px)); }

.inator-modal-card .n-card-header { flex: 0 0 auto; padding: 18px 22px 8px; border-bottom: 0; }
.inator-modal-card .n-card-header__main { font-size: var(--inator-font-heading); font-weight: 800; }
.inator-modal-card__heading { min-width: 0; }
.inator-modal-card__title {
  color: var(--color-text-strong);
  font-size: var(--inator-font-heading);
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
}
.inator-modal-card__subtitle {
  margin-top: 5px;
  color: var(--color-text-muted);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-weight: 500;
  line-height: 1.45;
}
.inator-modal-card .n-card-content {
  min-height: 0;
  max-height: none;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 10px var(--inator-modal-body-inset) 20px;
}
/* The centred card's footer sits below the scrolling body, like the
   sheet's: a long form's actions stay in view. The bar keeps the look the
   footer had at the end of the body (divider, 16px above the actions, 20px
   under them); a ModalFooter inside it, or inside an element the
   application fills by Teleport, drops its own margin and divider. */
.inator-modal-card:not(.inator-modal-card--sheet) .n-card-content:has(+ .n-card__footer) {
  padding-bottom: 22px;
}
.inator-modal-card:not(.inator-modal-card--sheet) .n-card__footer {
  flex: 0 0 auto;
  padding: 16px var(--inator-modal-body-inset) 20px;
  border-top: 1px solid var(--color-divider);
}
.inator-modal-card:not(.inator-modal-card--sheet) .n-card__footer .inator-modal-footer {
  margin: 0;
  padding: 0;
  border-top: 0;
}
.inator-modal-card .n-input { border-radius: 9px; background: var(--inator-modal-control-background); }
.inator-modal-card .n-base-selection { border-radius: 9px; }
.inator-modal-card .n-base-selection-label,
.inator-modal-card .n-base-selection-tags { background-color: var(--inator-modal-control-background); }
.inator-modal-card .n-input:not(.n-input--disabled) { box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary); }
.inator-modal-card .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-label,
.inator-modal-card .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-tags {
  box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary);
}
.inator-modal-card .n-input:not(.n-input--disabled) .n-input__placeholder,
.inator-modal-card .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-placeholder {
  color: var(--inator-modal-control-placeholder);
}
.inator-modal-card .n-base-selection:not(.n-base-selection--disabled) .n-base-suffix__arrow {
  color: var(--inator-modal-control-placeholder);
}
.inator-modal-card .n-input.n-input--disabled,
.inator-modal-card .n-base-selection.n-base-selection--disabled .n-base-selection-label,
.inator-modal-card .n-base-selection.n-base-selection--disabled .n-base-selection-tags {
  background-color: var(--inator-modal-control-disabled-background);
}
.inator-modal-card .inator-modal-control-surface {
  background: var(--inator-modal-control-background);
  box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary);
}

.inator-modal-surface {
  --inator-select-menu-rows: 5.5;
  --inator-select-menu-max-height: 38vh;
  --inator-select-menu-max-height: 38dvh;
  --inator-modal-control-background: rgba(255,255,255,.05);
  --inator-modal-control-disabled-background: rgba(255,255,255,.015);
  --inator-modal-control-boundary: rgba(255,255,255,.065);
  --inator-modal-control-placeholder: rgba(255,255,255,.5);
  width: min(var(--inator-modal-width, 560px), calc(100vw - 24px));
  max-height: min(900px, calc(100vh - 24px));
  overflow-y: auto;
  padding: 18px 22px 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--inator-page-card-radius);
  background: var(--color-surface-raised);
  color: var(--color-text-strong);
  box-shadow: 0 30px 80px rgba(0,0,0,.55), 0 8px 24px rgba(0,0,0,.4);
}

.inator-modal-surface .n-input { border-radius: 9px; background: var(--inator-modal-control-background); }
.inator-modal-surface .n-base-selection { border-radius: 9px; }
.inator-modal-surface .n-base-selection-label,
.inator-modal-surface .n-base-selection-tags { background-color: var(--inator-modal-control-background); }
.inator-modal-surface .n-input:not(.n-input--disabled) { box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary); }
.inator-modal-surface .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-label,
.inator-modal-surface .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-tags {
  box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary);
}
.inator-modal-surface .n-input:not(.n-input--disabled) .n-input__placeholder,
.inator-modal-surface .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-placeholder {
  color: var(--inator-modal-control-placeholder);
}
.inator-modal-surface .n-base-selection:not(.n-base-selection--disabled) .n-base-suffix__arrow {
  color: var(--inator-modal-control-placeholder);
}
.inator-modal-surface .n-input.n-input--disabled,
.inator-modal-surface .n-base-selection.n-base-selection--disabled .n-base-selection-label,
.inator-modal-surface .n-base-selection.n-base-selection--disabled .n-base-selection-tags {
  background-color: var(--inator-modal-control-disabled-background);
}
.inator-modal-surface .inator-modal-control-surface {
  background: var(--inator-modal-control-background);
  box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary);
}

/* Bottom sheet (phones). The card leaves the centred flow and sits on the
   bottom edge, above the on-screen keyboard (useKeyboardInset writes the
   two viewport variables). */
.n-modal.inator-modal-card.inator-modal-card--sheet {
  position: fixed;
  right: 0;
  bottom: var(--inator-keyboard-inset, 0px);
  left: 0;
  width: 100%;
  max-width: none;
  max-height: 92vh;
  max-height: min(92dvh, calc(var(--inator-visual-viewport-height, 100dvh) - 12px));
  margin: 0;
  border-width: 1px 0 0;
  border-radius: 18px 18px 0 0;
  background: var(--inator-sheet-background, var(--color-surface-raised));
  box-shadow: 0 -12px 40px rgba(0,0,0,.45);
  transform: translateY(var(--inator-sheet-drag, 0px));
}
.n-modal.inator-modal-card--sheet.fade-in-scale-up-transition-enter-active,
.n-modal.inator-modal-card--sheet.fade-in-scale-up-transition-leave-active {
  transition: transform .28s cubic-bezier(.32, .72, 0, 1);
}
.n-modal.inator-modal-card--sheet.fade-in-scale-up-transition-enter-from,
.n-modal.inator-modal-card--sheet.fade-in-scale-up-transition-leave-to {
  opacity: 1;
  transform: translateY(100%);
}
.n-modal.inator-modal-card--sheet.fade-in-scale-up-transition-enter-to,
.n-modal.inator-modal-card--sheet.fade-in-scale-up-transition-leave-from {
  opacity: 1;
  transform: translateY(var(--inator-sheet-drag, 0px));
}
.n-modal.inator-modal-card--sheet.inator-modal-card--dragging { transition: none; }
.inator-modal-card--sheet .n-card-header { position: static; padding: 22px 18px 8px; }
/* On the first line of the title, even when the title wraps: half the
   difference between the title's line and the 18px glyph. */
.inator-modal-card.inator-modal-card--sheet .n-card-header .n-card-header__close {
  align-self: flex-start;
  margin-top: calc((1.25 * var(--inator-font-heading) - 18px) / 2);
}
.inator-modal-card--sheet .inator-modal-card__heading { touch-action: none; user-select: none; }
.inator-modal-card__handle {
  position: absolute;
  top: 8px;
  left: 50%;
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-text-muted) 58%, transparent);
  transform: translateX(-50%);
}
.inator-modal-card.inator-modal-card--sheet { --inator-modal-body-inset: 18px; }
.inator-modal-card--sheet .n-card-content { flex: 1 1 auto; padding: 8px var(--inator-modal-body-inset) 16px; }
.inator-modal-card--sheet .n-card__footer {
  flex: 0 0 auto;
  padding: 12px 18px max(12px, env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--inator-sheet-divider);
}
/* The keyboard covers the home indicator: no safe-area gap above it. */
.inator-modal-card--sheet[data-inator-keyboard] .n-card__footer {
  padding-bottom: 12px;
}
.inator-modal-card--sheet .n-card__footer .inator-modal-footer,
.inator-modal-card--sheet .n-card-content > .inator-modal-footer:last-child {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  margin: 0;
  padding: 0;
  border-top: 0;
}
.inator-modal-card--sheet .n-card-content > .inator-modal-footer:last-child {
  position: sticky;
  bottom: -16px;
  margin: 16px -18px -16px;
  padding: 12px 18px 16px;
  border-top: 1px solid var(--inator-sheet-divider);
  /* The sheet's own colour: .n-card-content is transparent, so `inherit`
     let the fields scrolling under the footer show through it (#63). */
  background: var(--inator-sheet-background, var(--color-surface-raised));
}
.inator-modal-card--sheet .inator-modal-footer__meta { text-align: center; }
/* The actions share a row while their labels fit and take more rows when
   they do not, so a label is not cut off or spilled past its button. One
   action wider than the sheet shrinks to it (a SoftButton label ellipsizes)
   instead of growing past the screen edge. */
.inator-modal-card--sheet .inator-modal-footer__actions { flex-wrap: wrap; }
.inator-modal-card--sheet .inator-modal-footer__actions > * { flex: 1 1 max-content; min-width: 0; }
.inator-modal-card--sheet .inator-modal-footer__actions > .ak-soft-button,
.inator-modal-card--sheet .inator-modal-footer__actions > .ak-action-button { height: 44px; min-height: 44px; }

/* A darker, lightly blurred scrim behind every sheet (base.css). naive
   2.45 draws the modal mask next to the body wrapper, 2.44 inside it: both
   are inside the container. ResponsiveDrawer gives its bottom drawers the
   same scrim. */
.n-modal-container:has(.inator-modal-card--sheet, .inator-confirm-dialog--sheet) .n-modal-mask {
  background-color: var(--inator-sheet-scrim);
  -webkit-backdrop-filter: var(--inator-sheet-scrim-blur);
  backdrop-filter: var(--inator-sheet-scrim-blur);
}

@media (max-width: 640px) {
  .inator-modal-card,
  .inator-modal-card--wide,
  .inator-modal-card--medium,
  .inator-modal-card--compact,
  .inator-modal-card--narrow {
    width: calc(100vw - 24px);
    max-height: calc(100vh - 24px);
    max-height: calc(100dvh - 24px);
  }
  .inator-modal-card .n-card-header { padding: 16px 16px 7px; }
  .inator-modal-card,
  .inator-modal-card.inator-modal-card--sheet { --inator-modal-body-inset: 16px; }
  .inator-modal-card .n-card-content { padding: 9px var(--inator-modal-body-inset) 16px; }
  .inator-modal-card:not(.inator-modal-card--sheet) .n-card__footer { padding-bottom: 16px; }
  .inator-modal-surface { padding: 16px; }
}
</style>
