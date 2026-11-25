<template>
  <Modal :show="show" :title="title ?? (kind === 'workspace' ? 'Workspace picture' : 'Profile picture')" size="medium" :busy="upload.busy.value" @update:show="onShow">
    <div class="ik-avatar-crop" :class="`ik-avatar-crop--${kind}`">
      <div class="ik-avatar-crop__frame">
        <div
          ref="stage"
          class="ik-avatar-crop__stage"
          :style="stageStyle"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @pointerdown="onStagePress"
        >
          <img v-if="src" :src="src" alt="" draggable="false" class="ik-avatar-crop__image" @load="onLoad">
          <div v-if="loaded" class="ik-avatar-crop__shade" aria-hidden="true">
            <div class="ik-avatar-crop__hole" :style="boxStyle" />
          </div>
          <div
            v-if="loaded"
            ref="box"
            class="ik-avatar-crop__box"
            :style="boxStyle"
            tabindex="0"
            role="group"
            :aria-label="`${squareLabel}. Arrows move it, plus and minus resize it, Shift for bigger steps.`"
            @pointerdown="onPointerDown($event, 'move')"
            @keydown="onKey"
          >
            <span
              v-for="grip in GRIPS"
              :key="grip"
              class="ik-avatar-crop__grip"
              :class="`ik-avatar-crop__grip--${grip}`"
              aria-hidden="true"
              @pointerdown="onPointerDown($event, grip)"
            />
          </div>
        </div>
      </div>
      <div class="ik-avatar-crop__previews" aria-label="Preview">
        <span class="ik-avatar-crop__shot" :style="previewStyle(72)" />
        <span class="ik-avatar-crop__shot" :style="previewStyle(44)" />
        <span class="ik-avatar-crop__shot" :style="previewStyle(28)" />
      </div>
      <InlineNotice v-if="upload.error.value" tone="error" reveal :message="upload.error.value">{{ upload.error.value }}</InlineNotice>
    </div>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <template v-if="upload.busy.value" #meta>saving…</template>
        <Button size="large" :disabled="upload.busy.value" @click="requestClose">Cancel</Button>
        <Button size="large" variant="primary" :disabled="!loaded" :loading="upload.busy.value" @click="save">Save picture</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// Cut the account's picture from a chosen file: the file shown whole (as
// wide as the dialog, at most 56% of the screen tall), a square over it to
// drag (and by a corner to resize; the opposite corner stays), or moved with
// the keyboard (arrows, + and −, Shift for bigger steps), and the result at
// the sizes the application shows it, round as a person's avatar always is
// (72, the settings' 44, the menu's 28); with `kind="workspace"` the frame
// over the picture and the previews are rounded squares, as a workspace's
// avatar always is. The keys are told to a screen reader in the square's name;
// nothing is written under the picture. Pressing on the square, a corner
// or the picture gives the square the focus, so the keys work after a drag
// too. Only the picture round the square is dimmed, never the previews
// beside it. The square stays inside the picture and at least 32 pixels of
// it. Save sends the file and the square (`upload.upload`); the backend cuts
// and re-encodes it. On success the dialog closes and `saved` has the new
// URL; a refusal stays in the dialog. Cancel, Escape and a click outside
// close it, never while it saves. Ported from familyinator's portrait
// editor.
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import Button from '../components/Button.vue'
import InlineNotice from '../components/InlineNotice.vue'
import Modal from '../components/Modal.vue'
import ModalFooter from '../components/ModalFooter.vue'
import {
  dragCorner,
  fitSquare,
  initialSquare,
  resizeSquare,
  squareToCrop,
  type AvatarSquare,
  type AvatarUpload,
} from './avatars'

const GRIPS = ['nw', 'ne', 'sw', 'se'] as const
type Grip = 'move' | (typeof GRIPS)[number]

