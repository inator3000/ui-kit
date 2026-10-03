<script setup lang="ts">
import { computed, toValue } from 'vue'
import { NSpin } from 'naive-ui'
import { usePageAutoLoad, type PageAutoLoadPager } from '../composables/usePageAutoLoad'
import SoftButton from './SoftButton.vue'

const props = withDefaults(defineProps<{
  pager: PageAutoLoadPager
  /** How far below the scrolling box's bottom the next page is asked for; default 600. */
  aheadPx?: number
  label?: string
  loadingLabel?: string
  retryLabel?: string
}>(), {
  aheadPx: undefined,
  label: 'Load more',
  loadingLabel: 'Loading more…',
  retryLabel: 'Try again',
})

const { sentinel, supported, check, paused, loadNext } = usePageAutoLoad(() => props.pager, { aheadPx: () => props.aheadPx })

const hasMore = computed(() => toValue(props.pager.hasMore))
const loadingMore = computed(() => toValue(props.pager.loadingMore))
const error = computed(() => toValue(props.pager.loadMoreError) || '')
const shown = computed(() => hasMore.value || loadingMore.value || !!error.value)
// With an observer the button only shows when the keyboard reaches it: the
// next page comes by scrolling. Without one, after a failed page and while
// auto-load is paused, it is the way to the next page.
const quiet = computed(() => supported.value && !error.value && !paused.value)

function bindSentinel(element: unknown): void {
  sentinel.value = element instanceof HTMLElement ? element : null
}

function load(): void {
  if (loadingMore.value || !toValue(props.pager.canAppend)) return
  loadNext()
}

defineExpose({ check })
</script>

<template>
  <div
    :ref="bindSentinel"
    class="inator-auto-load"
    :class="{ 'inator-auto-load--shown': shown }"
  >
    <span v-if="loadingMore" class="inator-auto-load__loading" aria-hidden="true">
      <n-spin size="small" />
      <span>{{ loadingLabel }}</span>
    </span>
    <p v-if="error" class="inator-auto-load__error" role="alert">{{ error }}</p>
    <!-- One button for "Load more" and "Try again", so keyboard focus stays
         on it from one page to the next. -->
    <SoftButton
      v-if="hasMore || error"
      class="inator-auto-load__button"
      :class="{ 'inator-auto-load__button--quiet': quiet }"
      :aria-disabled="loadingMore || undefined"
      @click="load"
    >{{ error ? retryLabel : label }}</SoftButton>
    <span class="inator-auto-load__status" role="status">{{ loadingMore ? loadingLabel : '' }}</span>
  </div>
</template>

<style>
.inator-auto-load {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-body, 13px);
}

.inator-auto-load--shown {
  min-height: 48px;
}

.inator-auto-load__loading {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.inator-auto-load__error {
  margin: 0;
  color: var(--color-danger, var(--color-error, #ff8fa1));
}

.inator-auto-load .inator-auto-load__button[aria-disabled="true"] {
  cursor: progress;
  opacity: .48;
}

.inator-auto-load .inator-auto-load__button--quiet:not(:focus-visible),
.inator-auto-load__status {
  position: absolute;
  width: 1px;
  height: 1px;
  min-height: 0;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  border: 0;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
