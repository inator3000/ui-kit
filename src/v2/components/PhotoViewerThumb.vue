<template>
  <button
    type="button"
    class="ik-photo-viewer__thumb"
    :class="{ 'ik-photo-viewer__thumb--current': current }"
    :aria-label="label"
    :aria-current="current ? 'true' : undefined"
    @click="emit('open')"
  >
    <img v-if="src" :src="src" alt="" draggable="false">
  </button>
</template>

<script setup lang="ts">
// One 56px square of the PhotoViewer's filmstrip, the whole photo fitted
// inside it, never cropped; the current one
// at full opacity with a 2px brand ring, the others dimmed to 62% (90% under
// the pointer).
import { useAuthedImage, type AuthedImages } from '../composables/useAuthedImage'

const props = withDefaults(defineProps<{
  url?: string | null
  images?: AuthedImages | null
  label: string
  current?: boolean
}>(), { url: null, images: null, current: false })
const emit = defineEmits<{ open: [] }>()

const src = useAuthedImage(() => props.images, () => props.url)
</script>

<style>
.ik-photo-viewer__thumb {
  flex: 0 0 auto;
  width: 56px;
  height: 56px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 8px;
  background: var(--color-surface-inset, rgba(255, 255, 255, .06));
  opacity: .62;
  cursor: pointer;
  transition: opacity .15s;
}

.ik-photo-viewer__thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

@media (hover: hover) and (pointer: fine) {
  .ik-photo-viewer__thumb:hover {
    opacity: .9;
  }
}

.ik-photo-viewer__thumb:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #fff) 80%, transparent);
  outline-offset: 2px;
}

.ik-photo-viewer__thumb--current {
  opacity: 1;
  box-shadow: 0 0 0 2px var(--color-brand, #fff);
}
</style>