const props = withDefaults(defineProps<{
  show: boolean
  file: Blob | null
  upload: AvatarUpload
  title?: string
  /** Whose picture it is, which shapes the frame and the previews: a person's is round, a workspace's a rounded square. */
  kind?: 'user' | 'workspace'
}>(), { title: undefined, kind: 'user' })
const emit = defineEmits<{ 'update:show': [show: boolean]; saved: [url: string] }>()

const src = shallowRef('')
const width = ref(1)
const height = ref(1)
const loaded = ref(false)
const square = ref<AvatarSquare>({ x: 0, y: 0, side: 1 })
const stage = ref<HTMLElement | null>(null)
const box = ref<HTMLElement | null>(null)

// A pointer press is kept from the browser (no text selection, no native
// image drag), which also keeps it from focusing what was pressed.
function focusSquare() {
  box.value?.focus({ preventScroll: true })
}

// A press on the picture round the square: the browser's own focus would
// go to the dialog, after this.
function onStagePress(event: PointerEvent) {
  event.preventDefault()
  focusSquare()
}

function release() {
  if (src.value) URL.revokeObjectURL(src.value)
  src.value = ''
}

watch(() => [props.show, props.file] as const, ([open, file]) => {
  release()
  loaded.value = false
  if (open) props.upload.clearError()
  if (open && file) src.value = URL.createObjectURL(file)
}, { immediate: true })
onScopeDispose(release)

function onLoad(event: Event) {
  const image = event.target as HTMLImageElement
  width.value = image.naturalWidth || 1
  height.value = image.naturalHeight || 1
  square.value = initialSquare(width.value, height.value)
  loaded.value = true
}

function onShow(open: boolean) {
  if (!open && props.upload.busy.value) return
  emit('update:show', open)
}

const stageStyle = computed(() => ({
  aspectRatio: `${width.value} / ${height.value}`,
  width: `min(100%, calc(56vh * ${width.value / height.value}))`,
}))
const boxStyle = computed(() => ({
  left: `${(square.value.x / width.value) * 100}%`,
  top: `${(square.value.y / height.value) * 100}%`,
  width: `${(square.value.side / width.value) * 100}%`,
  height: `${(square.value.side / height.value) * 100}%`,
}))

function previewStyle(size: number) {
  const scale = size / square.value.side
  return {
    width: `${size}px`,
    height: `${size}px`,
    '--ik-avatar-crop-shot': `${size}px`,
    backgroundImage: src.value && loaded.value ? `url(${JSON.stringify(src.value)})` : undefined,
    backgroundSize: `${width.value * scale}px ${height.value * scale}px`,
    backgroundPosition: `${-square.value.x * scale}px ${-square.value.y * scale}px`,
  }
}

let drag: { grip: Grip; startX: number; startY: number; from: AvatarSquare } | null = null

function onPointerDown(event: PointerEvent, grip: Grip) {
  event.preventDefault()
  event.stopPropagation()
  focusSquare()
  stage.value?.setPointerCapture?.(event.pointerId)
  drag = { grip, startX: event.clientX, startY: event.clientY, from: { ...square.value } }
}

function onPointerMove(event: PointerEvent) {
  if (!drag) return
  const box = stage.value?.getBoundingClientRect()
  const ratio = box && box.width ? width.value / box.width : 1
  const dx = (event.clientX - drag.startX) * ratio
  const dy = (event.clientY - drag.startY) * ratio
  const from = drag.from
  if (drag.grip === 'move') {
    square.value = fitSquare({ ...from, x: from.x + dx, y: from.y + dy }, width.value, height.value)
    return
  }
  square.value = dragCorner(from, drag.grip, dx, dy, width.value, height.value)
}

function onPointerUp() {
  drag = null
}

