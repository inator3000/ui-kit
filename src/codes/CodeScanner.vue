<template>
  <div class="ik-scanner" :data-state="state" :data-detector="detectorKind ?? undefined">
    <div ref="frame" class="ik-scanner__frame">
      <video
        ref="video"
        class="ik-scanner__video"
        muted
        playsinline
        autoplay
        aria-hidden="true"
      />
      <div v-if="state === 'live'" class="ik-scanner__finder" aria-hidden="true" />
      <div v-if="state === 'starting'" class="ik-scanner__status" role="status">{{ startingLabel }}</div>
      <div v-else-if="state === 'problem' && problem" class="ik-scanner__problem" role="alert">
        <slot name="problem" :problem="problem" :retry="start">
          <p class="ik-scanner__problem-text">{{ problemText }}</p>
          <Button v-if="problem !== 'insecure' && problem !== 'unsupported'" size="small" @click="start">{{ retryLabel }}</Button>
        </slot>
      </div>
      <div v-if="state === 'live'" class="ik-scanner__overlay">
        <slot name="overlay" :codes="seen" />
      </div>
    </div>
    <div v-if="cameras.length > 1" class="ik-scanner__cameras">
      <Select
        :model-value="camera"
        :options="cameraOptions"
        :aria-label="cameraLabel"
        @update:model-value="choose"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import Button from '../v2/components/Button.vue'
import Select from '../v2/components/Select.vue'
import {
  CameraError,
  type CameraChoice,
  type CameraProblem,
  listCameras,
  openCamera,
  rememberCamera,
  rememberedCamera,
  stopStream,
  streamCamera,
} from './camera'
import { type CodeDetector, type DetectedCode, createCodeDetector } from './detector'

/** A code in view, with its box in the scanner's own CSS pixels (for an overlay). */
export interface ScannedCode extends DetectedCode {
  box: { left: number; top: number; width: number; height: number }
}

// A camera's picture with the codes found in it (QR everywhere; the
// browser's other kinds where it reads them itself, see `createCodeDetector`).
// It asks for the camera when shown and `active`, lets go of it when hidden,
// inactive, unmounted, or the tab is in the background, and says why there
// is no picture (not HTTPS, refused, none there, in use). With more than one
// camera a choice of them stands under the picture; the one chosen is kept
// in the browser under `storageKey` and opened next time.
//
// `code` fires once for each code that comes into view (again only after it
// has been out of view a moment); `codes` on every look, with where each
// code is, for the `overlay` slot's cards over the picture.
const props = withDefaults(defineProps<{
  active?: boolean
  storageKey?: string
  formats?: readonly string[]
  /** Milliseconds between two looks at the picture. */
  interval?: number
  startingLabel?: string
  retryLabel?: string
  cameraLabel?: string
  messages?: Partial<Record<CameraProblem, string>>
}>(), {
  active: true,
  storageKey: 'inator.scanner.camera',
  formats: undefined,
  interval: 150,
  startingLabel: 'Starting the camera…',
  retryLabel: 'Try again',
  cameraLabel: 'Camera',
  messages: () => ({}),
})
const emit = defineEmits<{
  code: [value: string, code: DetectedCode]
  codes: [codes: ScannedCode[]]
  problem: [problem: CameraProblem | null]
}>()

const MESSAGES: Record<CameraProblem, string> = {
  insecure: 'The camera works on a secure page only. Open this page over https:// to scan.',
  unsupported: 'This browser cannot use a camera here.',
  denied: 'Camera access is blocked. Allow the camera for this site in the browser’s settings, then try again.',
  none: 'No camera was found.',
  busy: 'The camera is in use by another app. Close it, then try again.',
  failed: 'The camera could not be started.',
}

const video = useTemplateRef<HTMLVideoElement>('video')
const frame = useTemplateRef<HTMLDivElement>('frame')
const state = ref<'idle' | 'starting' | 'live' | 'problem'>('idle')
const problem = ref<CameraProblem | null>(null)
const cameras = ref<CameraChoice[]>([])
const camera = ref<string | null>(null)
const seen = shallowRef<ScannedCode[]>([])
const detectorKind = ref<CodeDetector['kind'] | null>(null)
const problemText = computed(() => (problem.value ? props.messages[problem.value] ?? MESSAGES[problem.value] : ''))
const cameraOptions = computed(() => cameras.value.map(one => ({ value: one.id, label: one.label })))

let stream: MediaStream | null = null
let detector: Promise<CodeDetector> | null = null
let timer: ReturnType<typeof setTimeout> | undefined
// Each start's number: a camera that opens after a newer start (or a stop) is closed at once.
let run = 0
// The codes in view and when each was last seen: `code` fires for a new one.
const inView = new Map<string, number>()
const FORGET_MS = 1200

