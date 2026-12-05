// A word after an action: "Token revoked", "Invite link copied", "The
// history entry could not be deleted". `useToast()` in any component adds
// one; a `Toaster` shows them (`AppScaffold` renders one; an application on
// no scaffold mounts one at its root). The queue is the module's own, so a
// toast needs no provider between it and the component that shows it, and
// two `Toaster`s on a page draw one column (the first registered).
import { readonly, shallowReactive, type VNodeChild } from 'vue'

export type ToastTone = 'info' | 'success' | 'warning' | 'error'

/**
 * One thing to do about what the toast says ("Undo"): a quiet button before
 * its ×. Pressed, it runs `run` and the toast goes.
 *
 * `label` is one short word ("Undo", "Open"): the button takes its whole
 * width from the box, so a long label wraps the text word by word. A toast
 * still times out; an application whose action is the only way back offers
 * it elsewhere too, or passes `duration: 0`.
 */
export interface ToastAction {
  label: string
  run: () => void
}

export interface ToastOptions {
  /**
   * How long it stands, in ms; 0 keeps it until dismissed. Default by tone:
   * 4s, warnings 6s, errors 8s; one with an `action` stands at least
   * `TOAST_ACTION_DURATION`, time to reach its button.
   */
  duration?: number
  action?: ToastAction
  /**
   * A heading over the text (2.72.0): "Body measurement", with the text
   * under it as its detail ("Xiaomi scale"). A toast with a title or
   * `content` is a card of a fixed width, so content that changes while it
   * stands does not make it jump.
   */
  title?: string
  /**
   * What the toast draws under its text (2.72.0): a render function
   * (`() => h(ScaleReading, { state })`), drawn again whenever what it reads
   * changes, so a reading can update live while the toast stands. Not read
   * out on each change (its subtree is `aria-live="off"`); the title and the
   * text are, as they change through the handle's `update`.
   */
  content?: () => VNodeChild
  /** Whether it has its × (default true): false while something is under way that must not be dismissed. */
  closable?: boolean
}

export interface Toast {
  id: number
  tone: ToastTone
  text: string
  duration: number
  action?: ToastAction
  title?: string
  content?: () => VNodeChild
  /** False: no ×. Absent: it has one. */
  closable?: boolean
}

/**
 * What changes on a standing toast (2.72.0): any of its tone, title, text,
 * content and ×; a `duration` starts its timer again from now (0: it stands
 * until dismissed). A measurement under way, then "Measurement complete" in
 * the success tone, closable, gone after 7s.
 */
export interface ToastUpdate {
  tone?: ToastTone
  text?: string
  title?: string
  content?: () => VNodeChild
  closable?: boolean
  duration?: number
}

export interface ToastHandle {
  readonly id: number
  dismiss(): void
  /** Changes the toast while it stands; nothing once it is gone. */
  update(patch: ToastUpdate): void
}

export const TOAST_DURATION: Record<ToastTone, number> = {
  info: 4000,
  success: 4000,
  warning: 6000,
  error: 8000,
}

/** The least a toast with an action stands, unless it names its own duration. */
export const TOAST_ACTION_DURATION = 8000

const queue = shallowReactive<Toast[]>([])
const timers = new Map<number, ReturnType<typeof setTimeout>>()
// The toasts the user is on (`holdToast`): no timer runs until released.
const heldIds = new Set<number>()
let nextId = 1

/** The toasts standing now, oldest first; what a `Toaster` draws. */
export const toasts = readonly(queue)

function startTimer(toast: Toast): void {
  if (toast.duration > 0) timers.set(toast.id, setTimeout(() => dismissToast(toast.id), toast.duration))
}

export function dismissToast(id: number): void {
  const timer = timers.get(id)
  if (timer) clearTimeout(timer)
  timers.delete(id)
  heldIds.delete(id)
  const at = queue.findIndex(toast => toast.id === id)
  if (at >= 0) queue.splice(at, 1)
}

/**
 * The toast's timer stopped while the user is on it (focus inside it: a
 * keyboard user who Tabbed onto it to read it must not have it taken from
 * under them, and with it the focus); `releaseToast` starts the full
 * duration again. Nothing for a toast that stands (`duration: 0`) or is gone.
 */
export function holdToast(id: number): void {
  const timer = timers.get(id)
  if (timer) clearTimeout(timer)
  timers.delete(id)
  if (queue.some(toast => toast.id === id)) heldIds.add(id)
}

export function releaseToast(id: number): void {
  heldIds.delete(id)
  if (timers.has(id)) return
  const toast = queue.find(toast => toast.id === id)
  if (toast) startTimer(toast)
}

export function showToast(tone: ToastTone, text: string, options: ToastOptions = {}): ToastHandle {
  const id = nextId++
  const fallback = TOAST_DURATION[tone]
  const duration = options.duration ?? (options.action ? Math.max(fallback, TOAST_ACTION_DURATION) : fallback)
  const toast: Toast = { id, tone, text, duration }
  if (options.action) toast.action = options.action
  if (options.title !== undefined) toast.title = options.title
  if (options.content) toast.content = options.content
  if (options.closable === false) toast.closable = false
  queue.push(toast)
  startTimer(toast)
  return { id, dismiss: () => dismissToast(id), update: patch => updateToast(id, patch) }
}

/**
 * Changes a standing toast (`ToastHandle.update`): the toast is replaced by
 * one with the same id, so it keeps its place and draws no second entrance.
 * A `duration` starts its timer again from now; without one the running
 * timer goes on (or, held under the focus, waits for its release).
 */
export function updateToast(id: number, patch: ToastUpdate): void {
  const at = queue.findIndex(toast => toast.id === id)
  if (at < 0) return
  const next: Toast = { ...queue[at] }
  if (patch.tone !== undefined) next.tone = patch.tone
  if (patch.text !== undefined) next.text = patch.text
  if (patch.title !== undefined) next.title = patch.title
  if (patch.content !== undefined) next.content = patch.content
  if (patch.closable !== undefined) next.closable = patch.closable
  if (patch.duration !== undefined) next.duration = patch.duration
  queue.splice(at, 1, next)
  if (patch.duration === undefined) return
  const timer = timers.get(id)
  if (timer) clearTimeout(timer)
  timers.delete(id)
  // Under the user's focus it waits: the release starts the new duration.
  if (!heldIds.has(id)) startTimer(next)
}

/** The toast's action pressed: it goes, then the action runs. */
export function runToastAction(id: number): void {
  const toast = queue.find(standing => standing.id === id)
  if (!toast?.action) return
  const { run } = toast.action
  dismissToast(id)
  run()
}

/** Every toast gone, their timers with them (a test's clean slate). */
export function clearToasts(): void {
  for (const toast of [...queue]) dismissToast(toast.id)
}

export function useToast() {
  return {
    show: showToast,
    info: (text: string, options?: ToastOptions) => showToast('info', text, options),
    success: (text: string, options?: ToastOptions) => showToast('success', text, options),
    warning: (text: string, options?: ToastOptions) => showToast('warning', text, options),
    error: (text: string, options?: ToastOptions) => showToast('error', text, options),
    dismiss: dismissToast,
    update: updateToast,
  }
}

export type ToastApi = ReturnType<typeof useToast>
