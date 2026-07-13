<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{
  disabled?: boolean
  scrollTarget?: HTMLElement | null
  indicatorTop?: number | string
  threshold?: number
  maxDistance?: number
  debug?: boolean
  pullLabel?: string
  releaseLabel?: string
  refreshLabel?: string
}>(), {
  disabled: false,
  threshold: 72,
  maxDistance: 168,
  pullLabel: 'Pull to refresh',
  releaseLabel: 'Release to refresh',
  refreshLabel: 'Refreshing...',
})

const emit = defineEmits<{
  (e: 'refresh'): void
}>()

const root = ref<HTMLElement | null>(null)
const startX = ref(0)
const startY = ref(0)
const rawPullDistance = ref(0)
const pullDistance = ref(0)
const peakRawPullDistance = ref(0)
const peakPullDistance = ref(0)
const refreshArmed = ref(false)
const tracking = ref(false)
const dragging = ref(false)
const hasPulled = ref(false)
const refreshing = ref(false)
const debugEnabled = ref(false)
const debugLines = ref<string[]>([])
let scrollContainer: HTMLElement | null = null
let touchStartListening = false
let documentListenersActive = false

const PULL_RESISTANCE = 0.86

const progress = computed(() => Math.min(1, pullDistance.value / props.threshold))
const ready = computed(() => refreshArmed.value)
const indicatorVisible = computed(() => refreshing.value || pullDistance.value > 0)
const indicatorLabel = computed(() => {
  if (refreshing.value) return props.refreshLabel
  return ready.value ? props.releaseLabel : props.pullLabel
})

const indicatorStyle = computed(() => {
  const offset = refreshing.value ? 0 : Math.min(54, pullDistance.value * 0.42)
  return {
    top: typeof props.indicatorTop === 'number' ? `${props.indicatorTop}px` : props.indicatorTop,
    opacity: refreshing.value ? '1' : indicatorVisible.value ? `${Math.min(1, progress.value + 0.14)}` : '0',
    transform: `translate3d(-50%, ${indicatorVisible.value ? offset : -48}px, 0)`,
    transition: dragging.value ? 'opacity 60ms linear, color 120ms ease' : undefined,
  }
})

const contentStyle = computed(() => ({
  transform: `translate3d(0, ${refreshing.value ? 88 : pullDistance.value}px, 0)`,
  transition: dragging.value ? 'none' : 'transform 180ms ease',
}))

function isInteractiveTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('input, textarea, select, button, [contenteditable="true"], .n-slider'))
}

function findNestedScrollableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return null

  const explicitIgnore = target.closest('[data-pull-refresh-ignore], .n-data-table, .n-scrollbar')
  if (explicitIgnore instanceof HTMLElement) return explicitIgnore

  const boundary = props.scrollTarget ?? root.value
  let el: HTMLElement | null = target
  while (el && el !== boundary && el !== document.body) {
    const style = window.getComputedStyle(el)
    const overflowX = style.overflowX
    const overflowY = style.overflowY
    const canScrollX = /(auto|scroll|overlay)/.test(overflowX) && el.scrollWidth > el.clientWidth + 1
    const canScrollY = /(auto|scroll|overlay)/.test(overflowY) && el.scrollHeight > el.clientHeight + 1
    if (canScrollX || canScrollY) return el
    el = el.parentElement
  }

  return null
}

function describeTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return String(target)
  const tag = target.tagName.toLowerCase()
  const id = target.id ? `#${target.id}` : ''
  const className = String(target.className || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.')
  return `${tag}${id}${className ? `.${className}` : ''}`
}

function debugLog(message: string) {
  if (!debugEnabled.value) return
  debugLines.value = [
    ...debugLines.value.slice(-7),
    `${new Date().toLocaleTimeString()} ${message}`,
  ]
}

function findScrollContainer() {
  if (props.scrollTarget) return props.scrollTarget

  let el = root.value?.parentElement ?? null
  while (el && el !== document.body) {
    const style = window.getComputedStyle(el)
    const overflowY = style.overflowY
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      return el
    }
    el = el.parentElement
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement
}

function getScrollTop(el: HTMLElement | null) {
  if (!el || el === document.documentElement || el === document.body) {
    return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0
  }
  return el.scrollTop
}

function resetPull() {
  tracking.value = false
  dragging.value = false
  hasPulled.value = false
  rawPullDistance.value = 0
  pullDistance.value = 0
  peakRawPullDistance.value = 0
  peakPullDistance.value = 0
  refreshArmed.value = false
  removeDocumentListeners()
}

function rearmPull(touch: Touch) {
  startX.value = touch.clientX
  startY.value = touch.clientY
  dragging.value = false
  rawPullDistance.value = 0
  pullDistance.value = 0
  peakRawPullDistance.value = 0
  peakPullDistance.value = 0
  refreshArmed.value = false
}

function beginRefresh() {
  if (refreshing.value) return

  debugLog('refresh: emit')
  refreshing.value = true
  tracking.value = false
  dragging.value = false
  rawPullDistance.value = props.threshold
  pullDistance.value = props.threshold
  peakRawPullDistance.value = props.threshold
  peakPullDistance.value = props.threshold
  refreshArmed.value = true
  removeDocumentListeners()
  emit('refresh')
}

function isInsidePullArea(target: EventTarget | null) {
  if (!(target instanceof Node)) return false
  return Boolean(root.value?.contains(target) || props.scrollTarget?.contains(target))
}

