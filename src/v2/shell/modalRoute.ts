import { computed, defineComponent, h, provide, shallowReactive, shallowRef, type ComputedRef, type ShallowRef } from 'vue'
import {
  loadRouteLocation,
  routeLocationKey,
  RouterView,
  START_LOCATION,
  useRouter,
  type RouteLocationNormalized,
  type RouteLocationNormalizedLoaded,
  type RouteLocationRaw,
  type RouteRecordRaw,
  type Router,
} from 'vue-router'
import { useWorkspaceScope } from './workspaceScope'

// A modal route: a URL (`/settings/workspaces`) whose page is a dialog over
// the page the user was on. The router goes there as to any route, so a
// link, a reload, the browser's back and a deep link all work; the page
// under it stays mounted (`PageRouterView` renders it, not the modal
// route), and closing goes back to it.
//
// Where it goes back to is kept in the history entry itself
// (`history.state[MODAL_STATE_KEY]`): the page's path, and the position of
// its entry when the modal was pushed over it. A reload keeps it; a URL
// opened afresh has none, and the page under it is the route's `fallback`
// (or the one given to `installModalRoutes`, or `/`).

/** The `meta` key that makes a route a modal route: `true`, or `{ fallback }`. */
export const MODAL_ROUTE_META = 'modalRoute'

/** The key of a modal route's record in its history entry's state. */
export const MODAL_STATE_KEY = 'ikModalRoute'

export interface ModalRouteMeta {
  /** The page under the modal when it was opened from no page (a deep link, a reload in a new tab). */
  fallback?: string
}

interface ModalEntry {
  /** The full path of the page under the modal. */
  background: string
  /** The position of that page's own history entry, when the modal was pushed over it. */
  base: number | null
}

interface ModalRouteState {
  router: Router
  fallback: string
  /** The modal entry on screen, or null on a page. */
  entry: ShallowRef<ModalEntry | null>
  /** The page: the route itself, or the one under the modal; null while it loads. */
  page: ShallowRef<RouteLocationNormalizedLoaded | null>
  /** The history position after the last navigation. */
  lastPosition: number | null
}

const states = new WeakMap<Router, ModalRouteState>()

/** Whether `route` is a modal route (its record or a parent's has `meta.modalRoute`). */
export function isModalRoute(route: Pick<RouteLocationNormalized, 'matched'> | null | undefined): boolean {
  return Boolean(route?.matched.some(record => record.meta?.[MODAL_ROUTE_META]))
}

function routeFallback(route: Pick<RouteLocationNormalized, 'matched'>, fallback: string): string {
  for (const record of [...route.matched].reverse()) {
    const meta = record.meta?.[MODAL_ROUTE_META]
    if (meta && typeof meta === 'object' && typeof (meta as ModalRouteMeta).fallback === 'string') {
      return (meta as ModalRouteMeta).fallback as string
    }
  }
  return fallback
}

// The window's history, when the router is a web or hash history writing
// its own state there (a memory history does not: nothing is kept then).
function webHistory(): History | null {
  if (typeof window === 'undefined' || !window.history) return null
  const state = window.history.state as { position?: unknown } | null
  return state && typeof state.position === 'number' ? window.history : null
}

function currentPosition(): number | null {
  const position = (webHistory()?.state as { position?: unknown } | null)?.position
  return typeof position === 'number' ? position : null
}

function storedEntry(): ModalEntry | null {
  const value = (webHistory()?.state as Record<string, unknown> | null)?.[MODAL_STATE_KEY] as Partial<ModalEntry> | undefined
  if (!value || typeof value.background !== 'string') return null
  return { background: value.background, base: typeof value.base === 'number' ? value.base : null }
}

function storeEntry(entry: ModalEntry | null) {
  const history = webHistory()
  if (!history) return
  const state = { ...(history.state as Record<string, unknown>) }
  if (entry) state[MODAL_STATE_KEY] = { ...entry }
  else if (MODAL_STATE_KEY in state) delete state[MODAL_STATE_KEY]
  else return
  history.replaceState(state, '')
}

function showPage(state: ModalRouteState, target: string, wanted = target) {
  const { router } = state
  if (state.page.value?.fullPath === target) return
  let resolved
  try {
    resolved = router.resolve(target)
  } catch {
    resolved = null
  }
  // A background that is itself a modal route, or no route at all, is not
  // a page: the fallback is.
  if (!resolved || !resolved.matched.length || isModalRoute(resolved)) {
    if (target !== state.fallback) showPage(state, state.fallback, wanted)
    return
  }
  void loadRouteLocation(resolved).then((loaded) => {
    // Still the page to show (the user may have moved on meanwhile).
    if (state.entry.value?.background === wanted) state.page.value = loaded as RouteLocationNormalizedLoaded
  }, () => undefined)
}

/**
 * Makes `router`'s modal routes (`meta: { modalRoute: true }`) open over the
 * page the user was on. Call it where the router is created, before the app
 * mounts, so the first navigation (a reload on a modal URL) is seen.
 * `fallback` is the page under a modal opened from no page. Returns the
 * function that uninstalls it.
 */
