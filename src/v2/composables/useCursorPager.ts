import {
  computed,
  getCurrentScope,
  onScopeDispose,
  readonly,
  shallowRef,
  shallowReadonly,
  type ComputedRef,
  type Ref,
} from 'vue'
import { apiErrorCode, hasApiStatus, isNetworkFailure, UNREACHABLE_MESSAGE } from '../api/errors'

export interface CursorPage<T> {
  items: readonly T[]
  next_cursor: string | null
  has_more: boolean
  total?: number | null
}

export interface CountedCursorPage<T> extends CursorPage<T> {
  total: number | null
}

export type CursorPagerPhase = 'reset' | 'append'

export interface CursorPagerRequestContext {
  readonly phase: CursorPagerPhase
  readonly signal: AbortSignal
}

export interface CursorPagerOptions<
  T,
  TPage extends CursorPage<T> = CursorPage<T>,
> {
  fetchPage: (
    cursor: string | null,
    context: CursorPagerRequestContext,
  ) => PromiseLike<TPage>
  mergeItems?: (current: readonly T[], incoming: readonly T[]) => readonly T[]
  errorMessage?: (error: unknown, phase: CursorPagerPhase) => string
  /**
   * A next page the server refuses its cursor for (400 with backend-kit's
   * `invalid_cursor` or a `cursor_*` code: the cursor is of another listing,
   * its query, sort or version) starts the list over from its first page,
   * once; refused again, the error is shown, and "Try again" starts over
   * rather than send that cursor again. Default `true`; `false` leaves the
   * refused cursor in place, failed like any other next page.
   */
  restartOnRefusedCursor?: boolean
}

export type CursorPagerSkipReason = 'busy' | 'complete' | 'missing-cursor'

export type CursorPagerResult<
  T,
  TPage extends CursorPage<T> = CursorPage<T>,
> =
  | { status: 'applied'; page: TPage }
  | { status: 'failed'; error: unknown }
  | { status: 'stale' }
  | { status: 'skipped'; reason: CursorPagerSkipReason }

export interface CursorPager<
  T,
  TPage extends CursorPage<T> = CursorPage<T>,
> {
  items: Readonly<Ref<readonly T[]>>
  loaded: Readonly<Ref<boolean>>
  loading: Readonly<Ref<boolean>>
  loadingMore: Readonly<Ref<boolean>>
  loadError: Readonly<Ref<string | null>>
  loadMoreError: Readonly<Ref<string | null>>
  nextCursor: Readonly<Ref<string | null>>
  hasMore: Readonly<Ref<boolean>>
  total: Readonly<Ref<number | null>>
  canAppend: ComputedRef<boolean>
  reset: () => Promise<CursorPagerResult<T, TPage>>
  append: () => Promise<CursorPagerResult<T, TPage>>
  clear: () => void
}

const defaultMergeItems = <T>(
  current: readonly T[],
  incoming: readonly T[],
): readonly T[] => [...current, ...incoming]

function defaultErrorMessage(error: unknown, phase: CursorPagerPhase): string {
  if (isNetworkFailure(error)) return UNREACHABLE_MESSAGE
  if (error instanceof Error && error.message) return error.message
  return phase === 'reset' ? 'Could not load items' : 'Could not load more items'
}

// backend-kit's `CURSOR_ERROR_CODES`: a cursor sent again is refused again.
const REFUSED_CURSOR_CODE = /^(?:invalid_cursor|cursor_[a-z_]+)$/

function isRefusedCursor(error: unknown): boolean {
  return hasApiStatus(error, 400) && REFUSED_CURSOR_CODE.test(apiErrorCode(error) ?? '')
}

function repeatedCursorError(cursor: string | null): Error {
  const detail = cursor ? ` "${cursor}"` : ''
  return new Error(`Invalid cursor page: has_more requires a new next_cursor${detail}`)
}

export function useCursorPager<
  T,
  TPage extends CursorPage<T> = CursorPage<T>,
