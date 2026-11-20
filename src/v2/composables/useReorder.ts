import '../styles/reorder.css'
import { computed, getCurrentScope, nextTick, onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

// Putting the items of a list or a grid in another order by dragging one.
// Pointer events, not the browser's drag and drop: native drag carries a
// picture of its own choosing (the link's text, a stray image, at the
// browser's opacity), never a placeholder, and no drag at all on a touch
// screen. Here the item itself is lifted under the pointer (raised, with a
// shadow, the same everywhere), a slot shows where it will land and the
// others make room for it, sliding there; on the drop it settles into the
// slot and the application gets `(from, to)`.

/** How far a mouse or a pen moves with its button down before the press is a drag; less is a click. */
export const REORDER_DEAD_ZONE_PX = 5
/** How long a finger rests on an item (no handle) before it is picked up; moving first scrolls. */
export const REORDER_LONG_PRESS_MS = 350
/** How long the others take to make room, and the item to settle in its slot. */
export const REORDER_DURATION_MS = 180
/** How far from a scroller's edge the pointer starts it scrolling. */
export const REORDER_SCROLL_EDGE_PX = 72
/** The most it scrolls in a frame, right at the edge. */
export const REORDER_SCROLL_STEP_PX = 14

// A finger's slop before the long press is up: more is a scroll.
const TOUCH_SLOP_PX = 8
// A press on one of these inside an item is the control's, never a drag
// (an item's ⋮, a field, its menu or a dialog it opens). The item itself
// may be a link or a button: that one does drag.
const OWN_CONTROLS = 'button, input, textarea, select, label, summary, [contenteditable=""], [contenteditable="true"], [role="button"], [role="menuitem"], [role="option"], [role="checkbox"], [role="switch"], dialog, [popover], [data-reorder-ignore]'
// Each list's items carry its own mark beside their index: a list whose
// container also holds another (a ColumnPicker in a table's bar) counts,
// measures and picks up its own items only.
let lastList = 0

export type ReorderOptions = {
  /** The element around the items (a ref, a getter); each item carries `item(index)`. */
  container: MaybeRefOrGetter<HTMLElement | null | undefined>
  /**
   * The application's move: put the item at `from` at `to`, now (the list
   * on the screen is the new order at once; save it after, and put the old
   * one back if that fails).
   */
  onMove: (from: number, to: number) => void
  /** Whether an item can be picked up now (read at each press): off in another sort, or for a viewer. */
  enabled?: MaybeRefOrGetter<boolean>
  /**
   * A selector inside the item: only a press on it picks the item up (and a
   * finger picks it up at once, without the long press). Left out, the
   * whole item is the handle. Read at each press and render: a getter
   * follows the screen (a handle on a wide one only).
   */
  handle?: string
  /** The item's name, for what a screen reader is told after a move. */
  label?: (index: number) => string
}

/** Where an item is in `useReorderLists`: its list (the container's index in `containers`) and its index there. */
export type ReorderPlace = { list: number, index: number }

export type ReorderListsOptions = {
  /** The lists' containers in order (a ref, a getter); an item carries `item(index)`, numbered in its own list. */
  containers: MaybeRefOrGetter<readonly (HTMLElement | null | undefined)[]>
  /**
   * The application's move: put the item at `from` at `to`, now, in another
   * list too (`to.index` may then be that list's length: after its last).
   */
  onMove: (from: ReorderPlace, to: ReorderPlace) => void
  /** Whether the item at `from` may go into another list (`list`); left out, any. Its own list always takes it. */
  accepts?: (from: ReorderPlace, list: number) => boolean
  /** Whether an item can be picked up now (read at each press). */
  enabled?: MaybeRefOrGetter<boolean>
  /** A selector inside the item: only a press on it picks the item up. */
  handle?: string
  /** The item's name, for what a screen reader is told after a move. */
  label?: (place: ReorderPlace) => string
  /** A list's name, told after a move into it: "Lamp moved to Side, position 2 of 3". */
  listLabel?: (list: number) => string
}

export type ReorderLists = {
  /** Where the item being dragged was, while one is. */
  dragging: Readonly<Ref<ReorderPlace | null>>
  /** Where it would land if dropped now. */
  target: Readonly<Ref<ReorderPlace | null>>
  /** The attributes of the item at `index` of its list: bind them on its element, inside that list's container. */
  item: (index: number) => { 'data-reorder-index': number, 'data-reorder-list': string, 'data-reorder-press'?: '' }
  /** Move without a drag (the keyboard's way, a phone's ← and →): `onMove`, then told to a screen reader. */
  move: (from: ReorderPlace, to: ReorderPlace) => void
  /** Put a dragged item back where it was, as Escape does. */
  cancel: () => void
}

export type Reorder = {
  /** The index of the item being dragged, while one is. */
  dragging: Readonly<Ref<number | null>>
  /** Where it would land if dropped now. */
  target: Readonly<Ref<number | null>>
  /** The attributes of the item at `index`: bind them on its element (`v-bind`), a child of the container or deeper. */
  item: (index: number) => { 'data-reorder-index': number, 'data-reorder-list': string, 'data-reorder-press'?: '' }
  /**
   * Move without a drag (Move up, Move down, to the top, to the bottom: the
   * keyboard's way, and a touch screen's): `onMove`, then the move is told
   * to a screen reader as a drop's is.
   */
  move: (from: number, to: number) => void
  /** Put a dragged item back where it was, as Escape does. */
  cancel: () => void
}

type Rect = { left: number, top: number, width: number, height: number }

type Press = {
  element: HTMLElement
  /** Its list's index in `containers`. */
  list: number
  index: number
  pointerId: number
  touch: boolean
  startX: number
  startY: number
  timer: ReturnType<typeof setTimeout> | null
}

/** One list's state while an item is dragged: its items where they were when the drag began. */
type DragList = {
  container: HTMLElement
  items: HTMLElement[]
  rects: Rect[]
  /** Its items one above the other (a column), rather than a grid. */
  column: boolean
  /**
   * The space between two of its items: the first two; with fewer, the
   * row gap it lays its items out with (a grid or a flex box), else the
   * dragged list's.
   */
  gap: number
  /** The container's box, and where its content starts, when the drag began. */
  start: Rect
  content: Rect
  restorePosition: boolean
}

type Drag = {
  element: HTMLElement
  /** What follows the pointer: a lifted copy of the item, fixed to the screen, so no card it is in clips it. */
  ghost: HTMLElement
  /** The lists by their index in `containers`; one without a container now is `null`. */
  lists: (DragList | null)[]
  fromList: number
  from: number
  toList: number
  to: number
  /** In its own column, how far each item between moves: the dragged one's height and the gap after it. */
  step: number
  scroller: Element | null
  /** For a list laid out in a row (tabs), the nearest container scrolling sideways; else none. */
  scrollerX: Element | null
  pointerX: number
  pointerY: number
  startX: number
  startY: number
  duration: number
  frame: number | null
  /** The settle's wait, cleared if the list goes first. */
  timer: ReturnType<typeof setTimeout> | null
  /** How far the dragged item's own list's ancestors had scrolled when it began (`scrolledAbove`). */
  scrolled: { x: number; y: number }
}

const rectOf = (element: Element): Rect => {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { left, top, width, height }
}

// How far the boxes around `element` (the page among them) have scrolled,
// together: up to a fixed one (a modal dialog, a sheet), which the scroll of
// the boxes around it does not move.
function scrolledAbove(element: Element) {
  let x = 0
  let y = 0
  for (let at = element.parentElement; at; at = at.parentElement) {
    x += at.scrollLeft
    y += at.scrollTop
    if (getComputedStyle(at).position === 'fixed') break
  }
  return { x, y }
}

// The row gap a container lays its items out with (a grid or a flex box), or
// -1: a list of one item or none says by it how far apart two would be.
function laidGap(container: HTMLElement): number {
  const style = getComputedStyle(container)
  if (!/grid|flex/.test(style.display)) return -1
  const gap = parseFloat(style.rowGap)
  return gap > 0 ? gap : -1
}

// Where a container's items go: inside its border and padding.
function contentOf(container: HTMLElement, box: Rect): Rect {
  const style = getComputedStyle(container)
  const left = box.left + container.clientLeft + (parseFloat(style.paddingLeft) || 0)
  const top = box.top + container.clientTop + (parseFloat(style.paddingTop) || 0)
  const right = box.left + container.clientLeft + container.clientWidth - (parseFloat(style.paddingRight) || 0)
  return { left, top, width: Math.max(0, right - left), height: 0 }
}

const gapBetween = (a: Rect, b: Rect) => Math.max(0, b.top > a.top
  ? b.top - (a.top + a.height)
  : a.top - (b.top + b.height))

// The place after a list's last item, `size` big: below it in a column; in
// a grid, beside it where the row has room, else at the start of the next row.
function pastLast(list: { rects: Rect[], column: boolean, gap: number, content: Rect }, size: { width: number, height: number }): Rect {
  const last = list.rects.at(-1)
  if (!last) return { left: list.content.left, top: list.content.top, width: size.width, height: size.height }
  const below = { left: list.column ? last.left : list.rects[0].left, top: last.top + last.height + list.gap, width: size.width, height: size.height }
  if (list.column) return below
  const before = list.rects.at(-2)
  const across = before && Math.abs(before.top - last.top) < 1 ? last.left - before.left : last.width
  const left = last.left + across
  return left + size.width <= list.content.left + list.content.width + 1
    ? { left, top: last.top, width: size.width, height: size.height }
    : below
}

/** The scroll a pointer at `y` asks of a scroller spanning `top`..`bottom`: none in the middle, more the nearer the edge. */
export function reorderEdgeScroll(y: number, top: number, bottom: number): number {
  const edge = Math.min(REORDER_SCROLL_EDGE_PX, (bottom - top) / 4)
  if (y < top + edge) return -Math.ceil(((top + edge - y) / edge) * REORDER_SCROLL_STEP_PX)
  if (y > bottom - edge) return Math.ceil(((y - (bottom - edge)) / edge) * REORDER_SCROLL_STEP_PX)
  return 0
}

const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll'

function scrollerOf(from: Element | null): Element | null {
  for (let element = from?.parentElement ?? null; element; element = element.parentElement) {
    if (scrolls(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight) return element
  }
  return document.scrollingElement
}

function sidewaysScrollerOf(from: Element | null): Element | null {
  for (let element = from?.parentElement ?? null; element; element = element.parentElement) {
    if (scrolls(getComputedStyle(element).overflowX) && element.scrollWidth > element.clientWidth) return element
  }
  return null
}

const LIFT_SHADOW = '0 12px 32px rgba(0, 0, 0, .45), 0 2px 8px rgba(0, 0, 0, .3)'
const transparent = (color: string) => color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color)

/**
 * A copy of `element` that looks as it does where it is, wherever it is put:
 * its computed style (what its parents gave it too: a row's inset inside a
 * card's rows, the colour and the font) written on it, `rect`'s size, and
 * the lift: the kit's shadow, a ground where it had none (a row on its
 * card), the item's corner (`--ik-reorder-radius`) where it had none.
 */
function liftedCopy(element: HTMLElement, rect: Rect): HTMLElement {
  const copy = element.cloneNode(true) as HTMLElement
  const computed = getComputedStyle(element)
  for (let index = 0; index < computed.length; index += 1) {
    const name = computed[index]
    // Its own transitions would slide the copy about; the lift's are the class's.
    if (name.startsWith('transition') || name.startsWith('animation') || name === 'will-change') continue
    copy.style.setProperty(name, computed.getPropertyValue(name))
  }
  copy.removeAttribute('data-reorder-index')
  copy.removeAttribute('data-reorder-list')
  copy.removeAttribute('id')
  for (const named of copy.querySelectorAll('[id]')) named.removeAttribute('id')
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  copy.classList.remove('ik-reorder-shifting', 'ik-reorder-source')
  copy.classList.add('ik-reorder-lifted')
  const style = copy.style
  const set = (name: string, value: string) => style.setProperty(name, value)
  set('position', 'fixed')
  set('left', `${rect.left}px`)
  set('top', `${rect.top}px`)
  set('right', 'auto')
  set('bottom', 'auto')
  set('box-sizing', 'border-box')
  set('width', `${rect.width}px`)
  set('height', `${rect.height}px`)
  set('min-width', '0')
  set('max-width', 'none')
  set('min-height', '0')
  set('max-height', 'none')
  set('margin', '0')
  set('transform', 'none')
  set('visibility', 'visible')
  set('opacity', '1')
  set('pointer-events', 'none')
  set('z-index', '2147483000')
  set('box-shadow', LIFT_SHADOW)
  if (transparent(computed.backgroundColor)) {
    set('background', computed.getPropertyValue('--ik-reorder-lift-background').trim() || 'var(--color-surface-raised, #1d1d20)')
  }
  if (parseFloat(computed.borderTopLeftRadius) === 0) {
    set('border-radius', computed.getPropertyValue('--ik-reorder-radius').trim() || '10px')
  }
  return copy
}

/**
 * How long the copy's settle takes, in ms, as CSS resolved it: the list's
 * `--ik-reorder-duration` (any length CSS takes: `.5s`, a `calc()`, another
 * token), none under reduced motion. The timer that runs `onMove` waits
 * exactly as long as the slide.
 */
function settleDuration(ghost: HTMLElement, container: Element): number {
  const token = getComputedStyle(container).getPropertyValue('--ik-reorder-duration').trim()
  if (token) ghost.style.setProperty('--ik-reorder-duration', token)
  ghost.classList.add('ik-reorder-settling')
  const resolved = getComputedStyle(ghost).transitionDuration.split(',')[0].trim()
  ghost.classList.remove('ik-reorder-settling')
  const ms = resolved.endsWith('ms') ? parseFloat(resolved) : parseFloat(resolved) * 1000
  return Number.isFinite(ms) ? ms : REORDER_DURATION_MS
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// One polite live region for the page, made the first time something moves.
let status: HTMLElement | null = null
function announce(text: string) {
  if (!status || !status.isConnected) {
    status = document.createElement('div')
    status.className = 'ik-reorder-status'
    status.setAttribute('role', 'status')
    status.setAttribute('aria-live', 'polite')
    document.body.append(status)
  }
  // The same words twice (moved down, down again) are said twice.
  status.textContent = ''
  const region = status
  setTimeout(() => { region.textContent = text }, 30)
}

/**
 * Drag to put a list (rows) or a grid (tiles) in another order: the item is
 * lifted under the pointer, a placeholder slot shows where it will land, the
 * others slide aside (180ms; at once under `prefers-reduced-motion`). A
 * mouse or a pen drags after 5px (less is a click, and a link in the item
 * still goes where it goes); a finger after a long press, or at once on the
 * `handle`. Escape, or the browser taking the gesture, puts it back. Near
 * the scroller's edge the page scrolls. Text is not selected and no picture
 * or link is dragged on its own while a press may become a drag.
 *
 * Bind `item(index)` on each item's element inside `container`; `move` is
 * the same move for the Move up and Move down buttons that stay the way of a
 * keyboard. The order on screen is the application's: `onMove(from, to)` on
 * a drop that moved the item, after which the kit lets go of it.
 *
 * For items that also go from one list to another (a dashboard's columns),
 * `useReorderLists`.
 */
export function useReorder(options: ReorderOptions): Reorder {
  const lists = useReorderLists({
    containers: () => [toValue(options.container)],
    onMove: (from, to) => options.onMove(from.index, to.index),
    // Each option read through at each press and render, as before 1.74.0: an app may
    // give a getter (a handle on a wide screen only, the whole item on a phone).
    get enabled() {
      return options.enabled
    },
    get handle() {
      return options.handle
    },
    label: place => options.label?.(place.index) ?? '',
  })
  return {
    dragging: computed(() => lists.dragging.value?.index ?? null),
    target: computed(() => lists.target.value?.index ?? null),
    item: lists.item,
    move: (from, to) => lists.move({ list: 0, index: from }, { list: 0, index: to }),
    cancel: lists.cancel,
  }
}

/**
 * `useReorder` over several lists an item can also go between: a
 * dashboard's main and side columns, the shared and own pages of a tab
 * strip. Each list's items are numbered from 0 in its own container; a
 * place is `{ list, index }`, `list` the container's index in
 * `containers`. Dragged over another list (one whose box spans the pointer
 * across, else the nearest), the item makes room there and its own list
 * closes the gap; `accepts` keeps it out of a list. Into another list it
 * can go after the last item (`index` = that list's length). The others
 * slide aside, in a column and in a grid (a grid's tiles move on).
 */
export function useReorderLists(options: ReorderListsOptions): ReorderLists {
  const dragging = ref<ReorderPlace | null>(null)
  const target = ref<ReorderPlace | null>(null)
  let press: Press | null = null
  let drag: Drag | null = null
  let settling = false
  const own = String(++lastList)
  const ITEM = `[data-reorder-list="${own}"]`

  const enabled = () => toValue(options.enabled ?? true) !== false
  const containers = () => [...(toValue(options.containers) ?? [])]
  const count = (container: HTMLElement | null | undefined) => container ? container.querySelectorAll(ITEM).length : 0
  const listOf = (element: Element) => containers().findIndex(container => !!container?.contains(element))
  const accepts = (from: ReorderPlace, list: number) => list === from.list || (options.accepts?.(from, list) ?? true)

  function tell(to: ReorderPlace, total: number, name: string, across: boolean) {
    const where = across && options.listLabel ? `${options.listLabel(to.list)}, position` : 'position'
    announce(`${name ? `${name} moved` : 'Moved'} to ${where} ${to.index + 1}${total ? ` of ${total}` : ''}`)
  }

  function move(from: ReorderPlace, to: ReorderPlace) {
    const all = containers()
    const across = from.list !== to.list
    if (!all[from.list] || !all[to.list] || (across && !accepts(from, to.list))) return
    // Into another list: one more there, the end included.
    const total = count(all[to.list]) + (across ? 1 : 0)
    if ((!across && from.index === to.index) || to.index < 0 || (total && to.index >= total)) return
    const name = options.label?.(from) ?? ''
    options.onMove(from, to)
    tell(to, total, name, across)
  }

  // A press that may become a drag.
  function onPointerdown(event: PointerEvent) {
    if (press || drag || settling || !event.isPrimary || event.button !== 0 || !enabled()) return
    const from = event.target as Element | null
    const element = from?.closest?.(ITEM) as HTMLElement | null
    if (!element) return
    const list = listOf(element)
    if (list < 0) return
    if (options.handle) {
      if (!from?.closest(options.handle)) return
    } else {
      const control = from?.closest(OWN_CONTROLS)
      if (control && control !== element && element.contains(control)) return
    }
    const index = Number(element.dataset.reorderIndex)
    if (!Number.isInteger(index)) return
    const touch = event.pointerType === 'touch'
    press = { element, list, index, pointerId: event.pointerId, touch, startX: event.clientX, startY: event.clientY, timer: null }
    if (touch && !options.handle) {
      const held = press
      held.timer = setTimeout(() => {
        if (press === held) begin(held, held.startX, held.startY)
      }, REORDER_LONG_PRESS_MS)
    }
    window.addEventListener('pointermove', onPointermove, { passive: false })
    window.addEventListener('pointerup', onPointerup)
    window.addEventListener('pointercancel', onPointercancel)
    window.addEventListener('keydown', onKeydown, true)
    window.addEventListener('dragstart', preventDefault, true)
    window.addEventListener('selectstart', preventDefault, true)
    window.addEventListener('contextmenu', onContextmenu, true)
    window.addEventListener('touchmove', onTouchmove, { passive: false, capture: true })
  }

  function onPointermove(event: PointerEvent) {
    if (!press || event.pointerId !== press.pointerId) return
    if (drag) {
      event.preventDefault()
      drag.pointerX = event.clientX
      drag.pointerY = event.clientY
      update()
      return
    }
    const distance = Math.hypot(event.clientX - press.startX, event.clientY - press.startY)
    if (press.touch && !options.handle) {
      // Moved before the long press was up: the finger scrolls the page.
      if (distance > TOUCH_SLOP_PX) release()
      return
    }
    if (distance >= REORDER_DEAD_ZONE_PX) begin(press, event.clientX, event.clientY)
  }

  function onPointerup(event: PointerEvent) {
    if (!press || event.pointerId !== press.pointerId) return
    if (!drag) {
      // A click: the item's own (a link goes where it goes).
      release()
      return
    }
    // The click this release would make on the item is not one.
    swallowNextClick()
    drop()
  }

  function onPointercancel(event: PointerEvent) {
    if (!press || event.pointerId !== press.pointerId) return
    if (drag) cancel()
    else release()
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !drag) return
    event.preventDefault()
    event.stopPropagation()
    cancel()
    // The button is still down: letting go of it is not a click either.
    window.addEventListener('pointerup', swallowNextClick, { once: true, capture: true })
  }

  function onContextmenu(event: Event) {
    // A long press on a phone is the pick-up, not the link's menu.
    if (press?.touch) event.preventDefault()
  }

  function onTouchmove(event: TouchEvent) {
    if (drag && event.cancelable) event.preventDefault()
  }

  function preventDefault(event: Event) {
    event.preventDefault()
  }

  function swallowNextClick() {
    window.addEventListener('click', swallow, true)
    setTimeout(() => window.removeEventListener('click', swallow, true), 0)
  }

  function swallow(event: Event) {
    event.preventDefault()
    event.stopPropagation()
    window.removeEventListener('click', swallow, true)
  }

  function release() {
    if (press?.timer) clearTimeout(press.timer)
    press = null
    window.removeEventListener('pointermove', onPointermove)
    window.removeEventListener('pointerup', onPointerup)
    window.removeEventListener('pointercancel', onPointercancel)
    window.removeEventListener('keydown', onKeydown, true)
    window.removeEventListener('dragstart', preventDefault, true)
    window.removeEventListener('selectstart', preventDefault, true)
    window.removeEventListener('contextmenu', onContextmenu, true)
    window.removeEventListener('touchmove', onTouchmove, true)
  }

  function measure(container: HTMLElement): DragList {
    const items = [...container.querySelectorAll<HTMLElement>(ITEM)]
      .sort((a, b) => Number(a.dataset.reorderIndex) - Number(b.dataset.reorderIndex))
    const rects = items.map(rectOf)
    const start = rectOf(container)
    const restorePosition = getComputedStyle(container).position === 'static'
    if (restorePosition) container.style.position = 'relative'
    return {
      container,
      items,
      rects,
      column: rects.every(rect => Math.abs(rect.left - rects[0].left) < 1),
      gap: rects.length > 1 ? gapBetween(rects[0], rects[1]) : laidGap(container),
      start,
      content: contentOf(container, start),
      restorePosition,
    }
  }

  function begin(held: Press, x: number, y: number) {
    const all = containers()
    const own = all[held.list]
    if (!own || !held.element.isConnected) return release()
    const lists = all.map((container, list) => container && (list === held.list || accepts({ list: held.list, index: held.index }, list)) ? measure(container) : null)
    const source = lists[held.list]!
    const { items, rects } = source
    const from = items.indexOf(held.element)
    if (from < 0) return release()
    const next = rects[from + 1] ?? rects[from - 1]
    const gap = next ? gapBetween(rects[from], next) : 0
    for (const list of lists) {
      if (list && list.gap < 0) list.gap = gap
    }
    const ghost = liftedCopy(held.element, rects[from])
    ghost.classList.add('ik-reorder-ghost')
    // Over the page, or over the dialog or the popover the list is in (the top layer is above the page).
    ;(own.closest('dialog[open], [popover]') ?? document.body).append(ghost)
    // The copy in the body settles as long as the list's items slide.
    const duration = reducedMotion() ? 0 : settleDuration(ghost, own)
    drag = {
      element: held.element,
      ghost,
      lists,
      fromList: held.list,
      from,
      toList: held.list,
      to: from,
      step: rects[from].height + gap,
      scroller: scrollerOf(own),
      // A row of items (tabs) only: a column inside a table that scrolls sideways keeps its place.
      scrollerX: source.column ? null : sidewaysScrollerOf(own),
      pointerX: x,
      pointerY: y,
      startX: held.startX,
      startY: held.startY,
      duration,
      frame: null,
      timer: null,
      scrolled: scrolledAbove(own),
    }
    window.getSelection?.()?.removeAllRanges()
    document.documentElement.classList.add('ik-reordering')
    for (const list of lists) {
      for (const item of list?.items ?? []) {
        if (item !== held.element) item.classList.add('ik-reorder-shifting')
      }
    }
    // The item keeps its place in the layout, unseen; the copy is what moves.
    held.element.classList.add('ik-reorder-source')
    // The slot is the container's ::after: an element of its own among
    // the items would be a sibling to their selectors (a list's last row
    // would stop being the last and change its padding mid-drag). Placed
    // before it is shown: place() reads the container's layout, and a slot
    // already shown there would slide in from the container's corner.
    place(held.list, from)
    dragging.value = { list: held.list, index: from }
    update()
    drag.frame = requestAnimationFrame(scrollFrame)
  }

  // Where a list's container has gone since the drag began (the page scrolled).
  function shift(list: DragList) {
    const now = rectOf(list.container)
    return { x: now.left - list.start.left, y: now.top - list.start.top }
  }

  // The list the dragged item's middle (`x`, `y` on the screen) is over: one
  // whose box spans it across, the nearest such from above or below (a
  // phone's columns are one under the other); else the nearest across. The
  // other lists' boxes as they are now: the application may close the
  // item's place while another list takes it (the lists below come up) or
  // grow one to make room for the slot. Its own list's box as it was, moved
  // by the scroll only: where it was is where it goes back to, closed or
  // not, and wherever a list above that grew has pushed its container.
  function listAt(current: Drag, x: number, y: number): number {
    let best = current.fromList
    let bestSpans = false
    let bestDistance = Infinity
    const scrolled = scrolledAbove(current.lists[current.fromList]!.container)
    current.lists.forEach((list, index) => {
      if (!list) return
      const { left, top, width, height } = index === current.fromList
        ? {
            ...list.start,
            left: list.start.left - (scrolled.x - current.scrolled.x),
            top: list.start.top - (scrolled.y - current.scrolled.y),
          }
        : rectOf(list.container)
      const across = x < left ? left - x : x > left + width ? x - left - width : 0
      const down = y < top ? top - y : y > top + height ? y - top - height : 0
      const spans = across === 0
      const distance = spans ? down : across
      if (spans && !bestSpans) {
        bestSpans = true
        bestDistance = Infinity
      }
      if (spans !== bestSpans) return
      if (distance < bestDistance || (distance === bestDistance && index === current.fromList)) {
        best = index
        bestDistance = distance
      }
    })
    return best
  }

  function update() {
    const current = drag
    if (!current) return
    const dx = current.pointerX - current.startX
    const dy = current.pointerY - current.startY
    current.ghost.style.transform = `translate(${dx}px, ${dy}px) scale(1.02)`
    const ownRect = current.lists[current.fromList]!.rects[current.from]
    // The dragged item's middle on the screen.
    const middleX = ownRect.left + ownRect.width / 2 + dx
    const middleY = ownRect.top + ownRect.height / 2 + dy
    const toList = listAt(current, middleX, middleY)
    const list = current.lists[toList]!
    const moved = shift(list)
    // Where the items of that list were when it began.
    const x = middleX - moved.x
    const y = middleY - moved.y
    const across = toList !== current.fromList
    let to = 0
    if (list.column) {
      list.rects.forEach((rect, index) => {
        if ((across || index !== current.from) && rect.top + rect.height / 2 < y) to += 1
      })
    } else {
      let best = Infinity
      list.rects.forEach((rect, index) => {
        const distance = (rect.left + rect.width / 2 - x) ** 2 + (rect.top + rect.height / 2 - y) ** 2
        if (distance < best) {
          best = distance
          to = index
        }
      })
      const last = list.rects.at(-1)
      // Past the last tile of another list: after it.
      if (across && last && (y > last.top + last.height || (y > last.top && x > last.left + last.width / 2))) to = list.rects.length
    }
    if (toList !== current.toList || to !== current.to) place(toList, to)
  }

  // Make room at `to` in `toList`: the others between slide over (its own
  // list closes the gap if it goes to another), the slot shows there.
  function place(toList: number, to: number) {
    const current = drag
    if (!current) return
    current.toList = toList
    current.to = to
    target.value = { list: toList, index: to }
    const { from, fromList } = current
    const own = current.lists[fromList]!.rects[from]
    current.lists.forEach((list, index) => {
      if (!list) return
      list.items.forEach((item, at) => {
        if (index === fromList && at === from) return
        let x = 0
        let y = 0
        let toward = 0
        if (index === fromList && index === toList) {
          toward = from < to && at > from && at <= to ? -1 : to < from && at >= to && at < from ? 1 : 0
        } else if (index === fromList) {
          toward = at > from ? -1 : 0
        } else if (index === toList) {
          toward = at >= to ? 1 : 0
        }
        if (toward && list.column) {
          y = toward * (index === fromList ? current.step : own.height + list.gap)
        } else if (toward) {
          // Into another grid its last tile goes on past it.
          const slot = list.rects[at + toward] ?? (toward > 0 ? pastLast(list, list.rects[at]) : undefined)
          if (slot) {
            x = slot.left - list.rects[at].left
            y = slot.top - list.rects[at].top
          }
        }
        item.style.transform = x || y ? `translate(${x}px, ${y}px)` : ''
      })
    })
    const list = current.lists[toList]!
    const slot = landing(current, toList, to)
    const style = list.container.style
    style.setProperty('--ik-reorder-slot-left', `${slot.left - list.start.left - list.container.clientLeft}px`)
    style.setProperty('--ik-reorder-slot-top', `${slot.top - list.start.top - list.container.clientTop}px`)
    style.setProperty('--ik-reorder-slot-width', `${slot.width}px`)
    style.setProperty('--ik-reorder-slot-height', `${slot.height}px`)
    for (const other of current.lists) {
      other?.container.classList.toggle('ik-reorder-active', other === list)
    }
  }

  // Where the dragged item lands at `to` in `toList`, in the coordinates the drag began in.
  function landing(current: Drag, toList: number, to: number): Rect {
    const own = current.lists[current.fromList]!.rects[current.from]
    const list = current.lists[toList]!
    if (toList === current.fromList) {
      const at = list.rects[to]
      if (!list.column) return { left: at.left, top: at.top, width: own.width, height: own.height }
      const top = to > current.from ? at.top + at.height - own.height : at.top
      return { left: own.left, top, width: own.width, height: own.height }
    }
    const at = list.rects[to]
    // Another column's items are as wide as it is; an empty one's, as its content.
    const width = list.column ? (list.rects[0]?.width ?? list.content.width) : own.width
    if (at) return { left: at.left, top: at.top, width, height: own.height }
    return pastLast(list, { width, height: own.height })
  }

  function scrollFrame() {
    const current = drag
    if (!current) return
    const scroller = current.scroller
    if (scroller) {
      const bounds = scroller === document.scrollingElement
        ? { top: 0, bottom: window.innerHeight }
        : scroller.getBoundingClientRect()
      const delta = reorderEdgeScroll(current.pointerY, bounds.top, bounds.bottom)
      if (delta) {
        const before = scroller.scrollTop
        scroller.scrollTop += delta
        if (scroller.scrollTop !== before) update()
      }
    }
    // A row that scrolls sideways (a strip of tabs) scrolls at its left and right edges.
    const sideways = current.scrollerX
    if (sideways) {
      const bounds = sideways.getBoundingClientRect()
      const delta = reorderEdgeScroll(current.pointerX, bounds.left, bounds.right)
      if (delta) {
        const before = sideways.scrollLeft
        sideways.scrollLeft += delta
        if (sideways.scrollLeft !== before) update()
      }
    }
    current.frame = requestAnimationFrame(scrollFrame)
  }

  function drop() {
    const current = drag
    if (!current) return
    const from = { list: current.fromList, index: current.from }
    const to = { list: current.toList, index: current.to }
    const across = from.list !== to.list
    const moves = across || from.index !== to.index
    const name = moves ? (options.label?.(from) ?? '') : ''
    const total = current.lists[to.list]!.items.length + (across ? 1 : 0)
    // Into the slot: the item goes where the placeholder is, then the order is the application's.
    const slot = landing(current, to.list, to.index)
    const own = current.lists[from.list]!.rects[from.index]
    const moved = shift(current.lists[to.list]!)
    settle(current, `translate(${slot.left + moved.x - own.left}px, ${slot.top + moved.y - own.top}px)`, async () => {
      if (moves) options.onMove(from, to)
      await nextTick()
      finish(current)
      if (moves) tell(to, total, name, across)
    })
  }

  function cancel() {
    const current = drag
    if (!current) return release()
    place(current.fromList, current.from)
    const moved = shift(current.lists[current.fromList]!)
    settle(current, `translate(${moved.x}px, ${moved.y}px)`, () => finish(current))
  }

  function settle(current: Drag, transform: string, then: () => void | Promise<void>) {
    release()
    if (current.frame !== null) cancelAnimationFrame(current.frame)
    current.frame = null
    settling = true
    const ghost = current.ghost
    ghost.classList.add('ik-reorder-settling')
    ghost.style.transform = transform
    if (current.duration) current.timer = setTimeout(() => void then(), current.duration)
    else void then()
  }

  // Everything back as it was, the items now in the application's order.
  function finish(current: Drag) {
    if (current.timer !== null) clearTimeout(current.timer)
    current.timer = null
    if (!current.ghost.isConnected && drag !== current) return
    const lists = current.lists.filter((list): list is DragList => !!list)
    for (const list of lists) {
      for (const item of list.items) {
        item.classList.add('ik-reorder-still')
        item.style.transform = ''
        item.classList.remove('ik-reorder-shifting', 'ik-reorder-source')
      }
    }
    current.ghost.remove()
    for (const { container, restorePosition } of lists) {
      container.classList.remove('ik-reorder-active')
      for (const name of ['left', 'top', 'width', 'height']) container.style.removeProperty(`--ik-reorder-slot-${name}`)
      if (restorePosition) container.style.position = ''
    }
    document.documentElement.classList.remove('ik-reordering')
    // Laid out without a transition, so nothing slides back from where it was.
    for (const { container } of lists) void container.offsetHeight
    for (const list of lists) {
      for (const item of list.items) item.classList.remove('ik-reorder-still')
    }
    if (drag === current) drag = null
    settling = false
    dragging.value = null
    target.value = null
  }

  function stopAll() {
    if (drag) {
      if (drag.frame !== null) cancelAnimationFrame(drag.frame)
      // A drop still settling as the list goes: no move for a list that is gone.
      finish(drag)
    }
    release()
  }

  let bound: HTMLElement[] = []
  watch(() => containers().filter((container): container is HTMLElement => !!container), (now) => {
    for (const container of bound) container.removeEventListener('pointerdown', onPointerdown)
    bound = now
    for (const container of bound) container.addEventListener('pointerdown', onPointerdown)
  }, { immediate: true, flush: 'post' })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      for (const container of bound) container.removeEventListener('pointerdown', onPointerdown)
      bound = []
      stopAll()
    })
  }

  return {
    dragging: readonly(dragging),
    target: readonly(target),
    // Picked up by a long press (no handle, and on): iOS's link callout stays shut from the first touch.
    item: (index: number) => (!options.handle && enabled()
      ? { 'data-reorder-index': index, 'data-reorder-list': own, 'data-reorder-press': '' as const }
      : { 'data-reorder-index': index, 'data-reorder-list': own }),
    move,
    cancel,
  }
}

/**
 * For the browser's own drag and drop (a Thing dragged into a slot of
 * another): carry a picture of `element` lifted as `useReorder` lifts an
 * item, held where the pointer took it, instead of whatever the browser
 * would draw (a link's address, the image under the pointer). Call it in
 * `dragstart`.
 */
export function setLiftedDragImage(event: DragEvent, element: Element): void {
  const data = event.dataTransfer
  if (!data?.setDragImage) return
  const rect = element.getBoundingClientRect()
  // The shadow needs room around the picture, or the browser cuts it off.
  const room = 24
  const frame = document.createElement('div')
  frame.className = 'ik-reorder-image'
  frame.style.width = `${rect.width + 2 * room}px`
  frame.style.padding = `${room}px`
  const copy = liftedCopy(element as HTMLElement, rect)
  copy.style.setProperty('position', 'relative')
  copy.style.setProperty('left', '0')
  copy.style.setProperty('top', '0')
  frame.append(copy)
  document.body.append(frame)
  data.setDragImage(frame, event.clientX - rect.left + room, event.clientY - rect.top + room)
  // The browser has its picture once dragstart is over.
  setTimeout(() => frame.remove(), 0)
}
