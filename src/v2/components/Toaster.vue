<template>
  <Teleport v-if="draws" :to="host ?? 'body'" :disabled="!host">
    <div ref="root" class="ik-toaster" popover="manual" @focusin="onFocusin">
    <TransitionGroup name="ik-toast" tag="div" class="ik-toaster__stack" @after-leave="onAfterLeave">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="ik-toast"
        :class="[`ik-toast--${toast.tone}`, { 'ik-toast--card': toast.title !== undefined || !!toast.content }]"
        :data-toast-id="toast.id"
        :role="toast.tone === 'error' || toast.tone === 'warning' ? 'alert' : 'status'"
        @focusin="onToastFocusin($event, toast.id)"
        @focusout="onToastFocusout($event, toast.id)"
      >
        <span class="ik-toast__mark" aria-hidden="true" />
        <span v-if="toast.title === undefined && !toast.content" class="ik-toast__text">{{ toast.text }}</span>
        <!-- A card (a title, live content): the title, the text as its detail, then the content. -->
        <div v-else class="ik-toast__body">
          <strong v-if="toast.title" class="ik-toast__title">{{ toast.title }}</strong>
          <span v-if="toast.text" class="ik-toast__detail">{{ toast.text }}</span>
          <!-- Redrawn as what it reads changes; not read out on each change. -->
          <div v-if="toast.content" class="ik-toast__content" aria-live="off"><ToastContent :render="toast.content" /></div>
        </div>
        <button v-if="toast.action" type="button" class="ik-toast__action" @click="runToastAction(toast.id)">{{ toast.action.label }}</button>
        <button v-if="toast.closable !== false" type="button" class="ik-toast__close" :aria-label="dismissLabel" @click="dismissToast(toast.id)">
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none" /></svg>
        </button>
      </div>
    </TransitionGroup>
    </div>
  </Teleport>
</template>

<script lang="ts">
// Module state, once per page, not per instance (a `<script setup>` runs
// for each `Toaster`): the `Toaster`s standing, in the order they were set
// up. The first draws; see below.
import { defineComponent, shallowReactive, type PropType, type VNodeChild } from 'vue'

// A toast's `content`: its render function drawn as a component of its
// own, so what it reads (a reading's reactive state) redraws it alone.
const ToastContent = defineComponent({
  props: { render: { type: Function as PropType<() => VNodeChild>, required: true } },
  setup: props => () => props.render(),
})

const columns = shallowReactive<number[]>([])
let nextColumn = 1
</script>

<script setup lang="ts">
// Where the toasts stand: a column at the top of the viewport, centred,
// each 44px tall on a 10px radius in the list panel's look (surface-2, a
// border, a shadow) with a 3px bar in the tone's colour at its start and
// an × at its end; one `role="status"`, a warning or an error
// `role="alert"`. The column is a popover on the top layer, shown when the
// first toast arrives (or on mount, for one raised before) and re-shown as
// each next one comes. While a `Modal` is open the column renders inside
// the top open dialog: the browser makes everything outside a modal dialog
// inert, so a column left at the root would show over the dialog but could
// not be dismissed or read by a screen reader. It goes back to the root
// when the dialog closes. A toast that leaves with focus inside it (its ×
// pressed from the keyboard, or its handle dismissed by the app) hands
// focus to the next toast's ×, else back where it came from in the dialog.
// One column per page: `AppScaffold` (and `AppLayout`) render a `Toaster`
// themselves, on the public and the private branch alike, so the four root
// components that toast are heard in an application that mounts none; an
// application that mounts its own as well (inside the scaffold's slot, or
// after it) must not get two columns. Every `Toaster` registers itself
// when it is set up; only the first set up draws (under `AppScaffold` the
// scaffold's, for an application's placed inside its slot or after it; one
// placed before the scaffold would draw instead, with its own props), the
// others render nothing, and when the drawing one goes the next in line
// takes over and shows whatever is standing. `useToast()` anywhere.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { dialogShows, openDialogs } from '../composables/useDialog'
import { dismissToast, holdToast, releaseToast, runToastAction, toasts } from '../toast'

