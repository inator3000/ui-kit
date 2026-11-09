<template>
  <span class="ik-photo-backdrop" :style="style" aria-hidden="true" />
</template>

<script setup lang="ts">
// Fills the room a whole (uncropped) photo leaves in its frame with a
// blurred, darkened copy of itself: the frame clips it and the photo sits
// on top, so it goes first inside a positioned parent with `overflow:
// hidden`. It overshoots the frame by 48px on every side, since the blur
// fades towards transparent at its edges.
import { computed } from 'vue'

const props = defineProps<{ src: string }>()
const style = computed(() => ({ backgroundImage: `url(${JSON.stringify(props.src)})` }))
</script>

<style>
.ik-photo-backdrop {
  position: absolute;
  inset: -48px;
  background-position: center;
  background-size: cover;
  filter: blur(24px) brightness(0.5);
  pointer-events: none;
}
</style>
