<template>
  <div
    :ref="bindSentinel"
    class="ik-auto-load"
    :class="{ 'ik-auto-load--shown': shown, 'ik-auto-load--manual': manual }"
  >
    <span v-if="loadingMore" class="ik-auto-load__loading" aria-hidden="true">
      <span class="ik-auto-load__spinner" />
      <span>{{ loadingLabel }}</span>
    </span>
    <p v-if="error" class="ik-auto-load__error" role="alert">{{ error }}</p>
    <!-- One button for "Load more" and "Try again", so keyboard focus stays
         on it from one page to the next. -->
    <Button
      v-if="hasMore || error"
      class="ik-auto-load__button"
      :class="{ 'ik-auto-load__button--quiet': quiet }"
      variant="soft"
      size="small"
      :aria-disabled="loadingMore || undefined"
      :aria-label="subject ? `${buttonText}: ${subject}` : undefined"
      @click="load"
    >{{ buttonText }}</Button>
    <span class="ik-auto-load__status" role="status">{{ loadingMore ? loadingLabel : '' }}</span>
  </div>
</template>

<script setup lang="ts">
// The end of a list that grows with the page: the sentinel `usePageAutoLoad`
// watches, and what stands there meanwhile. An `IntersectionObserver` asks
// the pager for the next page once the row comes within `aheadPx` (600) of
// the bottom of the box the list scrolls in, so a page follows the last
// one without a scroll while the content does not fill the screen; nothing
// is asked for while a page loads, past the last page, or after a failed
// one until it is retried. While a page loads: a 14px spinner and
// `loadingLabel` in the dim text, 13px, the row 48px tall; the same words
// in a `status` for a screen reader. A failed page: the pager's error in
// the danger colour as an `alert`, and a small soft `Button` "Try again"
// that asks again. Without an observer (an old browser), after a page that
// added nothing (every result merged or filtered away: auto-load pauses so
// a server that says "more" is not walked page by page) and after a
// failure, the button is the way to the next page; otherwise it is kept
// for the keyboard alone, shown only while it has focus, since a scroll
// brings the page. Past the last page, with none loading and no error, the
// row is hidden (`display: none`) and takes no room, the gap above it in a
// flex or grid column included. The pager is anything with `hasMore`, `canAppend`,
// `loadingMore`, `loadMoreError` and `append()` (the root's
// `useCursorPager`'s result fits); `check()` measures again now (a list
// shown after it mounted hidden). `manual` is for a list in the middle of a
// page: nothing loads by itself, the button always shows, at the start of the
// row (under the rows' text), and the spinner or the error comes after it, so
// it does not move. `subject` says to a screen reader which list the button belongs to
// where a page has several ("Show more: events here").
import { computed, toValue } from 'vue'
import { usePageAutoLoad, type PageAutoLoadPager } from '../composables/usePageAutoLoad'
import Button from './Button.vue'

const props = withDefaults(defineProps<{
  pager: PageAutoLoadPager
  /** How far below the scrolling box's bottom the next page is asked for; 600. */
  aheadPx?: number
  label?: string
  loadingLabel?: string
  retryLabel?: string
  /** Load a page only when the button is pressed. */
  manual?: boolean
  /** Which list it is, said after the button's words by a screen reader. */
  subject?: string
}>(), {
  aheadPx: undefined,
  label: 'Load more',
  loadingLabel: 'Loading more…',
  retryLabel: 'Try again',
  subject: undefined,
})

const { sentinel, supported, check, paused, loadNext } = usePageAutoLoad(() => props.pager, {
  aheadPx: () => props.aheadPx,
  manual: () => props.manual,
})

const hasMore = computed(() => toValue(props.pager.hasMore))
const loadingMore = computed(() => toValue(props.pager.loadingMore))
const error = computed(() => toValue(props.pager.loadMoreError) || '')
const buttonText = computed(() => error.value ? props.retryLabel : props.label)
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

defineExpose({
  /** Measure again now and ask for the next page if the row is within reach. */
  check,
})
</script>

<style>
.ik-auto-load {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  min-width: 0;
  color: var(--color-text-dim);
  font-size: 13px;
}

/* With nothing to load, to show or to say, the row takes no room, not even
   the gap its column keeps above it: the list's last card ends the page. */
.ik-auto-load:not(.ik-auto-load--shown) {
  display: none;
}

.ik-auto-load--shown {
  min-height: 48px;
}

.ik-auto-load--manual {
  justify-content: flex-start;
}

.ik-auto-load--manual .ik-auto-load__loading,
.ik-auto-load--manual .ik-auto-load__error {
  order: 1;
}

.ik-auto-load__loading {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ik-auto-load__spinner {
  flex: none;
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 999px;
  animation: ik-auto-load-spin .8s linear infinite;
}

@keyframes ik-auto-load-spin {
  to { transform: rotate(360deg); }
}

.ik-auto-load__error {
  margin: 0;
  color: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback)));
}

.ik-auto-load .ik-auto-load__button[aria-disabled="true"] {
  cursor: progress;
  opacity: .48;
}

/* Kept for the keyboard: out of sight until it has focus. */
.ik-auto-load .ik-auto-load__button--quiet:not(:focus-visible),
.ik-auto-load__status {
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

@media (prefers-reduced-motion: reduce) {
  .ik-auto-load__spinner {
    animation-duration: 1.6s;
  }
}
</style>
