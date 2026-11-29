import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type ComputedRef,
  type Ref,
} from 'vue'
import { openDialogs } from './useDialog'

export interface PullToRefreshGestureOptions {
  root: Readonly<Ref<HTMLElement | null>>
  disabled: () => boolean
  scrollTarget: () => HTMLElement | null | undefined
  threshold: () => number
  maxDistance: () => number
  debug: () => boolean
  onRefresh: () => void
}

export interface PullToRefreshGesture {
  pullDistance: Readonly<Ref<number>>
  dragging: Readonly<Ref<boolean>>
  refreshing: Readonly<Ref<boolean>>
  debugEnabled: Readonly<Ref<boolean>>
  debugLines: Readonly<Ref<readonly string[]>>
  progress: ComputedRef<number>
  ready: ComputedRef<boolean>
  indicatorVisible: ComputedRef<boolean>
}

const PULL_RESISTANCE = 0.86

export function usePullToRefreshGesture(
  options: PullToRefreshGestureOptions,
): PullToRefreshGesture {
  const startX = ref(0)
  const startY = ref(0)
  const rawPullDistance = ref(0)
  const pullDistance = ref(0)
  const peakRawPullDistance = ref(0)
  const peakPullDistance = ref(0)
  const tracking = ref(false)
  const dragging = ref(false)
  const hasPulled = ref(false)
  const refreshing = ref(false)
  const debugEnabled = ref(false)
  const debugLines = ref<string[]>([])
  let scrollContainer: HTMLElement | null = null
  let touchStartListening = false

  const progress = computed(() => Math.min(1, pullDistance.value / options.threshold()))
  const ready = computed(() => pullDistance.value >= options.threshold())
  const indicatorVisible = computed(() => refreshing.value || pullDistance.value > 0)

  function isInteractiveTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false
    return Boolean(
      target.closest('input, textarea, select, button, [contenteditable="true"], .n-slider'),
    )
  }

  function findNestedScrollableTarget(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof HTMLElement)) return null

    const explicitIgnore = target.closest('[data-pull-refresh-ignore], .n-data-table, .n-scrollbar')
    if (explicitIgnore instanceof HTMLElement) return explicitIgnore

    const boundary = options.scrollTarget() ?? options.root.value
    let element: HTMLElement | null = target
    while (element && element !== boundary && element !== document.body) {
      const style = window.getComputedStyle(element)
      const canScrollX = /(auto|scroll|overlay)/.test(style.overflowX)
        && element.scrollWidth > element.clientWidth + 1
      const canScrollY = /(auto|scroll|overlay)/.test(style.overflowY)
        && element.scrollHeight > element.clientHeight + 1
      if (canScrollX || canScrollY) return element
      element = element.parentElement
    }
    return null
  }

  function describeTarget(target: EventTarget | null): string {
    if (!(target instanceof HTMLElement)) return String(target)
    const tag = target.tagName.toLowerCase()
    const id = target.id ? `#${target.id}` : ''
    const className = String(target.className || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .join('.')
    return `${tag}${id}${className ? `.${className}` : ''}`
  }

  function debugLog(message: string): void {
    if (!debugEnabled.value) return
    debugLines.value = [
      ...debugLines.value.slice(-7),
      `${new Date().toLocaleTimeString()} ${message}`,
    ]
  }

  function findScrollContainer(): HTMLElement {
    const explicit = options.scrollTarget()
    if (explicit) return explicit

    let element = options.root.value?.parentElement ?? null
    while (element && element !== document.body) {
      const overflowY = window.getComputedStyle(element).overflowY
      if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
        return element
      }
      element = element.parentElement
    }
    return (document.scrollingElement as HTMLElement | null) ?? document.documentElement
  }

  function getScrollTop(element: HTMLElement | null): number {
    if (!element || element === document.documentElement || element === document.body) {
      return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0
    }
    return element.scrollTop
  }

  function resetPull(): void {
    tracking.value = false
    dragging.value = false
    hasPulled.value = false
    rawPullDistance.value = 0
    pullDistance.value = 0
    peakRawPullDistance.value = 0
    peakPullDistance.value = 0
  }

  function rearmPull(touch: Touch): void {
    startX.value = touch.clientX
    startY.value = touch.clientY
    dragging.value = false
    rawPullDistance.value = 0
    pullDistance.value = 0
    peakRawPullDistance.value = 0
    peakPullDistance.value = 0
  }

  function beginRefresh(): void {
    if (refreshing.value) return

    debugLog('refresh: emit')
    refreshing.value = true
    tracking.value = false
    dragging.value = false
    rawPullDistance.value = options.threshold()
    pullDistance.value = options.threshold()
    peakRawPullDistance.value = options.threshold()
    peakPullDistance.value = options.threshold()
    options.onRefresh()
  }

  function isInsidePullArea(target: EventTarget | null): boolean {
    if (!(target instanceof Node)) return false
    // A sheet (any open dialog) is over the page, even one the app renders
    // inside the pane (its Settings): a pull in it is not the page's.
    if (openDialogs.length) return false
    return Boolean(options.root.value?.contains(target) || options.scrollTarget()?.contains(target))
  }

  function onTouchStart(event: TouchEvent): void {
    tracking.value = false
    const inside = isInsidePullArea(event.target)
    const interactive = isInteractiveTarget(event.target)
    const nestedScrollable = findNestedScrollableTarget(event.target)
    debugLog(
      `start target=${describeTarget(event.target)} touches=${event.touches.length} `
      + `inside=${inside} interactive=${interactive} nested=${describeTarget(nestedScrollable)}`,
    )
    if (
      options.disabled()
      || refreshing.value
      || event.touches.length !== 1
      || interactive
      || nestedScrollable
      || !inside
    ) {
      debugLog(`start: ignored disabled=${options.disabled()} refreshing=${refreshing.value}`)
      return
    }

    scrollContainer = findScrollContainer()
    const scrollTop = getScrollTop(scrollContainer)
    if (scrollTop > 0) {
      debugLog(`start: ignored scrollTop=${Math.round(scrollTop)}`)
      return
    }

    startX.value = event.touches[0].clientX
    startY.value = event.touches[0].clientY
    tracking.value = true
    dragging.value = false
    hasPulled.value = false
    rawPullDistance.value = 0
    pullDistance.value = 0
    peakRawPullDistance.value = 0
    peakPullDistance.value = 0
    debugLog(`start: tracking scrollTop=${Math.round(scrollTop)}`)
  }

  function onTouchMove(event: TouchEvent): void {
    if (!tracking.value) {
      debugLog('move: ignored no tracking')
      return
    }

    if (options.disabled() || refreshing.value || event.touches.length !== 1) {
      debugLog(
        `move: reset disabled=${options.disabled()} refreshing=${refreshing.value} `
        + `touches=${event.touches.length}`,
      )
      resetPull()
      return
    }

    const touch = event.touches[0]
    if (hasPulled.value && event.cancelable) event.preventDefault()

    const scrollTop = getScrollTop(scrollContainer)
    if (scrollTop > 0) {
      rearmPull(touch)
      debugLog(`move: wait scrollTop=${Math.round(scrollTop)} pulled=${hasPulled.value}`)
      return
    }

    const deltaX = touch.clientX - startX.value
    const deltaY = touch.clientY - startY.value
    if (deltaY <= 0) {
      rearmPull(touch)
      debugLog(`move: rearm dy=${Math.round(deltaY)}`)
      return
    }
    if (Math.abs(deltaX) > deltaY) {
      debugLog(`move: horizontal dx=${Math.round(deltaX)} dy=${Math.round(deltaY)}`)
      return
    }

    dragging.value = true
    hasPulled.value = true
    if (event.cancelable) event.preventDefault()
    rawPullDistance.value = deltaY
    const directPullDistance = Math.min(options.maxDistance(), deltaY * PULL_RESISTANCE)
    if (deltaY >= peakRawPullDistance.value) {
      peakRawPullDistance.value = deltaY
      peakPullDistance.value = directPullDistance
      pullDistance.value = directPullDistance
    } else {
      const reverseDistance = peakRawPullDistance.value - deltaY
      pullDistance.value = Math.max(
        0,
        peakPullDistance.value - reverseDistance * PULL_RESISTANCE,
      )
    }
    debugLog(
      `move: dy=${Math.round(deltaY)} visual=${Math.round(pullDistance.value)} `
      + `peak=${Math.round(peakRawPullDistance.value)} ready=${ready.value} `
      + `threshold=${options.threshold()}`,
    )
  }

  function onTouchEnd(): void {
    if (!tracking.value) return
    if (!dragging.value) {
      resetPull()
      return
    }
    if (ready.value) {
      beginRefresh()
      return
    }
    resetPull()
  }

  function addListeners(): void {
    if (touchStartListening) return
    touchStartListening = true
    document.addEventListener('touchstart', onTouchStart, { passive: true, capture: true })
    document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true })
    document.addEventListener('touchend', onTouchEnd, true)
    document.addEventListener('touchcancel', resetPull, true)
    debugLog('listeners: touchstart document capture')
  }

  function removeListeners(): void {
    if (!touchStartListening) return
    document.removeEventListener('touchstart', onTouchStart, true)
    document.removeEventListener('touchmove', onTouchMove, true)
    document.removeEventListener('touchend', onTouchEnd, true)
    document.removeEventListener('touchcancel', resetPull, true)
    touchStartListening = false
  }

  // A page whose storage is out of reach (an opaque origin, storage
  // blocked) throws on `localStorage`: the debug switch is off there, and
  // the pull still listens.
  function storedDebug(): boolean {
    try {
      return window.localStorage?.getItem('akPullRefreshDebug') === '1'
    } catch {
      return false
    }
  }

  // The document's touch listeners (`touchmove` is not passive, so every
  // touch scroll waits on it) are there only while a pull can happen: a
  // disabled or bare pull to refresh, as on a desktop or in focus mode,
  // listens to nothing. Disabled mid-pull, the pull is let go.
  let mounted = false
  function syncListeners(): void {
    if (mounted && !options.disabled()) {
      addListeners()
      return
    }
    if (touchStartListening) resetPull()
    removeListeners()
  }
  watch(() => options.disabled(), syncListeners)

  onMounted(() => {
    mounted = true
    debugEnabled.value = Boolean(
      options.debug()
      || window.location.search.includes('ptrDebug=1')
      || storedDebug(),
    )
    syncListeners()
    debugLog(
      `mounted scrollTarget=${Boolean(options.scrollTarget())} `
      + `root=${Boolean(options.root.value)}`,
    )
  })
  onBeforeUnmount(() => {
    mounted = false
    removeListeners()
  })

  return {
    pullDistance,
    dragging,
    refreshing,
    debugEnabled,
    debugLines,
    progress,
    ready,
    indicatorVisible,
  }
}
