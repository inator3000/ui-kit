import { inject, onBeforeUnmount, onMounted, ref, shallowReactive, shallowReadonly, watch, type Ref } from 'vue'
import { routerKey, type Router } from 'vue-router'
import { rememberFocus, restoreFocus } from './focusReturn'
import { focusQuietly, lastInputModality, returnsQuietly, type InputModality } from '../modality'
import { submittedByShortcut } from '../submitShortcut'
import { useDialogBack, type DialogBackEntry } from '../shell/dialogBack'

/** How long the panel's enter and leave transitions run (Modal.vue, ConfirmDialog.vue). */
export const DIALOG_TRANSITION_MS = 220

// The modal dialogs open now, in the order they were shown: the last is the
// top one, the only part of the page the browser has not made inert.
// Anything that must stay usable over a dialog (the `Toaster`) renders
// inside it.
const shownDialogs = shallowReactive<HTMLDialogElement[]>([])
/** The open modal dialogs, bottom to top; empty when none is open. */
export const openDialogs: readonly HTMLDialogElement[] = shallowReadonly(shownDialogs)
const shows = ref(0)
/**
 * Counts every `showModal()`, including one that puts an already open
 * dialog back on top (`raise`, the re-show after the browser closed it):
 * the top of the list does not change then, but the top layer's order
 * does, and what stood over that dialog must be shown again.
 */
export const dialogShows: Readonly<Ref<number>> = shows
function noteShown(element: HTMLDialogElement) {
  const at = shownDialogs.indexOf(element)
  if (at >= 0) shownDialogs.splice(at, 1)
  shownDialogs.push(element)
  shows.value += 1
  holdPageOverscroll()
}
function noteClosed(element: HTMLDialogElement | null | undefined) {
  if (!element) return
  const at = shownDialogs.indexOf(element)
  if (at >= 0) shownDialogs.splice(at, 1)
  holdPageOverscroll()
}

// While a dialog is open (a phone's sheets are all dialogs: More, Settings,
// a modal, an action sheet) the page does not overscroll: a pull down that
// runs out of a sheet's scroller, or starts on its handle, reaches no
// browser pull to refresh and no rubber band behind it. The page's own
// inline values come back when the last one closes.
let heldOverscroll: { html: string, body: string } | null = null
function holdPageOverscroll() {
  if (typeof document === 'undefined') return
  const { documentElement: html, body } = document
  if (shownDialogs.length && !heldOverscroll) {
    heldOverscroll = { html: html.style.overscrollBehaviorY, body: body?.style.overscrollBehaviorY ?? '' }
    html.style.overscrollBehaviorY = 'none'
    if (body) body.style.overscrollBehaviorY = 'none'
  } else if (!shownDialogs.length && heldOverscroll) {
    html.style.overscrollBehaviorY = heldOverscroll.html
    if (body) body.style.overscrollBehaviorY = heldOverscroll.body
    heldOverscroll = null
  }
}

export type DialogOptions = {
  dialog: Readonly<Ref<HTMLDialogElement | null>>
  /** Whether the application wants the dialog open. */
  show: () => boolean
  /** Escape, a click on the backdrop: the user asks to close; the owner decides. */
  dismiss: () => void
  /**
   * The browser closed the element on its own (Chromium stops honouring a
   * prevented `cancel` after repeated Escapes with no user activation
   * between them) while the owner still wants it open: it is shown again
   * first, then this is called in `dismiss`'s place.
   */
  closedByBrowser?: () => void
  /**
   * Called as the dialog opens, before the first frame: where focus is
   * placed. Right after `showModal()`, which itself focuses the first
   * control in the DOM (the ×): a placement left to `opened` showed that for
   * the length of the transition, ringed when the keyboard was the last
   * thing used. Also on a reopen inside the leave, when the element is
   * still open and `showModal()` does not run: focus was wherever the close
   * left it (the × that was clicked).
   */
  shown?: () => void
  /** Called once the dialog is in and its enter transition is over. */
  opened?: () => void
  /** Called once the dialog has closed. */
  closed?: () => void
  /**
   * Read as the dialog closes: false when what closed it took the user to
   * another page (the global search's pick). The focus then goes to no
   * control, as on a page just loaded, not back to what had it as the dialog
   * opened (the shell's Search, a control of the page left behind), where it
   * would stay from page to page. True or left out: it goes back
   * (`focusReturn`).
   */
  returnFocus?: () => boolean
  /**
   * The browser's Back while the dialog is the top one: `dismiss`, as for
   * Escape, and the page stays (`shell/dialogBack`). A dialog that can lose
   * something says when (`guarded`) and asks (`confirm`); `dismiss` replaces
   * the way out. `false`: the router's own business (a modal route).
   */
  back?: false | Partial<Pick<DialogBackEntry, 'dismiss' | 'guarded' | 'confirm' | 'close'>>
  /**
   * The panel that scales in: it grows from the point of the pointer press
   * that opened it (the button, a row), as the root's naive modals did, when
   * that press was within the last second; from its centre otherwise.
   */
  panel?: Readonly<Ref<HTMLElement | null>>
}

