<template>
  <Card
    class="ik-photo-gallery"
    :class="{ 'ik-photo-gallery--drop': dragging }"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <template v-if="!readonly">
      <input
        ref="picker"
        type="file"
        :accept="accept"
        multiple
        class="ik-photo-gallery__input"
        data-photo-input="picker"
        @change="onPicked"
      >
      <input
        ref="camera"
        type="file"
        accept="image/*"
        capture="environment"
        class="ik-photo-gallery__input"
        data-photo-input="camera"
        @change="onPicked"
      >
    </template>

    <CardHeader :title="title" :hint="photos.length ? String(photos.length) : ''">
      <template v-if="!readonly" #actions>
        <CardAction v-if="isPhone" :label="cameraLabel" :disabled="!canAdd" @click="pick(camera)">
          <PhotoCameraGlyph />
        </CardAction>
        <CardAction :label="addLabel" :disabled="!canAdd" @click="pick(picker)">
          <PhotoPlusGlyph />
        </CardAction>
      </template>
    </CardHeader>

    <!-- No photos: the card is one line that adds the first. -->
    <CardEmpty v-if="none" :interactive="!readonly" :disabled="!canAdd" @click="pick(picker)">
      {{ uploading || (readonly ? emptyText : `${emptyText} · ${addWord}`) }}
    </CardEmpty>

    <CardContent v-else>
      <Loading v-if="loading && !photos.length" compact />
      <InlineNotice v-else-if="error" tone="error">{{ error }}</InlineNotice>
      <div
        v-else-if="coverPhoto"
        class="ik-photo-gallery__grid"
        :class="{
          'ik-photo-gallery__grid--single': !others.length,
          'ik-photo-gallery__grid--pair': others.length === 1,
        }"
      >
        <button type="button" class="ik-photo-gallery__hero" :aria-label="`Open ${photoLabel(coverPhoto)}`" @click="show(coverPhoto)">
          <template v-if="coverSrc">
            <PhotoBackdrop :src="coverSrc" />
            <img :src="coverSrc" alt="" draggable="false">
          </template>
        </button>
        <div v-if="shownOthers.length" class="ik-photo-gallery__strip">
          <PhotoThumb
            v-for="(photo, place) in shownOthers"
            :key="photo.id"
            :url="photo.thumbnailUrl"
            :images="images"
            :label="photoLabel(photo)"
            :more="place === shownOthers.length - 1 && hidden > 0 ? hidden : 0"
            :whole="others.length === 1 || !isPhone"
            @open="show(photo)"
          />
        </div>
      </div>
      <p v-if="uploading" class="ik-photo-gallery__uploading" role="status">{{ uploading }}</p>
    </CardContent>

    <CardContent v-if="problems.length">
      <InlineNotice tone="error">
        <span v-for="problem in problems" :key="problem" class="ik-photo-gallery__problem">{{ problem }}</span>
      </InlineNotice>
    </CardContent>

    <PhotoViewer
      v-model:index="openIndex"
      :items="viewerItems"
      :images="images"
      :actions="viewerActions"
      :busy="busy"
      :action-error="viewerError"
      originals="open"
      :label="title"
      @action="onAction"
    >
      <template #info="{ item }">
        <ToneChip v-if="coverPhoto && item.id === coverPhoto.id" tone="brand" compact>
          <template #leading><PhotoStarGlyph /></template>
          {{ coverWord }}
        </ToneChip>
      </template>
    </PhotoViewer>
  </Card>
</template>

