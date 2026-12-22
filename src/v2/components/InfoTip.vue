<template>
  <span ref="root" v-bind="rootAttrs" class="ik-info-tip" :class="{ 'ik-info-tip--open': open }">
    <button
      ref="button"
      v-bind="buttonAttrs"
      type="button"
      class="ik-info-tip__trigger"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-describedby="open ? tipId : undefined"
      @mouseenter="onHoverEnter"
      @mouseleave="onHoverLeave"
      @focus="onFocus"
      @blur="close"
      @click="onClick"
    >
      <slot name="trigger" />
    </button>
    <div
      :id="tipId"
      ref="popover"
      class="ik-info-tip__tip"
      :class="{ 'ik-info-tip__tip--more-above': moreAbove, 'ik-info-tip__tip--more-below': moreBelow }"
      :style="widthStyle"
      role="tooltip"
      popover="manual"
      @scroll.passive="measureScroll"
      @mouseenter="onTipEnter"
      @mouseleave="onHoverLeave"
    >
      <slot />
    </div>
  </span>
</template>

<script setup lang="ts">
// A tip under a thing in the page (a chip, a figure, a word) that a touch
// screen can open too. The trigger is a button that looks like what it
// holds (`#trigger`: no chrome of its own, the brand ring on keyboard
// focus); the tip (the default slot) is a popover on the top layer under
// the trigger's left end, 6px below, 280px wide at the most (`width`), the kit's
// second surface on a 10px radius with 8px by 10px of padding, 12.5px type
// (`useAnchoredPopover`: flipped above where the screen below is short,
// slid inside the viewport, closed when the trigger scrolls away or a tap
// lands elsewhere). On the top layer, so it opens inside a `Modal`, is
// never clipped, and takes the pointer whatever its parent does (a row's
// actions are `pointer-events: none` until hovered).
//
// Where the pointer can hover, hovering the trigger or the tip keeps it
// open (WCAG 1.4.13: the pointer may move onto it, the 150ms grace covers
// the gap); where it cannot (`hover: none`), a tap on the trigger opens
// and closes it, and a tap elsewhere closes it. Keyboard focus that shows
// a focus ring opens it; Enter or Space toggles it; Escape closes it
// wherever focus is, and only the tip (heard in the capture phase, before
// a `Modal` around the trigger would close). A tip the keyboard opened
// stays until Escape, a blur or a toggle; one the pointer opened follows
// it. Escape is default-prevented as well as stopped: a native `<dialog>`
// closes on an Escape that was not, whoever heard it first.
// `aria-expanded` on the trigger, `aria-describedby` to the tip
// (`role="tooltip"`) while it is open. `class` and `style` land on the
// box, every other attribute (`id`) on the trigger.
//
// `width` lets a long tip (a reference card of examples) be wider than
// 280px: a number of pixels or a CSS length, never wider than the screen
// less 16px. An application's CSS can set `--ik-info-tip-max-width` on the
// InfoTip (or above it) instead. A tip taller than its room is capped and
// scrolls; then its cut edge fades into the surface (28px, top and/or
// bottom), so a last line that is not the last reads as more to come.
import { computed, onBeforeUnmount, ref, useAttrs, useId, useTemplateRef, watch } from 'vue'
import { splitAttrs } from '../attrs'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useMediaQuery } from '../composables/useMediaQuery'

defineOptions({ inheritAttrs: false })

defineSlots<{
  /** What is shown in the page: text, a chip, an icon with a label. */
  trigger(): unknown
  /** The tip. */
  default(): unknown
}>()

const props = defineProps<{
  /** The most the tip is wide: pixels (a number, or a string of one) or a CSS length; 280px by default, never past the screen less 16px. */
  width?: number | string
}>()

// A bare number, or a string of one (`width="400"` in a template), is pixels.
// A length the browser cannot read would void the screen cap with it
// (`min()` invalid, so `max-width: none`): the default stays then.
const widthStyle = computed(() => {
  const raw = String(props.width ?? '').trim()
  if (!raw) return undefined
  const width = /^\d+(\.\d+)?$/.test(raw) ? `${raw}px` : raw
  if (typeof CSS !== 'undefined' && !CSS.supports('max-width', `min(${width}, 1px)`)) return undefined
  return { '--ik-info-tip-max-width': width }
})

const { root: rootAttrs, input: buttonAttrs } = splitAttrs(useAttrs())
const hoverable = useMediaQuery('(hover: hover)')
const open = ref(false)
const root = useTemplateRef<HTMLElement>('root')
const button = useTemplateRef<HTMLButtonElement>('button')
const popover = useTemplateRef<HTMLElement>('popover')
const tipId = useId()
// A capped tip that scrolls: which edges cut text off.
const moreAbove = ref(false)
const moreBelow = ref(false)
let sized: ResizeObserver | undefined

function measureScroll() {
  const tip = popover.value
  if (!tip) return
  moreAbove.value = tip.scrollTop > 1
  moreBelow.value = tip.scrollTop + tip.clientHeight < tip.scrollHeight - 1
}

const anchored = useAnchoredPopover({
  anchor: () => button.value,
  popover,
  align: 'start',
  gap: 6,
  inside: () => [root.value],
  onDismiss: () => close(),
})

// Leaving the trigger for the tip crosses the gap between them: the tip
// closes only once the pointer has been on neither for a moment.
const HOVER_GRACE_MS = 150
let closeTimer: ReturnType<typeof setTimeout> | undefined
// A tip the keyboard opened stays until Escape, a blur or a toggle: the
// pointer leaving does not close it. One the pointer opened follows it.
let openedFromKeyboard = false

function show() {
  if (open.value) return
  open.value = true
}

