<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, shallowRef, useId, watch } from 'vue'
import { NIcon } from 'naive-ui'
import { CloseOutline } from '@vicons/ionicons5'
import { useMediaQuery } from '../composables/useMediaQuery'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'
import ResponsiveDrawer from './ResponsiveDrawer.vue'
import {
  clampFloatingPanelPosition,
  FLOATING_PANEL_MARGIN,
  floatingPanelBounds,
  type FloatingPanelBounds,
  type FloatingPanelPhone,
  type FloatingPanelPosition,
} from './floatingPanel'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  /** The most it takes; it shrinks to the surface's width − 24. */
  width?: number
  /** The element whose box it centres on and stays inside; the viewport by default. */
  surface?: HTMLElement | null
  closeLabel?: string
  phone?: FloatingPanelPhone
}>(), {
  subtitle: '',
  width: 560,
  surface: null,
  closeLabel: undefined,
  phone: 'sheet',
})

const show = defineModel<boolean>('show', { default: false })

const isMobile = useMediaQuery(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`)
const asSheet = computed(() => props.phone === 'sheet' && isMobile.value)
const titleId = useId()
const closeText = computed(() => props.closeLabel ?? `Close ${props.title}`)
const moveText = computed(() => `Move ${props.title} window. Use arrow keys to move.`)

const panel = shallowRef<HTMLElement | null>(null)
const layers = shallowRef<HTMLElement | null>(null)
const closeButton = shallowRef<HTMLElement | null>(null)

// naive-ui teleports the menus of selects, dropdowns, popovers, tooltips and
// date pickers to the nearest modal, drawer or popover body, else to <body>.
// Inside the window they go to its own layer host (a sibling of the window at
// the end of <body>, outside its scrolling body and its backdrop filter), so a
// pointerdown on them counts as inside. naive-ui's own dropdown menu provides
// these three keys in the same way. As a phone sheet, the sheet's drawer
// provides its body and wins over the popover key.
provide('n-modal-body', null)
provide('n-drawer-body', null)
provide('n-popover-body', layers)

const bounds = ref<FloatingPanelBounds>({ left: 0, top: 0, width: 0, height: 0 })
const position = ref<FloatingPanelPosition | null>(null)
const dragging = ref(false)

const panelWidth = computed(() => Math.max(1, Math.min(props.width, bounds.value.width - FLOATING_PANEL_MARGIN * 2)))
const panelMaxHeight = computed(() => Math.max(1, bounds.value.height - FLOATING_PANEL_MARGIN * 2))
const panelStyle = computed(() => ({
  width: `${panelWidth.value}px`,
  maxHeight: `${panelMaxHeight.value}px`,
  left: `${position.value?.x ?? 0}px`,
  top: `${position.value?.y ?? 0}px`,
  // Hidden for the one frame between the first render and the centring.
  visibility: position.value ? undefined : 'hidden' as const,
}))

function measureBounds() {
  bounds.value = floatingPanelBounds(props.surface?.getBoundingClientRect() ?? null, {
    width: window.innerWidth,
    height: window.innerHeight,
  })
}

// The layout box: the opening transition scales the window, its layout size stays.
function panelSize() {
  const element = panel.value
  return element && element.offsetWidth > 0 && element.offsetHeight > 0
    ? { width: element.offsetWidth, height: element.offsetHeight }
    : null
}

function clampNow() {
  if (!position.value || dragging.value) return
  const size = panelSize()
  if (!size) return
  const next = clampFloatingPanelPosition(position.value, size, bounds.value)
  if (next.x !== position.value.x || next.y !== position.value.y) position.value = next
}

function centre() {
  const size = panelSize()
  if (!size) return
  const { left, top, width, height } = bounds.value
  position.value = clampFloatingPanelPosition(
    { x: left + (width - size.width) / 2, y: top + (height - size.height) / 2 },
    size,
    bounds.value,
  )
}

function onResize() {
  measureBounds()
  void nextTick(clampNow)
}

let panelObserver: ResizeObserver | null = null
let surfaceObserver: ResizeObserver | null = null
let restoreTarget: HTMLElement | null = null
let closedFromOutside = false

function listen() {
  window.addEventListener('resize', onResize)
  document.addEventListener('pointerdown', onPointerdownOutside, true)
  document.addEventListener('keydown', noteOwnedEscape, true)
  document.addEventListener('keydown', onEscape)
  if (typeof ResizeObserver === 'undefined') return
  panelObserver = new ResizeObserver(() => void nextTick(clampNow))
  if (panel.value) panelObserver.observe(panel.value)
  if (props.surface) {
    surfaceObserver = new ResizeObserver(onResize)
    surfaceObserver.observe(props.surface)
  }
}

function unlisten() {
  window.removeEventListener('resize', onResize)
  document.removeEventListener('pointerdown', onPointerdownOutside, true)
  document.removeEventListener('keydown', noteOwnedEscape, true)
  document.removeEventListener('keydown', onEscape)
  panelObserver?.disconnect()
  surfaceObserver?.disconnect()
  panelObserver = null
  surfaceObserver = null
}

async function opened() {
  // On every open it centres again; no position is remembered.
  position.value = null
  measureBounds()
  await nextTick()
  if (!show.value || asSheet.value) return
  centre()
  listen()
  // Hidden until centred, and a hidden button takes no focus.
  await nextTick()
  if (show.value) closeButton.value?.focus({ preventScroll: true })
}

function restoreFocus() {
  const target = restoreTarget
  restoreTarget = null
  if (target?.isConnected) target.focus({ preventScroll: true })
}

function closed() {
  unlisten()
  dragging.value = false
  pointerId = null
  const active = document.activeElement
  const focusInside = Boolean(active && (panel.value?.contains(active) || layers.value?.contains(active)))
  if (closedFromOutside) {
    closedFromOutside = false
    // The pointerdown outside may focus what it lands on; focus goes back to
    // the opener only if it landed nowhere, or stayed in the closing window
    // (a canvas that cancels the pointerdown moves no focus).
    const target = restoreTarget
    const closing = [panel.value, layers.value]
    window.setTimeout(() => {
      const now = document.activeElement
      if (!now || now === document.body || !now.isConnected || closing.some(element => element?.contains(now))) {
        restoreTarget = target
        restoreFocus()
      }
    }, 0)
    restoreTarget = null
  } else if (focusInside || !active || active === document.body) {
    void nextTick(restoreFocus)
  } else {
    restoreTarget = null
  }
}

watch(show, (open, was) => {
  if (asSheet.value) return
  if (open) {
    const active = document.activeElement
    restoreTarget = active instanceof HTMLElement && active !== document.body ? active : null
    void opened()
  } else if (was) {
    closed()
  }
}, { immediate: true })

// Crossing the phone breakpoint while open swaps the window for the sheet.
watch(asSheet, (sheet) => {
  if (!show.value) return
  if (sheet) unlisten()
  else void opened()
})

onBeforeUnmount(unlisten)

function close() {
  show.value = false
}

function inside(target: EventTarget | null) {
  return target instanceof Node && Boolean(panel.value?.contains(target) || layers.value?.contains(target))
}

// A modal, confirm dialog or drawer opened from the window's content: naive-ui
// teleports it to <body>, and presses and Escape inside it are its own.
const OTHER_DIALOG = '[role="dialog"], [role="alertdialog"], .n-modal-container, .n-drawer-container'

function inAnotherDialog(target: Element | null) {
  return Boolean(target && !inside(target) && target.closest(OTHER_DIALOG))
}

function onPointerdownOutside(event: PointerEvent) {
  if (!show.value || inside(event.target)) return
  const target = event.target instanceof Element ? event.target : null
  if (inAnotherDialog(target)) return
  // The opener toggles the window itself; so does any other open dialog trigger.
  if (target && (restoreTarget?.contains(target) || target.closest('[aria-haspopup="dialog"][aria-expanded="true"]'))) return
  closedFromOutside = true
  close()
}

// Escapes that an open select, menu or picker of the content takes: seen on
// the way down, before its own handler closes it and its trigger's
// aria-expanded="true" is gone.
const ownedEscapes = new WeakSet<Event>()

function noteOwnedEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  const target = event.target instanceof Element ? event.target : null
  const expanded = target?.closest('[aria-expanded="true"]')
  if ((target && layers.value?.contains(target)) || (expanded && panel.value?.contains(expanded))) ownedEscapes.add(event)
}

function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || !show.value || ownedEscapes.has(event)) return
  if (inAnotherDialog(event.target instanceof Element ? event.target : null)) return
  event.preventDefault()
  close()
}

// Dragging by the header, with the pointer or the arrow keys (cheatinator's pattern).
const INTERACTIVE = 'button, input, select, textarea, a'
const KEY_DIRECTIONS: Partial<Record<string, FloatingPanelPosition>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}
let pointerId: number | null = null
let dragStart = { x: 0, y: 0 }
let dragBase = { x: 0, y: 0 }
let dragSize = { width: 0, height: 0 }

function startDrag(event: PointerEvent) {
  if (event.button !== 0 || event.isPrimary === false || pointerId !== null || !position.value) return
  if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return
  const size = panelSize()
  if (!size) return
  pointerId = event.pointerId
  dragStart = { x: event.clientX, y: event.clientY }
  dragBase = { ...position.value }
  dragSize = size
  dragging.value = true
  ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  event.preventDefault()
}

function moveDrag(event: PointerEvent) {
  if (pointerId !== event.pointerId) return
  position.value = clampFloatingPanelPosition(
    { x: dragBase.x + event.clientX - dragStart.x, y: dragBase.y + event.clientY - dragStart.y },
    dragSize,
    bounds.value,
  )
}

function endDrag(event: PointerEvent) {
  if (pointerId !== event.pointerId) return
  const handle = event.currentTarget as HTMLElement | null
  if (handle?.hasPointerCapture?.(event.pointerId)) handle.releasePointerCapture(event.pointerId)
  pointerId = null
  dragging.value = false
  void nextTick(clampNow)
}

function moveWithKeys(event: KeyboardEvent) {
  const direction = KEY_DIRECTIONS[event.key]
  if (!direction || !position.value) return
  const size = panelSize()
  if (!size) return
  const step = event.shiftKey ? 32 : 12
  position.value = clampFloatingPanelPosition(
    { x: position.value.x + direction.x * step, y: position.value.y + direction.y * step },
    size,
    bounds.value,
  )
  event.preventDefault()
}
</script>

<template>
  <ResponsiveDrawer
    v-if="asSheet"
    v-bind="$attrs"
    v-model="show"
    class="inator-floating-panel-sheet"
    placement="bottom"
    :title="title"
    :subtitle="subtitle"
  >
    <slot />
    <template v-if="$slots.footer" #footer><slot name="footer" /></template>
  </ResponsiveDrawer>
  <Teleport v-else to="body">
    <Transition name="inator-floating-panel">
      <section
        v-if="show"
        ref="panel"
        v-bind="$attrs"
        class="inator-floating-panel inator-glass"
        :class="{ 'inator-floating-panel--dragging': dragging }"
        role="dialog"
        :aria-labelledby="titleId"
        :style="panelStyle"
      >
        <!-- The whole header drags; its heading is the keyboard handle. A <div>, not
             a <header>: inside a role="dialog" that would be a second banner landmark. -->
        <div
          class="inator-floating-panel__header"
          @pointerdown="startDrag"
          @pointermove="moveDrag"
          @pointerup="endDrag"
          @pointercancel="endDrag"
          @lostpointercapture="endDrag"
        >
          <div
            class="inator-floating-panel__heading"
            role="button"
            aria-roledescription="drag handle"
            tabindex="0"
            :aria-label="moveText"
            @keydown="moveWithKeys"
          >
            <strong :id="titleId">{{ title }}</strong>
            <span v-if="subtitle" class="inator-floating-panel__subtitle">{{ subtitle }}</span>
          </div>
          <button
            ref="closeButton"
            type="button"
            class="inator-floating-panel__close"
            :aria-label="closeText"
            :title="closeText"
            @click="close"
          >
            <n-icon aria-hidden="true" :component="CloseOutline" size="18" />
          </button>
        </div>
        <div class="inator-floating-panel__body">
          <slot />
        </div>
        <div v-if="$slots.footer" class="inator-floating-panel__footer">
          <slot name="footer" />
        </div>
      </section>
    </Transition>
    <div v-if="show" ref="layers" class="inator-floating-panel__layers" />
  </Teleport>
</template>

<style>
/* A non-modal window over a canvas, on the kit's glass (glass.css). It sits
   under naive-ui's layers (selects, popovers, modals start at 2000). */
.inator-floating-panel {
  position: fixed;
  z-index: 1800;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  overflow: hidden;
  border-radius: var(--inator-page-card-radius, 15px);
  color: var(--color-text-strong);
}

.inator-floating-panel__header {
  position: relative;
  display: flex;
  flex: none;
  align-items: flex-start;
  gap: 11px;
  padding: 14px 12px 12px 18px;
  border-bottom: 1px solid var(--color-divider);
  outline: none;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.inator-floating-panel--dragging .inator-floating-panel__header {
  cursor: grabbing;
}

.inator-floating-panel__heading:focus-visible {
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 60%, transparent);
}

.inator-floating-panel__heading {
  display: grid;
  flex: 1 1 auto;
  min-width: 0;
  gap: 4px;
  margin: 0 0 0 -6px;
  padding: 4px 6px;
  border-radius: 8px;
  outline: none;
}

.inator-floating-panel__heading strong {
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: var(--inator-font-heading);
  font-weight: 800;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-floating-panel__subtitle {
  color: var(--color-text-muted);
  font-size: var(--inator-font-body);
  font-weight: 500;
  line-height: 1.35;
}

/* The bare × of the kit's popups (close-button.css), as a plain button. */
.inator-floating-panel__close {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-muted, #a0a0a8);
  cursor: pointer;
}

.inator-floating-panel__close::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 40px;
  height: 40px;
  transform: translate(-50%, -50%);
}

.inator-floating-panel__close:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 55%, transparent);
}

.inator-floating-panel__close:focus-visible,
.inator-floating-panel__close:active {
  background: color-mix(in srgb, var(--color-text-strong, #e2e3e5) 9%, transparent);
  color: var(--color-text-strong, #e2e3e5);
}

@media (hover: hover) and (pointer: fine) {
  .inator-floating-panel__close:hover {
    background: color-mix(in srgb, var(--color-text-strong, #e2e3e5) 9%, transparent);
    color: var(--color-text-strong, #e2e3e5);
  }
}

/* As a phone sheet the subtitle wraps, as it does in the window. */
.inator-floating-panel-sheet .inator-responsive-drawer__subtitle {
  white-space: normal;
}

/* The body scrolls past the surface's height − 24; the header and the
   footer stay. */
.inator-floating-panel__body {
  flex: 0 1 auto;
  min-height: 0;
  padding: 16px 18px 18px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.inator-floating-panel__footer {
  flex: none;
  padding: 12px 18px;
  border-top: 1px solid var(--inator-sheet-divider, var(--color-divider));
}

.inator-floating-panel-enter-active,
.inator-floating-panel-leave-active {
  transition: opacity .14s ease, transform .14s ease;
}

.inator-floating-panel-enter-from,
.inator-floating-panel-leave-to {
  opacity: 0;
  transform: scale(.98);
}

@media (prefers-reduced-motion: reduce) {
  .inator-floating-panel-enter-active,
  .inator-floating-panel-leave-active {
    transition: none;
  }
}
</style>
