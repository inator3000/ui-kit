import { getCurrentScope, onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { searchShortcut } from '../globalSearch'
import '../styles/list-keys.css'

/** How the items of a list lie: one under another, in a grid of columns, or a tree. */
export type ListKeysLayout = 'list' | 'grid' | 'tree'

type Host = HTMLElement | { $el?: unknown } | null | undefined

/**
 * The list is the page's: its keys work from anywhere on the page
 * (`useListKeys`'s `page`).
 */
export type ListKeysPage = {
  /**
   * The page's search: its field, an element (or component) holding it, or
   * a selector. ↓ in it goes into the list, ↑ from the list's first item and
   * Esc from an item come back to it, "/" goes to it from anywhere on the
   * page (not from a field, nor with a menu or a dialog open).
   */
  search?: MaybeRefOrGetter<Host | string>
  /**
   * A name to keep the item worked on last under (in this tab), so that
   * coming back to the list (Back from the item's page) the first arrow
   * goes to it. Lists that name their items alike (by the same `data-key`)
   * may share it: a page's grid, table and tree views.
   */
  remember?: MaybeRefOrGetter<string | null | undefined>
}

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
   * the width makes. `tree`: ↑/↓ as a list; → opens a closed item
   * (`aria-expanded="false"`) and goes into an open one (its first child),
   * ← closes an open one and goes up from any other (to the item of the
   * level above, `aria-level`); opening and closing is `expand`'s.
   */
  layout?: MaybeRefOrGetter<ListKeysLayout>
  /**
   * What names an item across a new render or a page loaded after it (so
   * the keys stay on it): its `data-key`, else its place in the list.
   */
  keyOf?: (item: HTMLElement, index: number) => string
  /**
   * Enter on an item, out of selection mode. Left out (or selecting), Enter
   * is the item's own (a link opens, a button presses).
   */
  open?: (item: HTMLElement, event: KeyboardEvent) => void
  /** The list is in selection mode: Space picks the item (`toggle`) rather than anything else. */
  selecting?: MaybeRefOrGetter<boolean>
  /** Its items can be picked: Space picks out of selection mode too (`toggle`, which enters it). */
  pickable?: MaybeRefOrGetter<boolean>
  /** Space in selection mode (or `pickable`). Left out, the item's click (as a click in selection mode picks). */
  toggle?: (item: HTMLElement, event: KeyboardEvent) => void
  /**
   * Shift with a key that moves: the run, every item from the one the Shift
   * run began on (first) to the one come to (last), to pick
   * (`useSelectionMode`'s `listKeys` does). A run begins with the first move
   * with Shift and ends with any other key or focus. Left out, Shift moves
   * as without it.
   */
  extend?: (run: HTMLElement[], event: KeyboardEvent) => void
  /** A tree's →/←: opens or closes the item. */
  expand?: (item: HTMLElement, open: boolean) => void
  /**
   * The list is the page's (`ListKeysPage`, or `true` with no search): an
   * arrow pressed anywhere on the page outside a field, with no menu or
   * dialog open, comes to it. The first only puts the focus on an item:
   * the one worked on last if it is in view, else the first in view (the
   * page does not scroll); the next moves.
   */
  page?: MaybeRefOrGetter<ListKeysPage | boolean | null | undefined>
}

export type ListKeys = {
  /** The key of the item the keys stand on: the one in the Tab order. */
  readonly active: Readonly<{ value: string | null }>
  /** Moves the keys to the item of this key and focuses it; false when it is not drawn. */
  focus: (key: string) => boolean
  /**
   * Puts the focus on an item as the page's first arrow does: the one worked
   * on last if it is in view, else the first in view; nothing scrolls. False
   * when no item is in view.
   */
  place: () => boolean
  /** Reads the items again (after a change the list does not see, a hidden item shown). */
  refresh: () => void
}

function element(host: Host): HTMLElement | null {
  if (!host) return null
  if (host instanceof HTMLElement) return host
  const el = (host as { $el?: unknown }).$el
  return el instanceof HTMLElement ? el : null
}

