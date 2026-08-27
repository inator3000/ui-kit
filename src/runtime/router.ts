import type {
  NavigationGuardReturn,
  RouteLocationNormalized,
  Router,
} from 'vue-router'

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
}: InatorRouterLifecycleOptions): InatorRouterLifecycle {
  if (!appTitle.trim()) throw new TypeError('appTitle must not be empty')
  const authPaths = new Set(authRoutePaths)

  const removeGuard = router.beforeEach(async (to) => {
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

  const removeAfter = router.afterEach((to) => {
    if (!titleDocument) return
    const title = pageTitle(to)
    titleDocument.title = title ? `${title} - ${appTitle}` : appTitle
  })

  return {
    dispose() {
      removeGuard()
      removeAfter()
    },
  }
}
