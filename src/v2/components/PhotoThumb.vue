<template>
  <button
    type="button"
    class="ik-photo-thumb"
    :class="{ 'ik-photo-thumb--whole': whole }"
    :aria-label="`Open ${label}`"
    @click="emit('open')"
  >
    <PhotoBackdrop v-if="src && whole" :src="src" />
    <img v-if="src" :src="src" alt="" draggable="false">
    <span v-if="more" class="ik-photo-thumb__more">+{{ more }}</span>
  </button>
</template>

<script setup lang="ts">
// One small photo in a row or a grid, a button that opens it: the kit's
// inset surface under a 1px border on a 10px radius, the brand border under
// the pointer, the brand ring on keyboard focus. The image is out of the
// flow, so the tile's box is its parent's to size (an aspect ratio, a grid
// row): cropped to fill it, or with `whole` shown entire over a blurred
// copy of itself. `more` writes "+n" over it for the photos a strip does
// not show. Loaded through `images` when the API wants its credentials.
import PhotoBackdrop from './PhotoBackdrop.vue'
import { useAuthedImage, type AuthedImages } from '../composables/useAuthedImage'

const props = withDefaults(defineProps<{
  url: string
  /** How the image loads: `createAuthedImages(transport)`. Without it the URL is used as it is. */
  images?: AuthedImages | null
  /** What the photo shows, for the button's name: "Open <label>". */
  label: string
  /** How many more photos stand behind this one: "+n" over it. */
  more?: number
  /** The whole photo over a blurred copy of itself instead of a cropped tile. */
  whole?: boolean
}>(), { images: null, more: 0, whole: false })
const emit = defineEmits<{ open: [] }>()

const src = useAuthedImage(() => props.images, () => props.url)
</script>

<style>
.ik-photo-thumb {
  position: relative;
  display: block;
  min-height: 0;
  overflow: hidden;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface-inset);
  cursor: zoom-in;
}

@media (hover: hover) and (pointer: fine) {
  .ik-photo-thumb:hover {
    border-color: var(--color-brand, var(--color-text-muted));
  }
}

.ik-photo-thumb:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 60%, transparent);
  outline-offset: -2px;
}

/* Out of the flow: the tile's box never depends on the photo's shape. */
.ik-photo-thumb img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ik-photo-thumb--whole img {
  object-fit: contain;
}

.ik-photo-thumb__more {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--color-surface-0) 55%, transparent);
  color: var(--color-text-strong);
  font-size: 18px;
  font-weight: 700;
}
</style>