<script setup lang="ts">
// The photos of one record as a card: the cover large (4:3, shown whole
// over a blurred copy of itself), up to two more beside it sharing its
// height (three cropped 4:3 tiles under it on a phone), the last tile
// saying how many more there are, 10px between the tiles; one photo alone
// across the card (16:10, 360px tall at the most), two side by side. The
// card's header carries the count as its hint and the actions as
// `CardAction`s: Add photos (the picker) and, on a phone, Take a photo
// (the camera). With no photos the card is a `CardEmpty` row that adds the
// first. Files come from the picker, the camera or a drop from outside the
// page (the card's outline turns dashed brand while files are over it);
// those `accept` refuses and those past `max` are named in an error notice
// under the photos. The `PhotoViewer` pages through them full screen, with
// Set as cover, Download and Delete (which asks first) in its row. The
// application owns the requests: it hands the photos in and runs the
// upload, delete and cover changes the gallery emits, reporting progress
// back through `uploads`, `busy` and `actionError`.
import { computed, ref, watch } from 'vue'
import { useMediaQuery } from '../composables/useMediaQuery'
import { useAuthedImage, type AuthedImages } from '../composables/useAuthedImage'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { formatBytes } from '../format'
import { isOutsideFileDrag, matchesAccept, PHOTO_ACCEPT, trackInPageDrags } from '../photos/files'
import { PhotoCameraGlyph, PhotoDownloadGlyph, PhotoPlusGlyph, PhotoStarGlyph, PhotoTrashGlyph } from '../photos/icons'
import type { PhotoGalleryPhoto, PhotoGalleryUpload, PhotoViewerAction, PhotoViewerItem } from '../photos/types'
import Card from './Card.vue'
import CardAction from './CardAction.vue'
import CardContent from './CardContent.vue'
import CardEmpty from './CardEmpty.vue'
import CardHeader from './CardHeader.vue'
import InlineNotice from './InlineNotice.vue'
import Loading from './Loading.vue'
import PhotoBackdrop from './PhotoBackdrop.vue'
import PhotoThumb from './PhotoThumb.vue'
import PhotoViewer from './PhotoViewer.vue'
import ToneChip from './ToneChip.vue'

const props = withDefaults(
  defineProps<{
    photos: readonly PhotoGalleryPhoto[]
    /** The cover's id; the first photo when it is unset or not among `photos`. */
    cover?: string | null
    /** How many photos the record holds at most; no limit when unset. */
    max?: number | null
    /** The files a picker and a drop take (`<input accept>` syntax). */
    accept?: string
    /** How the images load: `createAuthedImages(transport)`. Without it the URLs are used as they are. */
    images?: AuthedImages | null
    title?: string
    /** What the photos show, for their alt text: `"<label>, photo <n>"`. */
    label?: string
    /** Shows the photos without adding, cover changes or deleting. */
    readonly?: boolean
    loading?: boolean
    /** Why the photos could not be loaded. */
    error?: string
    /** The files of the last `upload`, as far as the application got with them. */
    uploads?: readonly PhotoGalleryUpload[]
    /** A cover change or delete is running: the viewer's actions wait. */
    busy?: boolean
    /** Why the last cover change or delete failed; shown in the viewer. */
    actionError?: string
    /** The words: the header's actions, the empty row, the viewer's actions and its Delete question. */
    addLabel?: string
    cameraLabel?: string
    emptyText?: string
    addWord?: string
    coverWord?: string
    setCoverLabel?: string
    downloadLabel?: string
    deleteLabel?: string
    deleteTitle?: string
    deleteText?: string
  }>(),
  {
    cover: null,
    max: null,
    accept: PHOTO_ACCEPT,
    images: null,
    title: 'Photos',
    label: '',
    readonly: false,
    loading: false,
    error: '',
    uploads: () => [],
    busy: false,
    actionError: '',
    addLabel: 'Add photos',
    cameraLabel: 'Take a photo',
    emptyText: 'No photos yet',
    addWord: 'Add',
    coverWord: 'Cover',
    setCoverLabel: 'Set as cover',
    downloadLabel: 'Download',
    deleteLabel: 'Delete',
    deleteTitle: 'Delete this photo?',
    deleteText: 'It is removed from this record for good.',
  },
)
const emit = defineEmits<{
  /** Files to add, already filtered by `accept` and cut to the room `max` leaves. */
  upload: [files: File[]]
  /** The viewer's Delete, once it is confirmed. */
  delete: [photo: PhotoGalleryPhoto]
  'set-cover': [photo: PhotoGalleryPhoto]
}>()

const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const picker = ref<HTMLInputElement | null>(null)
const camera = ref<HTMLInputElement | null>(null)

const ordered = computed(() => {
  const at = props.photos.findIndex((photo) => photo.id === props.cover)
  if (at <= 0) return [...props.photos]
  return [props.photos[at]!, ...props.photos.slice(0, at), ...props.photos.slice(at + 1)]
})
const coverPhoto = computed(() => ordered.value[0] ?? null)
const others = computed(() => ordered.value.slice(1))
const room = computed(() =>
  props.max === null || props.max === undefined ? Infinity : Math.max(props.max - props.photos.length, 0),
)
const full = computed(() => room.value <= 0)
// Beside the cover (under it on a phone, three across), up to two more; the
// last one shown says how many more there are. Beside the cover they show
// whole like the cover; a phone's small strip crops them.
const shownOthers = computed(() => others.value.slice(0, isPhone.value ? 3 : 2))
const hidden = computed(() => others.value.length - shownOthers.value.length)

