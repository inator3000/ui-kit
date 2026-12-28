<template>
  <div ref="root" class="ik-pull-refresh" :class="{ 'ik-pull-refresh--bare': bare, 'ik-pull-refresh--screen': fixedToScreen }">
    <Teleport to="body">
      <div
        v-if="!bare"
        class="ik-pull-refresh__indicator"
        :class="{ 'ik-pull-refresh__indicator--ready': ready || refreshing }"
        :style="indicatorStyle"
        aria-hidden="true"
      >
        <span class="ik-pull-refresh__spinner" :class="{ 'ik-pull-refresh__spinner--turning': refreshing }" />
        <span>{{ indicatorLabel }}</span>
      </div>
    </Teleport>
    <div class="ik-pull-refresh__content" :style="bare ? undefined : contentStyle">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
// The phone pane's pull to refresh, the root `PullToRefresh` the scaffold
// rendered, on the same gesture (`usePullToRefreshGesture`): at the top of
// the pane a pull of 72px (168 at the most, with resistance) arms it and
// a release emits `refresh`; the page follows the finger and holds 88px down
// while it refreshes. The indicator is a 34px pill centred `indicatorTop`
// down the screen, "Pull to refresh", "Release to refresh", "Refreshing...",
// on the body so no pane clips it, hidden from a screen reader (the reload
// speaks for itself).
import { computed, ref } from 'vue'
import { usePullToRefreshGesture } from '../composables/usePullToRefreshGesture'

const props = withDefaults(defineProps<{
  disabled?: boolean
  /**
   * Draws nothing and answers no pull: the content is laid out as if it were
   * not wrapped. A shell that is a phone one moment and not the next keeps
   * one wrapper around its page this way, and the page is never set up anew.
   */
  bare?: boolean
  /**
   * The page is moved with `top`, not `transform`: a `position: fixed`
   * element in it is held to the screen, where `transform` holds it to the page.
   */
  fixedToScreen?: boolean
  scrollTarget?: HTMLElement | null
  indicatorTop?: string
  pullLabel?: string
  releaseLabel?: string
  refreshLabel?: string
}>(), {
  disabled: false,
  bare: false,
  fixedToScreen: false,
  scrollTarget: null,
  indicatorTop: '12px',
  pullLabel: 'Pull to refresh',
  releaseLabel: 'Release to refresh',
  refreshLabel: 'Refreshing...',
})

const emit = defineEmits<{ refresh: [] }>()

const root = ref<HTMLElement | null>(null)
const { dragging, indicatorVisible, progress, pullDistance, ready, refreshing } = usePullToRefreshGesture({
  root,
  disabled: () => props.disabled || props.bare,
  scrollTarget: () => props.scrollTarget,
  threshold: () => 72,
  maxDistance: () => 168,
  debug: () => false,
  onRefresh: () => emit('refresh'),
})

const indicatorLabel = computed(() => {
  if (refreshing.value) return props.refreshLabel
  return ready.value ? props.releaseLabel : props.pullLabel
})

const indicatorStyle = computed(() => {
  const offset = refreshing.value ? 0 : Math.min(54, pullDistance.value * 0.42)
  return {
    top: props.indicatorTop,
    opacity: refreshing.value ? '1' : indicatorVisible.value ? `${Math.min(1, progress.value + 0.14)}` : '0',
    transform: `translate3d(-50%, ${indicatorVisible.value ? offset : -48}px, 0)`,
    transition: dragging.value ? 'opacity 60ms linear, color 120ms ease' : undefined,
  }
})

const contentStyle = computed(() => {
  const down = `${refreshing.value ? 88 : pullDistance.value}px`
  const property = props.fixedToScreen ? 'top' : 'transform'
  return {
    [property]: props.fixedToScreen ? down : `translate3d(0, ${down}, 0)`,
    transition: dragging.value ? 'none' : `${property} 180ms ease`,
  }
})
</script>

<style>
.ik-pull-refresh.ik-pull-refresh--bare,
.ik-pull-refresh--bare > .ik-pull-refresh__content {
  display: contents;
}

.ik-pull-refresh {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  overscroll-behavior-y: contain;
}

.ik-pull-refresh__content {
  flex: 1 1 auto;
  min-height: 100%;
  will-change: transform;
}

/* No transform, so no hold on the page's fixed elements; its layers stay under
   the shell's tab bar, as with one. */
.ik-pull-refresh--screen > .ik-pull-refresh__content {
  position: relative;
  isolation: isolate;
  will-change: auto;
}

.ik-pull-refresh__indicator {
  position: fixed;
  left: 50%;
  z-index: 1000;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-surface-1) 94%, transparent);
  box-shadow: 0 8px 24px rgb(0 0 0 / 22%);
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1;
  pointer-events: none;
  transition: opacity 120ms ease, transform 180ms ease, color 120ms ease;
}

.ik-pull-refresh__indicator--ready {
  color: var(--color-text-strong);
}

.ik-pull-refresh__spinner {
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 2px solid color-mix(in srgb, currentColor 24%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
}

.ik-pull-refresh__spinner--turning {
  animation: ik-pull-refresh-spin 700ms linear infinite;
}

@keyframes ik-pull-refresh-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ik-pull-refresh__spinner--turning {
    animation-duration: 2s;
  }
}
</style>
