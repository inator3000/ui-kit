// A question asked from code: "Discard changes?" before the router leaves a
// page, "Delete this thing?" before a request. `useConfirmAction()` in any
// component returns the asking function; a `ConfirmHost` shows the question
// as the kit's `ConfirmDialog` (`AppScaffold` renders one; an application on
// no scaffold mounts one at its root). The queue is the module's own, so a
// question needs no provider between it and the component that shows it,
// as a toast does not. With no host mounted at all it is the browser's
// `confirm()`, as the root's was without a dialog provider.
import { readonly, shallowReactive, type VNodeChild } from 'vue'

export type ConfirmActionTone = 'warning' | 'danger'

export type ConfirmActionOptions = {
  title: string
  /** The question's words; without a host, the browser's `confirm()` shows them. */
  content: string
  /**
   * Rich words in `content`'s place in the dialog: a render function
   * (`() => h('ul', …)`, names in bold, a list of what goes). `content`
   * stays the plain text the browser's `confirm()` shows without a host.
   */
  body?: () => VNodeChild
  /** Default "Confirm". */
  confirmLabel?: string
  /** Default "Cancel". */
  cancelLabel?: string
  /** `danger` colours the confirm button red: something is lost or deleted. Default `warning`. */
  tone?: ConfirmActionTone
  /** On a phone a bottom sheet; `false` keeps a centred dialog there too. */
  mobileSheet?: boolean
}

/** Resolves true when the user confirmed, false for Cancel, Escape, the × or a click outside. */
export type ConfirmAction = (options: ConfirmActionOptions) => Promise<boolean>

export interface ConfirmQuestion extends ConfirmActionOptions {
  id: number
}

const queue = shallowReactive<ConfirmQuestion[]>([])
const answers = new Map<number, (confirmed: boolean) => void>()
let nextId = 1

/** The questions not answered yet, oldest first; a `ConfirmHost` shows the first. */
export const confirmQuestions = readonly(queue)

// The hosts set up now, in order; the first shows the questions (see
// ConfirmHost.vue). Kept here so `confirmAction` knows whether any is there.
const hosts = shallowReactive<number[]>([])
let nextHost = 1

/** Registers a host; returns its number and the function that unregisters it. */
export function registerConfirmHost(): { host: number; release: () => void } {
  const host = nextHost++
  hosts.push(host)
  return {
    host,
    release() {
      const at = hosts.indexOf(host)
      if (at >= 0) hosts.splice(at, 1)
      // The last host went with questions standing (the application
      // unmounted): nothing would ever answer them, and a router guard
      // waiting on one would hold the navigation forever. They are Cancel.
      if (!hosts.length) for (const question of [...queue]) answerConfirm(question.id, false)
    },
  }
}

/** Whether `host` is the one that shows the questions: the first still standing. */
export function isConfirmHostDrawing(host: number): boolean {
  return hosts[0] === host
}

/** Answers the question `id`: it leaves the queue and its promise resolves. Nothing for one answered already. */
export function answerConfirm(id: number, confirmed: boolean): void {
  const resolve = answers.get(id)
  answers.delete(id)
  const at = queue.findIndex(question => question.id === id)
  if (at >= 0) queue.splice(at, 1)
  resolve?.(confirmed)
}

export const confirmAction: ConfirmAction = (options) => {
  if (!hosts.length) {
    return Promise.resolve(typeof window === 'undefined' || window.confirm(`${options.title}\n\n${options.content}`))
  }
  const id = nextId++
  return new Promise<boolean>((resolve) => {
    answers.set(id, resolve)
    queue.push({ ...options, id })
  })
}

/** The asking function, as the root's `useConfirmAction()` returns it; no provider needed. */
export function useConfirmAction(): ConfirmAction {
  return confirmAction
}
