<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { DownloadOutline, StarOutline, TrashOutline } from '@vicons/ionicons5'
import {
  Card, CardAction, CardContent, CardHeader, Icon, PhotoThumb, PhotoViewer, ToneChip, type PhotoViewerAction, type PhotoViewerItem,
} from '@inator/ui-kit/v2'
import { samplePhotos, type SamplePhoto } from './photoSamples'

// A Thing's Photos card (thinginator): the photos as tiles in the content,
// each a PhotoThumb (the whole photo, never cropped), and the viewer over them with the
// application's three actions: Set as cover (hidden on the cover),
// Download, and Delete, which asks first. The application maps its
// photos onto PhotoViewerItems and runs what the viewer emits.
const photos = ref<SamplePhoto[]>([])
const coverId = ref('p0')
onMounted(() => { photos.value = samplePhotos(6) })

const openIndex = ref<number | null>(null)
const open = computed(() => (openIndex.value === null ? null : photos.value[openIndex.value] ?? null))
const busy = ref(false)
const actionError = ref('')
const said = ref('')

const items = computed<PhotoViewerItem[]>(() => photos.value.map((photo, index) => ({
  id: photo.id,
  previewUrl: photo.thumbnailUrl,
  originalUrl: photo.originalUrl,
  title: photo.name,
  meta: [`${photo.width}×${photo.height} · ${(photo.sizeBytes / 1024 / 1024).toFixed(1)} MB`],
  alt: `Server shelf, photo ${index + 1}`,
})))

const actions = computed<PhotoViewerAction[]>(() => [
  { key: 'cover', label: 'Set as cover', icon: StarOutline, hidden: !open.value || open.value.id === coverId.value },
  { key: 'download', label: 'Download', icon: DownloadOutline },
  {
    key: 'delete',
    label: 'Delete',
    icon: TrashOutline,
    tone: 'danger',
    confirm: { title: 'Delete this photo?', text: 'It is removed from the server shelf for good.', confirmLabel: 'Delete' },
  },
])

async function onAction(key: string, item: PhotoViewerItem) {
  actionError.value = ''
  if (key === 'download') {
    said.value = `${item.title} would be downloaded`
    return
  }
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 600))
  if (key === 'cover') coverId.value = item.id
  if (key === 'delete') photos.value = photos.value.filter(photo => photo.id !== item.id)
  busy.value = false
  said.value = key === 'cover' ? `${item.title} is the cover now` : `${item.title} deleted`
}
</script>

<template>
  <div class="ex-photos">
    <Card>
      <CardHeader title="Photos">
        <template #actions>
          <CardAction label="Add photos" @click="said = 'The picker would open'">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </CardAction>
        </template>
      </CardHeader>
      <CardContent>
        <div class="ex-photos__grid">
          <PhotoThumb
            v-for="(photo, index) in photos"
            :key="photo.id"
            :url="photo.thumbnailUrl"
            :label="`Server shelf, photo ${index + 1}`"
            @open="openIndex = index"
          />
        </div>
      </CardContent>
    </Card>
    <p v-if="said" class="ex-photos__said">{{ said }}</p>

    <PhotoViewer
      v-model:index="openIndex"
      :items="items"
      :actions="actions"
      :busy="busy"
      :action-error="actionError"
      originals="open"
      label="Photos of the server shelf"
      @action="onAction"
    >
      <template #info="{ item }">
        <ToneChip v-if="item.id === coverId" tone="brand" compact>
          <template #leading><Icon :size="12"><StarOutline /></Icon></template>
          Cover
        </ToneChip>
      </template>
    </PhotoViewer>
  </div>
</template>

<style scoped>
.ex-photos__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.ex-photos__grid > * {
  aspect-ratio: 4 / 3;
}
.ex-photos__said {
  margin: 12px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}
</style>
