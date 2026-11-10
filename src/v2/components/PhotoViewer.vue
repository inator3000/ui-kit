<template>
  <dialog
    ref="dialog"
    class="ik-photo-viewer"
    :class="{
      'ik-photo-viewer--open': open,
      'ik-photo-viewer--phone': isPhone,
      'ik-photo-viewer--info': infoOpen && !isPhone,
      'ik-photo-viewer--many': many,
    }"
    :aria-label="label"
    :aria-busy="busy || undefined"
    @cancel="onCancel"
    @close="onClose"
    @keydown="onKeydown"
  >
    <div
      v-if="visible"
      class="ik-photo-viewer__panel"
      :class="{ 'ik-photo-viewer__panel--dragging': swipe.dragging.value }"
      :style="panelStyle"
    >
      <!-- Phone: the blurred photo behind the glass row and the info as well. -->
      <div v-if="isPhone && shown?.src" class="ik-photo-viewer__screen" aria-hidden="true">
        <PhotoBackdrop :src="shown.src" />
      </div>

      <!-- The top row: counter … zoom | actions | (i) | ×. -->
      <div
        class="ik-photo-viewer__bar ik-photo-viewer__glass"
        v-on="isPhone ? {
          pointerdown: swipe.handlers.onPointerdown,
          pointermove: swipe.handlers.onPointermove,
          pointerup: swipe.handlers.onPointerup,
          pointercancel: swipe.handlers.onPointercancel,
        } : {}"
      >
        <span v-if="isPhone" class="ik-photo-viewer__handle" aria-hidden="true" />
        <span class="ik-photo-viewer__counter" aria-live="polite">{{ counter }}</span>
        <template v-if="!isPhone">
          <div class="ik-photo-viewer__zoom" role="group" aria-label="Zoom">
            <Button variant="quiet" icon-only aria-label="Zoom out" :disabled="!stageSrc || zoom.scale.value <= 1" @click="zoom.zoomOut()">
              <template #icon><PhotoMinusGlyph /></template>
            </Button>
            <span class="ik-photo-viewer__percent">{{ zoom.percent.value }}</span>
            <Button variant="quiet" icon-only aria-label="Zoom in" :disabled="!stageSrc || zoom.scale.value >= PHOTO_ZOOM_MAX" @click="zoom.zoomIn()">
              <template #icon><PhotoPlusGlyph /></template>
            </Button>
            <Button variant="quiet" icon-only aria-label="Fit" :disabled="zoom.scale.value <= 1" @click="zoom.zoomTo(1)">
              <template #icon><PhotoFitGlyph /></template>
            </Button>
          </div>
          <span v-if="visibleActions.length" class="ik-photo-viewer__divider" aria-hidden="true" />
        </template>
        <div v-if="visibleActions.length" class="ik-photo-viewer__actions">
          <Button
            v-for="action in rowActions"
            :key="action.key"
            variant="quiet"
            icon-only
            class="ik-photo-viewer__action"
            :tone="action.tone === 'danger' ? 'danger' : 'neutral'"
            :aria-label="action.label"
            :title="isPhone ? undefined : action.label"
            :disabled="actionsHeld || !!action.disabled"
            :data-action="action.key"
            @click="run(action)"
          >
            <template #icon><component :is="action.icon" /></template>
          </Button>
          <ActionMenu
            v-if="menuActions.length"
            class="ik-photo-viewer__more"
            variant="quiet"
            :options="menuOptions"
            aria-label="More actions"
            :disabled="actionsHeld"
            @select="runKey"
          >
            <template #icon><PhotoMoreGlyph /></template>
          </ActionMenu>
        </div>
        <template v-if="!isPhone">
          <span class="ik-photo-viewer__divider" aria-hidden="true" />
          <Button
            variant="quiet"
            icon-only
            class="ik-photo-viewer__info-toggle"
            :aria-pressed="infoOpen ? 'true' : 'false'"
            aria-label="Details"
            @click="toggleInfo"
          >
            <template #icon><PhotoInfoGlyph /></template>
          </Button>
        </template>
        <span class="ik-photo-viewer__divider" aria-hidden="true" />
        <Button variant="quiet" icon-only aria-label="Close" :disabled="busy" class="ik-photo-viewer__close" @click="close">
          <template #icon><PhotoCloseGlyph /></template>
        </Button>
      </div>

      <!-- The stage: a fixed frame, whatever the photo's shape. -->
      <div
        ref="stage"
        class="ik-photo-viewer__stage"
        :class="{
          'ik-photo-viewer__stage--zoomed': zoom.zoomed.value,
          'ik-photo-viewer__stage--dragging': dragging,
          'ik-photo-viewer__stage--on-photo': overPhoto,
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
        @pointerleave="onPointerLeave"
      >
        <PhotoBackdrop v-if="shown?.src" :src="shown.src" />
        <div ref="fit" class="ik-photo-viewer__fit">
          <img
            v-if="stageSrc && shownItem"
            :key="shownItem.id"
            :src="stageSrc"
            alt=""
            class="ik-photo-viewer__image"
            :style="zoom.style.value"
            draggable="false"
          >
          <div v-else-if="shownItem" class="ik-photo-viewer__placeholder">
            <span class="ik-photo-viewer__placeholder-glyph" aria-hidden="true">
              <PhotoImageGlyph v-if="shown?.failed" />
              <PhotoDocumentGlyph v-else />
            </span>
            <span v-if="shownItem.title" class="ik-photo-viewer__placeholder-name">{{ shownItem.title }}</span>
            <span>{{ shown?.failed ? failedText : shownItem.placeholder || noPreviewText }}</span>
          </div>
        </div>
        <template v-if="many">
          <button type="button" class="ik-photo-viewer__nav ik-photo-viewer__nav--prev ik-photo-viewer__glass" aria-label="Previous photo" @click="page(-1)">
            <PhotoChevronBackGlyph />
          </button>
          <button type="button" class="ik-photo-viewer__nav ik-photo-viewer__nav--next ik-photo-viewer__glass" aria-label="Next photo" @click="page(1)">
            <PhotoChevronForwardGlyph />
          </button>
        </template>
      </div>

      <!-- The info: a glass panel on the right (desktop), under the photo (phone). -->
      <aside
        v-if="isPhone || infoOpen"
        class="ik-photo-viewer__info ik-photo-viewer__glass"
        :aria-labelledby="shownItem?.title ? titleId : undefined"
        :aria-label="shownItem?.title ? undefined : 'Details'"
      >
        <InlineNotice v-if="shownError" tone="error" class="ik-photo-viewer__error">{{ shownError }}</InlineNotice>
        <template v-if="shownItem">
          <h2 v-if="shownItem.title" :id="titleId" class="ik-photo-viewer__title">{{ shownItem.title }}</h2>
          <p v-for="(line, place) in shownItem.meta ?? []" :key="place" class="ik-photo-viewer__meta">{{ line }}</p>
          <p v-if="shownItem.description" class="ik-photo-viewer__description">{{ shownItem.description }}</p>
          <div v-if="slots.info" class="ik-photo-viewer__extra">
            <slot name="info" :item="shownItem" :index="shownIndex" />
          </div>
        </template>
      </aside>
      <!-- The panel closed: an error still shows, where the panel would be. -->
      <div v-else-if="shownError" class="ik-photo-viewer__floating-error">
        <InlineNotice tone="error">{{ shownError }}</InlineNotice>
      </div>

      <div v-if="!isPhone && many" class="ik-photo-viewer__strip-zone">
        <div class="ik-photo-viewer__strip-frame">
          <div
            ref="strip"
            class="ik-photo-viewer__strip ik-photo-viewer__glass"
            role="list"
            aria-label="Photos"
            @wheel="onStripWheel"
            @scroll.passive="measureStrip"
          >
            <div v-for="(item, place) in items" :key="item.id" role="listitem">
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
            class="ik-photo-viewer__strip-arrow ik-photo-viewer__strip-arrow--back ik-photo-viewer__glass"
            aria-label="Scroll the photos back"
            @click="scrollStrip(-1)"
          >
            <PhotoChevronBackGlyph />
          </button>
          <button
            v-show="stripForward"
            type="button"
            tabindex="-1"
            class="ik-photo-viewer__strip-arrow ik-photo-viewer__strip-arrow--forward ik-photo-viewer__glass"
            aria-label="Scroll the photos on"
            @click="scrollStrip(1)"
          >
            <PhotoChevronForwardGlyph />
          </button>
        </div>
      </div>

      <ConfirmDialog
        ref="question"
        v-model:show="asking"
        :title="prompt.title"
        :content="prompt.text"
        :confirm-label="prompt.confirmLabel"
        :cancel-label="prompt.cancelLabel"
        :tone="prompt.tone"
        :mobile-sheet="false"
        @confirm="answer(true)"
        @cancel="answer(false)"
      />
    </div>
  </dialog>
