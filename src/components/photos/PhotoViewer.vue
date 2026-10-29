<script setup lang="ts">
import { computed, h, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { NDialogProvider, NIcon, NModal, NTooltip } from 'naive-ui'
import {
  AddOutline,
  ChevronBackOutline,
  ChevronForwardOutline,
  CloseOutline,
  DocumentTextOutline,
  EllipsisHorizontal,
  ImageOutline,
  InformationCircleOutline,
  RemoveOutline,
  ScanOutline,
} from '@vicons/ionicons5'
import ActionMenu from '../ActionMenu.vue'
import InlineNotice from '../InlineNotice.vue'
import SoftButton from '../SoftButton.vue'
import type { ActionMenuOption } from '../actionMenu'
import { INATOR_MOBILE_BREAKPOINT } from '../../constants'
import { useMediaQuery } from '../../composables/useMediaQuery'
import { useOwnedObjectUrl, type AuthedImages } from '../../composables/useAuthedImage'
import { createConfirmAction } from '../../composables/useConfirmAction'
import { useStoredChoice } from '../../composables/useStoredChoice'
import { useSwipeToClose } from '../../composables/useSwipeToClose'
import { decodePhoto } from './photoDecode'
import { PHOTO_ZOOM_MAX, usePhotoZoom } from './photoZoom'
import PhotoBackdrop from './PhotoBackdrop.vue'
import PhotoViewerThumb from './PhotoViewerThumb.vue'
import type { PhotoViewerAction, PhotoViewerItem } from './types'

// One photo at a time, full screen, out of `items`: the photo fits a frame
// that never changes size, over a blurred copy of itself, with the counter,
// zoom and the application's actions in a glass bar at the top, an info
// panel on the right and a filmstrip under the photo. On a phone the row is
// on top, the photo is pinned under it and the info scrolls below; pinch and
// double-tap zoom and a sideways swipe pages. Paging keeps the photo on
// screen until the next one has decoded, and preloads both neighbours. The
// application owns the requests: it hands the items and actions in and runs
// what the viewer emits.
const index = defineModel<number | null>('index', { required: true })
const props = withDefaults(
  defineProps<{
    items: readonly PhotoViewerItem[]
    /** How the images load: `createAuthedImages(transport)`. Without it the URLs are used as they are. */
    images?: AuthedImages | null
    actions?: readonly PhotoViewerAction[]
    /** An action is running: the actions wait and the viewer stays open. */
    busy?: boolean
    /** Why the last action failed; shown until the viewer moves to another item. */
    actionError?: string
    /**
     * When an item's `originalUrl` loads: `zoom` once the photo is zoomed in
     * (large scans stay out of memory until then), `open` as soon as it is shown.
     */
    originals?: 'zoom' | 'open'
    /** The dialog's accessible name. */
    label?: string
    /** Where the info panel's open/closed choice is remembered. */
    infoKey?: string
  }>(),
  {
    images: null,
    actions: () => [],
    busy: false,
    actionError: '',
    originals: 'zoom',
    label: 'Photo viewer',
    infoKey: 'inator.photo-viewer.info',
  },
)
const emit = defineEmits<{
  /** An action was chosen (and confirmed, when it asks first) for the item on screen. */
  action: [key: string, item: PhotoViewerItem]
}>()
defineSlots<{
  /** More about the item on screen, under its title, meta lines and description. */
  info?: (scope: { item: PhotoViewerItem; index: number }) => unknown
}>()

const isPhone = useMediaQuery(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`)
const count = computed(() => props.items.length)
const requested = computed(() => (index.value === null ? null : (props.items[index.value] ?? null)))
const show = computed(() => requested.value !== null)
const many = computed(() => count.value > 1)

function close() {
  if (!props.busy) index.value = null
}
function page(delta: number) {
  if (index.value === null || count.value < 2) return
  index.value = (index.value + delta + count.value) % count.value
}

// What is on screen: the requested item once its image has decoded. Until
// then the previous one stays, image and info together, so paging never
// shows an empty or shrinking frame. A later request drops an earlier one.
type Shown = { item: PhotoViewerItem; src: string; failed: boolean }
const shown = shallowRef<Shown | null>(null)
let ticket = 0

async function displayable(url: string) {
  return props.images ? props.images.objectUrl(url) : url
}

async function prepare(item: PhotoViewerItem): Promise<Shown> {
  if (!item.previewUrl) return { item, src: '', failed: false }
  const src = await displayable(item.previewUrl)
  await decodePhoto(src)
  return { item, src, failed: false }
}

function preloadNeighbours() {
  if (index.value === null || count.value < 2) return
  for (const delta of [1, -1]) {
    const item = props.items[(index.value + delta + count.value) % count.value]
    if (item?.previewUrl && item !== requested.value) void prepare(item).catch(() => {})
  }
}

watch(
  () => [requested.value, props.images] as const,
  async ([item]) => {
    const mine = ++ticket
    if (!item) {
      shown.value = null
      return
    }
    const current = shown.value
    if (current && current.item.id === item.id && current.item.previewUrl === item.previewUrl && !current.failed) {
      // The same picture with new details (an edit): no reload.
      shown.value = { ...current, item }
      return
    }
    preloadNeighbours()
    let next: Shown
    try {
      next = await prepare(item)
    } catch {
      next = { item, src: '', failed: true }
    }
    if (mine === ticket) shown.value = next
  },
  { immediate: true },
)

const shownItem = computed(() => shown.value?.item ?? null)
const shownIndex = computed(() => {
  const item = shownItem.value
  return item ? props.items.findIndex((candidate) => candidate.id === item.id) : -1
})
const shownId = computed(() => shownItem.value?.id ?? null)

// Zoom, from the top bar, the keyboard and the gestures on the stage.
const fit = useTemplateRef<HTMLElement>('fit')
const zoom = usePhotoZoom(fit, () => {
  const image = fit.value?.querySelector('img')
  return image?.naturalWidth ? [image.naturalWidth, image.naturalHeight] : null
})

// The original: once zoomed in (or at once, `originals: 'open'`), for the
// photo on screen only, held only while it is shown, and swapped in only
// once it has decoded.
const originalWanted = ref(false)
watch(zoom.zoomed, (zoomed) => {
  if (zoomed) originalWanted.value = true
})
const originalUrl = computed(() => {
  const current = shown.value
  if (!current?.src || !current.item.originalUrl) return null
  return props.originals === 'open' || originalWanted.value ? current.item.originalUrl : null
})
const originalSrc = useOwnedObjectUrl(() => props.images, originalUrl)
const originalReady = ref('')
watch(originalSrc, async (src) => {
  originalReady.value = ''
  if (!src) return
  try {
    await decodePhoto(src, { keep: false })
  } catch {
    return
  }
  if (originalSrc.value === src) originalReady.value = src
})
const stageSrc = computed(() => originalReady.value || shown.value?.src || '')

// Another item starts fitted, with its own error line.
const shownError = ref('')
watch(
  () => props.actionError,
  (message) => {
    shownError.value = message || ''
  },
  { immediate: true },
)
watch(shownId, (next, previous) => {
  if (next === previous) return
  zoom.reset()
  originalWanted.value = false
  shownError.value = ''
})
watch(show, (open) => {
  if (!open) {
    zoom.reset()
    originalWanted.value = false
  }
})

function altOf(item: PhotoViewerItem, place: number) {
  return item.alt || item.title || `Photo ${place + 1}`
}

// The info panel (desktop): open unless it was closed, remembered.
const infoChoice = useStoredChoice(props.infoKey, ['open', 'closed'] as const, 'open')
const infoOpen = computed(() => infoChoice.value === 'open')
function toggleInfo() {
  infoChoice.value = infoOpen.value ? 'closed' : 'open'
}

// Actions: icon buttons in the row; those that do not fit go into ⋯.
const visibleActions = computed(() => props.actions.filter((action) => !action.hidden))
const viewportWidth = ref(typeof window === 'undefined' ? 1280 : window.innerWidth)
function onResize() {
  viewportWidth.value = window.innerWidth
}
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))

const counter = computed(() => (index.value === null ? '' : `${index.value + 1} / ${count.value}`))
// The row's widths, as the styles below set them: a 32px button and 2px
// between actions, a divider with 10px to either side, the counter in an
// 11px monospace (under 7px a character) with 16px after it.
const BUTTON = 32
const ACTION_STEP = BUTTON + 2
const DIVIDER = 21
const ZOOM_GROUP = 3 * BUTTON + 48 + 4 * 2 + 2
const roomForActions = computed(() => {
  const counterWidth = counter.value.length * 7 + 16
  if (isPhone.value) return viewportWidth.value - 25 - counterWidth - DIVIDER - BUTTON
  // The bar's margins, border and padding; zoom, (i) and × with their dividers.
  return viewportWidth.value - 53 - counterWidth - ZOOM_GROUP - 3 * DIVIDER - 2 * BUTTON
})
const fitting = computed(() => {
  const all = visibleActions.value
  if (all.length * ACTION_STEP - 2 <= roomForActions.value) return all.length
  return Math.max(0, Math.floor((roomForActions.value - ACTION_STEP) / ACTION_STEP))
})
const rowActions = computed(() => visibleActions.value.slice(0, fitting.value))
const menuActions = computed(() => visibleActions.value.slice(fitting.value))
// The actions are the application's for its current item (`index`): they
// wait while the next item is still decoding and the previous one is on
// screen, so an action never names one item and acts on another.
const settled = computed(() => !!shownItem.value && shownItem.value.id === requested.value?.id)
const actionsHeld = computed(() => props.busy || !settled.value)
const menuOptions = computed<ActionMenuOption[]>(() =>
  menuActions.value.map((action) => ({
    key: action.key,
    label: action.label,
    icon: () => h(NIcon, { component: action.icon, size: 20, 'aria-hidden': 'true' }),
    disabled: actionsHeld.value || !!action.disabled,
  })),
)
const menuOpen = ref(false)

// Confirmations come from the viewer's own dialog provider: centred, over
// the viewer, and independent of the application's providers.
const dialogs = useTemplateRef<{ create: (options: object) => { destroy: () => void } }>('dialogs')
const confirm = createConfirmAction({
  create: (options) => {
    if (!dialogs.value) throw new Error('PhotoViewer: no dialog provider')
    return dialogs.value.create(options) as never
  },
})
let confirming = false

async function run(action: PhotoViewerAction) {
  const item = shownItem.value
  if (!item || actionsHeld.value || action.disabled || confirming) return
  if (action.confirm) {
    confirming = true
    let confirmed = false
    try {
      confirmed = await confirm({
        title: action.confirm.title,
        content: action.confirm.text,
        confirmLabel: action.confirm.confirmLabel,
        cancelLabel: action.confirm.cancelLabel,
        tone: action.tone === 'danger' ? 'danger' : 'warning',
        mobileSheet: false,
      })
    } finally {
      confirming = false
    }
    // Confirmed for the item it named: never for another one on screen now.
    if (!confirmed || props.busy || shownItem.value?.id !== item.id || requested.value?.id !== item.id) return
  }
  emit('action', action.key, item)
}

function runKey(key: string | number) {
  const action = visibleActions.value.find((candidate) => candidate.key === key)
  if (action) void run(action)
}

// Keyboard: ←/→ page (pan once zoomed), ↑/↓ pan, + - 0 zoom. Esc is the
// modal's: the topmost dialog (a confirmation over the viewer) takes it.
function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
  const zoomed = zoom.zoomed.value
  const step = zoom.panStep
  switch (event.key) {
    case 'ArrowLeft':
      if (zoomed) zoom.pan(step, 0)
      else page(-1)
      break
    case 'ArrowRight':
      if (zoomed) zoom.pan(-step, 0)
      else page(1)
      break
    case 'ArrowUp':
      if (!zoomed) return
      zoom.pan(0, step)
      break
    case 'ArrowDown':
      if (!zoomed) return
      zoom.pan(0, -step)
      break
    case '+':
    case '=':
      zoom.zoomIn()
      break
    case '-':
      zoom.zoomOut()
      break
    case '0':
      zoom.zoomTo(1)
      break
    default:
      return
  }
  event.preventDefault()
}

// Gestures on the stage: one pointer drags (pans once zoomed; a sideways
// swipe of a finger pages while fitted), two pinch, a double-click or a
// double-tap zooms in at the point or back to fit. A double-click or a
// double-tap is two presses on one photo with nothing between them: the
// arrows are on the stage, and a quick user's clicks on them come as a
// double-click, which would zoom the photo they paged to. So a press on a
// button, or another photo on screen, starts the count again (a quick
// double-click on a two-photo album pages there and back while the other
// photo decodes, and the photo on screen never changes).
const pointers = new Map<number, { x: number; y: number }>()
let pinch: { distance: number; scale: number } | null = null
let swipeStart: { x: number; y: number } | null = null
let lastTap = { time: 0, x: 0, y: 0 }
let lastPointer = 'mouse'
let photoPresses = 0
const dragging = ref(false)
watch(shownId, () => {
  photoPresses = 0
  lastTap = { time: 0, x: 0, y: 0 }
})

function onPointerDown(event: PointerEvent) {
  lastPointer = event.pointerType
  if (event.pointerType === 'mouse' && event.button !== 0) return
  if ((event.target as Element | null)?.closest('button')) {
    photoPresses = 0
    lastTap = { time: 0, x: 0, y: 0 }
    return
  }
  photoPresses += 1
  // The drag stays the stage's when the pointer leaves it: released over the
  // bar or the panel, it still ends here.
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()]
    pinch = { distance: Math.hypot(a!.x - b!.x, a!.y - b!.y), scale: zoom.scale.value }
    swipeStart = null
  } else if (pointers.size === 1) {
    swipeStart = { x: event.clientX, y: event.clientY }
  }
  dragging.value = zoom.zoomed.value
}

function onPointerMove(event: PointerEvent) {
  const last = pointers.get(event.pointerId)
  if (!last) return
  // A mouse whose button is up is not dragging (a release we did not see).
  if (event.pointerType === 'mouse' && event.buttons === 0) {
    onPointerCancel(event)
    return
  }
  const point = { x: event.clientX, y: event.clientY }
  pointers.set(event.pointerId, point)
  if (pointers.size === 2 && pinch) {
    const [a, b] = [...pointers.values()]
    const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y)
    const [ax, ay] = zoom.fromCentre((a!.x + b!.x) / 2, (a!.y + b!.y) / 2)
    zoom.zoomTo((pinch.scale * distance) / Math.max(pinch.distance, 1), ax, ay)
    return
  }
  if (zoom.zoomed.value) zoom.pan(point.x - last.x, point.y - last.y)
}

function onPointerUp(event: PointerEvent) {
  if (!pointers.has(event.pointerId)) return
  pointers.delete(event.pointerId)
  if (pointers.size < 2) pinch = null
  if (pointers.size) return
  dragging.value = false
  const start = swipeStart
  swipeStart = null
  if (!start || event.pointerType === 'mouse') return
  const dx = event.clientX - start.x
  const dy = event.clientY - start.y
  if (!zoom.zoomed.value && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    page(dx < 0 ? 1 : -1)
    lastTap = { time: 0, x: 0, y: 0 }
    return
  }
  if (Math.hypot(dx, dy) > 10) return
  const now = event.timeStamp
  if (now - lastTap.time < 320 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 30) {
    zoom.toggleAt(event.clientX, event.clientY)
    lastTap = { time: 0, x: 0, y: 0 }
  } else {
    lastTap = { time: now, x: event.clientX, y: event.clientY }
  }
}

function onPointerCancel(event: PointerEvent) {
  pointers.delete(event.pointerId)
  if (pointers.size < 2) pinch = null
  if (!pointers.size) dragging.value = false
  swipeStart = null
}

function onDoubleClick(event: MouseEvent) {
  if (lastPointer !== 'mouse' || photoPresses < 2) return
  zoom.toggleAt(event.clientX, event.clientY)
}

// Phone: the row is the sheet's handle, a swipe down on it closes.
const swipe = useSwipeToClose(() => isPhone.value && !props.busy, close)
watch(show, (open) => {
  if (open) swipe.reset()
})

// The filmstrip keeps the current photo in view.
const strip = useTemplateRef<HTMLElement>('strip')
watch(
  () => [index.value, show.value] as const,
  async () => {
    await nextTick()
    const element = strip.value
    const thumb = element?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!element || !thumb) return
    const left = thumb.offsetLeft - 8
    const right = thumb.offsetLeft + thumb.offsetWidth + 8
    if (left < element.scrollLeft) element.scrollLeft = left
    else if (right > element.scrollLeft + element.clientWidth) element.scrollLeft = right - element.clientWidth
  },
)

// A long filmstrip scrolls sideways under a vertical wheel or trackpad
// scroll too (its own sideways scroll stays as it is), and glass arrows at
// its sides scroll it by about its width, each hidden at its end.
const stripBack = ref(false)
const stripForward = ref(false)
function measureStrip() {
  const element = strip.value
  const end = element ? element.scrollWidth - element.clientWidth : 0
  stripBack.value = !!element && end > 1 && element.scrollLeft > 1
  stripForward.value = !!element && end > 1 && element.scrollLeft < end - 1
}
function onStripWheel(event: WheelEvent) {
  const element = strip.value
  if (!element || event.ctrlKey || element.scrollWidth - element.clientWidth <= 1) return
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
  const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? element.clientWidth : 1
  element.scrollLeft += event.deltaY * unit
  event.preventDefault()
}
function scrollStrip(direction: 1 | -1) {
  const element = strip.value
  // A thumb of the part already seen stays in view.
  element?.scrollBy({ left: direction * Math.max(element.clientWidth - 64, 64), behavior: 'smooth' })
}
let stripObserver: ResizeObserver | null = null
watch(
  strip,
  (element) => {
    stripObserver?.disconnect()
    stripObserver = null
    if (element && typeof ResizeObserver !== 'undefined') {
      stripObserver = new ResizeObserver(measureStrip)
      stripObserver.observe(element)
    }
    measureStrip()
  },
  { flush: 'post' },
)
watch(() => props.items.length, () => nextTick(measureStrip))
onBeforeUnmount(() => stripObserver?.disconnect())

const stageElement = useTemplateRef<HTMLElement>('stage')
function onAfterEnter() {
  stageElement.value?.focus({ preventScroll: true })
}

const titleId = useId()
const rootStyle = computed(() => (swipe.offset.value > 0 ? { translate: `0 ${swipe.offset.value}px` } : undefined))
const stageLabel = computed(() => {
  const item = shownItem.value
  if (!item) return 'Loading'
  const name = altOf(item, Math.max(shownIndex.value, 0))
  return stageSrc.value ? `${name}. Zoom ${zoom.percent.value}: plus and minus zoom, arrows move, 0 fits.` : name
})
</script>

<template>
  <n-modal
    :show="show"
    :auto-focus="false"
    :mask-closable="false"
    :close-on-esc="!busy"
    @update:show="(value: boolean) => (value ? undefined : close())"
    @after-enter="onAfterEnter"
  >
    <div
      class="inator-photo-viewer"
      :class="{
        'inator-photo-viewer--phone': isPhone,
        'inator-photo-viewer--info': infoOpen && !isPhone,
        'inator-photo-viewer--many': many,
        'inator-photo-viewer--dragging': swipe.dragging.value,
      }"
      :style="rootStyle"
      role="dialog"
      aria-modal="true"
      :aria-label="label"
      :aria-busy="busy ? 'true' : undefined"
      @keydown="onKeydown"
    >
      <n-dialog-provider ref="dialogs" />

      <!-- Phone: the blurred photo behind the glass row and info as well. -->
      <div v-if="isPhone && shown?.src" class="inator-photo-viewer__screen" aria-hidden="true">
        <PhotoBackdrop :src="shown.src" />
      </div>

      <!-- The top row: counter … zoom | actions | (i) | ×. -->
      <div
        class="inator-photo-viewer__bar inator-glass"
        v-on="isPhone ? {
          pointerdown: swipe.handlers.onPointerdown,
          pointermove: swipe.handlers.onPointermove,
          pointerup: swipe.handlers.onPointerup,
          pointercancel: swipe.handlers.onPointercancel,
        } : {}"
      >
        <span v-if="isPhone" class="inator-photo-viewer__handle" aria-hidden="true" />
        <span class="inator-photo-viewer__counter" aria-live="polite">{{ counter }}</span>
        <template v-if="!isPhone">
          <div class="inator-photo-viewer__zoom inator-glass-control" role="group" aria-label="Zoom">
            <SoftButton
              icon-only
              variant="quiet"
              size="small"
              aria-label="Zoom out"
              :disabled="!stageSrc || zoom.scale.value <= 1"
              @click="zoom.zoomOut()"
            >
              <template #icon><n-icon aria-hidden="true" :size="18" :component="RemoveOutline" /></template>
            </SoftButton>
            <span class="inator-photo-viewer__percent">{{ zoom.percent.value }}</span>
            <SoftButton
              icon-only
              variant="quiet"
              size="small"
              aria-label="Zoom in"
              :disabled="!stageSrc || zoom.scale.value >= PHOTO_ZOOM_MAX"
              @click="zoom.zoomIn()"
            >
              <template #icon><n-icon aria-hidden="true" :size="18" :component="AddOutline" /></template>
            </SoftButton>
            <SoftButton
              icon-only
              variant="quiet"
              size="small"
              aria-label="Fit"
              :disabled="zoom.scale.value <= 1"
              @click="zoom.zoomTo(1)"
            >
              <template #icon><n-icon aria-hidden="true" :size="17" :component="ScanOutline" /></template>
            </SoftButton>
          </div>
          <span v-if="visibleActions.length" class="inator-photo-viewer__divider" aria-hidden="true" />
        </template>
        <div v-if="visibleActions.length" class="inator-photo-viewer__actions">
          <n-tooltip
            v-for="action in rowActions"
            :key="action.key"
            trigger="hover"
            placement="bottom"
            :show-arrow="false"
            :disabled="isPhone"
          >
            <template #trigger>
              <SoftButton
                icon-only
                variant="quiet"
                size="small"
                class="inator-photo-viewer__action"
                :tone="action.tone === 'danger' ? 'danger' : 'neutral'"
                :aria-label="action.label"
                :disabled="actionsHeld || !!action.disabled"
                :data-action="action.key"
                @click="run(action)"
              >
                <template #icon><n-icon aria-hidden="true" :size="18" :component="action.icon" /></template>
              </SoftButton>
            </template>
            {{ action.label }}
          </n-tooltip>
          <ActionMenu
            v-if="menuActions.length"
            v-model:show="menuOpen"
            :options="menuOptions"
            aria-label="More actions"
            :disabled="actionsHeld"
            @select="runKey"
          >
            <template #trigger="{ ariaLabel, disabled }">
              <SoftButton
                icon-only
                variant="quiet"
                size="small"
                :aria-label="ariaLabel"
                aria-haspopup="menu"
                :disabled="disabled"
              >
                <template #icon><n-icon aria-hidden="true" :size="18" :component="EllipsisHorizontal" /></template>
              </SoftButton>
            </template>
          </ActionMenu>
        </div>
        <template v-if="!isPhone">
          <span class="inator-photo-viewer__divider" aria-hidden="true" />
          <button
            type="button"
            class="inator-photo-viewer__info-toggle inator-glass-control"
            :aria-pressed="infoOpen ? 'true' : 'false'"
            aria-label="Details"
            @click="toggleInfo"
          >
            <n-icon aria-hidden="true" :size="18" :component="InformationCircleOutline" />
          </button>
        </template>
        <span class="inator-photo-viewer__divider" aria-hidden="true" />
        <SoftButton
          icon-only
          variant="quiet"
          size="small"
          aria-label="Close"
          :disabled="busy"
          class="inator-photo-viewer__close"
          @click="close"
        >
          <template #icon><n-icon aria-hidden="true" :size="18" :component="CloseOutline" /></template>
        </SoftButton>
      </div>

      <!-- The stage: a fixed frame, whatever the photo's shape. -->
      <div
        ref="stage"
        class="inator-photo-viewer__stage"
        :class="{
          'inator-photo-viewer__stage--zoomed': zoom.zoomed.value,
          'inator-photo-viewer__stage--dragging': dragging,
        }"
        tabindex="0"
        role="group"
        :aria-label="stageLabel"
        @wheel.prevent="stageSrc && zoom.wheel($event)"
        @dblclick="stageSrc && onDoubleClick($event)"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerCancel"
      >
        <PhotoBackdrop v-if="shown?.src" :src="shown.src" />
        <div ref="fit" class="inator-photo-viewer__fit">
          <img
            v-if="stageSrc && shownItem"
            :key="String(shownItem.id)"
            :src="stageSrc"
            alt=""
            class="inator-photo-viewer__image"
            :style="zoom.style.value"
            draggable="false"
          >
          <div v-else-if="shownItem" class="inator-photo-viewer__placeholder">
            <n-icon aria-hidden="true" :size="40" :component="shown?.failed ? ImageOutline : DocumentTextOutline" />
            <span v-if="shownItem.title" class="inator-photo-viewer__placeholder-name">{{ shownItem.title }}</span>
            <span>{{ shown?.failed ? 'The image could not be loaded.' : shownItem.placeholder || 'No preview' }}</span>
          </div>
        </div>
        <template v-if="many">
          <button
            type="button"
            class="inator-photo-viewer__nav inator-photo-viewer__nav--prev inator-glass"
            aria-label="Previous photo"
            @click="page(-1)"
          >
            <n-icon aria-hidden="true" :size="22" :component="ChevronBackOutline" />
          </button>
          <button
            type="button"
            class="inator-photo-viewer__nav inator-photo-viewer__nav--next inator-glass"
            aria-label="Next photo"
            @click="page(1)"
          >
            <n-icon aria-hidden="true" :size="22" :component="ChevronForwardOutline" />
          </button>
        </template>
      </div>

      <!-- The info: a glass panel on the right (desktop), under the photo (phone). -->
      <aside
        v-if="isPhone || infoOpen"
        class="inator-photo-viewer__info inator-glass"
        :aria-labelledby="shownItem?.title ? titleId : undefined"
        :aria-label="shownItem?.title ? undefined : 'Details'"
      >
        <InlineNotice v-if="shownError" tone="error" class="inator-photo-viewer__error">{{ shownError }}</InlineNotice>
        <template v-if="shownItem">
          <h2 v-if="shownItem.title" :id="titleId" class="inator-photo-viewer__title">{{ shownItem.title }}</h2>
          <p v-for="(line, place) in shownItem.meta ?? []" :key="place" class="inator-photo-viewer__meta">{{ line }}</p>
          <p v-if="shownItem.description" class="inator-photo-viewer__description">{{ shownItem.description }}</p>
          <div v-if="$slots.info" class="inator-photo-viewer__extra">
            <slot name="info" :item="shownItem" :index="shownIndex" />
          </div>
        </template>
      </aside>
      <!-- The panel closed: an error still shows, where the panel would be. -->
      <div v-else-if="shownError" class="inator-photo-viewer__floating-error">
        <InlineNotice tone="error">{{ shownError }}</InlineNotice>
      </div>

      <div v-if="!isPhone && many" class="inator-photo-viewer__strip-zone">
        <div class="inator-photo-viewer__strip-frame">
          <div
            ref="strip"
            class="inator-photo-viewer__strip inator-glass"
            role="list"
            aria-label="Photos"
            @wheel="onStripWheel"
            @scroll.passive="measureStrip"
          >
            <div v-for="(item, place) in items" :key="String(item.id)" role="listitem">
              <PhotoViewerThumb
                :url="item.thumbnailUrl || item.previewUrl"
                :images="images"
                :label="altOf(item, place)"
                :current="place === index"
                @open="index = place"
              />
            </div>
          </div>
          <!-- A mouse's: the keyboard pages, and the strip follows. -->
          <button
            v-show="stripBack"
            type="button"
            tabindex="-1"
            class="inator-photo-viewer__strip-arrow inator-photo-viewer__strip-arrow--back inator-glass"
            aria-label="Scroll the photos back"
            @click="scrollStrip(-1)"
          >
            <n-icon aria-hidden="true" :size="16" :component="ChevronBackOutline" />
          </button>
          <button
            v-show="stripForward"
            type="button"
            tabindex="-1"
            class="inator-photo-viewer__strip-arrow inator-photo-viewer__strip-arrow--forward inator-glass"
            aria-label="Scroll the photos on"
            @click="scrollStrip(1)"
          >
            <n-icon aria-hidden="true" :size="16" :component="ChevronForwardOutline" />
          </button>
        </div>
      </div>
    </div>
  </n-modal>
</template>

<style scoped>
.inator-photo-viewer {
  /* The room the chrome takes around the photo: the bar (12 + 52 + 12), the
     arrows (14 + 44 + 14) and the filmstrip, and the panel (300 + 12). */
  --pv-top: 76px;
  --pv-side: 24px;
  --pv-bottom: 24px;
  --pv-panel: 0px;
  /* Lighter glass than the kit's default, as familyinator's tree: the photo
     shows through the chrome. */
  --inator-glass-mix: 55%;
  --inator-glass-filter: blur(20px) saturate(160%);
  position: fixed;
  inset: 0;
  /* naive centres a modal's content (align-self), which would shrink a box
     between insets to its content: stretch it over the screen instead. */
  align-self: stretch;
  justify-self: stretch;
  margin: 0;
  overflow: hidden;
  background: var(--inator-photo-viewer-background, #050507);
  box-shadow: none;
  color: var(--color-text);
  outline: none;
}
.inator-photo-viewer--many {
  --pv-side: 72px;
  --pv-bottom: 104px;
}
.inator-photo-viewer--info {
  --pv-panel: 312px;
}

/* The glass that carries text keeps more of the surface: at 55 % the muted
   lines over a white photo fall to about 3.5:1, at 75 % they keep 4.5:1. */
.inator-photo-viewer__bar,
.inator-photo-viewer__info {
  --inator-glass-mix: 75%;
}

/* Desktop: a glass bar floating over the top of the stage. */
.inator-photo-viewer__bar {
  position: absolute;
  top: 12px;
  right: 12px;
  left: 12px;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 52px;
  box-sizing: border-box;
  /* The counter sits as far in as the × glyph: 10px + the button's 7px. */
  padding: 0 10px 0 17px;
  border-radius: 14px;
}
/* The counter and the percent in the strong colour: over a white page
   zoomed in under the bar they keep 5.6:1 (the muted one fell to 2.8:1). */
.inator-photo-viewer__counter {
  margin-right: auto;
  padding-right: 10px;
  color: var(--color-text-strong);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  white-space: nowrap;
}
.inator-photo-viewer__zoom {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 10px;
}
.inator-photo-viewer__percent {
  min-width: 48px;
  color: var(--color-text-strong);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  text-align: center;
}
.inator-photo-viewer__divider {
  flex: none;
  width: 1px;
  height: 20px;
  margin: 0 4px;
  background: var(--color-border);
}
.inator-photo-viewer__actions {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
}
.inator-photo-viewer__action.ak-soft-button--danger:not(:disabled) {
  color: var(--color-danger, var(--color-error, #ff8fa1));
}
.inator-photo-viewer__info-toggle {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 9px;
  cursor: pointer;
}
.inator-photo-viewer__info-toggle[aria-pressed='true'] {
  color: var(--color-brand);
}
.inator-photo-viewer__info-toggle:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #fff) 40%, transparent);
  outline-offset: 2px;
}
.inator-photo-viewer__close {
  flex: none;
}

/* The stage fills the screen; the photo keeps clear of the chrome. */
.inator-photo-viewer__stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  outline: none;
  touch-action: pan-y;
  cursor: zoom-in;
}
.inator-photo-viewer__stage--zoomed {
  touch-action: none;
  cursor: grab;
}
.inator-photo-viewer__stage--dragging {
  cursor: grabbing;
}
.inator-photo-viewer__fit {
  position: absolute;
  inset: var(--pv-top) calc(var(--pv-panel) + var(--pv-side)) var(--pv-bottom) var(--pv-side);
  border-radius: 6px;
}
.inator-photo-viewer__stage:focus-visible .inator-photo-viewer__fit {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #fff) 45%, transparent);
  outline-offset: 4px;
}
.inator-photo-viewer__image {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  transform-origin: center;
  user-select: none;
  -webkit-user-drag: none;
  will-change: transform;
}
.inator-photo-viewer__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  color: var(--color-text-muted);
  font-size: var(--inator-font-body);
  text-align: center;
}
.inator-photo-viewer__placeholder-name {
  max-width: 100%;
  overflow: hidden;
  color: var(--color-text-strong);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.inator-photo-viewer__nav {
  position: absolute;
  top: calc(var(--pv-top) + (100% - var(--pv-top) - var(--pv-bottom)) / 2);
  z-index: 2;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-top: -22px;
  padding: 0;
  border-radius: 50%;
  color: var(--color-text-strong);
  cursor: pointer;
}
.inator-photo-viewer__nav:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #fff) 45%, transparent);
  outline-offset: 2px;
}
.inator-photo-viewer__nav--prev {
  left: 14px;
}
.inator-photo-viewer__nav--next {
  right: calc(var(--pv-panel) + 14px);
}

/* The info panel, right of the photo. */
.inator-photo-viewer__info {
  position: absolute;
  top: var(--pv-top);
  right: 12px;
  bottom: var(--pv-bottom);
  z-index: 3;
  width: 300px;
  box-sizing: border-box;
  padding: 18px 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 14px;
}
.inator-photo-viewer__error {
  margin-bottom: 12px;
}
.inator-photo-viewer__floating-error {
  position: absolute;
  top: var(--pv-top);
  right: 12px;
  z-index: 3;
  width: 300px;
}
.inator-photo-viewer__title {
  margin: 0;
  color: var(--color-text-strong);
  font-size: var(--inator-font-heading);
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.inator-photo-viewer__meta {
  margin: 5px 0 0;
  color: var(--color-text-muted);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-weight: 500;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.inator-photo-viewer__meta + .inator-photo-viewer__meta {
  margin-top: 2px;
}
.inator-photo-viewer__description {
  margin: 12px 0 0;
  color: var(--color-text);
  font-size: var(--inator-font-body);
  line-height: 1.5;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
.inator-photo-viewer__extra {
  margin-top: 14px;
}
.inator-photo-viewer__extra:first-child {
  margin-top: 0;
}

/* The filmstrip, centred under the photo (left of an open panel). */
.inator-photo-viewer__strip-zone {
  position: absolute;
  right: var(--pv-panel);
  bottom: 14px;
  left: 0;
  z-index: 3;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.inator-photo-viewer__strip-frame {
  position: relative;
  display: flex;
  min-width: 0;
  max-width: calc(100% - 28px);
}
.inator-photo-viewer__strip {
  display: flex;
  gap: 6px;
  max-width: 100%;
  box-sizing: border-box;
  padding: 8px;
  overflow-x: auto;
  overscroll-behavior: contain;
  border-radius: 14px;
  pointer-events: auto;
  scrollbar-width: thin;
}
.inator-photo-viewer__strip-arrow {
  position: absolute;
  top: 50%;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  margin-top: -15px;
  padding: 0;
  border-radius: 50%;
  color: var(--color-text-strong);
  cursor: pointer;
  pointer-events: auto;
}
.inator-photo-viewer__strip-arrow--back {
  left: 6px;
}
.inator-photo-viewer__strip-arrow--forward {
  right: 6px;
}

/* Phone: the row on top, the photo pinned under it, the info below. */
.inator-photo-viewer--phone {
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--color-surface-1);
}
.inator-photo-viewer--dragging {
  transition: none;
}
.inator-photo-viewer--phone .inator-photo-viewer__bar {
  position: sticky;
  top: 0;
  right: auto;
  left: auto;
  height: calc(60px + env(safe-area-inset-top, 0px));
  /* 16px to the counter and to the × glyph (9px + the button's 7px). */
  padding: calc(10px + env(safe-area-inset-top, 0px)) 9px 0 16px;
  border-width: 0 0 1px;
  border-radius: 0;
  touch-action: none;
}
.inator-photo-viewer__screen {
  position: sticky;
  top: 0;
  z-index: 0;
  height: 100dvh;
  margin-bottom: -100dvh;
  overflow: hidden;
  pointer-events: none;
}
.inator-photo-viewer__handle {
  position: absolute;
  top: calc(8px + env(safe-area-inset-top, 0px));
  left: 50%;
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-text-muted) 58%, transparent);
  transform: translateX(-50%);
}
.inator-photo-viewer--phone .inator-photo-viewer__stage {
  position: sticky;
  top: calc(60px + env(safe-area-inset-top, 0px));
  z-index: 2;
  height: 56dvh;
  background: #0a0a0c;
}
.inator-photo-viewer--phone .inator-photo-viewer__fit {
  inset: 0;
  border-radius: 0;
}
.inator-photo-viewer--phone .inator-photo-viewer__nav {
  top: 50%;
}
.inator-photo-viewer--phone .inator-photo-viewer__nav--next {
  right: 14px;
}
.inator-photo-viewer--phone .inator-photo-viewer__info {
  position: relative;
  inset: auto;
  z-index: 1;
  width: auto;
  /* Down to the screen's bottom edge, however short the info. */
  min-height: calc(44dvh - 60px - env(safe-area-inset-top, 0px));
  box-sizing: border-box;
  padding: 16px 16px calc(24px + env(safe-area-inset-bottom, 0px));
  overflow: visible;
  border-width: 1px 0 0;
  border-radius: 0;
}
</style>

<style>
/* The viewer fades in and out without naive's scale: it is the screen. */
.n-modal.inator-photo-viewer.fade-in-scale-up-transition-enter-from,
.n-modal.inator-photo-viewer.fade-in-scale-up-transition-leave-to {
  transform: none;
}
</style>
