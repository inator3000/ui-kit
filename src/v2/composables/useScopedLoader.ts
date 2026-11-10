import { readonly, ref, watch, type Ref } from 'vue'
import { useRequestGate } from './useRequestGate'

export interface ScopedLoaderRequest {
  /** Aborted when a newer load starts, the scope changes or the owner unmounts. */
  signal: AbortSignal
}

export interface ScopedLoaderOptions<S, T> {
  /**
   * What the data belongs to: a workspace id, or a tuple such as
   * `[workspaceId, routeId]`. `null` or `undefined` means there is nothing to
   * load (no active workspace): the loader resets and stays idle.
   */
  scope: () => S | null | undefined
  /** Fetch the data for `scope`. */
  load: (scope: S, request: ScopedLoaderRequest) => Promise<T>
  /**
   * Put a loaded value into the application's state. Runs only while the
   * request is the latest one and its scope is still the current scope; an
   * error it throws is reported like a failed load.
   */
  apply: (value: T, scope: S) => void
  /** Clear the application's state; see `resetOn`. */
  reset?: () => void
  /**
   * `reset` always runs when the scope changes and when there is no scope.
   * `'scope'` (default): a reload in the same scope keeps the old data on
   * screen; `'load'`: `reset` also runs before every load.
   */
  resetOn?: 'scope' | 'load'
  /** The text for `error` when a load fails, e.g. with `requestFailureMessage`. */
  errorMessage: (error: unknown) => string
  /**
   * Load now and whenever the scope changes. Default true. With false only
   * `load()` loads; a scope change still drops the request in flight and
   * resets `loading`, `error` and the application's state.
   */
  immediate?: boolean
}

export interface ScopedLoader {
  /** True while the latest load for the current scope is in flight. */
  loading: Readonly<Ref<boolean>>
  /** `errorMessage` of the latest load's failure; null once a load starts. */
  error: Readonly<Ref<string | null>>
  /**
   * Load the current scope. Resolves true when the value was applied, the
   * request was superseded, or there is no scope; false when this request
   * failed and `error` is set.
   */
  load(): Promise<boolean>
}

/**
 * Loads data that belongs to a scope (the active workspace, a route id) and
 * drops results that arrive for a scope the user has left: the latest-request
 * gate, the scope re-check, `loading`, `error`, the reset on a scope change and
 * the invalidation on unmount that list and detail views otherwise repeat.
 */
export function useScopedLoader<S, T>(options: ScopedLoaderOptions<S, T>): ScopedLoader {
  const resetOn = options.resetOn ?? 'scope'
  const loading = ref(false)
  const error = ref<string | null>(null)
  const gate = useRequestGate({ abortable: true })
  const scopeChanges = ref(0)
  // Synchronously, so nothing of the old scope survives the change: drop its
  // request, its state and its error. A tuple scope is a new array on every
  // evaluation; compare it by value so a re-evaluation with the same parts (a
  // query change on the same route) keeps the request in flight.
  watch(
    options.scope,
    (scope, previous) => {
      if (sameScope(scope, previous)) return
      gate.invalidate()
      loading.value = false
      error.value = null
      options.reset?.()
      scopeChanges.value += 1
    },
    { flush: 'sync' },
  )

  async function load(): Promise<boolean> {
    const scope = options.scope()
    const request = gate.start()
    error.value = null
    if (scope === null || scope === undefined || resetOn === 'load') options.reset?.()
    if (scope === null || scope === undefined) {
      loading.value = false
      request.finish()
      return true
    }
    // The gate drops the request when the scope changes, a newer load starts
    // or the owner unmounts.
    const isCurrent = () => request.isCurrent()
    loading.value = true
    try {
      const value = await options.load(scope, { signal: request.signal })
      if (isCurrent()) options.apply(value, scope)
      return true
    } catch (failure) {
      if (!isCurrent()) return true
      error.value = options.errorMessage(failure)
      return false
    } finally {
      if (isCurrent()) loading.value = false
      request.finish()
    }
  }

  if (options.immediate ?? true) {
    // Before the next render, once per burst of changes: a switch and a
    // revert in one tick (A → B → A) still reloads A, whose request the
    // switch dropped.
    watch(scopeChanges, () => void load(), { immediate: true })
  }

  return { loading: readonly(loading), error: readonly(error), load }
}

function sameScope(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((item, index) => Object.is(item, right[index]))
  }
  return Object.is(left, right)
}