</template>

<script setup lang="ts">
// One photo at a time, full screen, out of `items`, on a native `<dialog>`
// on the top layer (the page behind it inert, focus kept inside and given
// back to the opener on close): the photo fits a frame that never changes
// size, over a blurred copy of itself, with the counter, the zoom group,
// the application's actions, the info toggle and the × in a glass bar 52px
// tall floating 12px in from the top; an info panel 300px wide on the
// right, 12px in; the arrows 44px round at the sides; a filmstrip of 56px
// thumbs centred under the photo, 14px from the bottom, left of the open
// panel. The frame keeps 76px clear above, 24px at the sides and below
// (72 and 104 with the arrows and the strip). On a phone (767px and
// under) the bar is a sticky 60px row at the top with a drag handle (a
// swipe down on it closes), the photo is pinned under it at 56dvh over the
// blurred photo, and the info scrolls below; pinch and double-tap zoom, a
// sideways swipe pages. Paging keeps the photo on screen until the next
// one has decoded, and preloads both neighbours. The application owns the
// requests: it hands the items and actions in and runs what the viewer
// emits. Actions are the v2 `Button` (32px, quiet; `title` for the
// tooltip), those that do not fit the row go into a ⋯ `ActionMenu`, and
// one that asks first opens a `ConfirmDialog` centred over the viewer.
// Escape closes the viewer unless `busy` (the topmost dialog takes it: a
// confirmation over the viewer closes alone), and so does a click or a tap
// on the stage outside the photo (the blurred backdrop around it, the
// photo's own painted box being what is inside): pressed and released
// there without moving, by one pointer, with no menu of the viewer's open
// (that press closes the menu alone). A press on the photo, on the bar,
// the info panel, the arrows or the filmstrip, or the end of a drag, a pan
// or a pinch, does not close it. The info panel's open or
// closed choice is remembered in `localStorage`. The cursor says which is
// which: the zoom-in (the grab once zoomed) over the photo's painted box
// only, the plain arrow on the backdrop around it, as over a `Modal`'s
// scrim, which a click also closes.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useDialog } from '../composables/useDialog'
import { useMediaQuery } from '../composables/useMediaQuery'
import { useOwnedObjectUrl, type AuthedImages } from '../composables/useAuthedImage'
import { useSwipeToClose } from '../composables/useSwipeToClose'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { decodePhoto } from '../photos/photoDecode'
import { PHOTO_ZOOM_MAX, usePhotoZoom } from '../photos/photoZoom'
import {
  PhotoChevronBackGlyph,
  PhotoChevronForwardGlyph,
  PhotoCloseGlyph,
  PhotoDocumentGlyph,
  PhotoFitGlyph,
  PhotoImageGlyph,
  PhotoInfoGlyph,
  PhotoMinusGlyph,
  PhotoMoreGlyph,
  PhotoPlusGlyph,
} from '../photos/icons'
import type { PhotoViewerAction, PhotoViewerItem } from '../photos/types'
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import Button from './Button.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import InlineNotice from './InlineNotice.vue'
import PhotoBackdrop from './PhotoBackdrop.vue'
import PhotoViewerThumb from './PhotoViewerThumb.vue'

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
    /** What the placeholder says when the image could not be loaded. */
    failedText?: string
    /** What the placeholder says for an item without a preview and no `placeholder` of its own. */
    noPreviewText?: string
  }>(),
  {
    images: null,
    actions: () => [],
    busy: false,
    actionError: '',
    originals: 'zoom',
    label: 'Photo viewer',
    failedText: 'The image could not be loaded.',
    noPreviewText: 'No preview',
  },
)
const emit = defineEmits<{
  /** An action was chosen (and confirmed, when it asks first) for the item on screen. */
  action: [key: string, item: PhotoViewerItem]
}>()
const slots = defineSlots<{
  /** More about the item on screen, under its title, meta lines and description. */
  info?: (scope: { item: PhotoViewerItem; index: number }) => unknown
}>()