withDefaults(defineProps<{
  /** The ×'s name for a screen reader. */
  dismissLabel?: string
}>(), {
  dismissLabel: 'Dismiss',
})

const column = nextColumn++
columns.push(column)
onBeforeUnmount(() => {
  const at = columns.indexOf(column)
  if (at >= 0) columns.splice(at, 1)
})
/** This `Toaster` is the one that draws: the first still standing. */
const draws = computed(() => columns[0] === column)

const root = ref<HTMLDivElement | null>(null)

// The top open modal dialog, where the column renders while one is open;
// null at the root.
const host = computed(() => openDialogs[openDialogs.length - 1] ?? null)

type PopoverElement = HTMLElement & { showPopover?: () => void; hidePopover?: () => void }

function canPopover(element: PopoverElement | null): element is PopoverElement & { showPopover: () => void; hidePopover: () => void } {
  return !!element && typeof element.showPopover === 'function' && typeof element.hidePopover === 'function'
}

function raise() {
  const element = root.value as PopoverElement | null
  if (!canPopover(element)) return
  try {
    if (element.matches(':popover-open')) element.hidePopover()
    element.showPopover()
  } catch { /* not attached, or the browser refused */ }
}

function lower() {
  const element = root.value as PopoverElement | null
  if (!canPopover(element)) return
  try {
    if (element.matches(':popover-open')) element.hidePopover()
  } catch { /* already hidden */ }
}

// Each arrival re-shows the column, so it moves above whatever the top
// layer holds already (a dialog opened before it).
watch(() => toasts.length, (count, before) => {
  if (count > (before ?? 0)) {
    raise()
    nextTick(fitTexts)
  }
})

// A standing toast's text changed (its handle's `update`): fitted again.
watch(() => toasts.map(toast => toast.text).join('\n'), () => nextTick(fitTexts))

// A text that wraps keeps the full width its words did not fill, and the
// × stands at that edge, away from them. Once a toast stands, its text is
// read line by line and given the longest line's width, so its box (and
// the toast, which shrinks to it) ends where the words do. The lines are
// taken as a share of the box, so a transform in the enter does not skew
// the number; a text on one line is left alone. Measured again from the
// full width whenever the lines can change: a font that finished loading
// (the kit's faces swap in, and the Cyrillic subset comes with the first
// Cyrillic glyph) and a resize of the column (the viewport), so a fit taken
// under a fallback face, or a one-line text that wraps once the column is
// narrower, does not keep a stale width.
function fitTexts() {
  const texts = Array.from(root.value?.querySelectorAll<HTMLElement>('.ik-toast__text') ?? [])
  for (const text of texts) text.style.maxWidth = ''
  for (const text of texts) {
    const box = text.getBoundingClientRect()
    if (!box.width) continue
    const range = document.createRange()
    range.selectNodeContents(text)
    const lines = Array.from(range.getClientRects())
    if (lines.length < 2) continue
    const longest = Math.max(...lines.map(line => line.right)) - Math.min(...lines.map(line => line.left))
    text.style.maxWidth = `${Math.ceil((text.clientWidth * longest) / box.width) + 1}px`
  }
}

const fonts = typeof document !== 'undefined' ? document.fonts : undefined
onMounted(() => {
  fonts?.addEventListener('loadingdone', fitTexts)
  fonts?.ready.then(fitTexts)
})
// The column's root came into the document: at mount, or later when this
// `Toaster` took over from the one before it (an application's own inside
// a branch of the scaffold that closed). With toasts already standing
// (raised during startup, before the root rendered; or left by the
// `Toaster` that went) the column is shown now, not at the next arrival.
// Read from the root, not from mount or from `draws`: the takeover's
// post-flush callbacks run inside the other app's unmount, before this
// column has rendered. Its width is watched while it is there.
let resize: ResizeObserver | null = null
watch(root, element => {
  resize?.disconnect()
  resize = null
  if (!element) return
  if (typeof ResizeObserver !== 'undefined') {
    resize = new ResizeObserver(fitTexts)
    resize.observe(element)
  }
  if (toasts.length) {
    raise()
    fitTexts()
  }
}, { flush: 'post' })
onBeforeUnmount(() => {
  fonts?.removeEventListener('loadingdone', fitTexts)
  resize?.disconnect()
})

