<template>
  <Modal
    v-if="asSheet"
    v-bind="attrs"
    :show="show"
    :title="title"
    :subtitle="subtitle"
    :closable="closable"
    @update:show="setShow"
  >
    <template v-if="slots.actions" #header-actions><slot name="actions" /></template>
    <slot />
    <template v-if="slots.footer" #footer><slot name="footer" /></template>
  </Modal>
  <Teleport v-else to="body">
    <Transition name="ik-floating-panel">
      <section
        v-if="show"
        ref="panel"
        v-bind="attrs"
        class="ik-floating-panel"
        :class="{
          'ik-floating-panel--front': stack.front.value,
          'ik-floating-panel--dragging': dragging,
          'ik-floating-panel--sized': !!sizeNow,
        }"
        role="dialog"
        aria-modal="false"
        :aria-labelledby="titleId"
        :style="panelStyle"
        @pointerdown.capture="stack.raise"
        @focusin="stack.raise"
        @keydown="onKeydown"
      >
        <!-- The whole header drags; its heading is the keyboard's handle. A
             <div>: a <header> inside a dialog would be a second banner. -->
        <div
          class="ik-floating-panel__header"
          @pointerdown="startDrag"
          @pointermove="moveDrag"
          @pointerup="endDrag"
          @pointercancel="endDrag"
          @lostpointercapture="endDrag"
        >
          <div
            ref="handle"
            class="ik-floating-panel__heading"
            role="button"
            aria-roledescription="drag handle"
            tabindex="0"
            :aria-label="moveText"
            @keydown="moveWithKeys"
          >
            <h2 :id="titleId" class="ik-floating-panel__title">{{ title }}</h2>
            <p v-if="subtitle" class="ik-floating-panel__subtitle">{{ subtitle }}</p>
          </div>
          <div v-if="slots.actions" class="ik-floating-panel__actions"><slot name="actions" /></div>
          <button
            v-if="closable"
            ref="closeButton"
            type="button"
            class="ik-floating-panel__close"
            :aria-label="closeText"
            :title="closeText"
            @click="close"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
          </button>
        </div>
        <div class="ik-floating-panel__body">
          <slot />
        </div>
        <div v-if="slots.footer" class="ik-floating-panel__footer">
          <slot name="footer" />
        </div>
        <span
          v-if="resizable"
          class="ik-floating-panel__grip"
          role="button"
          aria-roledescription="resize handle"
          tabindex="0"
          :aria-label="resizeText"
          @pointerdown="startResize"
          @pointermove="moveResize"
          @pointerup="endResize"
          @pointercancel="endResize"
          @lostpointercapture="endResize"
          @keydown="resizeWithKeys"
        />
      </section>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
