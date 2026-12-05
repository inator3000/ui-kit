<template>
  <div
    ref="row"
    class="ik-scroll-row"
    :class="{ 'ik-scroll-row--before': hidden.before, 'ik-scroll-row--after': hidden.after }"
    :role="label ? 'group' : undefined"
    :aria-label="label || undefined"
    :tabindex="hidden.before || hidden.after ? 0 : undefined"
    @scroll.passive="measure"
    @wheel="onWheel"
    @pointerdown.capture="pressed = true"
    @click.capture="pressed = false"
    @pointercancel.capture="pressed = false"
    @focusin="onFocusIn"
  >
    <div ref="track" class="ik-scroll-row__track">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, useTemplateRef } from 'vue'
import { revealedLeft, wheelAlong } from './scrollStrip'

// One line of items (chips, tags, small buttons) that never wraps: what does
// not fit scrolls sideways under a finger, a trackpad or a plain wheel, with
// no scrollbar drawn; a side that hides items fades out, so a cut item reads
// as "more this way". The items keep their order and their own width.
// While it hides any, the row is itself a stop for the keyboard (its arrow
// keys scroll it), and an item the keyboard focuses comes clear of a fade.
withDefaults(defineProps<{
  /** The row's name for a screen reader (a group); none, no group. */
  label?: string
}>(), { label: '' })

const row = useTemplateRef<HTMLElement>('row')
const track = useTemplateRef<HTMLElement>('track')
const hidden = reactive({ before: false, after: false })
// The fade's width (the CSS's --ik-scroll-row-fade): a focused item is
// brought this far clear of an edge.
const FADE = 24

function measure() {
  const element = row.value
  if (!element) return
  const end = element.scrollWidth - element.clientWidth
  hidden.before = element.scrollLeft > 1
  hidden.after = end - element.scrollLeft > 1
}

function onWheel(event: WheelEvent) {
  if (row.value) wheelAlong(row.value, event)
}

// A press (a mouse's, a finger's) focuses the link or button under it on its
// way down, a finger's only after it lifts: scrolling the row then would move
// the item from under the pointer before the click, which would land beside
// it and not follow the link. So a focus that comes with a press leaves the
// row where it is; the press's click, a swipe (the browser cancels the
// pointer as the row scrolls), or the next key ends it.
let pressed = false
function onKey() {
  pressed = false
}
// The keyboard's focus on an item (Tab, Shift+Tab onto a link chip): the row
// scrolls it into view clear of the fades, where the browser's own scroll
// stops it at the edge.
// The item is the focused element's outermost box that still fits the
// room between the fades: a link chip as a whole, but the chip itself when
// it sits in a wrapper wider than that room (a tablist of chips).
function onFocusIn(event: FocusEvent) {
  const element = row.value
  const items = track.value
  const target = event.target as HTMLElement | null
  if (pressed || !element || !items || !target || target === element) return
  const room = element.clientWidth - 2 * FADE
  let item: HTMLElement = target
  while (item.parentElement && item.parentElement !== items && item.parentElement.getBoundingClientRect().width <= room) item = item.parentElement
  reveal(item)
}

/**
 * Scrolls `item` (an element in the row) into view clear of the fades, as
 * a focused one comes (2.69.0): a dialog opening on a chosen chip that the
 * focus does not land on.
 */
function reveal(item: Element) {
  const element = row.value
  if (!element || !element.contains(item)) return
  const to = revealedLeft(element, item, FADE)
  if (Math.abs(to - element.scrollLeft) >= 1) element.scrollLeft = to
  measure()
}

defineExpose({ reveal })

// The row's box (the window, the page's column) and its track's (an item
// added, removed or renamed, a face loading) measure again.
let resized: ResizeObserver | undefined
onMounted(() => {
  measure()
  window.addEventListener('keydown', onKey, true)
  if (typeof ResizeObserver !== 'function' || !row.value || !track.value) return
  resized = new ResizeObserver(measure)
  resized.observe(row.value)
  resized.observe(track.value)
})
onBeforeUnmount(() => {
  resized?.disconnect()
  window.removeEventListener('keydown', onKey, true)
})
</script>

<style>
/* The row bleeds 4px past its box on every side (a negative margin with the
   same padding), so its items' focus rings and the tap areas they draw past
   themselves are not cut by the scroll's clip. The bleed takes no press: one
   there is for what lies under it (the tap area of a crumb above reaching
   into the gap), as without the row. The track inside, the items and the
   gaps between them, takes presses, swipes and wheels. */
.ik-scroll-row {
  --ik-scroll-row-fade: 24px;
  --ik-scroll-row-gap: 6px;
  --ik-scroll-row-bleed: 4px;
  display: flex;
  min-width: 0;
  max-width: calc(100% + 2 * var(--ik-scroll-row-bleed));
  margin: calc(-1 * var(--ik-scroll-row-bleed));
  padding: var(--ik-scroll-row-bleed);
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  white-space: nowrap;
  pointer-events: none;
}
.ik-scroll-row::-webkit-scrollbar {
  display: none;
}
.ik-scroll-row__track {
  display: flex;
  flex: none;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--ik-scroll-row-gap);
  min-width: 100%;
  pointer-events: auto;
}
.ik-scroll-row__track > * {
  flex: none;
}
/* A side that hides items fades out. */
.ik-scroll-row--before {
  mask-image: linear-gradient(to right, transparent, #000 var(--ik-scroll-row-fade));
}
.ik-scroll-row--after {
  mask-image: linear-gradient(to left, transparent, #000 var(--ik-scroll-row-fade));
}
.ik-scroll-row--before.ik-scroll-row--after {
  mask-image: linear-gradient(to right, transparent, #000 var(--ik-scroll-row-fade), #000 calc(100% - var(--ik-scroll-row-fade)), transparent);
}
.ik-scroll-row:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: -2px;
  border-radius: 6px;
}
</style>
