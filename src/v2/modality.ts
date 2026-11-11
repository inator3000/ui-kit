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
