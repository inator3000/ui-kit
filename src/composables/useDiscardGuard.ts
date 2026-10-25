import { onBeforeUnmount, onMounted, toValue, type MaybeRefOrGetter } from 'vue'
import { useDialog } from 'naive-ui'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { createConfirmAction, type ConfirmAction, type ConfirmActionOptions } from './useConfirmAction'

/** The words of the "Discard changes?" question; each one has a default. */
export type DiscardPrompt = Partial<Pick<ConfirmActionOptions, 'title' | 'content' | 'confirmLabel' | 'cancelLabel'>>

export const DEFAULT_DISCARD_PROMPT: Required<DiscardPrompt> = {
  title: 'Discard changes?',
  content: 'What you changed here is not saved yet.',
  confirmLabel: 'Discard',
  cancelLabel: 'Keep editing',
}

export type DiscardGuardOptions = {
  /** True while there is something the user would lose. */
  dirty: MaybeRefOrGetter<boolean>
  /** True while the surface the guard belongs to is open; defaults to always. */
  active?: MaybeRefOrGetter<boolean>
  prompt?: MaybeRefOrGetter<DiscardPrompt | undefined>
  /**
   * While active and dirty, reloading or leaving the page asks the browser's
   * own "Leave site?" first. Default true.
   */
  warnOnUnload?: MaybeRefOrGetter<boolean>
  /**
   * Also ask before the router leaves this page, or reuses it for another
   * path (`/classes/a` → `/classes/b`); a change of the query alone does not
   * ask. Only in the setup of a component a route renders. Default false.
   */
  route?: boolean
}

export type DiscardGuard = {
  /**
   * Resolves true when nothing would be lost or the user chose to discard,
   * false when they kept editing. A second call while the question is open
   * resolves false at once, so a sheet swiped and Escaped asks once.
   */
  confirmDiscard: () => Promise<boolean>
  /** Whether closing now would lose something (active and dirty). */
  guarding: () => boolean
}

function dialogOrNull() {
  // useDialog throws without an <n-dialog-provider>; AppScaffold has one.
  try {
    return useDialog()
  } catch {
    return null
  }
}

/**
 * Asks "Discard changes?" before a form with unsaved changes goes away.
 * `ModalCard` and `ResponsiveDrawer` use it for their `dirty` prop; call it
 * directly for other surfaces (a full-page editor's Cancel or route leave).
 * The question is the kit's confirmation dialog; without a dialog provider it
 * falls back to the browser's `confirm()`.
 */
export function useDiscardGuard(options: DiscardGuardOptions): DiscardGuard {
  const dialog = dialogOrNull()
  const ask: ConfirmAction = dialog
    ? createConfirmAction(dialog)
    : async ({ title, content }) => typeof window === 'undefined' || window.confirm(`${title}\n\n${content}`)
  const active = () => options.active === undefined || toValue(options.active)
  const guarding = () => active() && toValue(options.dirty)
  let asking = false

  async function confirmDiscard() {
    if (!guarding()) return true
    if (asking) return false
    asking = true
    try {
      return await ask({ ...DEFAULT_DISCARD_PROMPT, ...toValue(options.prompt), tone: 'danger' })
    } finally {
      asking = false
    }
  }

  function onBeforeUnload(event: BeforeUnloadEvent) {
    if (!guarding() || toValue(options.warnOnUnload) === false) return
    event.preventDefault()
    // Chromium before 119 and Safari before 17 still need returnValue set.
    event.returnValue = ''
  }

  if (options.route) {
    onBeforeRouteLeave(() => confirmDiscard())
    onBeforeRouteUpdate((to, from) => to.path === from.path || confirmDiscard())
  }

  onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

  return { confirmDiscard, guarding }
}
