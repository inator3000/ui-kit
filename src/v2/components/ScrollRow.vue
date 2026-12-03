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
    @focusin="onFocusIn"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, useTemplateRef } from 'vue'

// One line of items (chips, tags, small buttons) that never wraps: what does
// not fit scrolls sideways under a finger, a trackpad or a plain wheel, with
// no scrollbar drawn; a side that hides items fades out, so a cut item reads
// as "more this way". The items keep their order and their own width.
// While it hides any, the row is itself a stop for the keyboard (its arrow
// keys scroll it), and an item that takes the focus comes clear of a fade.
withDefaults(defineProps<{
  /** The row's name for a screen reader (a group); none, no group. */
  label?: string
}>(), { label: '' })

const row = useTemplateRef<HTMLElement>('row')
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

// A plain wheel over a row that scrolls moves it along (a mouse has no other
// way); at its end, or with the row whole, the page scrolls on.
function onWheel(event: WheelEvent) {
  const element = row.value
  if (!element || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
  const end = element.scrollWidth - element.clientWidth
  if (end <= 1) return
  const delta = event.deltaMode === 2
    ? event.deltaY * element.clientWidth
    : event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
  if ((delta < 0 && element.scrollLeft <= 0) || (delta > 0 && element.scrollLeft >= end - 1)) return
  event.preventDefault()
  element.scrollLeft += delta
}

// The focus on an item (a link chip, a button): the row scrolls it into view
// clear of the fades, the browser's own scroll having stopped at the edge.
function onFocusIn(event: FocusEvent) {
  const element = row.value
  const target = event.target as HTMLElement | null
  if (!element || !target || target === element) return
  let item: HTMLElement | null = target
  while (item && item.parentElement !== element) item = item.parentElement
  if (!item) return
  const box = element.getBoundingClientRect()
  const at = item.getBoundingClientRect()
  const left = at.left - box.left + element.scrollLeft
  const right = left + at.width
  const view = element.clientWidth
  let to = element.scrollLeft
  if (left - FADE < to) to = left - FADE
  else if (right + FADE > to + view) to = Math.min(left - FADE, right + FADE - view)
  to = Math.max(0, Math.min(to, element.scrollWidth - view))
  if (Math.abs(to - element.scrollLeft) >= 1) element.scrollLeft = to
  measure()
}

// The row's own box (the window, the page's column) and its items' (a name
// changing, a chip added, a face loading) measure again.
let resized: ResizeObserver | undefined
let mutated: MutationObserver | undefined
function observe() {
  resized?.disconnect()
  const element = row.value
  if (!element || typeof ResizeObserver !== 'function') return
  resized = new ResizeObserver(measure)
  resized.observe(element)
  for (const item of element.children) resized.observe(item)
}
function onFonts() {
  measure()
}
onMounted(() => {
  measure()
  observe()
  if (row.value && typeof MutationObserver === 'function') {
    mutated = new MutationObserver(() => {
      observe()
      measure()
    })
    mutated.observe(row.value, { childList: true })
  }
  document.fonts?.addEventListener?.('loadingdone', onFonts)
})
onBeforeUnmount(() => {
  resized?.disconnect()
  mutated?.disconnect()
  document.fonts?.removeEventListener?.('loadingdone', onFonts)
})
</script>

<style>
/* The row bleeds 4px past its box on every side (a negative margin with the
   same padding), so its items' focus rings and the tap areas they draw past
   themselves are not cut by the scroll's clip. The bleed takes no press: one
   there is for what lies under it (the tap area of a crumb above reaching
   into the gap), as without the row; the items take theirs, and a finger
   on one still swipes the row. */
.ik-scroll-row {
  --ik-scroll-row-fade: 24px;
  --ik-scroll-row-gap: 6px;
  --ik-scroll-row-bleed: 4px;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--ik-scroll-row-gap);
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
.ik-scroll-row > * {
  flex: none;
  pointer-events: auto;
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