// Moved into a dialog that opened, or back out of one that closed: the move
// took the column off the top layer, so it is shown again where it is now.
// Also on every show of a dialog that keeps the top (one put back on top
// with `close()` + `showModal()`, as the kit does for the question when the
// browser closed the form under it): the dialog is above the column then
// until the column is shown again.
watch(() => [host.value, dialogShows.value] as const, () => {
  if (toasts.length) raise()
}, { flush: 'post' })

// Where focus came from when it entered the column (Tab from a control of
// the dialog): a × dismissed from the keyboard sends it back there.
let cameFrom: HTMLElement | null = null
function onFocusin(event: FocusEvent) {
  const from = event.relatedTarget as HTMLElement | null
  if (from && !root.value?.contains(from)) cameFrom = from
}

// A timed toast stands while focus is inside it (its × reached with Tab):
// expiring under a keyboard user would drop their focus to the body. The
// timer runs again, in full, once focus has left the toast. Only a focus
// the keyboard put there (`:focus-visible`) holds it: a × pressed and let
// go has focus too, and that must not keep a toast up for good.
function onToastFocusin(event: FocusEvent, id: number) {
  if ((event.target as HTMLElement).matches(':focus-visible')) holdToast(id)
}
function onToastFocusout(event: FocusEvent, id: number) {
  const to = event.relatedTarget as Node | null
  if (to && (event.currentTarget as HTMLElement).contains(to)) return
  releaseToast(id)
}

// The × of the nearest toast still standing: one that is leaving (its 180ms
// out, dismissed or expired a moment ago) is in the DOM but about to go,
// and focus put there would fall to the body with it. Standing means in
// the queue, not without the leave class: the handoff runs before the DOM
// patch that adds the class, so when several toasts go in one tick the
// others on their way out carry no mark yet.
function standingNeighbour(toast: Element | null): HTMLElement | null {
  for (const step of ['nextElementSibling', 'previousElementSibling'] as const) {
    for (let other = toast?.[step]; other; other = other[step]) {
      const id = Number((other as HTMLElement).dataset.toastId)
      if (toasts.some(standing => standing.id === id)) return other.querySelector<HTMLElement>('.ik-toast__close')
    }
  }
  return null
}

// Focus must not fall to the body: outside an open dialog, and lost to the
// keyboard. Whatever took the toast (its ×, its handle, a timer that ran
// while focus was elsewhere in it), when it leaves with focus inside it
// the focus goes to a neighbour's ×, else where it came from, else the
// dialog's panel. Run as the queue changes, before the DOM does: the toast
// is still standing then, so its neighbours can be found from it.
//
// Only for a focus the keyboard put there (`:focus-visible`). A × tapped or
// clicked has focus too, on Android and in desktop Chromium, and handing
// that on would hold the next toast past its duration under a finger that
// never asked for it, and in browsers that paint script focus ring its ×.
// That focus is dropped instead: the pointer user's focus was on nothing
// they could see, and it goes back to nothing.
function handOff() {
  const active = document.activeElement as HTMLElement | null
  if (!active || !root.value?.contains(active)) return
  const toast = active.closest<HTMLElement>('.ik-toast')
  const id = Number(toast?.dataset.toastId)
  if (!toast || toasts.some(standing => standing.id === id)) return
  if (!active.matches(':focus-visible')) {
    active.blur()
    return
  }
  const neighbour = standingNeighbour(toast)
  const dialog = host.value
  const back = cameFrom?.isConnected && (!dialog || dialog.contains(cameFrom)) && !cameFrom.matches(':disabled') ? cameFrom : null
  const target = neighbour ?? back ?? dialog?.querySelector<HTMLElement>('.ik-modal__panel, .ik-confirm__panel') ?? null
  target?.focus({ preventScroll: true })
}

