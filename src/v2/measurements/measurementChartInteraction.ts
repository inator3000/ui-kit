import { computed, ref, type Ref } from 'vue'
import type { MeasurementChartGeometry } from './measurementChart'
import type { MeasurementDateRange } from './measurementTypes'
import { measurementDateKeyInTimeZone } from './measurementModel'

/** An entity's id (the root's `EntityId`; v2 says `string`). */
type EntityId = string

export interface UseMeasurementChartInteractionOptions {
  chart: Readonly<Ref<MeasurementChartGeometry>>
  chartSvg: Ref<SVGSVGElement | null>
  previewEventId: Ref<EntityId | null>
  pinnedEventId: Readonly<Ref<EntityId | null>>
  timeZone: Readonly<Ref<string>>
  applyRange: (range: MeasurementDateRange) => void
  pinEvent: (eventId: EntityId) => void
  resetSnapshot: () => void
}

/** Keep SVG pointer capture, brushing, preview, and click selection in one state machine. */
export function useMeasurementChartInteraction(options: UseMeasurementChartInteractionOptions) {
  const brushStartX = ref<number | null>(null)
  const brushCurrentX = ref<number | null>(null)
  const brushPointerId = ref<number | null>(null)
  const brushMoved = ref(false)
  let suppressNextChartClick = false

  function chartPointerX(event: PointerEvent | MouseEvent) {
    const svg = event.currentTarget as SVGSVGElement
    const bounds = svg.getBoundingClientRect()
    if (!bounds.width) return null
    return ((event.clientX - bounds.left) / bounds.width) * options.chart.value.width
  }

  function beginBrush(event: PointerEvent) {
    if (event.button !== 0 || options.chart.value.maxTime <= options.chart.value.minTime) return
    const x = chartPointerX(event)
    const plot = options.chart.value.plot
    if (x === null || x < plot.left || x > plot.right) return
    brushPointerId.value = event.pointerId
    brushStartX.value = x
    brushCurrentX.value = x
    brushMoved.value = false
    options.chartSvg.value?.setPointerCapture?.(event.pointerId)
  }

  function updateBrush(event: PointerEvent) {
    if (brushPointerId.value !== event.pointerId || brushStartX.value === null) {
      previewAt(event)
      return
    }
    const x = chartPointerX(event)
    if (x === null) return
    const plot = options.chart.value.plot
    brushCurrentX.value = Math.max(plot.left, Math.min(plot.right, x))
    brushMoved.value = Math.abs(brushCurrentX.value - brushStartX.value) >= 6
    if (brushMoved.value) {
      options.previewEventId.value = null
      event.preventDefault()
    }
  }

  function finishBrush(event: PointerEvent) {
    if (
      brushPointerId.value !== event.pointerId
      || brushStartX.value === null
      || brushCurrentX.value === null
    ) return
    const chart = options.chart.value
    const start = Math.max(chart.plot.left, Math.min(chart.plot.right, brushStartX.value))
    const end = Math.max(chart.plot.left, Math.min(chart.plot.right, brushCurrentX.value))
    const moved = brushMoved.value && Math.abs(end - start) >= 8
    options.chartSvg.value?.releasePointerCapture?.(event.pointerId)
    clearBrush()
    if (!moved) return

    const plotWidth = chart.plot.right - chart.plot.left
    const domain = chart.maxTime - chart.minTime
    const fromTime = chart.minTime + ((Math.min(start, end) - chart.plot.left) / plotWidth) * domain
    const toTime = chart.minTime + ((Math.max(start, end) - chart.plot.left) / plotWidth) * domain
    options.applyRange({
      dateFrom: measurementDateKeyInTimeZone(new Date(fromTime), options.timeZone.value),
      dateTo: measurementDateKeyInTimeZone(new Date(toTime), options.timeZone.value),
      preset: 'custom',
    })
    suppressNextChartClick = true
    setTimeout(() => { suppressNextChartClick = false }, 0)
  }

  function clearBrush() {
    brushPointerId.value = null
    brushStartX.value = null
    brushCurrentX.value = null
    brushMoved.value = false
  }

  function cancelBrush(event: PointerEvent) {
    if (brushPointerId.value !== event.pointerId) return
    clearBrush()
  }

  const brushOverlay = computed(() => {
    if (!brushMoved.value || brushStartX.value === null || brushCurrentX.value === null) return null
    return {
      x: Math.min(brushStartX.value, brushCurrentX.value),
      width: Math.abs(brushCurrentX.value - brushStartX.value),
    }
  })

  function eventIdAt(event: PointerEvent | MouseEvent) {
    const svg = event.currentTarget as SVGSVGElement
    const bounds = svg.getBoundingClientRect()
    const points = options.chart.value.series.flatMap((series) => series.points)
    if (!bounds.width || !points.length) return null
    const pointerX = ((event.clientX - bounds.left) / bounds.width) * options.chart.value.width
    return points.reduce((nearest, point) => (
      Math.abs(point.x - pointerX) < Math.abs(nearest.x - pointerX) ? point : nearest
    )).eventId
  }

  function previewAt(event: PointerEvent) {
    if (event.pointerType === 'touch' || options.pinnedEventId.value !== null) return
    options.previewEventId.value = eventIdAt(event)
  }

  function pinAt(event: MouseEvent) {
    if (suppressNextChartClick) return
    if (options.pinnedEventId.value !== null) {
      options.resetSnapshot()
      return
    }
    const eventId = eventIdAt(event)
    if (eventId === null) return
    options.pinEvent(eventId)
    options.previewEventId.value = null
  }

  function clearPreview() {
    options.previewEventId.value = null
  }

  return {
    beginBrush,
    brushOverlay,
    cancelBrush,
    clearPreview,
    finishBrush,
    pinAt,
    updateBrush,
  }
}
