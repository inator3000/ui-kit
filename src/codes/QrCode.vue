<template>
  <svg
    v-if="code"
    class="ik-qr"
    role="img"
    :aria-label="label"
    :viewBox="`0 0 ${side} ${side}`"
    shape-rendering="crispEdges"
    xmlns="http://www.w3.org/2000/svg"
  >
    <rect :width="side" :height="side" fill="#fff" />
    <path :d="path" fill="#000" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { qrMatrix, qrPath } from './qr'

// A QR code of `value`, drawn as an SVG that fills its box's width (square):
// black on white with its quiet zone whatever the theme, since a scanner
// reads dark modules on light. Sharp at any size and in print.
const props = withDefaults(defineProps<{
  value: string
  /** Its name for a screen reader. */
  label?: string
  /** The light margin, in modules; 4 is the standard's, 0 when the box has its own. */
  quiet?: number
}>(), { label: 'QR code', quiet: 4 })

const code = computed(() => (props.value ? qrMatrix(props.value) : null))
const side = computed(() => (code.value?.size ?? 0) + props.quiet * 2)
const path = computed(() => (code.value ? qrPath(code.value, props.quiet) : ''))
</script>

<style scoped>
.ik-qr {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
}
</style>