const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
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

function altOf(item: PhotoViewerItem, place: number) {
  return item.alt || item.title || `Photo ${place + 1}`
}

// The info panel (desktop): open unless it was closed, remembered between
// visits. Storage may be missing or refuse (a sandboxed frame, a full
// quota): then the choice holds for this page only.
const INFO_KEY = 'ik.photo-viewer.info'
function readInfoChoice(): boolean {
  try {
    return globalThis.localStorage?.getItem(INFO_KEY) !== 'closed'
  } catch {
    return true
  }
}
const infoOpen = ref(readInfoChoice())
function toggleInfo() {
  infoOpen.value = !infoOpen.value
  try {
    globalThis.localStorage?.setItem(INFO_KEY, infoOpen.value ? 'open' : 'closed')
  } catch {
    // Denied or full storage: the choice holds for this page only.
  }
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
// 11px monospace (under 7px a character) with 16px after it; the bar's
// margins (24), border (2) and padding (28) on a desktop, its padding (26)
// on a phone.
const BUTTON = 32
const ACTION_STEP = BUTTON + 2
const DIVIDER = 21
const ZOOM_GROUP = 3 * BUTTON + 48 + 4 * 2 + 2
const roomForActions = computed(() => {
  const counterWidth = counter.value.length * 7 + 16
  if (isPhone.value) return viewportWidth.value - 26 - counterWidth - DIVIDER - BUTTON
  // The bar's margins, border and padding; zoom, (i) and × with their dividers.
  return viewportWidth.value - 54 - counterWidth - ZOOM_GROUP - 3 * DIVIDER - 2 * BUTTON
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
    icon: action.icon,
    tone: action.tone === 'danger' ? 'danger' : 'neutral',
    disabled: actionsHeld.value || !!action.disabled,
  })),
)

