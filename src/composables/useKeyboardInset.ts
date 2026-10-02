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

/** Scroll `element`'s scroll container (inside `boundary`) so it is fully visible. */
export function revealInSheet(element: HTMLElement, boundary: HTMLElement): void {
  const scroller = scrollParent(element, boundary)
  if (!scroller) return
  const field = element.getBoundingClientRect()
  const view = scroller.getBoundingClientRect()
  if (field.bottom > view.bottom - REVEAL_MARGIN_PX) {
    scroller.scrollTop += Math.min(field.bottom - view.bottom + REVEAL_MARGIN_PX, field.top - view.top - REVEAL_MARGIN_PX)
  } else if (field.top < view.top + REVEAL_MARGIN_PX) {
    scroller.scrollTop -= view.top + REVEAL_MARGIN_PX - field.top
  }
}

/**
 * Keeps a bottom sheet above the on-screen keyboard while `active`.
 *
 * Writes `--inator-keyboard-inset` (the keyboard's height over the layout
 * viewport) and `--inator-visual-viewport-height` on `target`, from the
 * VisualViewport API, so the sheet's CSS can sit on top of the keyboard
 * (iOS Safari, and Android Chrome without `interactive-widget`), and sets
 * `data-inator-keyboard` while the keyboard is open. When a field
 * inside the sheet takes focus, or the keyboard changes the viewport, the
 * focused field is scrolled into view inside the sheet.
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
    if (!element || !(focused instanceof HTMLElement) || !element.contains(focused)) return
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
