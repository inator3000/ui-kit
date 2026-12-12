<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { PhotoGallery, type PhotoGalleryPhoto, type PhotoGalleryUpload } from '@inator3000/ui-kit/v2'
import { samplePhotos } from './photoSamples'

// A recipe's photos (cookinator): the gallery card with the cover large
// and two more beside it, adding by picker, camera or a drop from the
// desktop, and the viewer with Set as cover, Download and Delete. The
// uploads here are pretend: each picked file is added after a moment,
// and the third of a batch fails to show how a failure is reported.
const photos = ref<PhotoGalleryPhoto[]>([])
const cover = ref<string | null>('g0')
const uploads = ref<PhotoGalleryUpload[]>([])
const busy = ref(false)
onMounted(() => { photos.value = samplePhotos(4, 'g') })

async function upload(files: File[]) {
  uploads.value = files.map(file => ({ name: file.name, state: 'queued' as const }))
  for (const [index, file] of files.entries()) {
    uploads.value = uploads.value.map((entry, place) => (place === index ? { ...entry, state: 'uploading' } : entry))
    await new Promise(resolve => setTimeout(resolve, 700))
    if (index === 2) {
      uploads.value = uploads.value.map((entry, place) => (place === index ? { ...entry, state: 'failed', error: 'The file is larger than 25 MB.' } : entry))
      continue
    }
    const url = URL.createObjectURL(file)
    photos.value = [...photos.value, { id: `u${Date.now()}-${index}`, thumbnailUrl: url, originalUrl: url, name: file.name, sizeBytes: file.size }]
    uploads.value = uploads.value.map((entry, place) => (place === index ? { ...entry, state: 'done' } : entry))
  }
}

async function run(change: () => void) {
  busy.value = true
  await new Promise(resolve => setTimeout(resolve, 500))
  change()
  busy.value = false
}
</script>

<template>
  <PhotoGallery
    :photos="photos"
    :cover="cover"
    :max="8"
    :uploads="uploads"
    :busy="busy"
    title="How it turned out"
    label="Borscht"
    @upload="upload"
    @set-cover="photo => run(() => { cover = photo.id })"
    @delete="photo => run(() => { photos = photos.filter(entry => entry.id !== photo.id) })"
  />
</template>
