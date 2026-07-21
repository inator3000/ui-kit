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

const viewWidth = computed(() => Number.isFinite(props.width) && props.width > 0 ? props.width : 110)
const viewHeight = computed(() => Number.isFinite(props.height) && props.height > 0 ? props.height : 28)
const safeStrokeWidth = computed(() => Number.isFinite(props.strokeWidth) && props.strokeWidth > 0 ? props.strokeWidth : 1.5)
const endpointRadius = computed(() => Math.max(2, safeStrokeWidth.value * 1.45))
const finiteValues = computed(() => props.values.filter(value => Number.isFinite(value)))

const points = computed<[number, number][]>(() => {
  const values = finiteValues.value
  if (values.length === 0) return []

  const padding = Math.max(endpointRadius.value, safeStrokeWidth.value)
  const drawableWidth = Math.max(0, viewWidth.value - padding * 2)
  const drawableHeight = Math.max(0, viewHeight.value - padding * 2)
  const min = Math.min(...values, ...(props.includeZero ? [0] : []))
  const max = Math.max(...values, ...(props.includeZero ? [0] : []))
  const range = max - min

  if (values.length === 1) {
    const y = viewHeight.value / 2
    return [[padding, y], [viewWidth.value - padding, y]]
  }

  return values.map((value, index) => {
    const x = padding + (drawableWidth * index) / (values.length - 1)
    const y = range === 0
      ? viewHeight.value / 2
      : padding + drawableHeight - ((value - min) / range) * drawableHeight
    return [x, y]
  })
})

const linePath = computed(() => points.value
  .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`)
  .join(' '))

const areaPath = computed(() => {
  if (!linePath.value || points.value.length === 0) return ''
  const first = points.value[0]
  const last = points.value.at(-1)
  if (!first || !last) return ''
  return `${linePath.value} L${last[0].toFixed(2)},${viewHeight.value} L${first[0].toFixed(2)},${viewHeight.value} Z`
})

const lastPoint = computed<[number, number] | null>(() => points.value.at(-1) ?? null)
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