async function start() {
  const mine = ++run
  halt()
  state.value = 'starting'
  setProblem(null)
  try {
    const opened = await openCamera(camera.value ?? rememberedCamera(props.storageKey))
    if (mine !== run) return stopStream(opened)
    stream = opened
    const element = video.value!
    element.srcObject = opened
    await element.play().catch(() => {})
    if (mine !== run) return
    camera.value = streamCamera(opened)
    // Named only now that the camera is allowed.
    cameras.value = await listCameras().catch(() => [])
    if (mine !== run) return
    state.value = 'live'
    look(mine)
  } catch (error) {
    if (mine !== run) return
    halt()
    state.value = 'problem'
    setProblem(error instanceof CameraError ? error.problem : 'failed')
  }
}

function setProblem(next: CameraProblem | null) {
  if (problem.value === next) return
  problem.value = next
  emit('problem', next)
}

async function look(mine: number) {
  if (mine !== run) return
  try {
    detector ??= createCodeDetector({ formats: props.formats })
    const found = await (await detector).detect(video.value!)
    detectorKind.value = (await detector).kind
    if (mine !== run) return
    report(found)
  } catch {
    // A frame not ready yet (or the detector's hiccup): the next look tries again.
  }
  if (mine === run) timer = setTimeout(() => void look(mine), props.interval)
}

function report(found: DetectedCode[]) {
  const now = Date.now()
  for (const code of found) {
    const fresh = !inView.has(code.value)
    inView.set(code.value, now)
    if (fresh) emit('code', code.value, code)
  }
  for (const [value, at] of inView) if (now - at > FORGET_MS) inView.delete(value)
  seen.value = found.map(code => ({ ...code, box: boxOf(code) }))
  emit('codes', seen.value)
}

// The picture fills the frame as `object-fit: cover`: scaled to cover it and
// centred, its overflow cut off. A code's corners, in the picture's pixels,
// map into the frame that way.
function boxOf(code: DetectedCode): ScannedCode['box'] {
  const element = video.value
  const box = frame.value
  if (!element || !box || !element.videoWidth || !code.corners.length) return { left: 0, top: 0, width: 0, height: 0 }
  const width = box.clientWidth
  const height = box.clientHeight
  const scale = Math.max(width / element.videoWidth, height / element.videoHeight)
  const offsetX = (width - element.videoWidth * scale) / 2
  const offsetY = (height - element.videoHeight * scale) / 2
  const xs = code.corners.map(point => point.x * scale + offsetX)
  const ys = code.corners.map(point => point.y * scale + offsetY)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
}

function halt() {
  clearTimeout(timer)
  stopStream(stream)
  stream = null
  if (video.value) video.value.srcObject = null
  inView.clear()
  if (seen.value.length) {
    seen.value = []
    emit('codes', [])
  }
}

function stop() {
  run++
  halt()
  state.value = 'idle'
}

function choose(id: string | null) {
  if (!id || id === camera.value) return
  camera.value = id
  rememberCamera(props.storageKey, id)
  void start()
}

// A tab in the background lets go of the camera; back in front, it takes it again.
function onVisibility() {
  if (!props.active) return
  if (document.hidden) stop()
  else if (state.value === 'idle') void start()
}

watch(() => props.active, on => (on ? void start() : stop()))
onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility)
  if (props.active) void start()
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibility)
  stop()
})

defineExpose({ start, stop })
</script>

<style scoped>
.ik-scanner {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}
.ik-scanner__frame {
  position: relative;
  flex: 1 1 auto;
  min-height: 240px;
  overflow: hidden;
  border-radius: var(--inator-radius-card, 12px);
  background: #111;
  color: #fff;
}
.ik-scanner__video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* Where to hold the code: a square with its corners drawn, as a camera app's. */
.ik-scanner__finder {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(62%, 62vh, 320px);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border-radius: 14px;
  box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.28);
  outline: 3px solid rgb(255 255 255 / 0.85);
  outline-offset: -3px;
  pointer-events: none;
}
.ik-scanner__status,
.ik-scanner__problem {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  text-align: center;
  font-size: var(--inator-font-body, 14px);
  line-height: 1.45;
}
.ik-scanner__problem-text {
  max-width: 36ch;
  margin: 0;
}
.ik-scanner__overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.ik-scanner__overlay > :deep(*) {
  pointer-events: auto;
}
.ik-scanner__cameras {
  flex: none;
}
</style>
