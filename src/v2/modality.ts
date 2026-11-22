import './styles/modality.css'

// The keys that only change what the next key means (UI Events' modifier
// keys, `OS` is Firefox's old name for the Windows key). Pressed on their
// own they are not the keyboard taking over: Shift on its way to Shift+Tab
// or a capital letter, Control to a shortcut, Caps Lock by accident.
const MODIFIER_KEYS = new Set([
  'Alt',
  'AltGraph',
  'CapsLock',
  'Control',
  'Fn',
  'FnLock',
  'Hyper',
  'Meta',
  'NumLock',
  'OS',
  'ScrollLock',
  'Shift',
  'Super',
  'Symbol',
  'SymbolLock',
])

/**
 * A keydown of a modifier on its own (Shift, Control, Caps Lock): a list
 * opened by a pointer stays the pointer's, its focused row unringed, until
 * a key that does something (Shift+Tab, ArrowDown) is pressed.
 */
export function isModifierOnly(event: KeyboardEvent): boolean {
  return MODIFIER_KEYS.has(event.key)
}

/**
 * Escape: a dismissal, not navigation. A dialog, a sheet or a menu opened by
 * a pointer and closed with Escape hands the focus back to its trigger (a
 * row, a ⋮, a button) unringed, as the pointer left it; after the keyboard
 * the ring stays, and Tab or an arrow after Escape rings as ever.
 */
export function isDismissOnly(event: KeyboardEvent): boolean {
  return event.key === 'Escape'
}

/** What the user last moved focus with, on `<html>` as `data-inator-modality`. */
export type InputModality = 'pointer' | 'keyboard'

/** The attribute on `<html>` the kit's sheets read: `pointer` or `keyboard`. */
export const MODALITY_ATTRIBUTE = 'data-inator-modality'

let installed = false
// The last press or key that did something, a shortcut included (it opens
// a dialog as Enter on a button does): what a dialog or a menu was opened with.
let lastInput: InputModality | null = null
// How each element last took the focus: `pointer` under a pointer's
// modality or placed by `focusQuietly`, `keyboard` otherwise.
const focusOrigin = new WeakMap<Element, InputModality>()
let quieting: Element | null = null

function set(modality: InputModality) {
  const root = document.documentElement
  if (root.getAttribute(MODALITY_ATTRIBUTE) !== modality) root.setAttribute(MODALITY_ATTRIBUTE, modality)
}

/**
 * What the user last opened something with: `pointer` after a press of a
 * mouse, a finger or a pen, `keyboard` after a key that does something, a
 * shortcut (Control+K) included; a modifier alone and Escape change
 * nothing. Null before any, or without `installInputModality`. A dialog or
 * a menu reads it as it opens, to give the focus back the same way.
 */
export function lastInputModality(): InputModality | null {
  return lastInput
}

/**
 * Whether a dialog, a sheet or a popover opened with `openedBy`
 * (`lastInputModality` as it opened) gives the focus back to its trigger
 * unringed, `from` what has the focus in it as it closes: when a pointer
 * opened it and the keyboard has not moved the focus in it since. A search
 * typed into and Escape twice move nothing: the trigger gets the focus back
 * as the pointer left it. A Tab to its Save, an arrow down its rows did:
 * the ring stays, as after the keyboard opened it.
 */
export function returnsQuietly(openedBy: InputModality | null, from: Element | null): boolean {
  if (openedBy !== 'pointer') return false
  return !(from && focusOrigin.get(from) === 'keyboard')
}

/** Gives the focus back to a trigger (a menu's button), unringed when `quiet` (`returnsQuietly`). A Tab after it rings. */
export function returnFocus(element: HTMLElement, quiet: boolean, { preventScroll = true } = {}): void {
  if (quiet) focusQuietly(element, { preventScroll })
  else element.focus({ preventScroll })
}

/**
 * Whether `element` has the focus from the keyboard (a Tab, an arrow, Enter
 * on a menu's row), not from a pointer's press or a focus given back
 * unringed after a pointer (`returnFocus`, `focusQuietly`). A menu's button
 * opens on ArrowDown or ArrowUp only then: with the focus a pointer left on
 * it, an arrow is the page's (it scrolls), Enter and Space still open it.
 * True without `installInputModality`, which is what follows it.
 */
export function focusedByKeyboard(element: Element): boolean {
  if (!installed) return true
  return focusOrigin.get(element) !== 'pointer'
}

/**
 * Focuses `element` without lighting its ring, as a pointer would leave it:
 * `focus({ focusVisible: false })`, the element blurred first so a focus it
 * already had is placed again. Where the browser lights it all the same
 * (no `focusVisible` option), the document is put back to `pointer`
 * modality, whose rings stay off until the next Tab or arrow; only once
 * `installInputModality` follows the keys, or nothing would ever bring
 * them back. A field one types into keeps its ring either way.
 */
export function focusQuietly(element: HTMLElement, { preventScroll = true } = {}): void {
  if (document.activeElement === element) element.blur()
  quieting = element
  try {
    element.focus({ preventScroll, focusVisible: false } as FocusOptions)
  } finally {
    quieting = null
  }
  if (installed && element.matches(':focus-visible')) set('pointer')
}

/**
 * Follows the document's input modality on `<html>` (`data-inator-modality`):
 * `pointer` from a press of a mouse, a finger or a pen, `keyboard` from a
 * key that does something. A modifier alone (Shift on its way to Shift+Tab,
 * Caps Lock), a shortcut (Control, Alt or Meta held) and Escape (a
 * dismissal: focus back on a trigger, see `isDismissOnly`) leave it as it was,
 * although Chromium turns a clicked element's focus `:focus-visible` on any
 * key; under `pointer` the kit's focus rings stay off (`modality.css`), and
 * the first Tab or arrow brings them back. Installed once for the document
 * by the frames every application goes through (AppScaffold, AppLayout, the
 * auth pages); listens for the page's life.
 */
export function installInputModality(): void {
  if (installed || typeof document === 'undefined') return
  installed = true
  const pointer = () => {
    lastInput = 'pointer'
    set('pointer')
  }
  const options = { capture: true, passive: true }
  document.addEventListener('pointerdown', pointer, options)
  document.addEventListener('mousedown', pointer, options)
  document.addEventListener('touchstart', pointer, options)
  document.addEventListener('keydown', (event) => {
    if (isModifierOnly(event) || isDismissOnly(event)) return
    lastInput = 'keyboard'
    if (event.altKey || event.ctrlKey || event.metaKey) return
    set('keyboard')
  }, options)
  document.addEventListener('focusin', (event) => {
    if (!(event.target instanceof Element)) return
    const byPointer = quieting === event.target || document.documentElement.getAttribute(MODALITY_ATTRIBUTE) === 'pointer'
    focusOrigin.set(event.target, byPointer ? 'pointer' : 'keyboard')
  }, options)
}