const LISTS = 'data-ik-list-keys'
const ITEM = 'data-ik-list-item'
const LIST_KEYS = 'ArrowUp ArrowDown Home End PageUp PageDown'
const GRID_KEYS = 'ArrowUp ArrowDown ArrowLeft ArrowRight Home End PageUp PageDown'
const MEMORY = 'ik-list-keys:'
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
// Where an arrow is a widget's own: the page's list does not take it.
const WIDGETS = '[role="tablist"], [role="radiogroup"], [role="slider"], [role="spinbutton"], [role="combobox"], [role="listbox"], [role="menu"], [role="menubar"], [role="toolbar"], [role="tree"], [role="grid"], [role="treegrid"], [role="dialog"], [role="alertdialog"], dialog'
// Open over the page: while one is drawn, the page's keys are left alone.
const POPUPS = 'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="menu"], [role="listbox"]'

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement
}

function drawn(el: Element): boolean {
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
}

function popupOpen(): boolean {
  const open = [...document.querySelectorAll(POPUPS)]
  try { open.push(...document.querySelectorAll(':popover-open')) } catch { /* no popovers here */ }
  return open.some(drawn)
}

type Box = { top: number; bottom: number; left: number; right: number }

// What of the page shows the list: the window, cut by every box around the
// list that clips what overflows it.
function viewOf(root: HTMLElement): Box {
  const view = { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth }
  for (let el: HTMLElement | null = root; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const style = getComputedStyle(el)
    if (!/(auto|scroll|hidden|clip)/.test(`${style.overflowX} ${style.overflowY}`)) continue
    const box = el.getBoundingClientRect()
    view.top = Math.max(view.top, box.top)
    view.left = Math.max(view.left, box.left)
    view.bottom = Math.min(view.bottom, box.bottom)
    view.right = Math.min(view.right, box.right)
  }
  return view
}

// How much of the item is in view (0–1): its part inside `view`, unless
// something drawn over the page (a sticky head, a bar) covers it there.
function shown(item: HTMLElement, view: Box): number {
  const rect = item.getBoundingClientRect()
  if (!rect.height || !rect.width) return 0
  const top = Math.max(rect.top, view.top)
  const bottom = Math.min(rect.bottom, view.bottom)
  const left = Math.max(rect.left, view.left)
  const right = Math.min(rect.right, view.right)
  if (bottom <= top || right <= left) return 0
  const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
  if (hit && !item.contains(hit) && !hit.contains(item)) return 0
  return (bottom - top) / rect.height
}

function fieldOf(search: Host | string | undefined): HTMLElement | null {
  const host = typeof search === 'string' ? document.querySelector<HTMLElement>(search) : element(search as Host)
  if (!host) return null
  if (typing(host)) return host
  return host.querySelector<HTMLElement>('input, textarea, [contenteditable]:not([contenteditable="false"])')
}

function readMemory(name: string): string | null {
  try { return sessionStorage.getItem(MEMORY + name) } catch { return null }
}
function writeMemory(name: string, key: string) {
  try { sessionStorage.setItem(MEMORY + name, key) } catch { /* storage off: the keys start in view */ }
}

// The page's lists, the last attached last: an arrow or "/" on the page goes to one of them.
type PageList = {
  root: () => HTMLElement | null
  search: () => HTMLElement | null
  worked: () => boolean
  place: (worked: boolean) => boolean
}
const pageLists = new Set<PageList>()
let listening = false

function connected() {
  return [...pageLists].filter((list) => {
    const root = list.root()
    return !!root?.isConnected && drawn(root)
  })
}

function onPageKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return
  if (!ARROWS.includes(event.key)) return
  const target = event.target instanceof HTMLElement ? event.target : null
  const lists = connected()
  // ↓ in a list's search goes into it, its first item in view.
  const searched = lists.find(list => target && list.search() === target)
  if (searched) {
    if (event.key !== 'ArrowDown' || event.shiftKey || target?.getAttribute('aria-expanded') === 'true') return
    if (searched.place(false)) event.preventDefault()
    return
  }
  if (typing(target) || popupOpen()) return
  if (target && lists.some(list => list.root()?.contains(target))) return
  if (target && target !== document.body && target.closest(WIDGETS)) return
  const ordered = lists.sort((a, b) => {
    const one = a.root() as HTMLElement
    const other = b.root() as HTMLElement
    return one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  })
  for (const list of [...ordered.filter(one => one.worked()), ...ordered]) {
    if (list.place(true)) {
      event.preventDefault()
      return
    }
  }
}

