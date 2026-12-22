import { nextTick } from 'vue'
import type { RouteLocationNormalized, Router } from 'vue-router'

// The browser's Back with a dialog open (a Modal, a sheet, a question): it
// is for the dialog, as Escape is. The router is asked, not the history: a
// Back that would leave the page is refused by a guard (the router then puts
// the history back where it was), and the top dialog is dismissed. No entry
// is ever pushed for a dialog, so none is left behind, and Forward still
// goes where it went.
//
// What it leaves alone:
// - a Back the application asked for (`router.back()`, `router.go(-1)`):
//   it has saved and goes; so has a modal route's own close;
// - a Back inside the page since the dialog opened (a step the application
//   put in the query): the page is the same, the dialog stays;
// - a Back out of the application (its first page): there is no navigation
//   to refuse. The browser's own "Leave site?" guards a changed form there.
// - Forward, with nothing to lose.
//
// A dialog the address itself opened (`?edit=1` pushed by the button) closes
// with its entry: Back goes through, or, with something to lose, goes
// through once the user chose to discard it.
//
// Chrome on Android sends its back gesture to the dialog itself (a `cancel`,
// as for Escape) and no navigation comes: `useDialog` answers it the same.

export interface DialogBackEntry {
  /** Whether the dialog is open and on the page. */
  isOpen: () => boolean
  /** Escape's way out. */
  dismiss: () => void
  /** Whether closing now would lose something, or is not allowed. */
  guarded: () => boolean
  /** Asks, and resolves whether it may go; closes nothing. */
  confirm: () => Promise<boolean>
  /** Closes with no question: it was answered, or there is nothing to lose. */
  close: () => void
}

interface OpenDialog extends DialogBackEntry {
  /** The history entry it was opened on, and its path. */
  position: number | null
  path: string
  /** Opened by that entry: a query pushed on the page it is over. */
  byEntry: boolean
  openedAt: number
}

interface BackState {
  router: Router
  open: OpenDialog[]
  position: number | null
  /** The last navigation that moved to another entry of the same page. */
  entered: number
  /** The Back or Forward on its way to the guards. */
  pop: { delta: number, back: boolean, own: boolean } | null
  /** The application's own `go()`, until its navigation starts. */
  own: number
  /** The dialog the refused Back was for, once the router has put the history back. */
  refused: { dialog: OpenDialog, delta: number } | null
}

const states = new WeakMap<Router, BackState>()

// When the user last pressed or typed: a dialog that opens after a navigation
// with nothing pressed in between was opened by it.
let lastInput = -Infinity
if (typeof document !== 'undefined') {
  const note = () => { lastInput = performance.now() }
  document.addEventListener('pointerdown', note, true)
  document.addEventListener('keydown', note, true)
}

/** How long the application's own `go()` may take to come back as a navigation. */
const OWN_GO_MS = 1000
/** How long the router may take to put the history back. */
const RESTORE_MS = 250

function positionOf(router: Router): number | null {
  const position = (router.options?.history?.state as { position?: unknown } | undefined)?.position
  return typeof position === 'number' ? position : null
}

function top(state: BackState): OpenDialog | undefined {
  for (let at = state.open.length - 1; at >= 0; at -= 1) {
    if (state.open[at]!.isOpen()) return state.open[at]
  }
  return undefined
}

/** The dialog the Back on its way is for, or undefined: the navigation goes on. */
function taker(state: BackState, to: RouteLocationNormalized): OpenDialog | undefined {
  const { pop } = state
  if (!pop || pop.own) return undefined
  const dialog = top(state)
  if (!dialog) return undefined
  const guarded = dialog.guarded()
  if (!guarded && !pop.back) return undefined
  const target = positionOf(state.router)
  if (dialog.position !== null && target !== null && target >= dialog.position && to.path === dialog.path) return undefined
  if (!guarded && dialog.byEntry) return undefined
  return dialog
}

/**
 * Calls `then` once the history is back at `position`. The router goes back
 * by as much as the Back went; two in a row (a second press before the first
 * was undone) leave it an entry off, which is put right here.
 */
