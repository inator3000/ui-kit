import { onScopeDispose, readonly, ref, watch, type Ref } from 'vue'

export type KeyboardInsetViewport = Pick<VisualViewport, 'height' | 'offsetTop'>

/** Space the field keeps between itself and the sheet's scroll edge. */
const REVEAL_MARGIN_PX = 12
/** iOS opens its keyboard after focus; reveal again once it has settled. */
const KEYBOARD_SETTLE_MS = 320

/**
 * How much of the layout viewport's bottom the on-screen keyboard covers:
 * the layout height below the visual viewport. 0 without a keyboard, and on
 * Android Chrome with `interactive-widget=resizes-content`, where the layout
 * viewport itself shrinks.
 */
export function keyboardInset(layoutHeight: number, viewport: KeyboardInsetViewport | null | undefined): number {
  if (!viewport) return 0
  return Math.max(0, Math.round(layoutHeight - viewport.offsetTop - viewport.height))
}

function scrollParent(element: HTMLElement, boundary: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node && boundary.contains(node); node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node
  }
  return null
}

/**
 * Scroll `element`'s scroll container (inside `boundary`) so it is fully
 * visible. A field that is all its scroll container scrolls, and taller than
 * it, has that container for its own box (a code editor's text, scrolled
 * inside the field): the box is revealed instead, in the container around
 * it, and the text stays where the user scrolled it; revealing the text's
 * top jumped it back to its first line. A tall field in a sheet body that
 * scrolls more than it is revealed as any other.
 */
export function revealInSheet(element: HTMLElement, boundary: HTMLElement): void {
  let shown = element
  let scroller = scrollParent(shown, boundary)
  const height = shown.getBoundingClientRect().height
  if (scroller && height > scroller.clientHeight && scroller.scrollHeight - height <= REVEAL_MARGIN_PX) {
    shown = scroller
    scroller = scrollParent(shown, boundary)
  }
  if (!scroller) return
  const field = shown.getBoundingClientRect()
  const view = scroller.getBoundingClientRect()
  if (field.bottom > view.bottom - REVEAL_MARGIN_PX) {
    scroller.scrollTop += Math.min(field.bottom - view.bottom + REVEAL_MARGIN_PX, field.top - view.top - REVEAL_MARGIN_PX)
  } else if (field.top < view.top + REVEAL_MARGIN_PX) {
    scroller.scrollTop -= view.top + REVEAL_MARGIN_PX - field.top
  }
}

/** Input types that never open an on-screen keyboard. */
const NON_TEXT_INPUT_TYPES = new Set(['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'])

/**
 * Whether `element` is a field the keyboard types into. Only these are
 * revealed: a focused container (a drawer focusing its form on open) may be
 * taller than the sheet, and revealing it scrolls the sheet back to its top.
 */
function isTextEntry(element: HTMLElement): boolean {
  if (element instanceof HTMLInputElement) return !NON_TEXT_INPUT_TYPES.has(element.type)
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return true
  const editable = element.closest('[contenteditable]')?.getAttribute('contenteditable')
  return editable != null && editable !== 'false'
}

/**
 * Keeps a bottom sheet above the on-screen keyboard while `active`.
 *
 * Writes `--inator-keyboard-inset` (the keyboard's height over the layout
 * viewport) and `--inator-visual-viewport-height` on `target`, from the
 * VisualViewport API, so the sheet's CSS can sit on top of the keyboard
 * (iOS Safari, and Android Chrome without `interactive-widget`), and sets
 * `data-inator-keyboard` while the keyboard is open. When a text field
 * (input, textarea, select, contenteditable) inside the sheet takes focus, or
 * the keyboard changes the viewport, the focused field is scrolled into view
 * inside the sheet; other focused elements leave the sheet's scroll alone.
 */
export function useKeyboardInset(
  target: Readonly<Ref<HTMLElement | null | undefined>>,
  active: Readonly<Ref<boolean>>,
): { inset: Readonly<Ref<number>> } {
  const inset = ref(0)
  if (typeof window === 'undefined') return { inset: readonly(inset) }

  let element: HTMLElement | null = null
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  function revealFocused() {
    const focused = document.activeElement
    if (!element || !(focused instanceof HTMLElement) || !element.contains(focused) || !isTextEntry(focused)) return
    revealInSheet(focused, element)
  }

  function update() {
    const viewport = window.visualViewport
    if (!element || !viewport) return
    inset.value = keyboardInset(window.innerHeight, viewport)
    element.style.setProperty('--inator-keyboard-inset', `${inset.value}px`)
    element.style.setProperty('--inator-visual-viewport-height', `${Math.round(viewport.height)}px`)
    element.toggleAttribute('data-inator-keyboard', inset.value > 0)
    revealFocused()
  }

  function onFocusIn() {
    revealFocused()
    clearTimeout(settleTimer)
    settleTimer = setTimeout(update, KEYBOARD_SETTLE_MS)
  }

  function detach() {
    clearTimeout(settleTimer)
    window.visualViewport?.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('scroll', update)
    if (element) {
      element.removeEventListener('focusin', onFocusIn)
      element.style.removeProperty('--inator-keyboard-inset')
      element.style.removeProperty('--inator-visual-viewport-height')
      element.removeAttribute('data-inator-keyboard')
    }
    element = null
    inset.value = 0
  }

  watch([target, active], ([nextTarget, isActive]) => {
    detach()
    if (!isActive || !nextTarget) return
    element = nextTarget
    element.addEventListener('focusin', onFocusIn)
    window.visualViewport?.addEventListener('resize', update)
    window.visualViewport?.addEventListener('scroll', update)
    update()
  }, { immediate: true, flush: 'post' })

  onScopeDispose(detach)
  return { inset: readonly(inset) }
}
