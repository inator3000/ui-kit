import type { Router } from 'vue-router'
import { isModalRoute } from '../shell/modalRoute'

/**
 * The elements AppScaffold's pages scroll in: the root scaffold's phone
 * content and desktop content beside the sidebar, and the v2 scaffold's pane
 * (`ik-app__scroll`, on either). The window itself does not scroll under
 * either scaffold. The root's class names are only looked for here, not
 * rendered: the root scaffold keeps them until no application renders it.
 */
export const INATOR_SCROLL_ROOT_SELECTOR = '.ak-app-mobile-content-scroll, .ak-app-desktop-content-scroll, .ik-app__scroll'

export interface ScrollRestorationOptions {
  /** The browser window; `null` turns scroll restoration off. */
  window?: ScrollRestorationWindow | null
  /**
   * The element the page scrolls in. Defaults to AppScaffold's content (phone
   * or desktop, whichever is shown), else the document.
   */
  scrollRoot?: () => Element | null
  /**
   * How long a back/forward waits for the page to grow tall enough for its
   * offset (data that is still loading), in milliseconds. Default 2000.
   */
  timeout?: number
}

export type ScrollRestorationWindow = Pick<
  Window,
  'document' | 'history' | 'addEventListener' | 'removeEventListener'
> & Partial<Pick<Window, 'sessionStorage' | 'performance' | 'requestAnimationFrame' | 'cancelAnimationFrame'>>

interface SavedOffset {
  path: string
  top: number
}

const STORAGE_KEY = 'inator:scroll-offsets'
const MAX_ENTRIES = 200
// What a reader does to scroll: any of it ends a restore that is still waiting.
const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Remembers the scroll offset of every history entry the router created and
 * puts it back on back/forward, in the element the page scrolls in (see
 * `INATOR_SCROLL_ROOT_SELECTOR`), where vue-router's `scrollBehavior` cannot
 * reach: it only scrolls the window. A back/forward waits up to `timeout` for
 * the page to grow tall enough (a list whose data is still loading) and stops
 * waiting when the reader scrolls. A new page starts at the top, a link with a
 * `#hash` scrolls its target into view, and a navigation that keeps the path
 * (a query or a replace) keeps the offset. The offsets live in
 * `sessionStorage`, so a reload or a return to the tab from another site finds
 * its place too. Returns the function that uninstalls it.
 */
