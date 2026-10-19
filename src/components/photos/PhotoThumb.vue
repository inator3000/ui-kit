<script setup lang="ts">
import type { AuthedImages } from '../../composables/useAuthedImage'
import { useAuthedImage } from '../../composables/useAuthedImage'
import PhotoBackdrop from './PhotoBackdrop.vue'

// One small photo of the gallery's strip. `whole` shows all of it over a
// blurred copy instead of a cropped tile.
const props = withDefaults(
  defineProps<{ url: string; images?: AuthedImages | null; label: string; more?: number; whole?: boolean }>(),
  { images: null, more: 0, whole: false },
)
defineEmits<{ open: [] }>()
const src = useAuthedImage(() => props.images, () => props.url)
</script>

<template>
  <button
    type="button"
    class="inator-photo-thumb"
    :class="{ 'inator-photo-thumb--whole': whole }"
    :aria-label="`Open ${label}`"
    @click="$emit('open')"
  >
    <PhotoBackdrop v-if="src && whole" :src="src" />
    <img v-if="src" :src="src" alt="" draggable="false">
    <span v-if="more" class="inator-photo-thumb__more">+{{ more }}</span>
  </button>
</template>

<style scoped>
.inator-photo-thumb {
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
.inator-photo-thumb:hover {
  border-color: var(--color-brand);
}
/* Out of the flow: the tile's box never depends on the photo's shape. */
.inator-photo-thumb img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.inator-photo-thumb--whole img {
  object-fit: contain;
}
.inator-photo-thumb__more {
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
