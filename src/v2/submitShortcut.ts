// Ctrl+Enter (⌘+Enter on a Mac) does from anywhere in a form or a dialog
// what its main button does: from a text area too, where Enter and
// Shift+Enter stay a new line, and from a field whose Enter picks a
// suggestion or opens a list.

let installed = false

const SUBMIT = 'button:not([type]), button[type="submit"], input[type="submit"]'

function enabled(button: HTMLElement): boolean {
  return !(
    (button as HTMLButtonElement).disabled ||
    button.getAttribute('aria-disabled') === 'true' ||
    button.classList.contains('ik-button--loading')
  )
}

/** The dialog's main action: the last primary button of its own footer (a
 * danger button, Delete, never answers a shortcut). */
function dialogPrimary(dialog: Element): HTMLElement | null {
  const buttons = [...dialog.querySelectorAll<HTMLElement>('.ik-modal-footer .ik-button--primary:not(.ik-button--danger)')]
  return buttons.filter((button) => button.closest('dialog') === dialog).at(-1) ?? null
}

/**
 * What Ctrl+Enter at `from` does, or null for nothing: a form's own submit
 * button submits it; a form without one, or no form, takes its dialog's
 * primary button; a form in no dialog with no submit button submits as
 * Enter in its only field would. A disabled or busy button does nothing.
 */
export function submitShortcutAction(from: Element): (() => void) | null {
  const form = from.closest('form')
  const own = form ? [...form.querySelectorAll<HTMLElement>(SUBMIT)].find((b) => b.closest('form') === form) : undefined
  if (form && own) return enabled(own) ? () => form.requestSubmit(own as HTMLButtonElement) : null
  const dialog = from.closest('dialog')
  const primary = dialog ? dialogPrimary(dialog) : null
  if (primary) return enabled(primary) ? () => primary.click() : null
  return form ? () => form.requestSubmit() : null
}

/**
 * Ctrl+Enter or ⌘+Enter in a form or a dialog submits it
 * (`submitShortcutAction`), wherever the focus is in it. A key a field has
 * already taken (`preventDefault`), Shift or Alt held, or a key that is
 * still composing text (an IME) is left alone. Installed once for the
 * document by the frames every application goes through (AppScaffold,
 * AppLayout, the auth pages); listens for the page's life.
 */
export function installSubmitShortcut(): void {
  if (installed || typeof document === 'undefined') return
  installed = true
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return
    if (event.shiftKey || event.altKey || event.repeat || event.isComposing || event.defaultPrevented) return
    const action = event.target instanceof Element ? submitShortcutAction(event.target) : null
    if (!action) return
    event.preventDefault()
    action()
  })
}
