<template>
  <svg
    class="inator-sparkline"
    :viewBox="`0 0 ${viewWidth} ${viewHeight}`"
    preserveAspectRatio="none"
    :style="{ height: `${viewHeight}px` }"
    :role="ariaLabel ? 'img' : undefined"
    :aria-label="ariaLabel || undefined"
    :aria-hidden="ariaLabel ? undefined : 'true'"
  >
    <path
      v-if="showArea && areaPath"
      class="inator-sparkline__area"
      :d="areaPath"
      :fill="fill"
      :fill-opacity="fillOpacity"
    />
    <path
      v-if="linePath"
      class="inator-sparkline__line"
      :d="linePath"
      fill="none"
      :stroke="stroke"
      :stroke-width="safeStrokeWidth"
      stroke-linecap="round"
      stroke-linejoin="round"
      vector-effect="non-scaling-stroke"
    />
    <circle
      v-if="lastPoint"
      class="inator-sparkline__endpoint"
      :cx="lastPoint[0]"
      :cy="lastPoint[1]"
      :r="endpointRadius"
      :fill="stroke"
      vector-effect="non-scaling-stroke"
    />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { sparklineGeometry } from '../v2/components/sparkline'

const props = withDefaults(defineProps<{
  values: number[]
  width?: number
  height?: number
  stroke?: string
  fill?: string
  showArea?: boolean
  includeZero?: boolean
  fillOpacity?: number
  strokeWidth?: number
  ariaLabel?: string
}>(), {
  width: 110,
  height: 28,
  stroke: 'currentColor',
  fill: 'currentColor',
  showArea: true,
  includeZero: true,
  fillOpacity: .1,
  strokeWidth: 1.5,
  ariaLabel: '',
})

// The geometry is v2's (`src/v2/components/sparkline.ts`), one copy for both.
const geometry = computed(() => sparklineGeometry(props.values, {
  width: props.width,
  height: props.height,
  strokeWidth: props.strokeWidth,
  includeZero: props.includeZero,
}))
const viewWidth = computed(() => geometry.value.viewWidth)
const viewHeight = computed(() => geometry.value.viewHeight)
const safeStrokeWidth = computed(() => geometry.value.strokeWidth)
const endpointRadius = computed(() => geometry.value.endpointRadius)
const linePath = computed(() => geometry.value.linePath)
const areaPath = computed(() => geometry.value.areaPath)
const lastPoint = computed(() => geometry.value.lastPoint)
</script>

<style>
.inator-sparkline {
  display: block;
  width: 100%;
  max-width: 100%;
  overflow: visible;
}

.inator-sparkline__endpoint { opacity: var(--inator-sparkline-endpoint-opacity, 1); }
</style>
