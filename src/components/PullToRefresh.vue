<script setup lang="ts">
import { computed, ref } from 'vue'
import { usePullToRefreshGesture } from '../composables/usePullToRefreshGesture'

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
const {
  debugEnabled,
  debugLines,
  dragging,
  indicatorVisible,
  progress,
  pullDistance,
  ready,
  refreshing,
} = usePullToRefreshGesture({
  root,
  disabled: () => props.disabled,
  scrollTarget: () => props.scrollTarget,
  threshold: () => props.threshold,
  maxDistance: () => props.maxDistance,
  debug: () => props.debug,
  onRefresh: () => emit('refresh'),
})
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
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-body);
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
  font: var(--inator-font-caption)/1.35 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  pointer-events: none;
  white-space: pre-wrap;
}

@keyframes ak-pull-refresh-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