// A confirmation: the kit's dialog over the viewer, centred on a phone too;
// one question at a time.
const question = useTemplateRef<InstanceType<typeof ConfirmDialog>>('question')
const asking = ref(false)
const prompt = ref({ title: '', text: '', confirmLabel: 'Confirm', cancelLabel: 'Cancel', tone: 'warning' as 'warning' | 'danger' })
let resolveAnswer: ((confirmed: boolean) => void) | null = null
function ask(action: PhotoViewerAction): Promise<boolean> {
  if (asking.value || !action.confirm) return Promise.resolve(false)
  prompt.value = {
    title: action.confirm.title,
    text: action.confirm.text,
    confirmLabel: action.confirm.confirmLabel ?? 'Confirm',
    cancelLabel: action.confirm.cancelLabel ?? 'Cancel',
    tone: action.tone === 'danger' ? 'danger' : 'warning',
  }
  asking.value = true
  return new Promise((resolve) => { resolveAnswer = resolve })
}
function answer(confirmed: boolean) {
  const resolve = resolveAnswer
  resolveAnswer = null
  resolve?.(confirmed)
}

async function run(action: PhotoViewerAction) {
  const item = shownItem.value
  if (!item || actionsHeld.value || action.disabled || asking.value) return
  if (action.confirm) {
    const confirmed = await ask(action)
    // Confirmed for the item it named: never for another one on screen now.
    if (!confirmed || props.busy || shownItem.value?.id !== item.id || requested.value?.id !== item.id) return
  }
  emit('action', action.key, item)
}

