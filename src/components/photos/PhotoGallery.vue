<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NIcon } from 'naive-ui'
import {
  AddOutline,
  CameraOutline,
  DownloadOutline,
  ImagesOutline,
  StarOutline,
  TrashOutline,
} from '@vicons/ionicons5'
import CardAction from '../CardAction.vue'
import InlineNotice from '../InlineNotice.vue'
import LoadingState from '../LoadingState.vue'
import PageCard from '../PageCard.vue'
import SectionHeader from '../SectionHeader.vue'
import ToneChip from '../ToneChip.vue'
import { INATOR_MOBILE_BREAKPOINT } from '../../constants'
import { useMediaQuery } from '../../composables/useMediaQuery'
import { useAuthedImage, type AuthedImages } from '../../composables/useAuthedImage'
import { downloadBlob } from '../../runtime/download'
import { formatBytes } from '../../runtime/numbers'
import type { EntityId } from '../../types'
import { isOutsideFileDrag, matchesAccept, PHOTO_ACCEPT, trackInPageDrags } from './files'
import PhotoBackdrop from './PhotoBackdrop.vue'
import PhotoThumb from './PhotoThumb.vue'
import PhotoViewer from './PhotoViewer.vue'
import type { PhotoGalleryPhoto, PhotoGalleryUpload, PhotoViewerAction, PhotoViewerItem } from './types'

// The photos of one record as a card: the cover large, up to two more beside
// it (three under it on a phone), the kit's PhotoViewer to page through them, and adding
// by picker, camera or a drop from outside the page. The application owns the
// requests: it hands the photos in and runs the upload, delete and cover
// changes the gallery emits, reporting progress back through `uploads`,
// `busy` and `action-error`.
const props = withDefaults(
  defineProps<{
    photos: readonly PhotoGalleryPhoto[]
    /** The cover's id; the first photo when it is unset or not among `photos`. */
    cover?: EntityId | null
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
  },
)
const emit = defineEmits<{
  /** Files to add, already filtered by `accept` and cut to the room `max` leaves. */
  upload: [files: File[]]
  /** The viewer's Delete, once it is confirmed. */
  delete: [photo: PhotoGalleryPhoto]
  'set-cover': [photo: PhotoGalleryPhoto]
}>()

