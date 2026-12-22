import { onBeforeUnmount, onMounted, toValue, type MaybeRefOrGetter } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter, type RouteLocationNormalizedLoaded, type Router } from 'vue-router'
import { confirmAction } from '../confirm'
import { backIsForDialog } from '../shell/dialogBack'
import { isModalRoute } from '../shell/modalRoute'

/** The words of the "Discard changes?" question; each one has a default. */
export type DiscardPrompt = Partial<{ title: string; content: string; confirmLabel: string; cancelLabel: string }>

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

/**
 * Asks "Discard changes?" before something with unsaved changes goes away: a
 * full-page editor's Cancel, the router leaving it (`route: true`), a reload.
 * The root's composable on v2: the question is the kit's `ConfirmDialog`,
 * shown by the `ConfirmHost` that `AppScaffold` renders (an application on
 * no scaffold mounts one), with no naive dialog provider. A v2 `Modal` asks
 * on its own (`dirty`); this is for what is not in one.
 */
export function useDiscardGuard(options: DiscardGuardOptions): DiscardGuard {
  const active = () => options.active === undefined || toValue(options.active)
  const guarding = () => active() && toValue(options.dirty)
  let asking = false

  async function confirmDiscard() {
    if (!guarding()) return true
    if (asking) return false
    asking = true
    try {
      return await confirmAction({ ...DEFAULT_DISCARD_PROMPT, ...toValue(options.prompt), tone: 'danger' })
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
    // A modal route (a SettingsDialog) opens over the page: nothing is left.
    // Nor by the browser's Back with a dialog open: it closes the dialog.
    const guardRouter = useRouter() as Router | undefined
    onBeforeRouteLeave(to => isModalRoute(to) || backIsForDialog(guardRouter, to) || confirmDiscard())
    onBeforeRouteUpdate((to, from) => to.path === from.path || backIsForDialog(guardRouter, to) || confirmDiscard())
    // With the dialog open the route is the dialog's, so the router runs no
    // leave guard of the page under it: a navigation from the dialog to
    // another page (a link in it) asks here. Back to this page (closing the
    // dialog) or to another screen of it leaves nothing. Inside
    // `PageRouterView`, `useRoute()` is this page's route.
    const router = guardRouter
    const page = useRoute() as RouteLocationNormalizedLoaded | undefined
    let removeGuard: (() => void) | undefined
    onMounted(() => {
      // The page's path as the guard runs: a reused page (`/edit/a` → `/edit/b`)
      // is the same instance on another path.
      removeGuard = router?.beforeEach((to, from) => (
        !isModalRoute(from) || isModalRoute(to) || to.path === page?.path || backIsForDialog(router, to) || confirmDiscard()
      ))
    })
    onBeforeUnmount(() => removeGuard?.())
  }

  onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

  return { confirmDiscard, guarding }
}