function runKey(key: string | number) {
  const action = visibleActions.value.find((candidate) => candidate.key === key)
  if (action) void run(action)
}

// Keyboard: ←/→ page (pan once zoomed), ↑/↓ pan, + - 0 zoom; each handled
// key is default-prevented. Escape is the dialog's own `cancel`. Keys in a
// field of the info, in the ⋯ menu or in a dialog over the viewer (the
// confirmation, the menu's phone sheet) are theirs. An Escape pressed in
// the viewer is the viewer's (or the dialog over it's) and goes no further:
// a page, a drawer or a sheet listening for Escape under the viewer would
// close as well. The browser's `cancel` still comes, from the default action.
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') event.stopPropagation()
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable="true"], [role="menu"]')) return
  if (target && target.closest('dialog') !== dialog.value) return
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
// A press that may be a click on the backdrop: where it went down; dropped
// once it moves, a second pointer joins or it started on the photo.
let backdropPress: { x: number; y: number } | null = null
const TAP_SLOP = 6
// A popover of the viewer's (the ⋯ menu) open when a press began: it closes
// on that press (in the document's capture phase, before the stage hears
// it), so this is noted earlier still, on the window.
let popoverAtPress = false
function notePopover() {
  popoverAtPress = !!dialog.value?.querySelector(':popover-open')
}
onMounted(() => window.addEventListener('pointerdown', notePopover, true))
onBeforeUnmount(() => window.removeEventListener('pointerdown', notePopover, true))

/** The photo's painted box on screen (object-fit: contain, zoomed and panned), or the frame for a placeholder. */
function photoBox(): { left: number; top: number; right: number; bottom: number } | null {
  const frame = fit.value
  if (!frame) return null
  const image = frame.querySelector('img')
  if (!image?.naturalWidth || !image.naturalHeight) return frame.getBoundingClientRect()
  const box = image.getBoundingClientRect()
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  const left = box.left + (box.width - width) / 2
  const top = box.top + (box.height - height) / 2
  return { left, top, right: left + width, bottom: top + height }
}

function onBackdrop(x: number, y: number): boolean {
  const box = photoBox()
  return !!box && (x < box.left || x > box.right || y < box.top || y > box.bottom)
}

// The mouse over the photo (its painted box, not the frame around it): the
// stage's zoom cursors are for there only. Read again where the photo moves
// under a still pointer: a zoom, a pan, another photo.
const overPhoto = ref(false)
let hoverAt: { x: number; y: number } | null = null
function noteHover() {
  overPhoto.value = !!hoverAt && !!stageSrc.value && !!photoBox() && !onBackdrop(hoverAt.x, hoverAt.y)
}
function onPointerLeave() {
  hoverAt = null
  overPhoto.value = false
}
watch(() => [zoom.style.value, stageSrc.value], () => nextTick(noteHover))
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
    backdropPress = null
    return
  }
  photoPresses += 1
  backdropPress = !pointers.size && !popoverAtPress && onBackdrop(event.clientX, event.clientY)
    ? { x: event.clientX, y: event.clientY }
    : null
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
  if (event.pointerType === 'mouse') {
    hoverAt = { x: event.clientX, y: event.clientY }
    noteHover()
  }
  const last = pointers.get(event.pointerId)
  if (!last) return
  // A mouse whose button is up is not dragging (a release we did not see).
  if (event.pointerType === 'mouse' && event.buttons === 0) {
    onPointerCancel(event)
    return
  }
  const point = { x: event.clientX, y: event.clientY }
  pointers.set(event.pointerId, point)
  if (backdropPress && Math.hypot(point.x - backdropPress.x, point.y - backdropPress.y) > TAP_SLOP) backdropPress = null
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
  const press = backdropPress
  backdropPress = null
  // A click on the backdrop: released where it went down, still off the photo.
  if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= TAP_SLOP && onBackdrop(event.clientX, event.clientY)) {
    close()
    return
  }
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
  backdropPress = null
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

