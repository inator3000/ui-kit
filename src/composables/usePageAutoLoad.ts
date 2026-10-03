import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type ShallowRef,
} from 'vue'

/** Ask for the next page this far before the end of the list comes into view. */
export const PAGE_AUTO_LOAD_AHEAD_PX = 600

/**
 * What page-scroll auto-load needs of a pager; `useCursorPager`'s result fits.
 * Each field may be a ref or a getter, so an application can adapt a pager of
 * its own (numbered pages, a store) without wrapping it in a cursor pager.
 */
export interface PageAutoLoadPager {
  /** Another page exists. */
  hasMore: MaybeRefOrGetter<boolean>
  /** Another page exists and can be asked for now (none is loading). */
  canAppend: MaybeRefOrGetter<boolean>
  /** A page is loading. */
  loadingMore: MaybeRefOrGetter<boolean>
  /** Why the last page failed; auto-load waits for a retry while it is set. */
  loadMoreError: MaybeRefOrGetter<string | null | undefined>
  /** Load the next page (also the retry of a failed one). */
  append: () => PromiseLike<unknown> | unknown
}

export interface PageAutoLoadOptions {
  /**
   * How far below the bottom of the scrolling box (or the viewport) the
   * sentinel may still be when the next page
   * is asked for. Default `PAGE_AUTO_LOAD_AHEAD_PX` (600); negative counts as 0.
   * A ref or getter is followed.
   */
  aheadPx?: MaybeRefOrGetter<number | undefined>
}

export interface PageAutoLoad {
  /** Bind to the element right after the last item (`ref="sentinel"`). */
  sentinel: ShallowRef<HTMLElement | null>
  /** `false` without `IntersectionObserver`: show a "Load more" button instead. */
  supported: Readonly<ShallowRef<boolean>>
  /** Measure again now and ask for the next page if the sentinel is within reach. */
  check: () => void
}

const SCROLLING = new Set(['auto', 'scroll', 'overlay'])

/**
 * The box the list scrolls in: the nearest ancestor that scrolls vertically
 * (the kit's app layouts scroll their content area, not the window), or
 * `null` for the viewport. The look-ahead (rootMargin) only stretches the
 * observer's root: measured against the viewport, a sentinel below a
 * scrolling box's edge is clipped and never counts as near.
 */
function scrollRoot(element: HTMLElement): HTMLElement | null {
  const view = element.ownerDocument.defaultView
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node === element.ownerDocument.body || node === element.ownerDocument.documentElement) break
    if (view && SCROLLING.has(view.getComputedStyle(node).overflowY)) return node
  }
  return null
}

/**
 * Near-end loading for a list that grows with the page scroll (a card grid, a
 * feed): an `IntersectionObserver` watches a sentinel after the last item and
 * asks for the next page once it is within `aheadPx` below the bottom of the
 * box the list scrolls in (the nearest scrolling ancestor, else the viewport). While
 * the content does not fill the screen, the next page follows the last one
 * without a scroll. Nothing is asked for while a page is loading, past the
 * last page, or after a failed page until the application retries it
 * (`pager.append()`), so a broken server is not polled. A hidden sentinel
 * (`display: none`) loads nothing. `AutoLoadMore` renders the sentinel with a
 * keyboard path, a retry and a status for screen readers. The pager may be a
 * ref or a getter; a pager swapped in is checked at once.
 */
export function usePageAutoLoad(
  source: MaybeRefOrGetter<PageAutoLoadPager>,
  options: PageAutoLoadOptions = {},
): PageAutoLoad {
  const pager = () => toValue(source)
  const aheadPx = () => Math.max(0, toValue(options.aheadPx) ?? PAGE_AUTO_LOAD_AHEAD_PX)
  const sentinel = shallowRef<HTMLElement | null>(null)
  const supported = shallowRef(false)
  let observer: IntersectionObserver | null = null

  const ready = () => {
    const current = pager()
    return toValue(current.canAppend)
      && !toValue(current.loadingMore)
      && !toValue(current.loadMoreError)
  }

  function onIntersect(entries: IntersectionObserverEntry[]): void {
    const entry = entries[entries.length - 1]
    if (entry?.isIntersecting && ready()) void pager().append()
  }

  function connect(): void {
    observer?.disconnect()
    const element = sentinel.value
    observer = new IntersectionObserver(onIntersect, {
      root: element ? scrollRoot(element) : null,
      rootMargin: `0px 0px ${aheadPx()}px 0px`,
    })
    if (element) observer.observe(element)
  }

  function check(): void {
    const element = sentinel.value
    if (!observer || !element) return
    // A fresh observe() reports the sentinel's current position once, so a
    // list that still ends within reach after a page asks for the next one.
    observer.unobserve(element)
    observer.observe(element)
  }

  // A new sentinel may sit in another scrolling box.
  watch(sentinel, () => { if (observer) connect() })

  // A page that loaded (or a retry that cleared the error) makes the pager
  // ready again; the new items render before the sentinel is measured.
  watch(ready, (isReady) => {
    if (isReady) void nextTick(check)
  }, { flush: 'post' })
  // Another pager (a different list in the same place) may be within reach.
  watch(pager, () => { void nextTick(check) }, { flush: 'post' })
  // rootMargin is fixed per observer: a new look-ahead needs a new one.
  watch(aheadPx, () => { if (observer) connect() })

  onMounted(() => {
    if (typeof IntersectionObserver === 'undefined') return
    supported.value = true
    connect()
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
  })

  return { sentinel, supported, check }
}
