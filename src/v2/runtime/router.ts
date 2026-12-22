import type {
  NavigationGuardReturn,
  RouteLocationNormalized,
  Router,
} from 'vue-router'
import { installScrollRestoration, type ScrollRestorationOptions } from './scrollRestoration'

export interface InatorRouterLifecycleOptions {
  router: Router
  bootstrap: () => void | Promise<void>
  isAuthenticated: () => boolean
  appTitle: string
  loginPath?: string
  authenticatedHome?: string
  authRoutePaths?: readonly string[]
  nextQueryKey?: string
  document?: Pick<Document, 'title'> | null
  requiresAuth?: (route: RouteLocationNormalized) => boolean
  isPublic?: (route: RouteLocationNormalized) => boolean
  pageTitle?: (route: RouteLocationNormalized) => string | null
  authenticatedPublicRedirect?: (
    route: RouteLocationNormalized,
  ) => NavigationGuardReturn
  /**
   * The browser window used to recover from a chunk that is gone after a
   * deploy; `null` turns the recovery off.
   */
  window?: InatorRouterWindow | null
  /**
   * Names the running build in the reload guard. Defaults to the URL of the
   * page's entry module script, which changes with every build.
   */
  buildId?: string
  /**
   * Back/forward returns to the page's scroll offset, a new page starts at
   * the top (see `installScrollRestoration`). On by default; `false` turns it
   * off, an object passes its options.
   */
  scrollRestoration?: boolean | ScrollRestorationOptions
}

export interface InatorRouterWindow {
  location: Pick<Location, 'href' | 'assign' | 'reload'>
  sessionStorage: Pick<Storage, 'getItem' | 'setItem'>
  addEventListener(type: 'vite:preloadError', listener: (event: Event) => void): void
  removeEventListener(type: 'vite:preloadError', listener: (event: Event) => void): void
  document?: Pick<Document, 'querySelector'>
}

export interface InatorRouterLifecycle {
  dispose(): void
}

export function installInatorRouterLifecycle({
  router,
  bootstrap,
  isAuthenticated,
  appTitle,
  loginPath = '/login',
  authenticatedHome = '/',
  authRoutePaths = ['/login', '/register'],
  nextQueryKey = 'next',
  document: titleDocument = typeof document === 'undefined' ? null : document,
  requiresAuth = route => route.meta.requiresAuth === true,
  isPublic = route => route.meta.public === true,
  pageTitle = route => typeof route.meta.title === 'string' ? route.meta.title : null,
  authenticatedPublicRedirect,
  window: recoveryWindow = typeof window === 'undefined' ? null : window,
  buildId,
  scrollRestoration = true,
}: InatorRouterLifecycleOptions): InatorRouterLifecycle {
  if (!appTitle.trim()) throw new TypeError('appTitle must not be empty')
  const authPaths = new Set(authRoutePaths)
  const navigation: PendingNavigation = { target: null }

  const removeGuard = router.beforeEach(async (to) => {
    navigation.target = to.fullPath
    await bootstrap()
    if (requiresAuth(to) && !isAuthenticated()) {
      return {
        path: loginPath,
        query: { [nextQueryKey]: to.fullPath },
      }
    }
    if (isPublic(to) && isAuthenticated() && authPaths.has(to.path)) {
      return authenticatedPublicRedirect?.(to) ?? { path: authenticatedHome }
    }
    return true
  })

  const removeAfter = router.afterEach((to, _from, failure) => {
    navigation.target = null
    // Refused ("Keep editing", a Back that closed a dialog): the page and its title stay.
    if (!titleDocument || failure) return
    const title = pageTitle(to)
    titleDocument.title = title ? `${title} - ${appTitle}` : appTitle
  })

  const removeRecovery = recoveryWindow
    ? installChunkLoadRecovery(router, recoveryWindow, buildId, navigation)
    : () => {}

  const removeScrollRestoration = scrollRestoration === false
    ? () => {}
    : installScrollRestoration(router, scrollRestoration === true ? {} : scrollRestoration)

  return {
    dispose() {
      removeGuard()
      removeAfter()
      removeRecovery()
      removeScrollRestoration()
    },
  }
}

// What the browsers and Vite say when a lazily loaded chunk cannot be loaded:
// Chromium, Firefox, Safari, then Vite's CSS preload.
const CHUNK_LOAD_ERROR = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i

interface PendingNavigation {
  target: string | null
}

function isChunkLoadError(error: unknown): boolean {
  return error instanceof Error && CHUNK_LOAD_ERROR.test(error.message)
}

// After a deploy the server no longer has the previous build's chunks, so an
// open tab cannot load a route it has not visited yet. Load the target as a
// full page instead, from the new build. A stamp in session storage per build
// and target allows one such load: a chunk the current build lacks reloads
// once and then reaches the application as the error it is.
function installChunkLoadRecovery(
  router: Router,
  target: InatorRouterWindow,
  buildId: string | undefined,
  navigation: PendingNavigation,
): () => void {
  const build = buildId
    ?? target.document?.querySelector('script[type="module"][src]')?.getAttribute('src')
    ?? ''
  let loading = false

  // Returns whether a full page load is under way.
  function loadFullPage(path: string | null): boolean {
    if (loading) return true
    const { location } = target
    const url = new URL(path === null ? location.href : router.resolve(path).href, location.href).href
    const stamp = `inator:chunk-reload ${build} ${url}`
    try {
      if (target.sessionStorage.getItem(stamp) !== null) return false
      target.sessionStorage.setItem(stamp, '1')
    } catch {
      // Without the stamp nothing guards against a reload loop.
      return false
    }
    loading = true
    if (url === location.href) location.reload()
    else location.assign(url)
    return true
  }

  // vue-router prints a navigation error only while it has no onError
  // listener, and a RouterLink swallows the rejection: report what is not
  // recovered the way it did.
  const removeOnError = router.onError((error, to) => {
    navigation.target = null
    if (!isChunkLoadError(error) || !loadFullPage(to.fullPath)) console.error(error)
  })
  // Vite reports every rejected dynamic import of a build, a lazy component
  // outside a navigation included, and a module that throws while it
  // evaluates too: only a chunk that cannot be loaded is recovered.
  const onPreloadError = (event: Event) => {
    if (isChunkLoadError((event as Event & { payload?: unknown }).payload)) loadFullPage(navigation.target)
  }
  target.addEventListener('vite:preloadError', onPreloadError)

  return () => {
    removeOnError()
    target.removeEventListener('vite:preloadError', onPreloadError)
  }
}