// The dialog: shown while an item is requested; its content is rendered
// from then until the leave transition is over.
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const stageElement = useTemplateRef<HTMLElement>('stage')
const visible = ref(false)
watch(show, (wanted) => {
  if (wanted) visible.value = true
}, { immediate: true })

const { open, onCancel: dialogCancel, onClose } = useDialog({
  dialog,
  show: () => show.value,
  dismiss: close,
  // Shown again after the browser closed it on its own: with the question
  // up it goes back on top; otherwise as an Escape.
  closedByBrowser() {
    if (asking.value) {
      question.value?.raise()
      return
    }
    close()
  },
  shown() {
    swipe.reset()
    void nextTick(() => stageElement.value?.focus({ preventScroll: true }))
  },
  closed() {
    visible.value = false
  },
})
function onCancel(event: Event) {
  // Escape: never the browser's close (a busy viewer stays); ours when it may.
  dialogCancel(event)
}

// Closed by the owner while the question is up: the question goes with it,
// unanswered, so nothing modal is left over an empty page.
watch(show, (wanted) => {
  if (wanted) return
  zoom.reset()
  originalWanted.value = false
  if (asking.value) {
    asking.value = false
    answer(false)
  }
})

const titleId = useId()
const panelStyle = computed(() => (swipe.offset.value > 0 ? { translate: `0 ${swipe.offset.value}px` } : undefined))
const stageLabel = computed(() => {
  const item = shownItem.value
  if (!item) return 'Loading'
  const name = altOf(item, Math.max(shownIndex.value, 0))
  return stageSrc.value ? `${name}. Zoom ${zoom.percent.value}: plus and minus zoom, arrows move, 0 fits.` : name
})
</script>

<style>
.ik-photo-viewer {
  /* The room the chrome takes around the photo: the bar (12 + 52 + 12), the
     arrows (14 + 44 + 14) and the filmstrip, and the panel (300 + 12). */
  --ik-pv-top: 76px;
  --ik-pv-side: 24px;
  --ik-pv-bottom: 24px;
  --ik-pv-panel: 0px;
  /* Lighter glass than a card: the photo shows through the chrome. The glass
     that carries text keeps more of the surface (75%): at 55% the muted
     lines over a white photo fall to about 3.5:1, at 75% they keep 4.5:1. */
  --ik-pv-glass-mix: 55%;
  --ik-pv-mono: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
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
  color: var(--color-text);
  overflow: visible;
}

.ik-photo-viewer[open] {
  display: block;
}

.ik-photo-viewer::backdrop {
  background: transparent;
}

.ik-photo-viewer--many {
  --ik-pv-side: 72px;
  --ik-pv-bottom: 104px;
}

.ik-photo-viewer--info {
  --ik-pv-panel: 312px;
}

.ik-photo-viewer__panel {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--ik-photo-viewer-background, #050507);
  color: var(--color-text);
  opacity: 0;
  outline: none;
  transition: opacity .22s ease;
}

.ik-photo-viewer--open > .ik-photo-viewer__panel {
  opacity: 1;
}

.ik-photo-viewer__panel--dragging {
  transition: none;
}

/* The glass: the kit's surface at a share, blurred, under a faintly branded line. */
.ik-photo-viewer__glass {
  border: 1px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 14%, var(--color-border));
  background: color-mix(in srgb, var(--color-surface-1) var(--ik-pv-glass-mix), transparent);
  box-shadow: 0 0 16px -5px rgba(0, 0, 0, .5);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  backdrop-filter: blur(20px) saturate(160%);
}

@media (hover: hover) and (pointer: fine) {
  button.ik-photo-viewer__glass:hover {
    border-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 30%, var(--color-border));
    background: color-mix(in srgb, var(--color-surface-1) min(100%, calc(var(--ik-pv-glass-mix) + 6%)), transparent);
  }
}

.ik-photo-viewer__bar,
.ik-photo-viewer__info {
  --ik-pv-glass-mix: 75%;
}

/* Desktop: a glass bar floating over the top of the stage. */
.ik-photo-viewer__bar {
  position: absolute;
  top: 12px;
  right: 12px;
  left: 12px;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 52px;
  /* The counter sits as far in as the × glyph: 10px + the button's 8px (a 16px glyph in 32px). */
  padding: 0 10px 0 18px;
  border-radius: 14px;
}