// A window over a page that stays live behind it (a map, a tree, a radar):
// not a dialog the page waits on. It floats on the body, framed and raised
// as the kit's popups are; its header drags it (the pointer anywhere on the
// header but its buttons, or the arrow keys on its heading, 12px a press,
// 32 with Shift), and it stays inside its `surface` (the window by default),
// 12px from each edge, as the surface or the window changes size. Several
// may be open at once: a press or the focus in one brings it before the
// others (`ik-floating-panel--front` on the one in front).
//
// It does not close on its own: the ×, Escape with the focus in it, or the
// page (`v-model:show`). `lightDismiss` also closes it on a press outside it
// (not on what opened it, nor on the top layer: a modal dialog or popover). On open the focus goes
// to its × (`focusOnOpen`), and back to what had it once it closes with the
// focus inside.
//
// What opened it is the element with the focus when it opens, unless the
// page names its `trigger`. Name it for a button that toggles it with
// `lightDismiss`: Safari and Firefox on macOS do not focus a clicked
// button, so without it a press on that button is a press outside, which
// closes it, and the click opens it again. A press in the `trigger` is never
// outside, and the focus goes back to it (or the first thing in it that
// takes the focus). Its parts: the title and a `subtitle`, `#actions` on the
// title's line before the ×, a body that scrolls past the room there is, a
// `#footer` that does not.
//
// Where it stands: centred on its surface when it opens, or where the page
// says (`v-model:position`, px from the surface's left top), or where it was
// last left (`remember`, a key it is stored under in this browser), each
// kept inside the room. `resizable` adds a grip at its right foot (the
// pointer, or the arrow keys on it) between `minWidth`/`minHeight` and
// `maxWidth`/`maxHeight`; its size is `v-model:size` and remembered too.
// Without a size it is `width` wide at the most and as tall as its content,
// up to the room.
//
// On a phone (767px and under) it is the v2 `Modal`'s sheet with the same
// title, actions, body and footer (`phone="sheet"`), or the window as on a
// desktop (`phone="window"`, for a page that is all surface). A surface
// whose foot is covered (a phone's tab bar) sets `--ik-floating-panel-bottom`
// on itself, and the window keeps above it.
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, useId, useSlots, useTemplateRef, watch } from 'vue'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { useMediaQuery } from '../composables/useMediaQuery'
import Modal from './Modal.vue'
import { lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import {
  clampFloatingPanel,
  FLOATING_PANEL_MARGIN,
  floatingPanelBounds,
  readRememberedPanel,
  useFloatingPanelStack,
  writeRememberedPanel,
  type FloatingPanelBounds,
  type FloatingPanelPhone,
  type FloatingPanelPosition,
  type FloatingPanelSize,
} from './floatingPanel'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** Its name: the heading, the dialog's label and the handle's. */
  title: string
  subtitle?: string
  /** The most it is wide without a size, px; never wider than its room. */
  width?: number
  /** The element it centres on and stays inside; the window without one. */
  surface?: HTMLElement | null
  /** Where it stands, px from the surface's left top; null centres it when it opens. */
  position?: FloatingPanelPosition | null
  /** Its size with `resizable`; null is `width` wide and as tall as its content. */
  size?: FloatingPanelSize | null
  /** A key to remember where it was left (and its size) in this browser: it opens there again. */
  remember?: string
  resizable?: boolean
  minWidth?: number
  minHeight?: number
  maxWidth?: number
  maxHeight?: number
  /** Close on a press outside it. */
  lightDismiss?: boolean
  /**
   * What opens it (its button, or an element holding it): a press there is
   * not outside it, and the focus goes back there. The focused element when
   * it opens without one, which a click does not make it everywhere.
   */
  trigger?: HTMLElement | null
  closable?: boolean
  /** Put the focus on its × when it opens. */
  focusOnOpen?: boolean
  /** On a phone: the `Modal`'s sheet, or the window as on a desktop. */
  phone?: FloatingPanelPhone
  /** The ×'s name; "Close <title>" by default. */
  closeLabel?: string
  /** The handle's name; "Move <title>. Use the arrow keys to move it." by default. */
  moveLabel?: string
  /** The grip's name; "Resize <title>. Use the arrow keys to resize it." by default. */
  resizeLabel?: string
}>(), {
  subtitle: '',
  width: 560,
  surface: null,
  position: null,
  size: null,
  remember: undefined,
  resizable: false,
  minWidth: 240,
  minHeight: 160,
  maxWidth: Number.POSITIVE_INFINITY,
  maxHeight: Number.POSITIVE_INFINITY,
  lightDismiss: false,
  trigger: null,
  closable: true,
  focusOnOpen: true,
  phone: 'sheet',
  closeLabel: undefined,
  moveLabel: undefined,
  resizeLabel: undefined,
})

const show = defineModel<boolean>('show', { default: false })
const emit = defineEmits<{
  'update:position': [position: FloatingPanelPosition]
  'update:size': [size: FloatingPanelSize]
}>()

defineSlots<{
  /** The body. */
  default?(): unknown
  /** Icon buttons on the title's line, before the ×. */
  actions?(): unknown
  /** Actions under the body, which stay while it scrolls. */
  footer?(): unknown
}>()

const attrs = useAttrs()
const slots = useSlots()
const titleId = useId()
const closeText = computed(() => props.closeLabel ?? `Close ${props.title}`)
const moveText = computed(() => props.moveLabel ?? `Move ${props.title}. Use the arrow keys to move it.`)
const resizeText = computed(() => props.resizeLabel ?? `Resize ${props.title}. Use the arrow keys to resize it.`)

const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const asSheet = computed(() => props.phone === 'sheet' && isPhone.value)

