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

function set(modality: InputModality) {
  const root = document.documentElement
  if (root.getAttribute(MODALITY_ATTRIBUTE) !== modality) root.setAttribute(MODALITY_ATTRIBUTE, modality)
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
  element.focus({ preventScroll, focusVisible: false } as FocusOptions)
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
  const pointer = () => set('pointer')
  const options = { capture: true, passive: true }
  document.addEventListener('pointerdown', pointer, options)
  document.addEventListener('mousedown', pointer, options)
  document.addEventListener('touchstart', pointer, options)
  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || isModifierOnly(event) || isDismissOnly(event)) return
    set('keyboard')
  }, options)
}