/* The counter and the percent in the strong colour: over a white page
   zoomed in under the bar they keep 5.6:1 (the muted one fell to 2.8:1). */
.ik-photo-viewer__counter {
  margin-right: auto;
  padding-right: 10px;
  color: var(--color-text-strong);
  font-family: var(--ik-pv-mono);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  white-space: nowrap;
}

.ik-photo-viewer__zoom {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  padding: 1px;
  border: 1px solid rgba(255, 255, 255, .1);
  border-radius: 10px;
  background: rgba(255, 255, 255, .045);
}

.ik-photo-viewer__percent {
  min-width: 48px;
  color: var(--color-text-strong);
  font-family: var(--ik-pv-mono);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  text-align: center;
}

.ik-photo-viewer__divider {
  flex: none;
  width: 1px;
  height: 20px;
  margin: 0 4px;
  background: var(--color-border);
}

.ik-photo-viewer__actions {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
}

/* A danger action is red at rest, not only under the pointer. */
.ik-photo-viewer__action.ik-button--danger:not(:disabled) {
  color: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback, #ff8fa1)));
}

.ik-photo-viewer__info-toggle[aria-pressed='true'] {
  color: var(--color-brand, var(--color-text-strong));
}

.ik-photo-viewer__close,
.ik-photo-viewer__more {
  flex: none;
}

/* The stage fills the screen; the photo keeps clear of the chrome. The
   backdrop around the photo closes on a click: the plain cursor there; the
   zoom-in, or the grab once zoomed, over the photo only. */
.ik-photo-viewer__stage {
  position: absolute;
  inset: 0;
  overflow: hidden;
  outline: none;
  touch-action: pan-y;
  cursor: default;
}

.ik-photo-viewer__stage--on-photo {
  cursor: zoom-in;
}

.ik-photo-viewer__stage--zoomed {
  touch-action: none;
}

.ik-photo-viewer__stage--zoomed.ik-photo-viewer__stage--on-photo {
  cursor: grab;
}

.ik-photo-viewer__stage.ik-photo-viewer__stage--dragging {
  cursor: grabbing;
}

.ik-photo-viewer__fit {
  position: absolute;
  inset: var(--ik-pv-top) calc(var(--ik-pv-panel) + var(--ik-pv-side)) var(--ik-pv-bottom) var(--ik-pv-side);
  border-radius: 6px;
}

.ik-photo-viewer__stage:focus-visible .ik-photo-viewer__fit {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #fff) 45%, transparent);
  outline-offset: 4px;
}

.ik-photo-viewer__image {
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

.ik-photo-viewer__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  color: var(--color-text-muted);
  font-size: 14px;
  text-align: center;
}

.ik-photo-viewer__placeholder-glyph {
  display: inline-flex;
  width: 40px;
  height: 40px;
}

.ik-photo-viewer__placeholder-glyph svg {
  width: 100%;
  height: 100%;
}

