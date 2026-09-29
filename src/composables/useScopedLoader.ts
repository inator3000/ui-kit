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
   * When `reset` runs besides "no scope": `'scope'` (default) when the scope
   * changes, so a reload in the same scope keeps the old data on screen;
   * `'load'` before every load.
   */
  resetOn?: 'scope' | 'load'
  /** The text for `error` when a load fails, e.g. with `requestFailureMessage`. */
  errorMessage: (error: unknown) => string
  /** Load now and whenever the scope changes. Default true; false: only `load()` loads. */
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
  // A tuple scope is a new array on every evaluation; compare it by value so a
  // re-evaluation with the same parts (a query change on the same route) keeps
  // the request in flight.
  watch(options.scope, (scope, previous) => {
    if (!sameScope(scope, previous)) gate.invalidate()
  }, { flush: 'sync' })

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
    let started = false
    watch(
      options.scope,
      (scope, previous) => {
        if (started && sameScope(scope, previous)) return
        started = true
        // load() itself resets when there is no scope.
        if (resetOn === 'scope' && scope !== null && scope !== undefined) options.reset?.()
        void load()
      },
      { immediate: true },
    )
  }

  return { loading: readonly(loading), error: readonly(error), load }
}

function sameScope(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((item, index) => Object.is(item, right[index]))
  }
  return Object.is(left, right)
}
