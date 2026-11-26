// A word after an action: "Token revoked", "Invite link copied", "The
// history entry could not be deleted". `useToast()` in any component adds
// one; a `Toaster` shows them (`AppScaffold` renders one; an application on
// no scaffold mounts one at its root). The queue is the module's own, so a
// toast needs no provider between it and the component that shows it, and
// two `Toaster`s on a page draw one column (the first registered).
import { readonly, shallowReactive } from 'vue'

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
}

export interface Toast {
  id: number
  tone: ToastTone
  text: string
  duration: number
  action?: ToastAction
}

export interface ToastHandle {
  readonly id: number
  dismiss(): void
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
}

export function releaseToast(id: number): void {
  if (timers.has(id)) return
  const toast = queue.find(toast => toast.id === id)
  if (toast) startTimer(toast)
}

export function showToast(tone: ToastTone, text: string, options: ToastOptions = {}): ToastHandle {
  const id = nextId++
  const fallback = TOAST_DURATION[tone]
  const duration = options.duration ?? (options.action ? Math.max(fallback, TOAST_ACTION_DURATION) : fallback)
  const toast: Toast = options.action ? { id, tone, text, duration, action: options.action } : { id, tone, text, duration }
  queue.push(toast)
  startTimer(toast)
  return { id, dismiss: () => dismissToast(id) }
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
  }
}

export type ToastApi = ReturnType<typeof useToast>
