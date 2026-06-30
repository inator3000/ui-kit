<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  disabled?: boolean
  scrollTarget?: HTMLElement | null
  indicatorTop?: number | string
  threshold?: number
  maxDistance?: number
  pullLabel?: string
  releaseLabel?: string
  refreshLabel?: string
}>(), {
  disabled: false,
  threshold: 56,
  maxDistance: 104,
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
const tracking = ref(false)
const dragging = ref(false)
const refreshing = ref(false)
let scrollContainer: HTMLElement | null = null
let listenerTarget: HTMLElement | null = null
let documentListenersActive = false

const progress = computed(() => Math.min(1, rawPullDistance.value / props.threshold))
const ready = computed(() => rawPullDistance.value >= props.threshold)
const indicatorVisible = computed(() => tracking.value || dragging.value || refreshing.value || pullDistance.value > 0)
const indicatorLabel = computed(() => {
  if (refreshing.value) return props.refreshLabel
  return ready.value ? props.releaseLabel : props.pullLabel
})

const indicatorStyle = computed(() => {
  const offset = refreshing.value ? 0 : Math.min(34, pullDistance.value * 0.34)
  return {
    top: typeof props.indicatorTop === 'number' ? `${props.indicatorTop}px` : props.indicatorTop,
    opacity: refreshing.value ? '1' : indicatorVisible.value ? `${Math.min(1, progress.value + 0.14)}` : '0',
    transform: `translate3d(-50%, ${indicatorVisible.value ? offset : -48}px, 0)`,
  }
})

const contentStyle = computed(() => ({
  transform: `translate3d(0, ${refreshing.value ? 56 : pullDistance.value}px, 0)`,
  transition: dragging.value ? 'none' : 'transform 180ms ease',
}))

function isInteractiveTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest('input, textarea, select, button, [contenteditable="true"], .n-slider'))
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
  rawPullDistance.value = 0
  pullDistance.value = 0
  removeDocumentListeners()
}

function beginRefresh() {
  if (refreshing.value) return

  refreshing.value = true
  tracking.value = false
  dragging.value = false
  rawPullDistance.value = props.threshold
  pullDistance.value = 0
  removeDocumentListeners()
  emit('refresh')
}

function isInsidePullArea(target: EventTarget | null) {
  if (!(target instanceof Node)) return false
  return Boolean(root.value?.contains(target) || props.scrollTarget?.contains(target))
}

function onTouchStart(event: TouchEvent) {
  tracking.value = false
  if (
    props.disabled ||
    refreshing.value ||
    event.touches.length !== 1 ||
    isInteractiveTarget(event.target) ||
    !isInsidePullArea(event.target)
  ) {
    return
  }

  scrollContainer = findScrollContainer()
  if (getScrollTop(scrollContainer) > 0) return

  startX.value = event.touches[0].clientX
  startY.value = event.touches[0].clientY
  tracking.value = true
  dragging.value = false
  rawPullDistance.value = 0
  pullDistance.value = 0
  addDocumentListeners()
}

function onTouchMove(event: TouchEvent) {
  if (!tracking.value) return

  if (props.disabled || refreshing.value || event.touches.length !== 1 || getScrollTop(scrollContainer) > 0) {
    resetPull()
    return
  }

  const deltaX = event.touches[0].clientX - startX.value
  const deltaY = event.touches[0].clientY - startY.value
  if (deltaY <= 0) {
    resetPull()
    return
  }
  if (Math.abs(deltaX) > deltaY) return

  dragging.value = true
  if (event.cancelable) event.preventDefault()
  rawPullDistance.value = deltaY
  pullDistance.value = Math.min(props.maxDistance, deltaY * 0.68)

  if (ready.value) {
    beginRefresh()
  }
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
  document.addEventListener('touchmove', onTouchMove, { passive: false })
  document.addEventListener('touchend', onTouchEnd)
  document.addEventListener('touchcancel', onTouchCancel)
}

function removeDocumentListeners() {
  if (!documentListenersActive) return
  document.removeEventListener('touchmove', onTouchMove)
  document.removeEventListener('touchend', onTouchEnd)
  document.removeEventListener('touchcancel', onTouchCancel)
  documentListenersActive = false
}

function addListeners(target: HTMLElement | null) {
  if (!target || listenerTarget === target) return

  removeListeners()
  listenerTarget = target
  target.addEventListener('touchstart', onTouchStart, { passive: true })
}

function removeListeners() {
  if (!listenerTarget) return

  listenerTarget.removeEventListener('touchstart', onTouchStart)
  listenerTarget = null
  removeDocumentListeners()
}

onMounted(() => {
  addListeners(props.scrollTarget ?? root.value)
})

watch(() => props.scrollTarget, (target) => {
  addListeners(target ?? root.value)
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

@keyframes ak-pull-refresh-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
