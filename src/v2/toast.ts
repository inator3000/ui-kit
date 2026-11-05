// A word after an action: "Token revoked", "Invite link copied", "The
// history entry could not be deleted". `useToast()` in any component adds
// one; one `Toaster` at the application's root shows them. The queue is the
// module's own, so a toast needs no provider between it and the component
// that shows it (an app that renders two `Toaster`s shows every toast
// twice, which is its mistake to see).
import { readonly, shallowReactive } from 'vue'

export type ToastTone = 'info' | 'success' | 'warning' | 'error'

export interface ToastOptions {
  /** How long it stands, in ms; 0 keeps it until dismissed. Default by tone: 4s, warnings 6s, errors 8s. */
  duration?: number
}

export interface Toast {
  id: number
  tone: ToastTone
  text: string
  duration: number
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

const queue = shallowReactive<Toast[]>([])
const timers = new Map<number, ReturnType<typeof setTimeout>>()
let nextId = 1

/** The toasts standing now, oldest first; what a `Toaster` draws. */
export const toasts = readonly(queue)

export function dismissToast(id: number): void {
  const timer = timers.get(id)
  if (timer) clearTimeout(timer)
  timers.delete(id)
  const at = queue.findIndex(toast => toast.id === id)
  if (at >= 0) queue.splice(at, 1)
}

export function showToast(tone: ToastTone, text: string, options: ToastOptions = {}): ToastHandle {
  const id = nextId++
  const duration = options.duration ?? TOAST_DURATION[tone]
  queue.push({ id, tone, text, duration })
  if (duration > 0) timers.set(id, setTimeout(() => dismissToast(id), duration))
  return { id, dismiss: () => dismissToast(id) }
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