// The last pointer press on the page: where a dialog opened from.
let lastPress: { x: number; y: number; at: number } | null = null
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (event) => { lastPress = { x: event.clientX, y: event.clientY, at: Date.now() } }, true)
}
const PRESS_RECENT_MS = 1000

/**
 * The panel's box before its transform: its rect is the closed look's scaled
 * box (scaled around the previous origin), while `transform-origin` is in
 * the untransformed one. The dialog is not transformed, so the box is the
 * dialog's rect plus the panel's offsets, at the panel's offset size.
 */
function untransformedBox(panel: HTMLElement, dialog: HTMLElement) {
  let left = 0
  let top = 0
  let node: HTMLElement | null = panel
  while (node && node !== dialog) {
    left += node.offsetLeft
    top += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  if (!node) {
    // The offset chain did not reach the dialog: the rect, close enough.
    const rect = panel.getBoundingClientRect()
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
  }
  const rect = dialog.getBoundingClientRect()
  return { left: rect.left + left, top: rect.top + top, width: panel.offsetWidth, height: panel.offsetHeight }
}

/**
 * The transform origin for `panel`: the last press, in the panel's own
 * coordinates, or its centre. The press is usually outside the panel (the
 * button sits where the page put it, the panel in the middle), and the
 * origin goes there, past the panel's edge: the panel then grows from the
 * button itself, as naive's modals did, not from its nearest edge.
 */
function originFor(panel: HTMLElement, dialog: HTMLElement): string {
  if (!lastPress || Date.now() - lastPress.at > PRESS_RECENT_MS) return ''
  const box = untransformedBox(panel, dialog)
  return `${Math.round(lastPress.x - box.left)}px ${Math.round(lastPress.y - box.top)}px`
}

/**
 * A native `<dialog>` opened with `showModal()` while `show` is true: the
 * browser keeps the rest of the page inert and the focus inside, and gives
 * focus back on close. `open` goes true a frame after the dialog shows (the
 * panel's enter transition keys on it) and false at once on close, the
 * dialog closing when the leave transition is over. Escape and a click on
 * the backdrop (the dialog itself, a pointer that went down there too) are
 * `dismiss`, not a close: a dirty form asks first.
 */
export function useDialog(options: DialogOptions) {
  const open = ref(false)
  let leaveTimer: ReturnType<typeof setTimeout> | undefined
  let enterTimer: ReturnType<typeof setTimeout> | undefined
  let downOnBackdrop = false
  let raising = false

  const duration = () => (
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : DIALOG_TRANSITION_MS
  )

  // Under the application's router, if it has one; none is no warning.
  const watchBack = useDialogBack(options.back === false ? undefined : inject(routerKey, undefined) as Router | undefined)
  let stopBack: (() => void) | null = null
  function followBack() {
    if (options.back === false) return
    stopBack?.()
    stopBack = watchBack({
      isOpen: () => options.show() && Boolean(options.dialog.value?.isConnected),
      dismiss: options.back?.dismiss ?? (() => options.dismiss()),
      guarded: options.back?.guarded ?? (() => false),
      confirm: options.back?.confirm ?? (() => Promise.resolve(true)),
      close: options.back?.close ?? (() => options.dismiss()),
    })
  }
  function unfollowBack() {
    stopBack?.()
    stopBack = null
  }

  // Where focus was as it opened (the row's ⋮), to come back to or near (`focusReturn`).
  let opener: ReturnType<typeof rememberFocus> = null
  // What opened it, a pointer or the keyboard: the focus goes back as it came.
  let openedBy: InputModality | null = null

  function enter() {
    const element = options.dialog.value
    if (!element) return
    clearTimeout(leaveTimer)
    if (!element.open) {
      opener = rememberFocus(document.activeElement)
      openedBy = lastInputModality()
      element.showModal()
    }
    noteShown(element)
    followBack()
    options.shown?.()
    const panel = options.panel?.value
    if (panel) panel.style.transformOrigin = originFor(panel, element)
    // The closed look must be computed before the open class lands, or the
    // transition has nothing to go from: a style flush now (the frame's
    // callback runs before its style pass, so the frame alone was not one).
    void element.getBoundingClientRect()
    requestAnimationFrame(() => {
      if (!options.show()) return
      open.value = true
      clearTimeout(enterTimer)
      enterTimer = setTimeout(() => { if (options.show()) options.opened?.() }, duration())
    })
  }

  function leave() {
    const element = options.dialog.value
    clearTimeout(enterTimer)
    open.value = false
    unfollowBack()
    // Not open (mounted closed, or closed by the browser already): nothing leaves.
    if (!element?.open) return
    clearTimeout(leaveTimer)
    leaveTimer = setTimeout(() => {
      if (options.show()) return
      // Opened by a pointer and no focus moved in it by the keyboard since
      // (a search typed into, Escape to clear it and Escape to close), or
      // saved with Ctrl+Enter: the opener gets the focus back unringed, as
      // after a pointer's Save (the browser lights it, the field typed in
      // before having been `:focus-visible`); a Tab after it rings. Opened
      // by the keyboard, or a Save reached with Tab, the ring stays.
      const inside = element.contains(document.activeElement) ? document.activeElement : null
      const quiet = returnsQuietly(openedBy, inside) || submittedByShortcut(element)
      if (element.open) element.close()
      noteClosed(element)
      const active = document.activeElement
      if (options.returnFocus?.() === false) {
        // A modal's close gives the focus back to the opener all the same: taken
        // off it again, unless a dialog still open has it (one the page left
        // behind opened as the user went, "Discard changes?").
        if (active instanceof HTMLElement && active !== document.body && !shownDialogs.some(open => open.contains(active))) active.blur()
      } else {
        if (quiet && active instanceof HTMLElement && active !== document.body) focusQuietly(active)
        // The browser gave focus back to the opener; if that is gone (the row deleted), or goes, near it instead.
        restoreFocus(opener, { quiet })
      }
      opener = null
      openedBy = null
      options.closed?.()
    }, duration())
  }

  onMounted(() => {
    watch(options.show, visible => (visible ? enter() : leave()), { immediate: true })
  })
  onBeforeUnmount(() => {
    clearTimeout(enterTimer)
    clearTimeout(leaveTimer)
    const element = options.dialog.value
    if (element?.open) element.close()
    noteClosed(element)
    unfollowBack()
  })

  /** Escape: the browser's `cancel`; prevented, the owner decides. Only the
   * dialog's own: a file input's picker dismissed fires a `cancel` that
   * bubbles up to here, and is no Escape (it closed the form it was in). */
  function onCancel(event: Event) {
    if (!isOwn(event)) return
    event.preventDefault()
    options.dismiss()
  }

  /** Whether the event is the dialog's own, not one bubbled from inside it. */
  function isOwn(event: Event) {
    return event.target === options.dialog.value
  }

  /** The browser closed it anyway (repeated Escapes without a gesture, a close
   * watcher). While the owner wants it open it goes straight back up, as it
   * was (`open` stays true: no transition), and the owner decides as for an
   * Escape; a dirty or busy dialog stays, with its edits. Only the dialog's
   * own `close`, as for `cancel`. */
  function onClose(event?: Event) {
    if (event && !isOwn(event)) return
    // `close()` queues its event: the one from `raise()` arrives here later,
    // and is the raise, not a close.
    if (raising) {
      raising = false
      return
    }
    const element = options.dialog.value
    // Up again by the time its `close` arrives: the leave closed it and the
    // owner asked for it in that same task (`enter()` showed it again).
    // Nothing closed it; taken for the browser's, a clean one was dismissed.
    if (element?.open) return
    if (options.show() && element?.isConnected) {
      if (!element.open) element.showModal()
      noteShown(element)
      ;(options.closedByBrowser ?? options.dismiss)()
      return
    }
    noteClosed(element)
    open.value = false
  }

  function onPointerdown(event: PointerEvent) {
    downOnBackdrop = event.target === options.dialog.value
  }

  function onClick(event: MouseEvent) {
    const onBackdrop = event.target === options.dialog.value && downOnBackdrop
    downOnBackdrop = false
    if (onBackdrop) options.dismiss()
  }

  /** Puts an open dialog back on top of the top layer (a dialog under it was
   * shown again and covered it): closed and shown at once, which is no
   * close to the owner; the `close` event it queues is swallowed when it
   * comes. */
  function raise() {
    const element = options.dialog.value
    if (!element?.open || !options.show()) return
    raising = true
    element.close()
    element.showModal()
    noteShown(element)
  }

  return { open, onCancel, onClose, onPointerdown, onClick, raise, isOwn }
}

export const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/** The first control inside `root` that is not inside `except`. */
export function firstControl(root: HTMLElement, except?: HTMLElement | null): HTMLElement | null {
  for (const control of root.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    if (except?.contains(control)) continue
    return control
  }
  return null
}
