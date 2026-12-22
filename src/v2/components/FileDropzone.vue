<template>
  <div class="ik-dropzone" :class="{ 'ik-dropzone--compact': compact }">
    <div class="ik-dropzone__targets">
      <button
        type="button"
        class="ik-dropzone__target"
        :class="{ 'ik-dropzone__target--dragging': dragging }"
        @click="input?.click()"
        @dragenter="onDragEnter"
        @dragover="onDragOver"
        @dragleave="onDragLeave"
        @drop="onDrop"
      >
        <svg class="ik-dropzone__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M7 18.5A4.5 4.5 0 0 1 6.3 9.6 6 6 0 0 1 17.9 8.2 4 4 0 0 1 17.5 16.2" />
          <path d="M12 12v9M8.5 15.5 12 12l3.5 3.5" />
        </svg>
        <span class="ik-dropzone__copy">
          <b class="ik-dropzone__title">{{ shownTitle }}</b>
          <small v-if="hint" class="ik-dropzone__hint">{{ hint }}</small>
        </span>
        <input ref="input" tabindex="-1" type="file" :accept="accept" :multiple="multiple" @change="onInput">
      </button>
      <button v-if="camera && isPhone" type="button" class="ik-dropzone__target ik-dropzone__camera" @click="cameraInput?.click()">
        <PhotoCameraGlyph class="ik-dropzone__glyph" />
        <b class="ik-dropzone__title">{{ cameraLabel }}</b>
        <input ref="cameraInput" tabindex="-1" type="file" accept="image/*" capture="environment" @change="onInput">
      </button>
    </div>

    <InlineNotice v-if="refusedWords" class="ik-dropzone__refused" tone="warning" :message="refusedWords" />

    <FileList
      v-if="listed && modelValue.length"
      class="ik-dropzone__files"
      :items="listedFiles"
      :reorderable="reorderable && multiple"
      @move="moveFile"
    >
      <template #actions="{ index }">
        <Button variant="quiet" tone="danger" size="small" icon-only :aria-label="`${removeLabel} ${modelValue[index]?.name ?? ''}`" @click="removeFile(index)">
          <template #icon>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
            </svg>
          </template>
        </Button>
      </template>
    </FileList>
  </div>
</template>

<script setup lang="ts">
// Where files come into a form: a 74px dashed target that is a button (a
// click opens the picker) and takes files dragged in from outside the page,
// with the picked files listed under it, each with its size and a remove.
// The target is a faint brand tint under a dashed 1px border on a 10px
// radius, 14px of padding, a 28px cloud glyph, `title` in bold at 14px
// over `hint` in the monospace at 11px; stronger under the pointer and
// while files are over it, when it says `activeTitle`; with files in and
// `multiple`, "Add more files". The list is a 1px frame on a 10px radius,
// 190px tall at the most and scrolling, a `FileList` row per file (a
// photo's own picture in its square, the document glyph for anything
// else), and with `reorderable` (and `multiple`) a handle to put them in
// another order. Without `listed` the target is alone: the application
// lists the files itself (a FileList with saved files among them).
// `compact` makes the target one row 48px tall, the glyph 20px and the
// hint beside the title (a camera tile beside it the same height).
// Only files of `accept`'s kinds are taken (a MIME type, `type/*` or an
// extension); without `multiple` the first replaces what was there. A drag
// that started inside the page (an image nudged with the mouse) is not an
// upload (`isOutsideFileDrag`). The files not taken are named under the
// target until the next ones are chosen (`refusedMessage`: other words, or
// `null` for an application that says it itself), and `refuse` tells the
// application which they were and why.
// On a phone (the kit's 767px rule, as `PhotoGallery`'s) nothing is dragged
// in, so the words say nothing of a drop: `phoneTitle` ("Choose a file",
// "Choose files" with `multiple`) instead of `title`, and no `activeTitle`.
// With `camera`, a phone has a second target beside the first, the same
// dashed tile 96px wide (at most 40% of the row) with the camera glyph
// over `cameraLabel`: it opens the camera (`capture="environment"`), and
// the photo it takes goes the way a picked file does (`accept`,
// `multiple`). A desktop is as it was; a desktop window narrowed under
// 767px is a phone here, as for `PhotoGallery` (its camera tile a second
// picker, the browser ignoring `capture`).
import { computed, ref } from 'vue'
import Button from './Button.vue'
import FileList from './FileList.vue'
import InlineNotice from './InlineNotice.vue'
import type { FileListItem } from './fileList'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { isOutsideFileDrag, matchesAccept, trackInPageDrags } from '../photos/files'
import { refusedFilesMessage, type RefusedFile } from '../photos/refused'
import { PhotoCameraGlyph } from '../photos/icons'