const panel = useTemplateRef<HTMLElement>('panel')
const handle = useTemplateRef<HTMLElement>('handle')
const closeButton = useTemplateRef<HTMLElement>('closeButton')
const stack = useFloatingPanelStack()

const bounds = ref<FloatingPanelBounds>({ left: 0, top: 0, width: 0, height: 0 })
// Viewport px while open; null for the frame before it is placed.
const at = ref<FloatingPanelPosition | null>(null)
const sizeNow = ref<FloatingPanelSize | null>(null)
const dragging = ref(false)

const room = computed(() => ({
  width: Math.max(1, bounds.value.width - FLOATING_PANEL_MARGIN * 2),
  height: Math.max(1, bounds.value.height - FLOATING_PANEL_MARGIN * 2),
}))

function fitSize(size: FloatingPanelSize): FloatingPanelSize {
  const fit = (value: number, min: number, max: number, roomFor: number) =>
    Math.round(Math.min(roomFor, Math.max(Math.min(min, roomFor), Math.min(max, value))))
  return {
    width: fit(size.width, props.minWidth, props.maxWidth, room.value.width),
    height: fit(size.height, props.minHeight, props.maxHeight, room.value.height),
  }
}

const panelStyle = computed(() => {
  const size = sizeNow.value ? fitSize(sizeNow.value) : null
  return {
    width: `${size ? size.width : Math.min(props.width, room.value.width)}px`,
    height: size ? `${size.height}px` : undefined,
    maxHeight: `${room.value.height}px`,
    left: `${at.value?.x ?? 0}px`,
    top: `${at.value?.y ?? 0}px`,
    zIndex: 40 + stack.layer.value,
    // Hidden for the frame between the first render and its placing.
    visibility: at.value ? undefined : 'hidden' as const,
  }
})

function measure() {
  const surface = props.surface
  const holder = surface ?? document.documentElement
  const bottom = Number.parseFloat(getComputedStyle(holder).getPropertyValue('--ik-floating-panel-bottom')) || 0
  bounds.value = floatingPanelBounds(surface?.getBoundingClientRect() ?? null, {
    width: window.innerWidth,
    height: window.innerHeight,
  }, bottom)
}

// Its layout box: the opening transition scales it, its layout size stays.
function boxSize(): FloatingPanelSize | null {
  const element = panel.value
  return element && element.offsetWidth > 0 && element.offsetHeight > 0
    ? { width: element.offsetWidth, height: element.offsetHeight }
    : null
}

const toSurface = (point: FloatingPanelPosition) => ({ x: point.x - bounds.value.left, y: point.y - bounds.value.top })
const toViewport = (point: FloatingPanelPosition) => ({ x: point.x + bounds.value.left, y: point.y + bounds.value.top })
const same = (a: FloatingPanelPosition | null | undefined, b: FloatingPanelPosition | null | undefined) => !!a && !!b && a.x === b.x && a.y === b.y

let lastSaid: FloatingPanelPosition | null = null

function remembered() {
  return props.remember ? readRememberedPanel(props.remember) : {}
}

function save() {
  if (!props.remember || !at.value) return
  writeRememberedPanel(props.remember, {
    position: toSurface(at.value),
    size: sizeNow.value ? fitSize(sizeNow.value) : undefined,
  })
}

// Where it stands now, told to the page (surface px) when it moved.
function place(next: FloatingPanelPosition, settled = true) {
  if (!same(at.value, next)) at.value = next
  const local = toSurface(next)
  if (!same(lastSaid, local)) {
    lastSaid = local
    emit('update:position', local)
  }
  if (settled) save()
}

function clampNow(settled = true) {
  if (!at.value || dragging.value || resizing) return
  const size = boxSize()
  if (!size) return
  place(clampFloatingPanel(at.value, size, bounds.value), settled)
}

function centre() {
  const size = boxSize()
  if (!size) return
  const { left, top, width, height } = bounds.value
  place(clampFloatingPanel({ x: left + (width - size.width) / 2, y: top + (height - size.height) / 2 }, size, bounds.value), false)
}

function onResize() {
  measure()
  void nextTick(() => clampNow(false))
}

let panelObserver: ResizeObserver | null = null
let surfaceObserver: ResizeObserver | null = null
let opener: HTMLElement | null = null
let listening = false