function onTouchStart(event: TouchEvent) {
  tracking.value = false
  const inside = isInsidePullArea(event.target)
  const interactive = isInteractiveTarget(event.target)
  const nestedScrollable = findNestedScrollableTarget(event.target)
  debugLog(`start target=${describeTarget(event.target)} touches=${event.touches.length} inside=${inside} interactive=${interactive} nested=${describeTarget(nestedScrollable)}`)
  if (
    props.disabled ||
    refreshing.value ||
    event.touches.length !== 1 ||
    interactive ||
    nestedScrollable ||
    !inside
  ) {
    debugLog(`start: ignored disabled=${props.disabled} refreshing=${refreshing.value}`)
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
  refreshArmed.value = false
  addDocumentListeners()
  debugLog(`start: tracking scrollTop=${Math.round(scrollTop)}`)
}

function onTouchMove(event: TouchEvent) {
  if (!tracking.value) {
    debugLog('move: ignored no tracking')
    return
  }

  if (props.disabled || refreshing.value || event.touches.length !== 1) {
    debugLog(`move: reset disabled=${props.disabled} refreshing=${refreshing.value} touches=${event.touches.length}`)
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
  const directPullDistance = Math.min(props.maxDistance, deltaY * PULL_RESISTANCE)
  if (deltaY >= peakRawPullDistance.value) {
    peakRawPullDistance.value = deltaY
    peakPullDistance.value = directPullDistance
    pullDistance.value = directPullDistance
    if (deltaY >= props.threshold) refreshArmed.value = true
  } else {
    const reverseDistance = peakRawPullDistance.value - deltaY
    pullDistance.value = Math.max(0, peakPullDistance.value - reverseDistance * PULL_RESISTANCE)
    if (pullDistance.value === 0) refreshArmed.value = false
  }
  debugLog(`move: dy=${Math.round(deltaY)} visual=${Math.round(pullDistance.value)} peak=${Math.round(peakRawPullDistance.value)} armed=${refreshArmed.value} threshold=${props.threshold}`)
}

function onTouchEnd() {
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

function onTouchCancel() {
  resetPull()
}

function addDocumentListeners() {
  if (documentListenersActive) return
  documentListenersActive = true
  document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true })
  document.addEventListener('touchend', onTouchEnd, true)
  document.addEventListener('touchcancel', onTouchCancel, true)
}

function removeDocumentListeners() {
  if (!documentListenersActive) return
  document.removeEventListener('touchmove', onTouchMove, true)
  document.removeEventListener('touchend', onTouchEnd, true)
  document.removeEventListener('touchcancel', onTouchCancel, true)
  documentListenersActive = false
}

function addListeners() {
  if (touchStartListening) return
  touchStartListening = true
  document.addEventListener('touchstart', onTouchStart, { passive: true, capture: true })
  debugLog('listeners: touchstart document capture')
}

function removeListeners() {
  if (!touchStartListening) return
  document.removeEventListener('touchstart', onTouchStart, true)
  touchStartListening = false
  removeDocumentListeners()
}

onMounted(() => {
  debugEnabled.value = Boolean(
    props.debug ||
    window.location.search.includes('ptrDebug=1') ||
    window.localStorage?.getItem('akPullRefreshDebug') === '1',
  )
  addListeners()
  debugLog(`mounted scrollTarget=${Boolean(props.scrollTarget)} root=${Boolean(root.value)}`)
})

onBeforeUnmount(() => {
  removeListeners()
})
</script>

<template>
  <div
    ref="root"
    class="ak-pull-refresh"
  >
    <Teleport to="body">
      <div
        class="ak-pull-refresh__indicator"
        :class="{ 'ak-pull-refresh__indicator--ready': ready, 'ak-pull-refresh__indicator--refreshing': refreshing }"
        :style="indicatorStyle"
        aria-hidden="true"
      >
        <span class="ak-pull-refresh__spinner" />
        <span>{{ indicatorLabel }}</span>
      </div>
      <div v-if="debugEnabled" class="ak-pull-refresh__debug">
        <div><strong>pull refresh debug</strong></div>
        <div v-for="line in debugLines" :key="line">{{ line }}</div>
      </div>
    </Teleport>
    <div class="ak-pull-refresh__content" :style="contentStyle">
      <slot />
    </div>
  </div>
</template>

<style>
.ak-pull-refresh {
  position: relative;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  overscroll-behavior-y: contain;
}

.ak-pull-refresh__content {
  flex: 1 1 auto;
  min-height: 100%;
  will-change: transform;
}

.ak-pull-refresh__indicator {
  position: fixed;
  top: 12px;
  left: 50%;
  z-index: 1000;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-surface-1, #1c1c20) 94%, transparent);
  box-shadow: 0 8px 24px rgb(0 0 0 / 22%);
  color: var(--color-text-muted, #888888);
  font-size: 12px;
  line-height: 1;
  pointer-events: none;
  transition: opacity 120ms ease, transform 180ms ease, color 120ms ease;
}

.ak-pull-refresh__indicator--ready,
.ak-pull-refresh__indicator--refreshing {
  color: var(--color-text-strong, #e2e3e5);
}

.ak-pull-refresh__spinner {
  width: 14px;
  height: 14px;
  border: 2px solid color-mix(in srgb, currentColor 24%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
}

.ak-pull-refresh__indicator--refreshing .ak-pull-refresh__spinner {
  animation: ak-pull-refresh-spin 700ms linear infinite;
}

.ak-pull-refresh__debug {
  position: fixed;
  right: 8px;
  bottom: 8px;
  left: 8px;
  z-index: 2147483647;
  max-height: 42dvh;
  overflow: hidden;
  padding: 8px;
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 8px;
  background: rgb(0 0 0 / 82%);
  color: #f4f4f5;
  font: 11px/1.35 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  pointer-events: none;
  white-space: pre-wrap;
}

@keyframes ak-pull-refresh-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