const isMobile = useMediaQuery(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`)
const picker = ref<HTMLInputElement | null>(null)
const camera = ref<HTMLInputElement | null>(null)

const ordered = computed(() => {
  const index = props.photos.findIndex((photo) => photo.id === props.cover)
  if (index <= 0) return [...props.photos]
  return [props.photos[index], ...props.photos.slice(0, index), ...props.photos.slice(index + 1)]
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
const shown = computed(() => others.value.slice(0, isMobile.value ? 3 : 2))
const hidden = computed(() => others.value.length - shown.value.length)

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

// Photos dragged onto the card from the desktop — never one of the page's own
// photos nudged with the mouse.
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
const openId = ref<EntityId | null>(null)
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
// its photo is shown, as the lightbox did.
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
    label: 'Set as cover',
    icon: StarOutline,
    hidden: props.readonly || !open.value || open.value === coverPhoto.value,
  },
  { key: 'download', label: 'Download', icon: DownloadOutline },
  {
    key: 'delete',
    label: 'Delete',
    icon: TrashOutline,
    tone: 'danger',
    hidden: props.readonly,
    confirm: {
      title: 'Delete this photo?',
      text: 'It is removed from this record for good.',
      confirmLabel: 'Delete',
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
    downloadBlob(blob, photo.name || `photo-${photo.id}`)
  } catch {
    downloadError.value = 'The photo could not be downloaded.'
  }
}
</script>

<template>
  <PageCard
    :flush="none"
    class="inator-photo-gallery"
    :class="{ 'inator-photo-gallery--drop': dragging }"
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
        class="inator-photo-gallery__input"
        data-photo-input="picker"
        @change="onPicked"
      >
      <input
        ref="camera"
        type="file"
        accept="image/*"
        capture="environment"
        class="inator-photo-gallery__input"
        data-photo-input="camera"
        @change="onPicked"
      >
    </template>

    <div
      v-if="none"
      class="inator-photo-gallery__none"
      :class="{ 'inator-photo-gallery__none--camera': isMobile && !readonly }"
    >
      <component
        :is="readonly ? 'div' : 'button'"
        :type="readonly ? undefined : 'button'"
        class="inator-photo-gallery__none-add"
        :disabled="readonly ? undefined : !canAdd"
        @click="readonly ? undefined : pick(picker)"
      >
        <span class="inator-photo-gallery__none-icon"
          ><n-icon aria-hidden="true" :size="18"><ImagesOutline /></n-icon></span
        >
        <span class="inator-photo-gallery__line">
          <template v-if="uploading">{{ uploading }}</template>
          <template v-else
            ><span class="inator-photo-gallery__strong">No photos yet</span
            ><template v-if="!readonly"
              ><span class="inator-photo-gallery__dim"> · </span
              ><span class="inator-photo-gallery__brand">Add</span></template
            ></template
          >
        </span>
      </component>
      <CardAction
        v-if="isMobile && !readonly"
        label="Take a photo"
        :icon="CameraOutline"
        :disabled="!canAdd"
        @click="pick(camera)"
      />
    </div>

    <template v-else>
      <SectionHeader :title="title" :hint="photos.length ? String(photos.length) : ''" size="sm">
        <template v-if="!readonly" #actions>
          <CardAction
            v-if="isMobile"
            label="Take a photo"
            :icon="CameraOutline"
            :disabled="!canAdd"
            @click="pick(camera)"
          />
          <CardAction label="Add photos" :icon="AddOutline" :disabled="!canAdd" @click="pick(picker)" />
        </template>
      </SectionHeader>
      <div class="inator-page-card__body">
        <LoadingState v-if="loading && !photos.length" size="compact" />
        <InlineNotice v-else-if="error" tone="error">{{ error }}</InlineNotice>
        <div
          v-else-if="coverPhoto"
          class="inator-photo-gallery__grid"
          :class="{
            'inator-photo-gallery__grid--single': !others.length,
            'inator-photo-gallery__grid--pair': others.length === 1,
          }"
        >
          <button type="button" class="inator-photo-gallery__hero" @click="show(coverPhoto)">
            <template v-if="coverSrc">
              <PhotoBackdrop :src="coverSrc" />
              <img :src="coverSrc" :alt="photoLabel(coverPhoto)" draggable="false">
            </template>
          </button>
          <div v-if="shown.length" class="inator-photo-gallery__strip">
            <PhotoThumb
              v-for="(photo, index) in shown"
              :key="photo.id"
              :url="photo.thumbnailUrl"
              :images="images"
              :label="photoLabel(photo)"
              :more="index === shown.length - 1 && hidden > 0 ? hidden : 0"
              :whole="others.length === 1 || !isMobile"
              @open="show(photo)"
            />
          </div>
        </div>
        <p v-if="uploading" class="inator-photo-gallery__uploading">{{ uploading }}</p>
      </div>
    </template>
    <div v-if="problems.length" :class="none ? 'inator-photo-gallery__inset' : 'inator-photo-gallery__problems'">
      <InlineNotice tone="error">
        <span v-for="problem in problems" :key="problem" class="inator-photo-gallery__problem">{{ problem }}</span>
      </InlineNotice>
    </div>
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
          <template #leading
            ><n-icon aria-hidden="true" :size="12"><StarOutline /></n-icon></template
          >
          Cover
        </ToneChip>
      </template>
    </PhotoViewer>
  </PageCard>
</template>

<style scoped>
.inator-photo-gallery__input {
  display: none;
}
.inator-photo-gallery__grid {
  display: grid;
  grid-template-columns: minmax(0, 2.6fr) minmax(0, 1fr);
  gap: 10px;
}
.inator-photo-gallery__hero {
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
.inator-photo-gallery__hero img {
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
.inator-photo-gallery__strip {
  display: grid;
  grid-auto-rows: minmax(0, 1fr);
  gap: 10px;
  min-height: 0;
  contain: size;
}
.inator-photo-gallery__strip > * {
  min-height: 0;
}
/* Two photos: side by side, the same size. */
.inator-photo-gallery__grid--pair {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.inator-photo-gallery__grid--pair .inator-photo-gallery__strip {
  align-self: start;
  contain: none;
}
.inator-photo-gallery__grid--pair .inator-photo-gallery__strip > * {
  aspect-ratio: 4 / 3;
}
/* One photo: the photo alone across the card. */
.inator-photo-gallery__grid--single {
  grid-template-columns: minmax(0, 1fr);
}
.inator-photo-gallery__grid--single .inator-photo-gallery__hero {
  aspect-ratio: 16 / 10;
  max-height: 360px;
  width: 100%;
}
.inator-photo-gallery__uploading {
  margin: 10px 0 0;
  font-size: 13.5px;
  color: var(--color-text-muted);
}
/* No photos: one line, the whole of it adds the first. */
.inator-photo-gallery__none {
  display: flex;
  align-items: center;
  gap: 8px;
}
.inator-photo-gallery__none--camera {
  padding-right: 12px;
}
.inator-photo-gallery__none-add {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: 56px;
  padding: 10px var(--inator-page-card-padding, 20px);
  border: 0;
  border-radius: inherit;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 14px;
  text-align: left;
}
button.inator-photo-gallery__none-add {
  cursor: pointer;
}
.inator-photo-gallery__none-add:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand) 45%, transparent);
  outline-offset: -2px;
}
button.inator-photo-gallery__none-add:disabled {
  cursor: default;
}
.inator-photo-gallery__none-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px dashed var(--color-border-strong);
  border-radius: 9px;
  color: var(--color-text-muted);
}
button.inator-photo-gallery__none-add:hover:not(:disabled) .inator-photo-gallery__none-icon,
.inator-photo-gallery--drop .inator-photo-gallery__none-icon {
  border-color: var(--color-brand);
  color: var(--color-brand);
}
.inator-photo-gallery__line {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.inator-photo-gallery__strong {
  font-weight: 600;
  color: var(--color-text-strong);
}
.inator-photo-gallery__dim {
  color: var(--color-text-dim);
}
.inator-photo-gallery__brand {
  color: var(--color-brand);
}
.inator-photo-gallery--drop {
  outline: 2px dashed var(--color-brand);
  outline-offset: -2px;
}
.inator-photo-gallery__inset {
  padding: var(--inator-page-card-content-gap, 14px) var(--inator-page-card-padding, 20px);
}
.inator-photo-gallery__problems {
  margin-top: 10px;
}
.inator-photo-gallery__problem {
  display: block;
}
@media (max-width: 767px) {
  .inator-photo-gallery__grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .inator-photo-gallery__strip {
    grid-auto-rows: auto;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    contain: none;
  }
  .inator-photo-gallery__strip > * {
    aspect-ratio: 4 / 3;
  }
  .inator-photo-gallery__grid--pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .inator-photo-gallery__grid--pair .inator-photo-gallery__strip {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