function listen() {
  if (listening) return
  listening = true
  window.addEventListener('resize', onResize)
  document.addEventListener('pointerdown', onPointerdownOutside, true)
  if (typeof ResizeObserver === 'undefined') return
  panelObserver = new ResizeObserver(() => void nextTick(() => clampNow(false)))
  if (panel.value) panelObserver.observe(panel.value)
  if (props.surface) {
    surfaceObserver = new ResizeObserver(onResize)
    surfaceObserver.observe(props.surface)
  }
}

function unlisten() {
  listening = false
  window.removeEventListener('resize', onResize)
  document.removeEventListener('pointerdown', onPointerdownOutside, true)
  panelObserver?.disconnect()
  surfaceObserver?.disconnect()
  panelObserver = null
  surfaceObserver = null
}

async function opened() {
  at.value = null
  lastSaid = null
  measure()
  const stored = remembered()
  const startSize = props.size ?? stored.size ?? null
  sizeNow.value = props.resizable && startSize ? fitSize(startSize) : null
  await nextTick()
  if (!show.value || asSheet.value) return
  const start = props.position ?? stored.position ?? null
  if (start) {
    const size = boxSize()
    if (size) place(clampFloatingPanel(toViewport(start), size, bounds.value), false)
  } else {
    centre()
  }
  listen()
  // Hidden until placed, and a hidden button takes no focus.
  await nextTick()
  if (show.value && props.focusOnOpen) (closeButton.value ?? handle.value)?.focus({ preventScroll: true })
}

function closed() {
  unlisten()
  dragging.value = false
  resizing = null
  dragPointer = null
  const active = document.activeElement
  const focusInside = !!active && !!panelElement && panelElement.contains(active)
  const target = opener
  opener = null
  // As it came: unringed when a pointer opened it and no key moved the focus in it since.
  const quiet = returnsQuietly(openedBy, active)
  if (focusInside || !active || active === document.body) {
    void nextTick(() => { if (target?.isConnected) returnFocus(target, quiet) })
  }
}

// The trigger itself when it takes the focus, else the first thing in it that does.
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
function focusableIn(trigger: HTMLElement | null): HTMLElement | null {
  if (!trigger) return null
  if (trigger.matches(FOCUSABLE)) return trigger
  return trigger.querySelector<HTMLElement>(FOCUSABLE)
}

// What opened it, a pointer or the keyboard: the focus goes back the same way.
let openedBy: InputModality | null = null

// The element, kept for the close: by then the template ref is gone.
let panelElement: HTMLElement | null = null
watch(panel, (element) => { if (element) panelElement = element })

watch(show, (open, was) => {
  if (open) {
    stack.open()
    if (asSheet.value) return
    const active = document.activeElement
    opener = active instanceof HTMLElement && active !== document.body ? active : null
    // A named trigger opened it, whatever still had the focus (a click on
    // it may have left the focus where it was).
    if (props.trigger && !(opener && props.trigger.contains(opener))) opener = focusableIn(props.trigger)
    openedBy = lastInputModality()
    void opened()
  } else if (was) {
    stack.close()
    if (!asSheet.value) closed()
  }
}, { immediate: true })

// Crossing the phone's width while open swaps the window for the sheet.
watch(asSheet, (sheet) => {
  if (!show.value) return
  if (sheet) unlisten()
  else void opened()
})

// The page moves it, or sizes it, while open.
watch(() => props.position, (next) => {
  if (!show.value || !next || !at.value || dragging.value || same(next, lastSaid)) return
  const size = boxSize()
  if (size) place(clampFloatingPanel(toViewport(next), size, bounds.value))
})
watch(() => props.size, (next) => {
  if (!show.value || !props.resizable || resizing) return
  sizeNow.value = next ? fitSize(next) : null
})

onBeforeUnmount(() => {
  unlisten()
  stack.close()
})

function setShow(value: boolean) {
  show.value = value
}

function close() {
  show.value = false
}