function afterRestore(router: Router, position: number | null, then: () => void) {
  const at = () => {
    const current = (window.history.state as { position?: unknown } | null)?.position
    return typeof current === 'number' ? current : null
  }
  if (position === null || at() === null || at() === position) {
    then()
    return
  }
  let corrected = false
  let timer: ReturnType<typeof setTimeout>
  const finish = () => {
    clearTimeout(timer)
    window.removeEventListener('popstate', check)
    then()
  }
  const check = () => { if (at() === position) finish() }
  const late = () => {
    const current = at()
    if (corrected || current === null || current === position) {
      finish()
      return
    }
    corrected = true
    router.options.history.go(position - current, false)
    timer = setTimeout(late, RESTORE_MS)
  }
  timer = setTimeout(late, RESTORE_MS)
  window.addEventListener('popstate', check)
}

function install(router: Router): BackState | undefined {
  const existing = states.get(router)
  if (existing) return existing
  const history = router.options?.history
  if (!history?.listen || typeof window === 'undefined') return undefined
  const state: BackState = { router, open: [], position: positionOf(router), entered: -Infinity, pop: null, own: -Infinity, refused: null }
  states.set(router, state)

  // `router.back()` and `router.go()` come through here; the browser's
  // buttons and gestures do not. The router's own restore is silent (false).
  const go = history.go.bind(history)
  history.go = (delta, triggerListeners) => {
    if (triggerListeners !== false) state.own = performance.now()
    go(delta, triggerListeners)
  }

  // Called from the router's popstate listener, before the guards run.
  history.listen((_to, _from, info) => {
    if (info.type !== 'pop') return
    state.pop = { delta: info.delta, back: info.delta < 0, own: performance.now() - state.own < OWN_GO_MS }
    state.own = -Infinity
  })

  router.beforeEach((to) => {
    const dialog = taker(state, to)
    if (!dialog) return true
    state.refused = { dialog, delta: state.pop!.delta }
    return false
  })

  router.afterEach((to, from, failure) => {
    const { refused } = state
    const popped = state.pop !== null
    state.pop = null
    state.refused = null
    if (refused) {
      afterRestore(router, state.position, () => { void close(state, refused.dialog, refused.delta) })
      return
    }
    if (failure) return
    const before = state.position
    state.position = positionOf(router)
    if (popped) closeLeft(state)
    const moved = state.position !== before && state.position !== null && before !== null
    if (!moved || to.path !== from.path) return
    state.entered = performance.now()
    // The dialog and its entry came with one press, the dialog first.
    if (popped) return
    for (const dialog of state.open) {
      if (dialog.openedAt < lastInput || dialog.position !== before) continue
      dialog.position = state.position
      dialog.byEntry = true
    }
  })
  return state
}

/** The dialogs whose entry the Back left close with it, those the application did not close itself. */
function closeLeft(state: BackState) {
  const left = state.open.filter(dialog => dialog.byEntry && dialog.position !== null
    && state.position !== null && dialog.position > state.position)
  if (left.length) void nextTick(() => left.forEach((dialog) => { if (dialog.isOpen()) dialog.close() }))
}

async function close(state: BackState, dialog: OpenDialog, delta: number) {
  if (!dialog.isOpen()) return
  if (!dialog.byEntry) {
    dialog.dismiss()
    return
  }
  // Its entry goes, and the dialog with it.
  if (await dialog.confirm() && dialog.isOpen()) state.router.go(delta)
}

/** Whether the Back now being asked about is an open dialog's: a page's own guard has nothing to ask then. */
export function backIsForDialog(router: Router | undefined, to: RouteLocationNormalized): boolean {
  const state = router && states.get(router)
  return Boolean(state && taker(state, to))
}

/** Follows `router` for the dialogs under it; returns the function a dialog calls as it opens, which returns its removal. */
export function useDialogBack(router: Router | undefined): (entry: DialogBackEntry) => () => void {
  const state = router && install(router)
  if (!state) return () => () => undefined
  return (entry) => {
    const openedAt = performance.now()
    const dialog: OpenDialog = {
      ...entry,
      position: state.position ?? positionOf(state.router),
      path: state.router.currentRoute.value.path,
      byEntry: state.entered > lastInput,
      openedAt,
    }
    state.open.push(dialog)
    return () => {
      const at = state.open.indexOf(dialog)
      if (at >= 0) state.open.splice(at, 1)
    }
  }
}