const uploading = computed(() => {
  const total = props.uploads.length
  if (!props.uploads.some((upload) => upload.state === 'queued' || upload.state === 'uploading')) return ''
  if (total < 2) return 'Uploading…'
  const active = props.uploads.findIndex((upload) => upload.state === 'uploading')
  const position = active >= 0 ? active + 1 : props.uploads.filter((upload) => upload.state !== 'queued').length + 1
  return `Uploading ${Math.min(position, total)} of ${total}…`
})
// No photos: the card is one line that adds the first.
const none = computed(() => !props.photos.length && !props.error && !(props.loading && !uploading.value))
const canAdd = computed(() => !props.readonly && !full.value && !uploading.value)
const coverSrc = useAuthedImage(() => props.images, () => coverPhoto.value?.thumbnailUrl)

// What this gallery refused of the last batch, then what the application
// reports back about the files it took.
const refused = ref<string[]>([])
const problems = computed(() => [
  ...refused.value,
  ...props.uploads
    .filter((upload) => upload.state === 'failed')
    .map((upload) => `${upload.name}: ${upload.error || 'could not be added'}`),
])

function photoLabel(photo: PhotoGalleryPhoto) {
  if (photo.alt) return photo.alt
  const place = ordered.value.indexOf(photo) + 1
  return props.label ? `${props.label}, photo ${place}` : `Photo ${place}`
}

function pick(input: HTMLInputElement | null) {
  if (canAdd.value) input?.click()
}

function onPicked(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = ''
  add(files)
}

function add(files: File[]) {
  if (!files.length || !canAdd.value) return
  const problemsNow: string[] = []
  const accepted: File[] = []
  for (const file of files) {
    if (matchesAccept(file, props.accept)) accepted.push(file)
    else problemsNow.push(`${file.name}: this kind of file can't be added.`)
  }
  if (accepted.length > room.value) {
    const left = room.value
    problemsNow.unshift(`Only ${left} more ${left === 1 ? 'photo fits' : 'photos fit'}.`)
  }
  refused.value = problemsNow
  const batch = accepted.slice(0, room.value)
  if (batch.length) emit('upload', batch)
}

// Photos dragged onto the card from the desktop — never one of the page's
// own photos nudged with the mouse.
trackInPageDrags()
const dragging = ref(false)
function onDragOver(event: DragEvent) {
  if (!event.dataTransfer || !isOutsideFileDrag(event) || !canAdd.value) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  dragging.value = true
}
function onDragLeave(event: DragEvent) {
  const card = event.currentTarget as HTMLElement | null
  if (!card?.contains(event.relatedTarget as Node | null)) dragging.value = false
}
function onDrop(event: DragEvent) {
  dragging.value = false
  if (!isOutsideFileDrag(event)) return
  const files = [...(event.dataTransfer?.files ?? [])]
  if (!files.length || !canAdd.value) return
  event.preventDefault()
  add(files)
}

// The viewer, by photo id: it stays on its photo while the order changes (a
// new cover) and closes when the photo goes.
const openId = ref<string | null>(null)
const openIndex = computed({
  get: () => {
    if (openId.value === null) return null
    const place = ordered.value.findIndex((photo) => photo.id === openId.value)
    return place < 0 ? null : place
  },
  set: (place) => {
    openId.value = place === null ? null : (ordered.value[place]?.id ?? null)
  },
})
const open = computed(() => (openIndex.value === null ? null : ordered.value[openIndex.value]))
watch(open, (photo) => {
  if (!photo && openId.value !== null) openId.value = null
})
const downloadError = ref('')
watch(openId, () => {
  downloadError.value = ''
})
const viewerError = computed(() => props.actionError || downloadError.value)

function sizeLine(photo: PhotoGalleryPhoto) {
  return [
    photo.width && photo.height ? `${photo.width}×${photo.height}` : '',
    photo.sizeBytes === null || photo.sizeBytes === undefined ? '' : formatBytes(photo.sizeBytes),
  ]
    .filter(Boolean)
    .join(' · ')
}