function close() {
  clearTimeout(closeTimer)
  open.value = false
}

function onHoverEnter() {
  if (!hoverable.value) return
  clearTimeout(closeTimer)
  if (!open.value) openedFromKeyboard = false
  show()
}

function onHoverLeave() {
  if (!hoverable.value) return
  if (open.value && openedFromKeyboard) return
  clearTimeout(closeTimer)
  closeTimer = setTimeout(close, HOVER_GRACE_MS)
}

// The tip's own body: hovering it keeps the tip; it opens from the trigger only.
function onTipEnter() {
  if (open.value) onHoverEnter()
}

// Escape closes an open tip wherever focus is (a tip opened by hover too),
// and only the tip: listening in the capture phase, it answers before a
// listener around the trigger would, and it prevents the default, which is
// what a native `<dialog>` (the v2 `Modal`) closes on; stopping the
// propagation alone would leave the Modal to close too.
function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  close()
}

watch(open, (shown) => {
  if (shown) {
    document.addEventListener('keydown', onEscape, true)
    anchored.show()
    // Capped after it is placed, and again as the page moves under it.
    if (popover.value && typeof ResizeObserver !== 'undefined') {
      sized ??= new ResizeObserver(measureScroll)
      sized.observe(popover.value)
    }
    measureScroll()
  } else {
    document.removeEventListener('keydown', onEscape, true)
    anchored.hide()
    sized?.disconnect()
    moreAbove.value = false
    moreBelow.value = false
  }
}, { flush: 'post' })

onBeforeUnmount(() => {
  clearTimeout(closeTimer)
  document.removeEventListener('keydown', onEscape, true)
  sized?.disconnect()
})

function onFocus(event: FocusEvent) {
  if (!(event.target as HTMLElement).matches(':focus-visible')) return
  // The keyboard holds it now, whoever opened it.
  openedFromKeyboard = true
  show()
}

// A tap toggles; so do Enter and Space (a click with no pointer behind it),
// which on a hover device is the way back after Escape closed it.
function onClick(event: MouseEvent) {
  if (!hoverable.value || event.detail === 0) {
    clearTimeout(closeTimer)
    if (!open.value) openedFromKeyboard = event.detail === 0
    if (open.value) close()
    else show()
  }
}
</script>

<style>
.ik-info-tip {
  display: inline-flex;
  max-width: 100%;
  vertical-align: middle;
}

/* The trigger looks like what it holds: no button chrome of its own. */
.ik-info-tip__trigger {
  appearance: none;
  display: inline-flex;
  max-width: 100%;
  align-items: center;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
  font: inherit;
  letter-spacing: inherit;
  text-align: inherit;
}

.ik-info-tip__trigger:focus-visible {
  border-radius: 6px;
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
}

/* The tip: on the top layer, placed by the component. Still a DOM child of
   where the trigger stands, so it inherits that text's setting: beside a
   card's title (`white-space: nowrap`, bold, an ellipsis) a long tip was
   one line scrolling sideways. Its own text setting, then, wrapping a
   word longer than the box as well. */
.ik-info-tip__tip {
  position: fixed;
  inset: auto;
  box-sizing: border-box;
  width: max-content;
  max-width: min(var(--ik-info-tip-max-width, 280px), calc(100vw - 16px));
  margin: 0;
  padding: 8px 10px;
  overflow-x: hidden;
  overflow-y: auto;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: start;
  text-overflow: clip;
  text-transform: none;
  text-indent: 0;
  letter-spacing: normal;
  font-style: normal;
  font-weight: 400;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface-2);
  color: var(--color-text);
  box-shadow: 0 12px 32px rgba(0, 0, 0, .45), 0 2px 8px rgba(0, 0, 0, .3);
  font-size: 12.5px;
  line-height: 1.45;
  pointer-events: auto;
  opacity: 1;
  transform: none;
  transition:
    opacity .15s ease,
    transform .15s ease,
    display .15s allow-discrete,
    overlay .15s allow-discrete;
}

.ik-info-tip__tip:not(:popover-open) {
  display: none;
  opacity: 0;
  transform: translateY(-4px);
}

.ik-info-tip__tip[data-placement="top"]:not(:popover-open) {
  transform: translateY(4px);
}

@starting-style {
  .ik-info-tip__tip:popover-open {
    opacity: 0;
    transform: translateY(-4px);
  }

  .ik-info-tip__tip[data-placement="top"]:popover-open {
    transform: translateY(4px);
  }
}

/* A capped tip's cut edge fades into the surface: held at the edge of the
   scrolled box (sticky), over the text, taking no room (the negative margin)
   and no pointer. Out to the border, past the 10px padding. */
.ik-info-tip__tip--more-above::before,
.ik-info-tip__tip--more-below::after {
  content: '';
  display: block;
  position: sticky;
  height: 28px;
  margin-inline: -10px;
  pointer-events: none;
}

.ik-info-tip__tip--more-above::before {
  top: 0;
  margin-top: -8px;
  margin-bottom: -20px;
  background: linear-gradient(to top, transparent, var(--color-surface-2) 85%);
}

.ik-info-tip__tip--more-below::after {
  bottom: 0;
  margin-top: -20px;
  margin-bottom: -8px;
  background: linear-gradient(to bottom, transparent, var(--color-surface-2) 85%);
}

.ik-info-tip__tip::backdrop {
  background: transparent;
}

.ik-info-tip__tip > :first-child {
  margin-top: 0;
}

.ik-info-tip__tip > :last-child {
  margin-bottom: 0;
}

@media (prefers-reduced-motion: reduce) {
  .ik-info-tip__tip {
    transition: none;
  }
}
</style>