export function installModalRoutes(router: Router, options: { fallback?: string } = {}): () => void {
  const existing = states.get(router)
  if (existing) {
    if (options.fallback) existing.fallback = options.fallback
    return () => undefined
  }
  const state: ModalRouteState = {
    router,
    fallback: options.fallback ?? '/',
    entry: shallowRef(null),
    page: shallowRef(null),
    lastPosition: currentPosition(),
  }
  states.set(router, state)

  const remove = router.afterEach((to, from, failure) => {
    if (failure) return
    const position = currentPosition()
    const previous = state.lastPosition
    state.lastPosition = position
    if (!isModalRoute(to)) {
      state.entry.value = null
      // A replace from the modal carried its record over: this is a page.
      storeEntry(null)
      state.page.value = router.currentRoute.value
      return
    }
    let entry = storedEntry()
    if (!entry) {
      if (isModalRoute(from) && state.entry.value) {
        // From one modal screen to the next: the same page under it.
        entry = state.entry.value
      } else if (from.matched.length) {
        // Opened from a page: pushed over it (a new entry right after the
        // page's), or replacing it (no entry to go back to).
        const pushed = position !== null && previous !== null && position === previous + 1
        entry = { background: from.fullPath, base: pushed ? previous : null }
      } else {
        entry = { background: routeFallback(to, state.fallback), base: null }
      }
      storeEntry(entry)
    }
    state.entry.value = entry
    showPage(state, entry.background)
  })

  return () => {
    remove()
    states.delete(router)
  }
}

export interface ModalRoute {
  /** Whether a modal route is on screen. */
  open: ComputedRef<boolean>
  /** The page: the route itself, or the one under the modal (null while it loads). */
  page: ComputedRef<RouteLocationNormalizedLoaded | null>
  /**
   * Closes the modal: back through the history to the page it was opened
   * over, or (a deep link, a reload in a new tab) a replace to that page.
   */
  close(): Promise<void>
  /** Opens a modal route over the page on screen, or moves to another screen of the modal. */
  push(to: RouteLocationRaw): Promise<void>
  /**
   * Goes to `to` inside the modal the way a back button does: back through
   * the history when `to` is the entry before this one, otherwise a replace.
   */
  back(to: RouteLocationRaw): Promise<void>
}

/** The modal routes of the application's router (`installModalRoutes`). */
export function useModalRoute(): ModalRoute {
  const router = useRouter() as Router | undefined
  const state = router ? states.get(router) : undefined
  const route = router?.currentRoute

  const open = computed(() => Boolean(route && isModalRoute(route.value)))
  const page = computed(() => {
    if (!route) return null
    if (!state || !isModalRoute(route.value)) return isModalRoute(route.value) ? null : route.value
    return state.page.value
  })

  async function close() {
    if (!router || !open.value) return
    const entry = state?.entry.value
    const position = currentPosition()
    if (entry && entry.base !== null && position !== null && position > entry.base) {
      router.go(entry.base - position)
      return
    }
    const fallback = entry?.background ?? (route ? routeFallback(route.value, state?.fallback ?? '/') : '/')
    await router.replace(fallback).catch(() => undefined)
  }

  async function push(to: RouteLocationRaw) {
    await router?.push(to).catch(() => undefined)
  }

  async function back(to: RouteLocationRaw) {
    if (!router) return
    const target = router.resolve(to).fullPath
    const before = (webHistory()?.state as { back?: unknown } | null)?.back
    if (before === target) router.back()
    else await router.replace(to).catch(() => undefined)
  }

  return { open, page, close, push, back }
}

/**
 * The application's `<RouterView>`, aware of modal routes: the route's page,
 * or with a modal route on screen the page under it, which stays mounted.
 * Inside it `useRoute()` is that page's route, not the modal's, so a page
 * reading its params (`/things/:id`) keeps them while a dialog is over it.
 * Its default slot is `RouterView`'s (`{ Component, route }`). In an
 * AppScaffold the page mounts again when its `activeWorkspace` changes.
 */
export const PageRouterView = defineComponent({
  name: 'PageRouterView',
  setup(_props, { slots }) {
    const modal = useModalRoute()
    const workspace = useWorkspaceScope()
    const shown = () => modal.page.value ?? (START_LOCATION as RouteLocationNormalizedLoaded)
    // As vue-router provides the current route: a getter per key.
    const pageRoute = {} as Record<string, unknown>
    for (const key of Object.keys(START_LOCATION)) {
      Object.defineProperty(pageRoute, key, { get: () => shown()[key as keyof RouteLocationNormalizedLoaded], enumerable: true })
    }
    provide(routeLocationKey, shallowReactive(pageRoute) as unknown as RouteLocationNormalizedLoaded)
    // A page is drawn anew in another workspace (`WorkspaceScoped`).
    return () => (modal.page.value ? h(RouterView, { route: modal.page.value, key: workspace.value }, slots) : null)
  },
})

/** The component of a modal route's record: it draws nothing, the dialog is the application's. */
export const ModalRouteOutlet = defineComponent({ name: 'ModalRouteOutlet', render: () => null })

/**
 * A modal route's record: `path` (with its params, e.g.
 * `/settings/:section?/:sub(.*)*`) drawing nothing of its own; the
 * application draws the dialog (a `SettingsDialog`) wherever it likes,
 * shown while the route is on screen.
 */
export function modalRoute(path: string, options: { name?: string; fallback?: string; meta?: Record<string, unknown> } = {}): RouteRecordRaw {
  return {
    path,
    ...(options.name ? { name: options.name } : {}),
    component: ModalRouteOutlet,
    meta: { ...options.meta, [MODAL_ROUTE_META]: options.fallback ? { fallback: options.fallback } : true },
  }
}
