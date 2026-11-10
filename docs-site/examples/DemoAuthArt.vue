<script setup lang="ts">
// An application's own backdrop art, as it would draw it for AuthBackdrop:
// a field of keys and locks (`field`), or thin lines across the page
// (`lines`, a network; `trace`, a pulse). Strokes in currentColor, the brand.
defineProps<{ art: 'field' | 'lines' | 'trace' }>()

const glyphs = [
  'M10 44a10 10 0 1 0 20 0a10 10 0 1 0-20 0 M27 37 54 10 M46 18l6 6 M39 25l5 5',
  'M18 28v-6a14 14 0 0 1 28 0v6 M14 28h36v26H14z M32 38v8',
  'M32 60S14 42 14 28a18 18 0 0 1 36 0c0 14-18 32-18 32z M25 28a7 7 0 1 0 14 0a7 7 0 1 0-14 0',
]
const cells = Array.from({ length: 30 }, (_, index) => glyphs[(index * 2 + Math.floor(index / 6)) % glyphs.length])
</script>

<template>
  <div v-if="art === 'field'" class="demo-art-field">
    <svg v-for="(d, index) in cells" :key="index" viewBox="0 0 64 64" aria-hidden="true"><path :d="d" /></svg>
  </div>
  <svg v-else class="demo-art-lines" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
    <template v-if="art === 'lines'">
      <path d="M60 170 320 305 520 150 770 340 1010 150 1370 270 M120 720 350 570 590 730 820 560 1110 720 1350 545 M320 305 350 570M520 150 590 730M770 340 820 560M1010 150 1110 720" />
      <circle v-for="([cx, cy], index) in [[320, 305], [520, 150], [770, 340], [1010, 150], [350, 570], [590, 730], [820, 560], [1110, 720]]" :key="index" :cx="cx" :cy="cy" r="9" />
    </template>
    <path v-else d="M0 492h300l38-48 42 97 48-168 54 119h222l42-61 47 110 51-190 55 141h541" />
  </svg>
</template>

<style scoped>
.demo-art-field { display: grid; grid-template-columns: repeat(6, 1fr); grid-template-rows: repeat(5, 1fr); place-items: center; }
.demo-art-field svg { width: 64%; max-width: 96px; aspect-ratio: 1; fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.demo-art-lines { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 3; vector-effect: non-scaling-stroke; }
.demo-art-lines circle { fill: var(--color-bg, var(--color-surface-0)); }
@media (max-width: 640px) { .demo-art-field { grid-template-columns: repeat(4, 1fr); } }
</style>