// What a press may land on and still be the panel's: itself, what opened it
// (which toggles it itself), and what is on the top layer over the page (an
// open modal dialog or popover: a v2 `Modal`, a `ComboBox` list, an
// `ActionMenu` it opened). Another floating panel or any other non-modal
// `role="dialog"` on the page is the page: a press there dismisses it.
function onPointerdownOutside(event: PointerEvent) {
  if (!props.lightDismiss || !show.value) return
  const target = event.target instanceof Node ? event.target : null
  if (!target || panel.value?.contains(target)) return
  const element = target instanceof Element ? target : target.parentElement
  if (opener?.contains(target) || props.trigger?.contains(target)) return
  if (element?.closest(':is(dialog:modal, :popover-open):not(.ik-floating-panel)')) return
  close()
}

// Escape closes it with the focus in it, unless something in it takes the
// Escape first: an open list or menu (its trigger's aria-expanded), a
// dialog it opened, or a handler that prevented it.
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || !props.closable) return
  const target = event.target instanceof Element ? event.target : null
  if (target?.closest('[aria-expanded="true"], dialog, [popover]:popover-open')) return
  event.preventDefault()
  event.stopPropagation()
  close()
}

// Dragging by the header with the pointer, or by the heading with the keys.
const INTERACTIVE = 'button, input, select, textarea, a, [role="button"]:not(.ik-floating-panel__heading)'
const KEY_DIRECTIONS: Partial<Record<string, FloatingPanelPosition>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}
let dragPointer: number | null = null
let dragStart = { x: 0, y: 0 }
let dragBase = { x: 0, y: 0 }
let dragSize = { width: 0, height: 0 }

function startDrag(event: PointerEvent) {
  if (event.button !== 0 || event.isPrimary === false || dragPointer !== null || !at.value) return
  if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return
  const size = boxSize()
  if (!size) return
  dragPointer = event.pointerId
  dragStart = { x: event.clientX, y: event.clientY }
  dragBase = { ...at.value }
  dragSize = size
  dragging.value = true
  ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  event.preventDefault()
}

function moveDrag(event: PointerEvent) {
  if (dragPointer !== event.pointerId) return
  place(clampFloatingPanel(
    { x: dragBase.x + event.clientX - dragStart.x, y: dragBase.y + event.clientY - dragStart.y },
    dragSize,
    bounds.value,
  ), false)
}

function endDrag(event: PointerEvent) {
  if (dragPointer !== event.pointerId) return
  const header = event.currentTarget as HTMLElement | null
  if (header?.hasPointerCapture?.(event.pointerId)) header.releasePointerCapture(event.pointerId)
  dragPointer = null
  dragging.value = false
  save()
  void nextTick(() => clampNow())
}

function moveWithKeys(event: KeyboardEvent) {
  const direction = KEY_DIRECTIONS[event.key]
  if (!direction || !at.value) return
  const size = boxSize()
  if (!size) return
  const step = event.shiftKey ? 32 : 12
  place(clampFloatingPanel(
    { x: at.value.x + direction.x * step, y: at.value.y + direction.y * step },
    size,
    bounds.value,
  ))
  event.preventDefault()
}

// Resizing by the grip at its right foot: its left top corner stays.
let resizing: { pointer: number; start: FloatingPanelPosition; base: FloatingPanelSize } | null = null

function setSize(next: FloatingPanelSize, settled: boolean) {
  const size = fitSize(next)
  // Never past the room's right or bottom edge from where it stands.
  if (at.value) {
    size.width = Math.min(size.width, Math.max(1, bounds.value.left + bounds.value.width - FLOATING_PANEL_MARGIN - at.value.x))
    size.height = Math.min(size.height, Math.max(1, bounds.value.top + bounds.value.height - FLOATING_PANEL_MARGIN - at.value.y))
  }
  if (sizeNow.value?.width === size.width && sizeNow.value?.height === size.height) return
  sizeNow.value = size
  emit('update:size', { ...size })
  if (settled) save()
}

function startResize(event: PointerEvent) {
  if (event.button !== 0 || event.isPrimary === false || resizing) return
  const size = boxSize()
  if (!size) return
  resizing = { pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, base: size }
  ;(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId)
  event.preventDefault()
  event.stopPropagation()
}

function moveResize(event: PointerEvent) {
  if (resizing?.pointer !== event.pointerId) return
  setSize({
    width: resizing.base.width + event.clientX - resizing.start.x,
    height: resizing.base.height + event.clientY - resizing.start.y,
  }, false)
}

