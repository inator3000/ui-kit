import '../styles/reorder.css'
import { getCurrentScope, nextTick, onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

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
const ITEM = '[data-reorder-index]'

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
   * whole item is the handle.
   */
  handle?: string
  /** The item's name, for what a screen reader is told after a move. */
  label?: (index: number) => string
}

export type Reorder = {
  /** The index of the item being dragged, while one is. */
  dragging: Readonly<Ref<number | null>>
  /** Where it would land if dropped now. */
  target: Readonly<Ref<number | null>>
  /** The attributes of the item at `index`: bind them on its element (`v-bind`), a child of the container or deeper. */
  item: (index: number) => { 'data-reorder-index': number, 'data-reorder-press'?: '' }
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
  index: number
  pointerId: number
  touch: boolean
  startX: number
  startY: number
  timer: ReturnType<typeof setTimeout> | null
}

type Drag = {
  element: HTMLElement
  /** What follows the pointer: a lifted copy of the item, fixed to the screen, so no card it is in clips it. */
  ghost: HTMLElement
  from: number
  to: number
  items: HTMLElement[]
  rects: Rect[]
  column: boolean
  /** In a column, how far each item between moves: the dragged one's height and the gap after it. */
  step: number
  container: HTMLElement
  containerStart: Rect
  restorePosition: boolean
  scroller: Element | null
  pointerX: number
  pointerY: number
  startX: number
  startY: number
  duration: number
  frame: number | null
  /** The settle's wait, cleared if the list goes first. */
  timer: ReturnType<typeof setTimeout> | null
}

const rectOf = (element: Element): Rect => {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { left, top, width, height }
}

/** The scroll a pointer at `y` asks of a scroller spanning `top`..`bottom`: none in the middle, more the nearer the edge. */
export function reorderEdgeScroll(y: number, top: number, bottom: number): number {
  const edge = Math.min(REORDER_SCROLL_EDGE_PX, (bottom - top) / 4)
  if (y < top + edge) return -Math.ceil(((top + edge - y) / edge) * REORDER_SCROLL_STEP_PX)
  if (y > bottom - edge) return Math.ceil(((y - (bottom - edge)) / edge) * REORDER_SCROLL_STEP_PX)
  return 0
}