const props = withDefaults(defineProps<{
  modelValue: File[]
  /** The files taken, in `<input accept>` syntax; everything without it. */
  accept?: string
  multiple?: boolean
  title?: string
  /** The words on a phone, where nothing is dropped: "Choose a file", or "Choose files" with `multiple`, unless given. */
  phoneTitle?: string
  /** The words while files are over the target. */
  activeTitle?: string
  /** The words with files in and `multiple`. */
  moreTitle?: string
  /** Under the title, in the monospace: what is taken, how big. */
  hint?: string
  /** The remove button's name, before the file's: "Remove scan.pdf". */
  removeLabel?: string
  /** On a phone, a second target that opens the camera. */
  camera?: boolean
  /** The camera target's words. */
  cameraLabel?: string
  /** The picked files listed under the target; off, the application lists them. */
  listed?: boolean
  /** The target one row, 48px tall. */
  compact?: boolean
  /** With `multiple`, the listed files can be put in another order (a handle, Alt+↑ / Alt+↓). */
  reorderable?: boolean
  /**
   * The words for files that were not taken: a function of them, or `null`
   * for none (the application shows its own, from `refuse`). By default the
   * kit names them and what is taken (`refusedFilesMessage`).
   */
  refusedMessage?: ((refused: RefusedFile[]) => string) | null
}>(), {
  accept: '',
  multiple: false,
  title: 'Drop or choose a file',
  phoneTitle: undefined,
  activeTitle: 'Drop files here',
  moreTitle: 'Add more files',
  hint: '',
  removeLabel: 'Remove',
  camera: false,
  cameraLabel: 'Take a photo',
  listed: true,
  compact: false,
  reorderable: false,
  refusedMessage: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: File[]]
  /** The files chosen or dropped that were not taken, and why. */
  refuse: [refused: RefusedFile[]]
}>()

const input = ref<HTMLInputElement | null>(null)
const cameraInput = ref<HTMLInputElement | null>(null)
const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const dragDepth = ref(0)
const dragging = computed(() => dragDepth.value > 0)
const shownTitle = computed(() => {
  if (dragging.value && !isPhone.value) return props.activeTitle
  if (props.modelValue.length && props.multiple) return props.moreTitle
  if (!isPhone.value) return props.title
  return props.phoneTitle ?? (props.multiple ? 'Choose files' : 'Choose a file')
})

trackInPageDrags()

const refusedWords = ref('')

function addFiles(files: File[]) {
  if (!files.length) return
  const accepted: File[] = []
  const refused: RefusedFile[] = []
  for (const file of files) {
    if (!matchesAccept(file, props.accept)) refused.push({ file, reason: 'type' })
    else if (accepted.length && !props.multiple) refused.push({ file, reason: 'count' })
    else accepted.push(file)
  }
  refusedWords.value = !refused.length || props.refusedMessage === null
    ? ''
    : props.refusedMessage?.(refused) ?? refusedFilesMessage(refused, props.accept)
  if (refused.length) emit('refuse', refused)
  if (!accepted.length) return
  emit('update:modelValue', props.multiple ? [...props.modelValue, ...accepted] : [accepted[0]!])
}

function onInput(event: Event) {
  const target = event.target as HTMLInputElement
  addFiles(Array.from(target.files ?? []))
  target.value = ''
}