watch(() => toasts.length, (count, before) => {
  if (count < before) handOff()
}, { flush: 'sync' })

function onAfterLeave() {
  if (toasts.length === 0) lower()
}

onBeforeUnmount(lower)
</script>

<style>
.ik-toaster {
  position: fixed;
  inset: 12px 12px auto;
  box-sizing: border-box;
  width: auto;
  max-width: none;
  height: auto;
  max-height: none;
  margin: 0;
  padding: 0;
  overflow: visible;
  border: 0;
  background: transparent;
  color: inherit;
  pointer-events: none;
}

.ik-toaster__stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.ik-toast {
  --ik-toast-tone: var(--color-info, #7dd3fc);
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  min-height: 44px;
  max-width: min(420px, calc(100vw - 24px));
  padding: 10px 8px 10px 14px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface-2);
  color: var(--color-text-strong);
  box-shadow: 0 12px 32px rgba(0, 0, 0, .45), 0 2px 8px rgba(0, 0, 0, .3);
  font-size: 14px;
  line-height: 1.35;
  pointer-events: auto;
}

.ik-toast--success { --ik-toast-tone: var(--color-success, #4ade80); }
.ik-toast--warning { --ik-toast-tone: var(--color-warning, #fbbf24); }
.ik-toast--error { --ik-toast-tone: var(--color-danger, #ff8fa1); }

.ik-toast__mark {
  position: absolute;
  inset: 0 auto 0 0;
  width: 3px;
  background: var(--ik-toast-tone);
}

.ik-toast__text {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}

/* A card (2.72.0: a title, live content): one fixed width, so a reading
   that changes while it stands does not move its edges; its × at the top. */
.ik-toast--card {
  align-items: flex-start;
  width: min(360px, calc(100vw - 24px));
  padding-top: 12px;
  padding-bottom: 12px;
}

.ik-toast__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding-top: 4px;
  overflow-wrap: anywhere;
}

.ik-toast__title {
  color: var(--color-text-strong);
  font-weight: 600;
}

.ik-toast__detail {
  color: var(--color-text-muted);
  font-size: 13px;
}

.ik-toast__content {
  margin-top: 8px;
  min-width: 0;
}

.ik-toast--card .ik-toast__action {
  margin-top: 0;
}

.ik-toast__close {
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}

/* Its action: a quiet button in the tone's colour, before the ×. */
.ik-toast__action {
  appearance: none;
  flex: none;
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ik-toast-tone);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

@media (hover: hover) and (pointer: fine) {
  .ik-toast__action:hover {
    background: rgba(255, 255, 255, .055);
  }
}

.ik-toast__action:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
}

.ik-toast__action:active {
  background: rgba(255, 255, 255, .09);
}

.ik-toast__close svg {
  width: 14px;
  height: 14px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-toast__close:hover {
    background: rgba(255, 255, 255, .055);
    color: var(--color-text-strong);
  }
}

.ik-toast__close:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
}

.ik-toast__close:active {
  background: rgba(255, 255, 255, .09);
  color: var(--color-text-strong);
}

/* In and out: 180ms, from 8px above. */
.ik-toast-enter-active,
.ik-toast-leave-active {
  transition: opacity .18s ease, transform .18s ease;
}

.ik-toast-enter-from,
.ik-toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.ik-toast-move {
  transition: transform .18s ease;
}

@media (prefers-reduced-motion: reduce) {
  .ik-toast-enter-active,
  .ik-toast-leave-active,
  .ik-toast-move {
    transition: none;
  }
}
</style>