function onKey(event: KeyboardEvent) {
  const short = Math.min(width.value, height.value)
  const step = Math.max(1, Math.round(short * (event.shiftKey ? 0.1 : 0.01)))
  const grow = Math.max(2, Math.round(short * (event.shiftKey ? 0.12 : 0.04)))
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }
  const move = moves[event.key]
  if (move) {
    square.value = fitSquare({ ...square.value, x: square.value.x + move[0], y: square.value.y + move[1] }, width.value, height.value)
  } else if (event.key === '+' || event.key === '=') {
    square.value = resizeSquare(square.value, grow, width.value, height.value)
  } else if (event.key === '-' || event.key === '_') {
    square.value = resizeSquare(square.value, -grow, width.value, height.value)
  } else {
    return
  }
  event.preventDefault()
}

const squareLabel = computed(() => {
  const s = square.value
  return `Square of ${s.side} by ${s.side} pixels, ${Math.round((s.x / width.value) * 100)}% from the left, ${Math.round((s.y / height.value) * 100)}% from the top`
})

async function save() {
  if (!props.file || !loaded.value) return
  const url = await props.upload.upload(props.file, squareToCrop(square.value, width.value, height.value))
  if (url === null) return
  emit('saved', url)
  emit('update:show', false)
}
</script>

<style>
.ik-avatar-crop {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'frame previews' 'notice notice';
  gap: 14px;
  align-items: start;
}
.ik-avatar-crop > .ik-inline-notice { grid-area: notice; }
.ik-avatar-crop__frame {
  grid-area: frame;
  display: flex;
  justify-content: center;
  min-width: 0;
  padding: 8px;
  border-radius: 10px;
  background: var(--color-surface-inset, var(--color-surface-0, #121214));
}
.ik-avatar-crop__stage {
  position: relative;
  touch-action: none;
  user-select: none;
}
.ik-avatar-crop__image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: fill;
  pointer-events: none;
}
/* The dimming round the square, clipped to the picture: unclipped, its
   spread covered the previews beside it too. Black, so it darkens without
   tinting the picture. */
.ik-avatar-crop__shade {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.ik-avatar-crop__hole {
  position: absolute;
  border-radius: 50%;
  box-shadow: 0 0 0 9999px rgb(0 0 0 / 55%);
}
.ik-avatar-crop__box {
  position: absolute;
  border-radius: 50%;
  outline: 2px solid #fff;
  outline-offset: 0;
  cursor: move;
  touch-action: none;
}
/* The square is what is cut; the round is how most places show it. */
.ik-avatar-crop__box::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 1px dashed rgb(255 255 255 / 70%);
  border-radius: 0;
}
.ik-avatar-crop__box:focus-visible { outline: 3px solid var(--color-brand, #fff); }
.ik-avatar-crop__grip {
  position: absolute;
  width: 18px;
  height: 18px;
  border: 2px solid #fff;
  border-radius: 4px;
  background: var(--color-brand, #888);
}
.ik-avatar-crop__grip--nw { top: -9px; left: -9px; cursor: nwse-resize; }
.ik-avatar-crop__grip--ne { top: -9px; right: -9px; cursor: nesw-resize; }
.ik-avatar-crop__grip--sw { bottom: -9px; left: -9px; cursor: nesw-resize; }
.ik-avatar-crop__grip--se { right: -9px; bottom: -9px; cursor: nwse-resize; }
.ik-avatar-crop__previews {
  grid-area: previews;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
.ik-avatar-crop__shot {
  display: block;
  border-radius: 50%;
  background-color: var(--color-surface-inset, #121214);
  background-repeat: no-repeat;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 25%);
}
/* A workspace's avatar is a rounded square: the frame over the picture and
   the previews too, the previews at EntityAvatar's corners (24%, 7px at the
   least). */
.ik-avatar-crop--workspace .ik-avatar-crop__hole,
.ik-avatar-crop--workspace .ik-avatar-crop__box { border-radius: 24%; }
.ik-avatar-crop--workspace .ik-avatar-crop__shot { border-radius: max(7px, calc(var(--ik-avatar-crop-shot) * .24)); }
@media (max-width: 560px) {
  .ik-avatar-crop {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'frame' 'previews' 'notice';
  }
  .ik-avatar-crop__previews { flex-direction: row; justify-content: center; gap: 24px; }
}
</style>
