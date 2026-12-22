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
  /**
   * The items loaded so far (`useCursorPager`'s `items`). With it, a page
   * that adds none (every result filtered or merged away) pauses auto-load
   * until the next page is asked for by hand, instead of asking again at once
   * for as long as the server says there is more.
   */
  items?: MaybeRefOrGetter<readonly unknown[]>
}

export interface PageAutoLoadOptions {
  /**
   * How far below the bottom of the scrolling box (or the viewport) the
   * sentinel may still be when the next page is asked for. Default
   * `PAGE_AUTO_LOAD_AHEAD_PX` (600); negative counts as 0. A ref or getter
   * is followed.
   */
  aheadPx?: MaybeRefOrGetter<number | undefined>
  /**
   * Load nothing by itself: the next page comes with `loadNext()` only. For a
   * list in the middle of a page, where a scroll past it is no request for
   * more. `supported` is `false` meanwhile, so the button shows. A ref or
   * getter is followed.
   */
  manual?: MaybeRefOrGetter<boolean | undefined>
}

export interface PageAutoLoad {
  /** Bind to the element right after the last item (`ref="sentinel"`). */
  sentinel: ShallowRef<HTMLElement | null>
  /** `false` without `IntersectionObserver` and with `manual`: show a "Load more" button instead. */
  supported: Readonly<ShallowRef<boolean>>
  /** Measure again now and ask for the next page if the sentinel is within reach. */
  check: () => void
  /**
   * A page added no items: auto-load waits for `loadNext()`. Cleared by
   * `loadNext()`, a reset of the pager (a new search) and another pager.
   */
  paused: Readonly<ShallowRef<boolean>>
  /** Ask for the next page now (a "Load more" or "Try again" press). */
  loadNext: () => void
}

const SCROLLING = new Set(['auto', 'scroll', 'overlay'])

/**
 * The box the list scrolls in: the nearest ancestor that scrolls vertically
 * now (the kit's app layouts scroll their content area, not the window), or
 * `null` for the viewport. The look-ahead (rootMargin) only stretches the
 * observer's root: measured against the viewport, a sentinel below a
 * scrolling box's edge is clipped and never counts as near. An ancestor
 * whose content does not overflow it is passed over: CSS turns overflow-y
 * `visible` into `auto` next to `overflow-x: hidden`, and such a wrapper
 * grows with the list, so as a root it would hold the sentinel forever.
 */
function scrollRoot(element: HTMLElement): HTMLElement | null {
  const view = element.ownerDocument.defaultView
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (node === element.ownerDocument.body || node === element.ownerDocument.documentElement) break
    if (node.scrollHeight - node.clientHeight <= 1) continue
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
 * (`pager.append()`), so a broken server is not polled; given the pager's
 * `items`, a page that adds none pauses it until `loadNext()`. A hidden sentinel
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
  const paused = shallowRef(false)
  let observer: IntersectionObserver | null = null
  let observerRoot: HTMLElement | null = null
  // How many items there were when the page in flight was asked for.
  let sizeAtRequest: number | null = null

  const size = () => {
    const items = pager().items
    return items === undefined ? null : toValue(items).length
  }
  /** No page loading, none failed, and another one to ask for. */
  const idle = () => {
    const current = pager()
    return toValue(current.canAppend)
      && !toValue(current.loadingMore)
      && !toValue(current.loadMoreError)
  }
  const ready = () => idle() && !paused.value

  function request(): void {
    sizeAtRequest = size()
    void pager().append()
  }

  function loadNext(): void {
    const current = pager()
    if (toValue(current.loadingMore) || !toValue(current.canAppend)) return
    paused.value = false
    request()
  }

  function onIntersect(entries: IntersectionObserverEntry[]): void {
    const entry = entries[entries.length - 1]
    if (entry?.isIntersecting && ready()) request()
  }

  function connect(): void {
    observer?.disconnect()
    const element = sentinel.value
    observerRoot = element ? scrollRoot(element) : null
    observer = new IntersectionObserver(onIntersect, {
      root: observerRoot,
      rootMargin: `0px 0px ${aheadPx()}px 0px`,
    })
    if (element) observer.observe(element)
  }

  function check(): void {
    const element = sentinel.value
    if (!observer || !element) return
    // The list may have grown into its box's scrolling (or shrunk out of it).
    if (scrollRoot(element) !== observerRoot) {
      connect()
      return
    }
    // A fresh observe() reports the sentinel's current position once, so a
    // list that still ends within reach after a page asks for the next one.
    observer.unobserve(element)
    observer.observe(element)
  }

  // A new sentinel may sit in another scrolling box.
  watch(sentinel, () => { if (observer) connect() })

  // A page that loaded (or a retry that cleared the error) makes the pager
  // ready again; the new items render before the sentinel is measured. A
  // page that added nothing leaves the sentinel where it was, still within
  // reach: asking again at once would walk every remaining page.
  watch(idle, (isIdle) => {
    if (!isIdle) {
      // Not a page of ours loading: a reset (a new search) or the last page.
      if (!toValue(pager().loadingMore)) {
        sizeAtRequest = null
        paused.value = false
      }
      return
    }
    const before = sizeAtRequest
    sizeAtRequest = null
    if (before !== null && size() === before) paused.value = true
    else void nextTick(check)
  }, { flush: 'post' })
  // A page that ended without leaving the pager idle (the last page, a
  // failure, a reset that took over) is not compared with what comes next.
  watch(() => toValue(pager().loadingMore), (now, was) => {
    if (was && !now && !idle()) sizeAtRequest = null
  }, { flush: 'sync' })
  // Another pager (a different list in the same place) may be within reach.
  watch(pager, () => {
    sizeAtRequest = null
    paused.value = false
    void nextTick(check)
  }, { flush: 'post' })
  // rootMargin is fixed per observer: a new look-ahead needs a new one.
  watch(aheadPx, () => { if (observer) connect() })

  const manual = () => toValue(options.manual) ?? false
  function start(): void {
    if (manual() || typeof IntersectionObserver === 'undefined') return
    supported.value = true
    connect()
  }
  function stop(): void {
    observer?.disconnect()
    observer = null
    supported.value = false
  }
  onMounted(() => {
    start()
    watch(manual, (now) => { if (now) stop(); else start() }, { flush: 'post' })
  })

  onBeforeUnmount(stop)

  return { sentinel, supported, check, paused, loadNext }
}
