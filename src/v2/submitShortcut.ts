// Ctrl+Enter (⌘+Enter on a Mac) does from anywhere in a form or a dialog
// what its main button does: from a text area too, where Enter and
// Shift+Enter stay a new line, and from a field whose Enter picks a
// suggestion or opens a list.

import { isModifierOnly } from './modality'

let installed = false

// The dialog the last shortcut acted in, until the user does anything else
// (a key, a press): closed by that save, it hands focus back unringed.
let submittedDialog: HTMLDialogElement | null = null

/**
 * Whether `dialog`'s last action was Ctrl+Enter, with no key or press since:
 * the save closes it, and the focus it hands back to the opener is not
 * ringed. A save is no navigation; a Tab or an arrow after it rings as ever.
 */
export function submittedByShortcut(dialog: Element | null): boolean {
  return dialog !== null && dialog === submittedDialog
}

const SUBMIT = 'button:not([type]), button[type="submit"], input[type="submit"]'

function enabled(button: HTMLElement): boolean {
  return !(
    button.matches(':disabled') ||
    button.getAttribute('aria-disabled') === 'true' ||
    button.classList.contains('ik-button--loading')
  )
}

const danger = (button: Element) => button.classList.contains('ik-button--danger')

/** The dialog's main action: the last primary button of its own footer (a
 * danger button, Delete, never answers a shortcut). */
function dialogPrimary(dialog: Element): HTMLElement | null {
  const buttons = [...dialog.querySelectorAll<HTMLElement>('.ik-modal-footer .ik-button--primary')]
  return buttons.filter((button) => button.closest('dialog') === dialog && !danger(button)).at(-1) ?? null
}

/**
 * What Ctrl+Enter at `from` does, or null for nothing: a form's submit
 * button submits it, inside the form or tied to it by `form=` (a dialog's
 * footer); a form without one, or no form, takes its dialog's primary
 * button; a form in no dialog with no submit button submits as Enter in its
 * only field would. A disabled or busy button, or a form whose only submit
 * buttons are danger ones, does nothing.
 */
export function submitShortcutAction(from: Element): (() => void) | null {
  const form = from.closest('form')
  const submitters = form ? [...form.elements].filter((el): el is HTMLElement => el.matches(SUBMIT)) : []
  if (form && submitters.length) {
    const own = submitters.find((button) => !danger(button))
    return own && enabled(own) ? () => form.requestSubmit(own) : null
  }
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
  const forget = () => { submittedDialog = null }
  document.addEventListener('pointerdown', forget, { capture: true, passive: true })
  document.addEventListener('keydown', (event) => {
    // A key held down repeats: its repeats are no new key (Ctrl+Enter held).
    if (!isModifierOnly(event) && !event.repeat) forget()
  }, { capture: true, passive: true })
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return
    if (event.shiftKey || event.altKey || event.repeat || event.isComposing || event.defaultPrevented) return
    const action = event.target instanceof Element ? submitShortcutAction(event.target) : null
    if (!action) return
    event.preventDefault()
    submittedDialog = (event.target as Element).closest('dialog')
    action()
  })
}