.ik-photo-viewer__placeholder-name {
  max-width: 100%;
  overflow: hidden;
  color: var(--color-text-strong);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-photo-viewer__nav {
  position: absolute;
  top: calc(var(--ik-pv-top) + (100% - var(--ik-pv-top) - var(--ik-pv-bottom)) / 2);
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

.ik-photo-viewer__nav svg {
  width: 22px;
  height: 22px;
}

.ik-photo-viewer__nav:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #fff) 45%, transparent);
  outline-offset: 2px;
}

.ik-photo-viewer__nav--prev {
  left: 14px;
}

.ik-photo-viewer__nav--next {
  right: calc(var(--ik-pv-panel) + 14px);
}

/* The info panel, right of the photo. */
.ik-photo-viewer__info {
  position: absolute;
  top: var(--ik-pv-top);
  right: 12px;
  bottom: var(--ik-pv-bottom);
  z-index: 3;
  box-sizing: border-box;
  width: 300px;
  padding: 18px 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 14px;
}

.ik-photo-viewer__error {
  margin-bottom: 12px;
}

.ik-photo-viewer__floating-error {
  position: absolute;
  top: var(--ik-pv-top);
  right: 12px;
  z-index: 3;
  width: 300px;
}

.ik-photo-viewer__title {
  margin: 0;
  color: var(--color-text-strong);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.ik-photo-viewer__meta {
  margin: 5px 0 0;
  color: var(--color-text-muted);
  font-family: var(--ik-pv-mono);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.ik-photo-viewer__meta + .ik-photo-viewer__meta {
  margin-top: 2px;
}

.ik-photo-viewer__description {
  margin: 12px 0 0;
  color: var(--color-text);
  font-size: 14px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.ik-photo-viewer__extra {
  margin-top: 14px;
}

.ik-photo-viewer__extra:first-child {
  margin-top: 0;
}

/* The filmstrip, centred under the photo (left of an open panel). */
.ik-photo-viewer__strip-zone {
  position: absolute;
  right: var(--ik-pv-panel);
  bottom: 14px;
  left: 0;
  z-index: 3;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.ik-photo-viewer__strip-frame {
  position: relative;
  display: flex;
  min-width: 0;
  max-width: calc(100% - 28px);
}

.ik-photo-viewer__strip {
  display: flex;
  gap: 6px;
  box-sizing: border-box;
  max-width: 100%;
  padding: 8px;
  overflow-x: auto;
  overscroll-behavior: contain;
  border-radius: 14px;
  pointer-events: auto;
  scrollbar-width: thin;
}

.ik-photo-viewer__strip-arrow {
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

.ik-photo-viewer__strip-arrow svg {
  width: 16px;
  height: 16px;
}

.ik-photo-viewer__strip-arrow--back {
  left: 6px;
}

.ik-photo-viewer__strip-arrow--forward {
  right: 6px;
}

/* Phone: the row on top, the photo pinned under it, the info below. */
.ik-photo-viewer--phone .ik-photo-viewer__panel {
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--color-surface-1);
}

.ik-photo-viewer--phone .ik-photo-viewer__bar {
  position: sticky;
  top: 0;
  right: auto;
  left: auto;
  height: calc(60px + env(safe-area-inset-top, 0px));
  /* 17px to the counter and to the × glyph (9px + the button's 8px). */
  padding: calc(10px + env(safe-area-inset-top, 0px)) 9px 0 17px;
  border-width: 0 0 1px;
  border-radius: 0;
  touch-action: none;
}

.ik-photo-viewer__screen {
  position: sticky;
  top: 0;
  z-index: 0;
  height: 100dvh;
  margin-bottom: -100dvh;
  overflow: hidden;
  pointer-events: none;
}

.ik-photo-viewer__handle {
  position: absolute;
  top: calc(8px + env(safe-area-inset-top, 0px));
  left: 50%;
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-text-muted) 58%, transparent);
  transform: translateX(-50%);
}

.ik-photo-viewer--phone .ik-photo-viewer__stage {
  position: sticky;
  top: calc(60px + env(safe-area-inset-top, 0px));
  z-index: 2;
  height: 56dvh;
  background: #0a0a0c;
}

.ik-photo-viewer--phone .ik-photo-viewer__fit {
  inset: 0;
  border-radius: 0;
}

.ik-photo-viewer--phone .ik-photo-viewer__nav {
  top: 50%;
}

.ik-photo-viewer--phone .ik-photo-viewer__nav--next {
  right: 14px;
}

.ik-photo-viewer--phone .ik-photo-viewer__info {
  position: relative;
  inset: auto;
  z-index: 1;
  box-sizing: border-box;
  width: auto;
  /* Down to the screen's bottom edge, however short the info. */
  min-height: calc(44dvh - 60px - env(safe-area-inset-top, 0px));
  padding: 16px 16px calc(24px + env(safe-area-inset-bottom, 0px));
  overflow: visible;
  border-width: 1px 0 0;
  border-radius: 0;
}

@media (prefers-reduced-motion: reduce) {
  .ik-photo-viewer__panel {
    transition: none;
  }
}
</style>