function endResize(event: PointerEvent) {
  if (resizing?.pointer !== event.pointerId) return
  const grip = event.currentTarget as HTMLElement | null
  if (grip?.hasPointerCapture?.(event.pointerId)) grip.releasePointerCapture(event.pointerId)
  resizing = null
  save()
}

function resizeWithKeys(event: KeyboardEvent) {
  const direction = KEY_DIRECTIONS[event.key]
  if (!direction) return
  const size = boxSize()
  if (!size) return
  const step = event.shiftKey ? 32 : 12
  setSize({ width: size.width + direction.x * step, height: size.height + direction.y * step }, true)
  event.preventDefault()
  event.stopPropagation()
}

defineExpose({
  /** Put the focus on its heading, the keyboard's handle. */
  focus: () => handle.value?.focus({ preventScroll: true }),
  /** Bring it before the other open panels. */
  raise: () => stack.raise(),
})
</script>

<style>
/* A window over the page, raised and framed as the kit's popups are. Under
   the top layer: a v2 list, menu or dialog it opens draws above it. */
.ik-floating-panel {
  position: fixed;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-border, rgba(255, 255, 255, .12));
  border-radius: 14px;
  background: var(--color-surface-raised, #1d1d20);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .5), 0 4px 14px rgba(0, 0, 0, .35);
  color: var(--color-text);
}

.ik-floating-panel__header {
  display: flex;
  flex: none;
  align-items: flex-start;
  gap: 8px;
  padding: 12px 12px 10px 16px;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.ik-floating-panel--dragging .ik-floating-panel__header {
  cursor: grabbing;
}

.ik-floating-panel__heading {
  flex: 1 1 auto;
  min-width: 0;
  margin: -4px 0 0 -6px;
  padding: 4px 6px;
  border-radius: 8px;
  outline: none;
}

.ik-floating-panel__heading:focus-visible {
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
}

.ik-floating-panel__title {
  margin: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-floating-panel__subtitle {
  margin: 3px 0 0;
  color: var(--color-text-muted);
  font-size: 12.5px;
  line-height: 1.4;
}

.ik-floating-panel__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin-top: -3px;
}

/* The bare × of the kit's dialogs. */
.ik-floating-panel__close {
  position: relative;
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin: -3px -4px 0 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color .15s, color .15s;
}

.ik-floating-panel__close svg {
  width: 16px;
  height: 16px;
}

.ik-floating-panel__close:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
}

.ik-floating-panel__close:focus-visible,
.ik-floating-panel__close:active {
  background: color-mix(in srgb, var(--color-text-strong, #e2e3e5) 9%, transparent);
  color: var(--color-text-strong);
}

@media (hover: hover) and (pointer: fine) {
  .ik-floating-panel__close:hover {
    background: color-mix(in srgb, var(--color-text-strong, #e2e3e5) 9%, transparent);
    color: var(--color-text-strong);
  }
}

/* The body scrolls past the room; the header and the footer stay. */
.ik-floating-panel__body {
  flex: 0 1 auto;
  min-height: 0;
  padding: 4px 16px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.ik-floating-panel--sized .ik-floating-panel__body {
  flex: 1 1 auto;
}

.ik-floating-panel__footer {
  flex: none;
  padding: 12px 16px;
  border-top: 1px solid var(--color-divider, rgba(255, 255, 255, .08));
}

/* The resize grip: a 16px corner, two short strokes. */
.ik-floating-panel__grip {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 16px;
  height: 16px;
  border-radius: 0 0 14px 0;
  outline: none;
  cursor: nwse-resize;
  touch-action: none;
  background:
    linear-gradient(135deg, transparent 0 55%, var(--color-text-dim, #66666d) 55% 61%, transparent 61% 72%, var(--color-text-dim, #66666d) 72% 78%, transparent 78%);
}

.ik-floating-panel__grip:focus-visible {
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
}

.ik-floating-panel-enter-active,
.ik-floating-panel-leave-active {
  transition: opacity .14s ease, transform .14s ease;
}

.ik-floating-panel-enter-from,
.ik-floating-panel-leave-to {
  opacity: 0;
  transform: scale(.98);
}

@media (prefers-reduced-motion: reduce) {
  .ik-floating-panel-enter-active,
  .ik-floating-panel-leave-active {
    transition: none;
  }
}
</style>