// Not cancelling dragenter and dragover leaves the browser's "no drop"
// answer for anything else, so such a drop never reaches onDrop.
function onDragEnter(event: DragEvent) {
  if (!isOutsideFileDrag(event)) return
  event.preventDefault()
  dragDepth.value += 1
}

function onDragOver(event: DragEvent) {
  if (isOutsideFileDrag(event)) event.preventDefault()
}

function onDragLeave() {
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

function onDrop(event: DragEvent) {
  dragDepth.value = 0
  if (!isOutsideFileDrag(event)) return
  event.preventDefault()
  addFiles(Array.from(event.dataTransfer?.files ?? []))
}

// A picked file's key: the same file twice is two rows.
const keys = new WeakMap<File, string>()
let lastKey = 0
function keyOf(file: File) {
  let key = keys.get(file)
  if (!key) {
    key = `file-${++lastKey}`
    keys.set(file, key)
  }
  return key
}
const listedFiles = computed<FileListItem[]>(() => {
  const seen = new Map<string, number>()
  return props.modelValue.map((file) => {
    const key = keyOf(file)
    const times = (seen.get(key) ?? 0) + 1
    seen.set(key, times)
    return { key: times > 1 ? `${key}-${times}` : key, file }
  })
})

function moveFile(from: number, to: number) {
  const files = [...props.modelValue]
  const [moved] = files.splice(from, 1)
  if (!moved) return
  files.splice(to, 0, moved)
  emit('update:modelValue', files)
}

function removeFile(index: number) {
  emit('update:modelValue', props.modelValue.filter((_, fileIndex) => fileIndex !== index))
}
</script>

<style>
.ik-dropzone {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.ik-dropzone__targets {
  display: flex;
  gap: 8px;
  min-width: 0;
}

.ik-dropzone__target {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  box-sizing: border-box;
  width: 100%;
  min-height: 74px;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border: 1px dashed var(--color-border-strong, rgba(255, 255, 255, .16));
  border-radius: 10px;
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 5%, transparent);
  color: var(--color-text-muted);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}

@media (hover: hover) and (pointer: fine) {
  .ik-dropzone__target:hover {
    border-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 55%, transparent);
    background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 9%, transparent);
    color: var(--color-text-strong);
  }
}

.ik-dropzone__target--dragging {
  border-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 55%, transparent);
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 9%, transparent);
  color: var(--color-text-strong);
}

.ik-dropzone__target:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
}

.ik-dropzone__target input {
  display: none;
}

/* The camera's tile: the glyph over its words, centred, as tall as the
   target beside it. */
.ik-dropzone__camera {
  flex: 0 0 auto;
  width: 96px;
  max-width: 40%;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  padding: 10px 8px;
  text-align: center;
}

.ik-dropzone__camera .ik-dropzone__title {
  font-size: 13px;
  line-height: 1.2;
}

.ik-dropzone__glyph {
  flex: none;
  width: 28px;
  height: 28px;
}

.ik-dropzone__copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.ik-dropzone__title {
  color: var(--color-text-strong);
  font-size: 14px;
  font-weight: 700;
}

.ik-dropzone__hint {
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 11px;
}

.ik-dropzone__files {
  max-height: 190px;
  overflow: auto;
}

/* One row: the glyph, the title and the hint beside it, 48px tall; a
   phone's camera tile beside it, as tall, its glyph beside its words. */
.ik-dropzone--compact .ik-dropzone__target {
  min-height: 48px;
  gap: 10px;
  padding: 8px 12px;
}

.ik-dropzone--compact .ik-dropzone__glyph {
  width: 20px;
  height: 20px;
}

.ik-dropzone--compact .ik-dropzone__copy {
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
}

.ik-dropzone--compact .ik-dropzone__title {
  flex: none;
  max-width: 100%;
  overflow: hidden;
  font-size: 13.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-dropzone--compact .ik-dropzone__hint {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-dropzone--compact .ik-dropzone__camera {
  width: auto;
  max-width: 45%;
  flex-direction: row;
  gap: 8px;
  padding: 8px 12px;
}

.ik-dropzone--compact .ik-dropzone__camera .ik-dropzone__title {
  white-space: nowrap;
}
</style>
