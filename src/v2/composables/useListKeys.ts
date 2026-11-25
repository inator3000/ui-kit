import { getCurrentScope, onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import '../styles/list-keys.css'

/** How the items of a list lie: one under another, or in a grid of columns. */
export type ListKeysLayout = 'list' | 'grid'

export type ListKeysOptions = {
  /**
   * The items, a selector inside the container: each is what takes the focus
   * (a row's link or button, a tile, a table row). `[data-list-item]` by
   * default. Items of a list inside an item (another `useListKeys`) are its own.
   */
  items?: string
  /**
   * `list` (default): ↑/↓ move to the item before or after. `grid`: the
   * arrows move over the grid as it is drawn, ←/→ to the item before or
   * after, ↑/↓ to the one above or below in the row before or after (the
   * closest by its centre where that row is shorter), however many columns
   * the width makes.
   */
  layout?: MaybeRefOrGetter<ListKeysLayout>
  /**
   * What names an item across a new render or a page loaded after it (so
   * the keys stay on it): its `data-key`, else its place in the list.
   */
  keyOf?: (item: HTMLElement, index: number) => string
  /** Enter on an item. Left out, Enter is the item's own (a link opens, a button presses). */
  open?: (item: HTMLElement, event: KeyboardEvent) => void
  /** The list is in selection mode: Space picks the item (`toggle`) rather than anything else. */
  selecting?: MaybeRefOrGetter<boolean>
  /** Space in selection mode. Left out, the item's click (as a click in selection mode picks). */
  toggle?: (item: HTMLElement, event: KeyboardEvent) => void
}

export type ListKeys = {
  /** The key of the item the keys stand on: the one in the Tab order. */
  readonly active: Readonly<{ value: string | null }>
  /** Moves the keys to the item of this key and focuses it; false when it is not drawn. */
  focus: (key: string) => boolean
  /** Reads the items again (after a change the list does not see, a hidden item shown). */
  refresh: () => void
}

type Host = HTMLElement | { $el?: unknown } | null | undefined

function element(host: Host): HTMLElement | null {
  if (!host) return null
  if (host instanceof HTMLElement) return host
  const el = (host as { $el?: unknown }).$el
  return el instanceof HTMLElement ? el : null
}

const LISTS = 'data-ik-list-keys'
const ITEM = 'data-ik-list-item'
const LIST_KEYS = 'ArrowUp ArrowDown Home End'
const GRID_KEYS = 'ArrowUp ArrowDown ArrowLeft ArrowRight Home End'

// Keyboard movement over a list's items, the same in every list (a card's
// rows, a grid of tiles, a table's rows, a settings list): one item is in
// the Tab order (a roving tabindex: Tab comes into the list on the item the
// keys last stood on, and leaves it with the next Tab), the arrows move
// between the items (`layout`), Home and End go to the first and the last
// one drawn, Enter opens (`open`, or the item's own), and in selection mode
// Space picks (`toggle`). Each move focuses the item and scrolls it into
// view: a paged list loads its next page as its end comes into view (an
// `AutoLoadMore`), and the keys go on into it. The keys stand on an item by
// its key, not by the element: a new render or a page appended keeps them
// there, and an item that goes leaves them on the one now in its place.
// An item focused by a click or Tab is where the keys stand. A key inside
// an item (a checkbox, a menu, a field) is that control's, and a key an
// item answers itself (its own handler calls `preventDefault`) is not
// answered again. The focus ring is the kit's (`list-keys.css`), shown for
// the keyboard only.
export function useListKeys(container: MaybeRefOrGetter<Host>, options: ListKeysOptions = {}): ListKeys {
  const selector = options.items ?? '[data-list-item]'
  const active = ref<string | null>(null)
  let lastIndex = 0
  let root: HTMLElement | null = null
  let observer: MutationObserver | null = null
  let queued = false

  const keyOf = (item: HTMLElement, index: number) => options.keyOf?.(item, index) ?? item.dataset.key ?? String(index)

  function items(): HTMLElement[] {
    if (!root) return []
    const own = root
    return [...own.querySelectorAll<HTMLElement>(selector)].filter((item) => {
      if (item.parentElement?.closest(`[${LISTS}]`) !== own) return false
      if (item.hasAttribute('disabled') || item.getAttribute('aria-disabled') === 'true') return false
      return !item.hidden
    })
  }

  function refresh() {
    queued = false
    const all = items()
    if (!all.length) return
    let at = active.value === null ? -1 : all.findIndex((item, index) => keyOf(item, index) === active.value)
    if (at < 0) {
      at = Math.min(lastIndex, all.length - 1)
      active.value = keyOf(all[at], at)
    }
    lastIndex = at
    const keys = toValue(options.layout) === 'grid' ? GRID_KEYS : LIST_KEYS
    all.forEach((item, index) => {
      item.setAttribute(ITEM, '')
      // A screen reader names the keys that move inside (no composite role
      // here: the items stay links and buttons).
      if (!item.hasAttribute('aria-keyshortcuts')) item.setAttribute('aria-keyshortcuts', keys)
      item.tabIndex = index === at ? 0 : -1
    })
  }
  function later() {
    if (queued) return
    queued = true
    queueMicrotask(refresh)
  }

  function stand(all: HTMLElement[], index: number) {
    for (const [at, item] of all.entries()) item.tabIndex = at === index ? 0 : -1
    active.value = keyOf(all[index], index)
    lastIndex = index
  }

  function go(all: HTMLElement[], index: number) {
    const target = all[index]
    if (!target) return
    stand(all, index)
    target.focus()
    target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  // The item in the row above or below `from` (`step` -1 or 1) whose centre is
  // closest to its own, as the grid is laid out now.
  function vertical(all: HTMLElement[], from: number, step: 1 | -1): number {
    const boxes = all.map(item => item.getBoundingClientRect())
    const here = boxes[from]
    const middle = here.left + here.width / 2
    const rowOf = (box: DOMRect) => Math.round(box.top)
    const rows = [...new Set(boxes.map(rowOf))].sort((a, b) => a - b)
    const next = rows[rows.indexOf(rowOf(here)) + step]
    if (next === undefined) return from
    let best = from
    let distance = Number.POSITIVE_INFINITY
    boxes.forEach((box, index) => {
      if (rowOf(box) !== next) return
      const gap = Math.abs(box.left + box.width / 2 - middle)
      if (gap < distance) { distance = gap; best = index }
    })
    return best
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.metaKey) return
    const target = event.target as HTMLElement | null
    if (!root || !target || !target.matches(selector)) return
    const all = items()
    const at = all.indexOf(target)
    if (at < 0) return
    const grid = toValue(options.layout) === 'grid'
    const rtl = getComputedStyle(root).direction === 'rtl'
    let to: number | null = null
    switch (event.key) {
      case 'ArrowDown': to = grid ? vertical(all, at, 1) : at + 1; break
      case 'ArrowUp': to = grid ? vertical(all, at, -1) : at - 1; break
      case 'ArrowRight': if (grid) to = at + (rtl ? -1 : 1); break
      case 'ArrowLeft': if (grid) to = at + (rtl ? 1 : -1); break
      case 'Home': to = 0; break
      case 'End': to = all.length - 1; break
      case 'Enter':
        if (options.open && !event.ctrlKey && !event.shiftKey) {
          event.preventDefault()
          options.open(target, event)
        }
        return
      case ' ':
        if (toValue(options.selecting)) {
          event.preventDefault()
          if (options.toggle) options.toggle(target, event)
          else target.click()
        }
        return
      default: return
    }
    if (event.ctrlKey && event.key !== 'Home' && event.key !== 'End') return
    if (to === null) return
    event.preventDefault()
    go(all, Math.max(0, Math.min(all.length - 1, to)))
  }

  function onFocusin(event: FocusEvent) {
    const target = event.target as HTMLElement | null
    const item = target?.closest<HTMLElement>(selector)
    if (!item || !root?.contains(item)) return
    const all = items()
    const at = all.indexOf(item)
    if (at >= 0 && all[at].tabIndex !== 0) stand(all, at)
    else if (at >= 0) { active.value = keyOf(all[at], at); lastIndex = at }
  }

  function detach() {
    observer?.disconnect()
    observer = null
    if (!root) return
    root.removeEventListener('keydown', onKeydown)
    root.removeEventListener('focusin', onFocusin)
    root.removeAttribute(LISTS)
    root = null
  }
  function attach(next: HTMLElement | null) {
    if (next === root) return
    detach()
    if (!next) return
    root = next
    root.setAttribute(LISTS, '')
    root.addEventListener('keydown', onKeydown)
    root.addEventListener('focusin', onFocusin)
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(later)
      observer.observe(root, { childList: true, subtree: true })
    }
    refresh()
  }

  watch(() => element(toValue(container)), attach, { immediate: true, flush: 'post' })
  if (getCurrentScope()) onScopeDispose(detach)

  function focus(key: string): boolean {
    const all = items()
    const at = all.findIndex((item, index) => keyOf(item, index) === key)
    if (at < 0) return false
    go(all, at)
    return true
  }

  return { active: readonly(active), focus, refresh }
}