// The thumbnail is the viewer's preview; the original is held only while
// its photo is shown.
const viewerItems = computed<PhotoViewerItem[]>(() =>
  ordered.value.map((photo) => ({
    id: photo.id,
    previewUrl: photo.thumbnailUrl,
    originalUrl: photo.originalUrl,
    title: photo.name || photoLabel(photo),
    meta: [sizeLine(photo)].filter(Boolean),
    alt: photoLabel(photo),
  })),
)
const viewerActions = computed<PhotoViewerAction[]>(() => [
  {
    key: 'set-cover',
    label: props.setCoverLabel,
    icon: PhotoStarGlyph,
    hidden: props.readonly || !open.value || open.value === coverPhoto.value,
  },
  { key: 'download', label: props.downloadLabel, icon: PhotoDownloadGlyph },
  {
    key: 'delete',
    label: props.deleteLabel,
    icon: PhotoTrashGlyph,
    tone: 'danger',
    hidden: props.readonly,
    confirm: {
      title: props.deleteTitle,
      text: props.deleteText,
      confirmLabel: props.deleteLabel,
    },
  },
])

function show(photo: PhotoGalleryPhoto) {
  openId.value = photo.id
}

function onAction(key: string, item: PhotoViewerItem) {
  const photo = ordered.value.find((candidate) => candidate.id === item.id)
  if (!photo) return
  if (key === 'download') void download(photo)
  else if (props.busy) return
  else if (key === 'set-cover') emit('set-cover', photo)
  else if (key === 'delete') emit('delete', photo)
}

// Saves the original (the thumbnail without one) under the photo's name:
// through the image source, or fetched with the page's cookies.
async function download(photo: PhotoGalleryPhoto) {
  const url = photo.originalUrl || photo.thumbnailUrl
  downloadError.value = ''
  try {
    const blob = props.images
      ? await props.images.blob(url)
      : await fetch(url, { credentials: 'same-origin' }).then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.blob()
      })
    saveBlob(blob, photo.name || `photo-${photo.id}`)
  } catch {
    downloadError.value = 'The photo could not be downloaded.'
  }
}

function saveBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  link.hidden = true
  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    // The browser has taken the download by then; revoked at once, some drop it.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
  }
}
</script>

<style>
.ik-photo-gallery__input {
  display: none;
}

.ik-photo-gallery--drop {
  outline: 2px dashed var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

.ik-photo-gallery__grid {
  display: grid;
  grid-template-columns: minmax(0, 2.6fr) minmax(0, 1fr);
  gap: 10px;
}

.ik-photo-gallery__hero {
  position: relative;
  display: block;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface-inset);
  cursor: zoom-in;
}

@media (hover: hover) and (pointer: fine) {
  .ik-photo-gallery__hero:hover {
    border-color: var(--color-brand, var(--color-text-muted));
  }
}

.ik-photo-gallery__hero:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 60%, transparent);
  outline-offset: -2px;
}

.ik-photo-gallery__hero img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* Beside the cover the tiles share exactly its height: the strip is sized as
   if empty, so nothing in it can grow the row. The tiles' images are already
   out of the flow (PhotoThumb), so a tall portrait cannot either; this keeps
   the strip's height the cover's whatever a tile holds. */
.ik-photo-gallery__strip {
  display: grid;
  grid-auto-rows: minmax(0, 1fr);
  gap: 10px;
  min-height: 0;
  contain: size;
}

.ik-photo-gallery__strip > * {
  min-height: 0;
}

/* Two photos: side by side, the same size. */
.ik-photo-gallery__grid--pair {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ik-photo-gallery__grid--pair .ik-photo-gallery__strip {
  align-self: start;
  contain: none;
}

.ik-photo-gallery__grid--pair .ik-photo-gallery__strip > * {
  aspect-ratio: 4 / 3;
}

/* One photo: the photo alone across the card. */
.ik-photo-gallery__grid--single {
  grid-template-columns: minmax(0, 1fr);
}

.ik-photo-gallery__grid--single .ik-photo-gallery__hero {
  width: 100%;
  max-height: 360px;
  aspect-ratio: 16 / 10;
}

.ik-photo-gallery__uploading {
  margin: 10px 0 0;
  color: var(--color-text-muted);
  font-size: 13.5px;
}

.ik-photo-gallery__problem {
  display: block;
}

@media (max-width: 767px) {
  .ik-photo-gallery__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ik-photo-gallery__strip {
    grid-auto-rows: auto;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    contain: none;
  }

  .ik-photo-gallery__strip > * {
    aspect-ratio: 4 / 3;
  }

  .ik-photo-gallery__grid--pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ik-photo-gallery__grid--pair .ik-photo-gallery__strip {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