// "/" by the shell's own rule (`searchShortcut`): the slash key by its place
// too, where the layout types "." there (Ukrainian, Russian).
function onSlash(event: KeyboardEvent) {
  if (searchShortcut(event, popupOpen()) !== 'slash') return
  const field = connected().reverse().map(list => list.search()).find(one => one && drawn(one))
  if (!field) return
  // Before the shell's "/" (the global search): on a list's page it is the list's search.
  event.preventDefault()
  field.focus()
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.select()
}

function enlist(list: PageList) {
  pageLists.add(list)
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('keydown', onPageKeydown)
  window.addEventListener('keydown', onSlash, true)
}
function unlist(list: PageList) {
  pageLists.delete(list)
  if (pageLists.size || !listening) return
  listening = false
  window.removeEventListener('keydown', onPageKeydown)
  window.removeEventListener('keydown', onSlash, true)
}

// Keyboard movement over a list's items, the same in every list (a card's
// rows, a grid of tiles, a table's rows, a tree, a settings list): one item
// is in the Tab order (a roving tabindex: Tab comes into the list on the
// item the keys last stood on, and leaves it with the next Tab), the arrows
// move between the items (`layout`), Home and End go to the first and the
// last one drawn, Page Up and Down a screen up or down, Enter opens
// (`open`, or the item's own), Space picks in selection mode (`toggle`), and
// Shift with a move picks the run (`extend`). Each move focuses the item and
// scrolls only as far as it needs to be in view: a paged list loads its next
// page as its end comes into view (an `AutoLoadMore`), and the keys go on
// into it. The keys stand on an item by its key, not by the element: a new
// render or a page appended keeps them there, and an item that goes leaves
// them on the one now in its place; an item drawn anew under the focus (a
// link become a button as selection starts) keeps it. An item focused by a click or Tab is
// where the keys stand. A key inside an item (a checkbox, a menu, a field)
// is that control's, and a key an item answers itself (its own handler calls
// `preventDefault`) is not answered again. The focus is the item's own (no
// `aria-activedescendant`): links stay links, a tree's items treeitems. The
// focus ring is the kit's (`list-keys.css`), shown for the keyboard only.
// With `page`, the list's keys work from anywhere on the page (above).
export function useListKeys(container: MaybeRefOrGetter<Host>, options: ListKeysOptions = {}): ListKeys {
  const selector = options.items ?? '[data-list-item]'
  const active = ref<string | null>(null)
  let lastIndex = 0
  let root: HTMLElement | null = null
  let observer: MutationObserver | null = null
  let queued = false
  // The item worked on last (focused, clicked, opened), by key.
  let worked: string | null = null
  // The item that holds the focus, and its key: drawn anew (a link become a
  // button), the new one takes the focus back.
  let holding: { item: HTMLElement; key: string } | null = null
  // Where the Shift run began (its key), and whether the keys are moving the focus now.
  let runFrom: string | null = null
  let moving = false

  const keyOf = (item: HTMLElement, index: number) => options.keyOf?.(item, index) ?? item.dataset.key ?? String(index)
  const layout = () => toValue(options.layout) ?? 'list'
  const pageOf = (): ListKeysPage | null => {
    const page = toValue(options.page)
    return page ? (page === true ? {} : page) : null
  }
  const search = () => {
    const page = pageOf()
    return page?.search ? fieldOf(toValue(page.search)) : null
  }
  const memoryName = () => {
    const page = pageOf()
    return page?.remember ? toValue(page.remember) ?? null : null
  }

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
    if (holding && !holding.item.isConnected) {
      const key = holding.key
      holding = null
      const lost = !document.activeElement || document.activeElement === document.body
      const again = all.find((item, index) => keyOf(item, index) === key)
      // The keys' own focus: a Shift run going on keeps its start.
      if (lost && again) {
        moving = true
        try { again.focus({ preventScroll: true }) } finally { moving = false }
      }
    }
    const keys = layout() === 'list' ? LIST_KEYS : GRID_KEYS
    all.forEach((item, index) => {
      item.setAttribute(ITEM, '')
      // A screen reader names the keys that move inside.
      if (!item.hasAttribute('aria-keyshortcuts')) item.setAttribute('aria-keyshortcuts', keys)
      item.tabIndex = index === at ? 0 : -1
    })
  }
  function later() {
    if (queued) return
    queued = true
    queueMicrotask(refresh)
  }

  function work(key: string) {
    worked = key
    const name = memoryName()
    if (name) writeMemory(name, key)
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
    moving = true
    try { target.focus({ preventScroll: true }) } finally { moving = false }
    target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    // An item in a table cell: its whole row comes into view too, below a
    // held header (DataTable's scroll margin), not the item alone. A row
    // spans its table's width, so 'nearest' leaves the sideways scroll be.
    const row = target.closest('tr')
    if (row && row !== target) row.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  function place(useWorked = true): boolean {
    const all = items()
    if (!root || !all.length) return false
    const view = viewOf(root)
    const mine = useWorked && worked !== null ? all.findIndex((item, index) => keyOf(item, index) === worked) : -1
    let at = mine >= 0 && shown(all[mine], view) >= 0.5 ? mine : -1
    if (at < 0) at = all.findIndex(item => shown(item, view) >= 0.5)
    if (at < 0) at = all.findIndex(item => shown(item, view) > 0)
    if (at < 0) return false
    stand(all, at)
    all[at].focus({ preventScroll: true })
    return true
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
    return closestIn(boxes, next, middle, from)
  }
  function closestIn(boxes: DOMRect[], row: number, middle: number, from: number) {
    let best = from
    let distance = Number.POSITIVE_INFINITY
    boxes.forEach((box, index) => {
      if (Math.round(box.top) !== row) return
      const gap = Math.abs(box.left + box.width / 2 - middle)
      if (gap < distance) { distance = gap; best = index }
    })
    return best
  }
  // A screen up or down (`step`): the farthest row no more than the list's
  // view is tall away (the next row when even that one is further), the item
  // in it closest to `from`'s column.
  function byScreen(all: HTMLElement[], from: number, step: 1 | -1): number {
    if (!root) return from
    const boxes = all.map(item => item.getBoundingClientRect())
    const here = boxes[from]
    const view = viewOf(root)
    const screen = view.bottom - view.top
    const start = Math.round(here.top)
    const rows = [...new Set(boxes.map(box => Math.round(box.top)))]
      .filter(row => (step > 0 ? row > start : row < start))
      .sort((a, b) => step * (a - b))
    if (!rows.length) return from
    const within = rows.filter(row => Math.abs(row - start) <= screen)
    const row = within.length ? within[within.length - 1] : rows[0]
    return closestIn(boxes, row, here.left + here.width / 2, from)
  }

  const levelOf = (item: HTMLElement) => Number(item.getAttribute('aria-level')) || 1

  function back(): boolean {
    const field = search()
    if (!field || !drawn(field)) return false
    field.focus()
    return true
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.metaKey) return
    const target = event.target as HTMLElement | null
    if (!root || !target || !target.matches(selector)) return
    const all = items()
    const at = all.indexOf(target)
    if (at < 0) return
    if (!event.shiftKey && event.key !== 'Shift') runFrom = null
    const kind = layout()
    const rtl = getComputedStyle(root).direction === 'rtl'
    const selecting = !!toValue(options.selecting)
    let to: number | null = null
    switch (event.key) {
      case 'ArrowDown': to = kind === 'grid' ? vertical(all, at, 1) : at + 1; break
      case 'ArrowUp':
        to = kind === 'grid' ? vertical(all, at, -1) : at - 1
        // Up from the top: back to the search.
        if ((to < 0 || to === at) && !event.shiftKey && !event.ctrlKey && back()) {
          event.preventDefault()
          return
        }
        break
      case 'ArrowRight':
      case 'ArrowLeft': {
        const forward = (event.key === 'ArrowRight') !== rtl
        if (kind === 'grid') to = at + (forward ? 1 : -1)
        else if (kind === 'tree' && !event.shiftKey && !event.ctrlKey) {
          const expanded = target.getAttribute('aria-expanded')
          if (forward && expanded === 'false') options.expand?.(target, true)
          else if (forward && expanded === 'true' && all[at + 1] && levelOf(all[at + 1]) > levelOf(target)) go(all, at + 1)
          else if (!forward && expanded === 'true') options.expand?.(target, false)
          else if (!forward) {
            const level = levelOf(target)
            for (let up = at - 1; up >= 0; up--) {
              if (levelOf(all[up]) < level) { go(all, up); break }
            }
          }
          event.preventDefault()
          return
        }
        break
      }
      case 'PageDown': to = byScreen(all, at, 1); break
      case 'PageUp': to = byScreen(all, at, -1); break
      case 'Home': to = 0; break
      case 'End': to = all.length - 1; break
      case 'Enter':
        if (options.open && !selecting && !event.ctrlKey && !event.shiftKey) {
          event.preventDefault()
          work(keyOf(target, at))
          options.open(target, event)
        }
        return
      case ' ':
        if (selecting || toValue(options.pickable)) {
          event.preventDefault()
          if (options.toggle) options.toggle(target, event)
          else target.click()
        }
        return
      case 'Escape':
        // Out of selection mode (Esc leaves that first), back to the search.
        if (!selecting && back()) event.preventDefault()
        return
      default: return
    }
    if (event.ctrlKey && event.key !== 'Home' && event.key !== 'End') return
    if (to === null) return
    event.preventDefault()
    const next = Math.max(0, Math.min(all.length - 1, to))
    const extending = event.shiftKey && !!options.extend
    let from = extending && runFrom !== null ? all.findIndex((item, index) => keyOf(item, index) === runFrom) : -1
    if (extending && from < 0) {
      from = at
      runFrom = keyOf(target, at)
    }
    go(all, next)
    if (!extending) return
    const run = next >= from ? all.slice(from, next + 1) : all.slice(next, from + 1).reverse()
    options.extend?.(run, event)
  }

  function itemAt(target: EventTarget | null) {
    const item = (target as HTMLElement | null)?.closest?.<HTMLElement>(selector)
    if (!item || !root?.contains(item)) return null
    const all = items()
    const at = all.indexOf(item)
    return at < 0 ? null : { all, at }
  }

  function onFocusin(event: FocusEvent) {
    // Focus the keys did not move (a click, Tab, the page's first arrow) ends a Shift run.
    if (!moving) runFrom = null
    const found = itemAt(event.target)
    if (!found) return
    const { all, at } = found
    if (all[at].tabIndex !== 0) stand(all, at)
    else { active.value = keyOf(all[at], at); lastIndex = at }
    work(keyOf(all[at], at))
    holding = { item: all[at], key: keyOf(all[at], at) }
  }
  // The focus gone to something else: nothing to take back. (An item taken
  // out of the page under the focus sends no other element.)
  function onFocusout(event: FocusEvent) {
    if (event.relatedTarget) holding = null
  }
  // A click works on its item, focused or not (a link Safari does not focus).
  function onClick(event: MouseEvent) {
    const found = itemAt(event.target)
    if (found) work(keyOf(found.all[found.at], found.at))
  }

  const pageList: PageList = {
    root: () => root,
    search,
    worked: () => {
      if (worked === null) return false
      const all = items()
      return all.some((item, index) => keyOf(item, index) === worked)
    },
    place,
  }

  function detach() {
    observer?.disconnect()
    observer = null
    unlist(pageList)
    if (!root) return
    root.removeEventListener('keydown', onKeydown)
    root.removeEventListener('focusin', onFocusin)
    root.removeEventListener('focusout', onFocusout)
    root.removeEventListener('click', onClick, true)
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
    root.addEventListener('focusout', onFocusout)
    root.addEventListener('click', onClick, true)
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(later)
      observer.observe(root, { childList: true, subtree: true })
    }
    if (pageOf()) {
      enlist(pageList)
      // Back on the list: the keys stand on the item worked on last.
      const name = memoryName()
      const kept = name ? readMemory(name) : null
      if (kept !== null && worked === null) {
        worked = kept
        active.value = kept
      }
    }
    refresh()
  }

  watch(() => element(toValue(container)), attach, { immediate: true, flush: 'post' })
  watch(() => !!toValue(options.page), (on) => {
    if (!root) return
    if (on) enlist(pageList)
    else unlist(pageList)
  })
  if (getCurrentScope()) onScopeDispose(detach)

  function focus(key: string): boolean {
    const all = items()
    const at = all.findIndex((item, index) => keyOf(item, index) === key)
    if (at < 0) return false
    go(all, at)
    return true
  }

  return { active: readonly(active), focus, place: () => place(true), refresh }
}
