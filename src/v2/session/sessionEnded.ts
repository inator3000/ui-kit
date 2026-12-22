import { readonly, shallowReactive, shallowRef, watch, type ShallowRef } from 'vue'

// A session that ends while a changed form is open. The redirect to sign-in
// would take what was typed (or be stopped by the browser's "Leave site?",
// with nothing said and Save spinning for good), so it waits: the form says
// so (`SessionEndedNotice`, which every `Modal` with `dirty` has), the user
// signs in in another tab and saves again. The page goes to sign-in once the
// last such form is closed, unless the session is back by then.
//
// Back means the same account: the page, its caches and its workspace are
// still that one's. While it is not, the API context sends nothing for the
// page (`createInatorApiContext`), so a form is never saved as someone else.

/** Whose session the browser has now: nobody's, the page's own account's again, or another account's. */
export type SessionReturn = 'none' | 'same' | 'other'

export interface SessionEnded {
  /** The sign-in page, which comes back to this one. */
  signInUrl: string
  /** `same`: signed in again in another tab, Save works. `other`: as another account, it does not. */
  signedIn: SessionReturn
}

export interface SessionEndedOptions {
  signInUrl: string
  /** Asks the server who is signed in now. */
  whoIsBack: () => Promise<SessionReturn>
  /** The redirect that waits. */
  leave: () => void
}

const forms = shallowReactive(new Set<symbol>())
const ended = shallowRef<SessionEnded | null>(null)

/** The session that ended under an open form, or null. */
export const sessionEnded: Readonly<ShallowRef<SessionEnded | null>> = readonly(ended) as Readonly<ShallowRef<SessionEnded | null>>

let userId: string | null = null
/** The account the page is for (the auth store's user); null when signed out or unknown. */
export function noteSessionUser(user: unknown) {
  const id = (user as { id?: unknown } | null)?.id
  userId = typeof id === 'string' || typeof id === 'number' ? String(id) : null
}
export const sessionUserId = () => userId

/** Notes a changed form that says when the session ends; returns its release. */
export function holdSessionForm(): () => void {
  const form = Symbol('form')
  forms.add(form)
  return () => { forms.delete(form) }
}

let options: SessionEndedOptions | null = null
let asking: Promise<SessionReturn> | null = null

/** Asks who is signed in now, once at a time, and has the notice say it. */
export function checkSessionReturn(): Promise<SessionReturn> {
  if (asking) return asking
  const { whoIsBack } = options ?? {}
  if (!whoIsBack) return Promise.resolve('none')
  const seen = ended.value
  asking = whoIsBack().catch((): SessionReturn => 'none').then((signedIn) => {
    asking = null
    if (seen && ended.value === seen && seen.signedIn !== signedIn) ended.value = { ...seen, signedIn }
    return signedIn
  })
  return asking
}

// Back from the tab the user signed in in.
function onReturn() {
  if (document.visibilityState !== 'hidden' && ended.value && ended.value.signedIn !== 'same') void checkSessionReturn()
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
  ended.value = { signInUrl: next.signInUrl, signedIn: 'none' }
  if (stopWatching) return true
  window.addEventListener('focus', onReturn)
  document.addEventListener('visibilitychange', onReturn)
  // After the render that closed the form: one form handing over to the next is not the end.
  stopWatching = watch(() => forms.size, async (size) => {
    if (size) return
    const leave = options?.leave
    const signedIn = await checkSessionReturn()
    if (forms.size) return
    stop()
    options = null
    ended.value = null
    if (signedIn !== 'same') leave?.()
  }, { flush: 'post' })
  return true
}