export function installScrollRestoration(
  router: Pick<Router, 'beforeEach' | 'afterEach' | 'options'>,
  options: ScrollRestorationOptions = {},
): () => void {
  const browser = options.window === undefined
    ? (typeof window === 'undefined' ? null : window)
    : options.window
  const routerHistory = router.options?.history
  if (!browser?.history || !browser.document || !routerHistory?.listen) return () => {}
  const target: ScrollRestorationWindow = browser
  const doc = target.document
  const timeout = options.timeout ?? 2000
  const findRoot = options.scrollRoot ?? (() => {
    for (const element of doc.querySelectorAll(INATOR_SCROLL_ROOT_SELECTOR)) {
      if (element.getClientRects().length > 0) return element
    }
    return doc.scrollingElement
  })
  const frame = (callback: () => void) => target.requestAnimationFrame
    ? target.requestAnimationFrame(callback)
    : setTimeout(callback, 16) as unknown as number
  const cancelFrame = (handle: number) => target.cancelAnimationFrame
    ? target.cancelAnimationFrame(handle)
    : clearTimeout(handle)

  const saved = readOffsets(target)
  // The history entry on screen (vue-router's `history.state.position`); null
  // before the first navigation.
  let shown: number | null = null
  let currentPath: string | null = null
  // The entry a back/forward is going to, until its navigation ends.
  let popped: number | null = null
  let stopRestore: (() => void) | null = null

  const entry = (): number | null => {
    const position = (target.history.state as { position?: unknown } | null)?.position
    return typeof position === 'number' ? position : null
  }

  function remember() {
    const root = findRoot()
    if (shown === null || currentPath === null || !root) return
    saved.set(shown, { path: currentPath, top: root.scrollTop })
  }

  function persist() {
    try {
      const entries = [...saved].sort(([a], [b]) => a - b).slice(-MAX_ENTRIES)
      target.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(entries))
    } catch {
      // Without session storage the offsets last as long as the page.
    }
  }

  function cancelRestore() {
    stopRestore?.()
    stopRestore = null
  }

  /**
   * Calls `attempt` once the new page has rendered and then every frame until
   * it returns true, the reader scrolls, or `timeout` has passed; the last
   * call gets `last: true`.
   */
  function untilDone(attempt: (last: boolean) => boolean) {
    cancelRestore()
    const deadline = Date.now() + timeout
    let handle = 0
    const stop = () => {
      cancelFrame(handle)
      for (const type of USER_SCROLL_EVENTS) target.removeEventListener(type, stop, true)
      if (stopRestore === stop) stopRestore = null
    }
    const step = () => {
      const last = Date.now() >= deadline
      if (attempt(last) || last) stop()
      else handle = frame(step)
    }
    for (const type of USER_SCROLL_EVENTS) target.addEventListener(type, stop, { capture: true, passive: true })
    stopRestore = stop
    handle = frame(step)
  }

  function restore(top: number) {
    untilDone((last) => {
      const root = findRoot()
      if (!root) return false
      const reachable = Math.max(root.scrollHeight - root.clientHeight, 0)
      if (reachable < top - 1 && !last) return false
      root.scrollTop = Math.min(top, reachable)
      return true
    })
  }

  function anchorOf(hash: string): Element | null {
    try {
      return doc.getElementById(decodeURIComponent(hash.slice(1)))
    } catch {
      return null
    }
  }

  // A new page starts at the top; a `#hash` scrolls its element into view,
  // once it is there.
  function scrollAfterRender(hash: string, top: boolean) {
    let first = true
    untilDone(() => {
      const anchor = hash ? anchorOf(hash) : null
      if (anchor) {
        anchor.scrollIntoView()
        return true
      }
      if (first && top) {
        const root = findRoot()
        if (root) root.scrollTop = 0
      }
      first = false
      return !hash
    })
  }

  // vue-router's history calls this from its popstate listener, before the
  // navigation starts (a window popstate listener of our own would run only
  // after it: the browser runs the router's microtasks in between). The
  // browser has already moved to the entry it goes back or forward to
  // (history.state is that entry's), and the page on screen is still the one
  // it leaves: its offset is the leaving entry's.
  const onPopState = () => {
    const next = entry()
    // A hash the browser followed by itself: no page changes.
    if (next === null || next === shown) return
    remember()
    popped = next
  }

  const onHide = () => {
    remember()
    persist()
  }
  const onVisibility = () => {
    if (doc.visibilityState === 'hidden') onHide()
  }

  // A tab that comes back from a reload or from another site's page goes
  // back to its offset once the first page is there.
  const load = target.performance?.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined
  if (load && (load.type === 'reload' || load.type === 'back_forward')) popped = entry()

  // The browser's own restoration only knows the window and would fight a
  // restore that waits for the data.
  if ('scrollRestoration' in target.history) target.history.scrollRestoration = 'manual'
  const removeHistoryListener = routerHistory.listen(onPopState)
  target.addEventListener('pagehide', onHide)
  doc.addEventListener('visibilitychange', onVisibility)

  const removeBefore = router.beforeEach(() => {
    cancelRestore()
    // On a back/forward the entry's offset was taken when the browser moved.
    if (popped === null) remember()
  })

  const removeAfter = router.afterEach((to, from, failure) => {
    if (failure) {
      popped = null
      return
    }
    const position = entry()
    const previous = shown
    const goingTo = popped
    shown = position
    currentPath = to.path
    popped = null
    if (position === null) return
    if (goingTo !== null && goingTo === position) {
      const offset = saved.get(position)
      if (offset && offset.path === to.path) {
        restore(offset.top)
        return
      }
    } else if (previous === null || position !== previous) {
      // A new entry (the first page of a load is one too): the ones that
      // were ahead of it are gone from the history.
      for (const key of [...saved.keys()]) if (key >= position) saved.delete(key)
      if (previous === null) return
    }
    // A modal route opens over the page, which keeps its place under it.
    if (isModalRoute(to)) return
    if (to.hash || to.path !== from.path) scrollAfterRender(to.hash, to.path !== from.path)
  })

  return () => {
    cancelRestore()
    removeBefore()
    removeAfter()
    removeHistoryListener()
    target.removeEventListener('pagehide', onHide)
    doc.removeEventListener('visibilitychange', onVisibility)
  }
}

function readOffsets(target: ScrollRestorationWindow): Map<number, SavedOffset> {
  const offsets = new Map<number, SavedOffset>()
  try {
    const raw: unknown = JSON.parse(target.sessionStorage?.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(raw)) return offsets
    for (const item of raw) {
      if (!Array.isArray(item)) continue
      const [position, offset] = item as [unknown, Partial<SavedOffset> | null]
      if (typeof position === 'number' && typeof offset?.path === 'string' && typeof offset.top === 'number') {
        offsets.set(position, { path: offset.path, top: offset.top })
      }
    }
  } catch {
    // An unreadable record is no record.
  }
  return offsets
}
