import { readonly, shallowReactive, shallowRef, watch, type ShallowRef } from 'vue'

// A session that ends while a changed form is open. The redirect to sign-in
// would take what was typed (or be stopped by the browser's "Leave site?",
// with nothing said and Save spinning for good), so it waits: the form says
// so (`SessionEndedNotice`, which every `Modal` with `dirty` has), the user
// signs in in another tab and saves again. The page goes to sign-in once the
// last such form is closed, unless the session is back by then.

export interface SessionEnded {
  /** The sign-in page, which comes back to this one. */
  signInUrl: string
  /** Signed in again, in another tab: Save works. */
  restored: boolean
}

export interface SessionEndedOptions {
  signInUrl: string
  /** Whether the session is back (another tab signed in). */
  restore?: () => Promise<boolean>
  /** The redirect that waits. */
  leave: () => void
}

const forms = shallowReactive(new Set<symbol>())
const ended = shallowRef<SessionEnded | null>(null)

/** The session that ended under an open form, or null. */
export const sessionEnded: Readonly<ShallowRef<SessionEnded | null>> = readonly(ended) as Readonly<ShallowRef<SessionEnded | null>>

/** Notes a changed form that says when the session ends; returns its release. */
export function holdSessionForm(): () => void {
  const form = Symbol('form')
  forms.add(form)
  return () => { forms.delete(form) }
}

let options: SessionEndedOptions | null = null

async function isBack(): Promise<boolean> {
  try {
    return await options?.restore?.() ?? false
  } catch {
    // Not reachable: as signed out.
    return false
  }
}

// Back from the tab the user signed in in.
async function onReturn() {
  if (document.visibilityState === 'hidden' || !ended.value || ended.value.restored) return
  const seen = ended.value
  if (await isBack() && ended.value === seen) ended.value = { ...seen, restored: true }
}

let stopWatching: (() => void) | null = null
function stop() {
  stopWatching?.()
  stopWatching = null
  window.removeEventListener('focus', onReturn)
  document.removeEventListener('visibilitychange', onReturn)
}

/**
 * Keeps the page while a changed form is open and tells it that the session
 * ended. False when there is none: the caller goes to sign-in at once.
 */
export function keepPageForForms(next: SessionEndedOptions): boolean {
  if (!forms.size) return false
  options = next
  ended.value = { signInUrl: next.signInUrl, restored: false }
  if (stopWatching) return true
  window.addEventListener('focus', onReturn)
  document.addEventListener('visibilitychange', onReturn)
  // After the render that closed the form: one form handing over to the next is not the end.
  stopWatching = watch(() => forms.size, async (size) => {
    if (size) return
    const leave = options?.leave
    const back = await isBack()
    if (forms.size) return
    stop()
    options = null
    ended.value = null
    if (!back) leave?.()
  }, { flush: 'post' })
  return true
}