function scrollerOf(from: Element | null): Element | null {
  for (let element = from?.parentElement ?? null; element; element = element.parentElement) {
    const overflow = getComputedStyle(element).overflowY
    if ((overflow === 'auto' || overflow === 'scroll') && element.scrollHeight > element.clientHeight) return element
  }
  return document.scrollingElement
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
 */
export function useReorder(options: ReorderOptions): Reorder {
  const dragging = ref<number | null>(null)
  const target = ref<number | null>(null)
  let press: Press | null = null
  let drag: Drag | null = null
  let settling = false

  const enabled = () => toValue(options.enabled ?? true) !== false
  const count = (container: HTMLElement) => container.querySelectorAll(ITEM).length

  function tell(to: number, total: number, name: string) {
    announce(`${name ? `${name} moved` : 'Moved'} to position ${to + 1}${total ? ` of ${total}` : ''}`)
  }

  function move(from: number, to: number) {
    const container = toValue(options.container)
    const total = container ? count(container) : 0
    if (from === to || to < 0 || (total && to >= total)) return
    const name = options.label?.(from) ?? ''
    options.onMove(from, to)
    tell(to, total, name)
  }

  // A press that may become a drag.
  function onPointerdown(event: PointerEvent) {
    if (press || drag || settling || !event.isPrimary || event.button !== 0 || !enabled()) return
    const container = toValue(options.container)
    const from = event.target as Element | null
    const element = from?.closest?.(ITEM) as HTMLElement | null
    if (!container || !element || !container.contains(element)) return
    if (options.handle) {
      if (!from?.closest(options.handle)) return
    } else {
      const control = from?.closest(OWN_CONTROLS)
      if (control && control !== element && element.contains(control)) return
    }
    const index = Number(element.dataset.reorderIndex)
    if (!Number.isInteger(index)) return
    const touch = event.pointerType === 'touch'
    press = { element, index, pointerId: event.pointerId, touch, startX: event.clientX, startY: event.clientY, timer: null }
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

  function begin(held: Press, x: number, y: number) {
    const container = toValue(options.container)
    if (!container || !held.element.isConnected) return release()
    const items = [...container.querySelectorAll<HTMLElement>(ITEM)]
      .sort((a, b) => Number(a.dataset.reorderIndex) - Number(b.dataset.reorderIndex))
    const rects = items.map(rectOf)
    const from = items.indexOf(held.element)
    if (from < 0) return release()
    const column = rects.every(rect => Math.abs(rect.left - rects[0].left) < 1)
    const next = rects[from + 1] ?? rects[from - 1]
    const gap = next ? Math.max(0, next.top > rects[from].top
      ? next.top - (rects[from].top + rects[from].height)
      : rects[from].top - (next.top + next.height)) : 0
    const ghost = liftedCopy(held.element, rects[from])
    ghost.classList.add('ik-reorder-ghost')
    // Over the page, or over the dialog the list is in (the top layer is above the page).
    ;(container.closest('dialog[open]') ?? document.body).append(ghost)
    const restorePosition = getComputedStyle(container).position === 'static'
    if (restorePosition) container.style.position = 'relative'
    // The copy in the body settles as long as the list's items slide.
    const duration = reducedMotion() ? 0 : settleDuration(ghost, container)
    drag = {
      element: held.element,
      ghost,
      from,
      to: from,
      items,
      rects,
      column,
      step: rects[from].height + gap,
      container,
      containerStart: rectOf(container),
      restorePosition,
      scroller: scrollerOf(container),
      pointerX: x,
      pointerY: y,
      startX: held.startX,
      startY: held.startY,
      duration,
      frame: null,
      timer: null,
    }
    window.getSelection?.()?.removeAllRanges()
    document.documentElement.classList.add('ik-reordering')
    for (const item of items) {
      if (item !== held.element) item.classList.add('ik-reorder-shifting')
    }
    // The item keeps its place in the layout, unseen; the copy is what moves.
    held.element.classList.add('ik-reorder-source')
    // The slot is the container's ::after: an element of its own among
    // the items would be a sibling to their selectors (a list's last row
    // would stop being the last and change its padding mid-drag). Placed
    // before it is shown: place() reads the container's layout, and a slot
    // already shown there would slide in from the container's corner.
    place(from)
    container.classList.add('ik-reorder-active')
    dragging.value = from
    target.value = from
    update()
    drag.frame = requestAnimationFrame(scrollFrame)
  }

  // Where the container has gone since the drag began (the page scrolled).
  function shift(current: Drag) {
    const now = rectOf(current.container)
    return { x: now.left - current.containerStart.left, y: now.top - current.containerStart.top }
  }

  function update() {
    const current = drag
    if (!current) return
    const moved = shift(current)
    const dx = current.pointerX - current.startX
    const dy = current.pointerY - current.startY
    current.ghost.style.transform = `translate(${dx}px, ${dy}px) scale(1.02)`
    const own = current.rects[current.from]
    // The dragged item's middle, where the items were when it began.
    const x = own.left + own.width / 2 + dx - moved.x
    const y = own.top + own.height / 2 + dy - moved.y
    let to = 0
    if (current.column) {
      current.rects.forEach((rect, index) => {
        if (index !== current.from && rect.top + rect.height / 2 < y) to += 1
      })
    } else {
      let best = Infinity
      current.rects.forEach((rect, index) => {
        const distance = (rect.left + rect.width / 2 - x) ** 2 + (rect.top + rect.height / 2 - y) ** 2
        if (distance < best) {
          best = distance
          to = index
        }
      })
    }
    if (to !== current.to) place(to)
  }

  // Make room at `to`: the others between slide over, the slot shows there.
  function place(to: number) {
    const current = drag
    if (!current) return
    current.to = to
    target.value = to
    const { from, rects, items } = current
    items.forEach((item, index) => {
      if (index === from) return
      let x = 0
      let y = 0
      const toward = from < to && index > from && index <= to ? -1 : to < from && index >= to && index < from ? 1 : 0
      if (toward && current.column) y = toward * current.step
      else if (toward) {
        const slot = rects[index + toward]
        x = slot.left - rects[index].left
        y = slot.top - rects[index].top
      }
      item.style.transform = x || y ? `translate(${x}px, ${y}px)` : ''
    })
    const slot = landing(current, to)
    const origin = current.containerStart
    const style = current.container.style
    style.setProperty('--ik-reorder-slot-left', `${slot.left - origin.left - current.container.clientLeft}px`)
    style.setProperty('--ik-reorder-slot-top', `${slot.top - origin.top - current.container.clientTop}px`)
    style.setProperty('--ik-reorder-slot-width', `${slot.width}px`)
    style.setProperty('--ik-reorder-slot-height', `${slot.height}px`)
  }

  // Where the dragged item lands at `to`, in the coordinates the drag began in.
  function landing(current: Drag, to: number): Rect {
    const own = current.rects[current.from]
    const at = current.rects[to]
    if (!current.column) return { left: at.left, top: at.top, width: own.width, height: own.height }
    const top = to > current.from ? at.top + at.height - own.height : at.top
    return { left: own.left, top, width: own.width, height: own.height }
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
    current.frame = requestAnimationFrame(scrollFrame)
  }

  function drop() {
    const current = drag
    if (!current) return
    const { from, to } = current
    const name = from !== to ? (options.label?.(from) ?? '') : ''
    const total = current.items.length
    // Into the slot: the item goes where the placeholder is, then the order is the application's.
    const slot = landing(current, to)
    const own = current.rects[from]
    const moved = shift(current)
    settle(current, `translate(${slot.left + moved.x - own.left}px, ${slot.top + moved.y - own.top}px)`, async () => {
      if (from !== to) options.onMove(from, to)
      await nextTick()
      finish(current)
      if (from !== to) tell(to, total, name)
    })
  }

  function cancel() {
    const current = drag
    if (!current) return release()
    place(current.from)
    const moved = shift(current)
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
    for (const item of current.items) {
      item.classList.add('ik-reorder-still')
      item.style.transform = ''
      item.classList.remove('ik-reorder-shifting', 'ik-reorder-source')
    }
    current.ghost.remove()
    const { container } = current
    container.classList.remove('ik-reorder-active')
    for (const name of ['left', 'top', 'width', 'height']) container.style.removeProperty(`--ik-reorder-slot-${name}`)
    if (current.restorePosition) container.style.position = ''
    document.documentElement.classList.remove('ik-reordering')
    // Laid out without a transition, so nothing slides back from where it was.
    void current.container.offsetHeight
    for (const item of current.items) item.classList.remove('ik-reorder-still')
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

  let bound: HTMLElement | null = null
  watch(() => toValue(options.container), (container) => {
    bound?.removeEventListener('pointerdown', onPointerdown)
    bound = container ?? null
    bound?.addEventListener('pointerdown', onPointerdown)
  }, { immediate: true, flush: 'post' })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      bound?.removeEventListener('pointerdown', onPointerdown)
      bound = null
      stopAll()
    })
  }

  return {
    dragging: readonly(dragging),
    target: readonly(target),
    // Picked up by a long press (no handle, and on): iOS's link callout stays shut from the first touch.
    item: (index: number) => (!options.handle && enabled()
      ? { 'data-reorder-index': index, 'data-reorder-press': '' as const }
      : { 'data-reorder-index': index }),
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
