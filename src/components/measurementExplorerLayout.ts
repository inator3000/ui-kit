import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  watch,
  type Ref,
  type WatchSource,
} from 'vue'

interface MeasurementExplorerLayoutOptions {
  chartSvg: Ref<SVGSVGElement | null>
  chartWidth: Ref<number>
  selectedChartSummary: WatchSource<string>
  selectionValueEl: Ref<HTMLElement | null>
  selectionValueOverflowing: Ref<boolean>
}

/** Keep chart and summary geometry synchronized with their rendered elements. */
export function useMeasurementExplorerLayout({
  chartSvg,
  chartWidth,
  selectedChartSummary,
  selectionValueEl,
  selectionValueOverflowing,
}: MeasurementExplorerLayoutOptions): void {
  let chartObserver: ResizeObserver | null = null
  let selectionValueObserver: ResizeObserver | null = null

  const updateChartWidth = () => {
    const width = chartSvg.value?.getBoundingClientRect().width
    if (width && Math.abs(width - chartWidth.value) >= 1) {
      chartWidth.value = Math.round(width)
    }
  }
  const updateSelectionValueOverflow = () => {
    const element = selectionValueEl.value
    selectionValueOverflowing.value = Boolean(
      element && element.scrollWidth > element.clientWidth + 1,
    )
  }

  onMounted(() => {
    // jsdom has no ResizeObserver: measure once, then follow no resize.
    if (typeof ResizeObserver === 'function') {
      chartObserver = new ResizeObserver(updateChartWidth)
      if (chartSvg.value) chartObserver.observe(chartSvg.value)
      selectionValueObserver = new ResizeObserver(updateSelectionValueOverflow)
      if (selectionValueEl.value) selectionValueObserver.observe(selectionValueEl.value)
    }
    updateChartWidth()
    updateSelectionValueOverflow()
  })
  onBeforeUnmount(() => {
    chartObserver?.disconnect()
    selectionValueObserver?.disconnect()
  })
  watch(chartSvg, (svg, previous) => {
    if (previous) chartObserver?.unobserve(previous)
    if (svg) chartObserver?.observe(svg)
    updateChartWidth()
  })
  watch(selectionValueEl, (element, previous) => {
    if (previous) selectionValueObserver?.unobserve(previous)
    if (element) selectionValueObserver?.observe(element)
    void nextTick(updateSelectionValueOverflow)
  })
  watch(selectedChartSummary, () => {
    void nextTick(updateSelectionValueOverflow)
  }, { flush: 'post' })
}