>(options: CursorPagerOptions<T, TPage>): CursorPager<T, TPage> {
  const items = shallowRef<readonly T[]>([])
  const loaded = shallowRef(false)
  const loading = shallowRef(false)
  const loadingMore = shallowRef(false)
  const loadError = shallowRef<string | null>(null)
  const loadMoreError = shallowRef<string | null>(null)
  const nextCursor = shallowRef<string | null>(null)
  const hasMore = shallowRef(false)
  const total = shallowRef<number | null>(null)
  const seenCursors = new Set<string>()
  const mergeItems = options.mergeItems ?? defaultMergeItems<T>
  const formatError = options.errorMessage ?? defaultErrorMessage
  const restartOnRefusedCursor = options.restartOnRefusedCursor ?? true
  // The cursor the server last refused (never sent again), and whether the
  // list has started over for one since a page was last added.
  let refusedCursor: string | null = null
  let restarted = false

  let generation = 0
  let resetController: AbortController | null = null
  let appendController: AbortController | null = null
  let appendExecution: Promise<CursorPagerResult<T, TPage>> | null = null

  function errorText(error: unknown, phase: CursorPagerPhase): string {
    try {
      return formatError(error, phase)
    } catch {
      return defaultErrorMessage(error, phase)
    }
  }

  const canAppend = computed(
    () => loaded.value
      && hasMore.value
      && nextCursor.value !== null
      && !loading.value
      && !loadingMore.value,
  )

  function invalidateRequests(): number {
    generation += 1
    resetController?.abort()
    appendController?.abort()
    resetController = null
    appendController = null
    appendExecution = null
    return generation
  }

  function normalizedCursor(page: CursorPage<T>): string | null {
    if (!page.has_more) return null
    const cursor = page.next_cursor
    if (!cursor || seenCursors.has(cursor)) throw repeatedCursorError(cursor)
    return cursor
  }

  function reset(): Promise<CursorPagerResult<T, TPage>> {
    restarted = false
    return firstPage()
  }

  async function firstPage(): Promise<CursorPagerResult<T, TPage>> {
    refusedCursor = null
    const requestGeneration = invalidateRequests()
    const controller = new AbortController()
    resetController = controller
    seenCursors.clear()
    loading.value = true
    loadingMore.value = false
    loadError.value = null
    loadMoreError.value = null
    nextCursor.value = null
    hasMore.value = false
    total.value = null

    try {
      const page = await Promise.resolve().then(
        () => options.fetchPage(null, { phase: 'reset', signal: controller.signal }),
      )
      if (requestGeneration !== generation) return { status: 'stale' }

      const cursor = normalizedCursor(page)
      const nextItems = mergeItems([], page.items)
      if (requestGeneration !== generation) return { status: 'stale' }

      items.value = nextItems
      loaded.value = true
      nextCursor.value = cursor
      hasMore.value = page.has_more
      total.value = page.total ?? null
      if (cursor) seenCursors.add(cursor)
      return { status: 'applied', page }
    } catch (error) {
      if (requestGeneration !== generation) return { status: 'stale' }
      loadError.value = errorText(error, 'reset')
      return { status: 'failed', error }
    } finally {
      if (requestGeneration === generation) {
        loading.value = false
        if (resetController === controller) resetController = null
      }
    }
  }

  function append(): Promise<CursorPagerResult<T, TPage>> {
    if (appendExecution) return appendExecution
    if (loading.value) {
      return Promise.resolve({ status: 'skipped', reason: 'busy' })
    }
    if (!hasMore.value) {
      return Promise.resolve({ status: 'skipped', reason: 'complete' })
    }

    const cursor = nextCursor.value
    if (!cursor) {
      return Promise.resolve({ status: 'skipped', reason: 'missing-cursor' })
    }
    // Refused once, refused again: the next page is the first one.
    if (cursor === refusedCursor) return firstPage()

    const requestGeneration = generation
    const controller = new AbortController()
    appendController = controller
    loadingMore.value = true
    loadMoreError.value = null

    const execution: Promise<CursorPagerResult<T, TPage>> = Promise.resolve()
      .then(() => options.fetchPage(cursor, { phase: 'append', signal: controller.signal }))
      .then((page): CursorPagerResult<T, TPage> => {
        if (requestGeneration !== generation) return { status: 'stale' }

        let followingCursor: string | null
        try {
          followingCursor = normalizedCursor(page)
        } catch (error) {
          hasMore.value = false
          nextCursor.value = null
          loadMoreError.value = errorText(error, 'append')
          return { status: 'failed', error }
        }

        const nextItems = mergeItems(items.value, page.items)
        if (requestGeneration !== generation) return { status: 'stale' }

        items.value = nextItems
        nextCursor.value = followingCursor
        hasMore.value = page.has_more
        if (page.total !== null && page.total !== undefined) {
          total.value = page.total
        }
        if (followingCursor) seenCursors.add(followingCursor)
        restarted = false
        return { status: 'applied', page }
      })
      .catch((error): CursorPagerResult<T, TPage> | Promise<CursorPagerResult<T, TPage>> => {
        if (requestGeneration !== generation) return { status: 'stale' }
        if (restartOnRefusedCursor && isRefusedCursor(error)) {
          refusedCursor = cursor
          if (!restarted) {
            restarted = true
            loadingMore.value = false
            return firstPage()
          }
        }
        loadMoreError.value = errorText(error, 'append')
        return { status: 'failed', error }
      })
      .finally(() => {
        if (requestGeneration === generation) {
          loadingMore.value = false
          if (appendController === controller) appendController = null
        }
        if (appendExecution === execution) appendExecution = null
      })

    appendExecution = execution
    return execution
  }

  function clear(): void {
    invalidateRequests()
    refusedCursor = null
    restarted = false
    seenCursors.clear()
    items.value = []
    loaded.value = false
    loading.value = false
    loadingMore.value = false
    loadError.value = null
    loadMoreError.value = null
    nextCursor.value = null
    hasMore.value = false
    total.value = null
  }

  if (getCurrentScope()) onScopeDispose(clear)

  return {
    items: shallowReadonly(items),
    loaded: readonly(loaded),
    loading: readonly(loading),
    loadingMore: readonly(loadingMore),
    loadError: readonly(loadError),
    loadMoreError: readonly(loadMoreError),
    nextCursor: readonly(nextCursor),
    hasMore: readonly(hasMore),
    total: readonly(total),
    canAppend,
    reset,
    append,
    clear,
  }
}
