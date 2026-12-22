import {
  computed,
  getCurrentScope,
  onScopeDispose,
  readonly,
  ref,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
  type WatchSource,
} from 'vue'
import { requestFailureMessage } from '../api/errors'
import { useRequestGate } from './useRequestGate'

/**
 * Where a search is:
 * - `idle`: nothing typed; `items` are the suggestions, if there are any;
 * - `searching`: typed, not answered yet (from the first letter on, the
 *   `delay` included); `items` are still the last answer's;
 * - `failed`: `error` says why, `retry()` asks again;
 * - `none`: the server answered, and nobody is found;
 * - `found`: `items` are the answer.
 */
export type RecordSearchStatus = 'idle' | 'searching' | 'failed' | 'none' | 'found'

/** What a search answers: the rows, or a page of them. */
export type RecordSearchAnswer<T> = readonly T[] | { readonly items: readonly T[] }

export interface RecordSearchRequest {
  /** Aborted when a later search starts, the box is emptied or the owner goes. */
  signal: AbortSignal
}

export interface RecordSearchOptions<T> {
  /** Asks the server. `text` is what was typed, trimmed, never empty. */
  search: (text: string, request: RecordSearchRequest) => Promise<RecordSearchAnswer<T>>
  /** What an empty box offers (the last cited, the first by name). Without it, nothing. */
  suggest?: (request: RecordSearchRequest) => Promise<RecordSearchAnswer<T>>
  /** The box's text, if the application has it already; otherwise the search makes one. */
  query?: Ref<string>
  /** The pause in typing before it asks, in ms. Default 200. */
  delay?: number
  /** Fewer characters than this are not searched. Default 1. */
  minLength?: number
  /**
   * Whether the search is on: a dialog's `show`. Turning it off cancels the
   * search and empties the box; turning it on starts with the suggestions.
   */
  active?: MaybeRefOrGetter<boolean>
  /** Search again at once when one of these changes (people or sources, the workspace); the old rows go. */
  restartOn?: WatchSource | readonly WatchSource[]
  /** The words of `error`. Default `requestFailureMessage(error, 'The search did not work.')`. */
  errorMessage?: (error: unknown) => string
}

export interface RecordSearch<T> {
  /** The box: `v-model="query"`. */
  query: Ref<string>
  status: Readonly<Ref<RecordSearchStatus>>
  items: Readonly<ShallowRef<readonly T[]>>
  /** Why it failed; null otherwise. */
  error: Readonly<Ref<string | null>>
  /** A request is out or about to be, for the suggestions too. */
  loading: ComputedRef<boolean>
  /** Ask again, at once: after a failure, or when the records changed. */
  retry: () => void
  /** Empties the box and cancels the search. */
  clear: () => void
}

/**
 * A search box over the server's records: waits for a pause in typing, asks,
 * and drops an answer that comes late (a later search, an emptied box, a
 * closed dialog). `status` tells "not answered yet" and "failed" apart from
 * "nobody found", so the words for the last are shown only when it is so.
 */
export function useRecordSearch<T>(options: RecordSearchOptions<T>): RecordSearch<T> {
  const query = options.query ?? ref('')
  const status = ref<RecordSearchStatus>('idle')
  const items = shallowRef<readonly T[]>([])
  const error = ref<string | null>(null)
  const suggesting = ref(false)
  const gate = useRequestGate({ abortable: true })
  const minLength = options.minLength ?? 1
  const isActive = () => options.active === undefined || toValue(options.active)
  let timer: ReturnType<typeof setTimeout> | undefined

  const typed = () => {
    const text = query.value.trim()
    return text.length >= minLength ? text : ''
  }

  function cancel() {
    clearTimeout(timer)
    gate.invalidate()
    suggesting.value = false
    error.value = null
  }

  async function ask(text: string) {
    const request = gate.start()
    try {
      const answer = await (text
        ? options.search(text, { signal: request.signal })
        : options.suggest!({ signal: request.signal }))
      if (!request.isCurrent()) return
      items.value = 'items' in answer ? answer.items : answer
      if (text) status.value = items.value.length ? 'found' : 'none'
    } catch (failure) {
      if (!request.isCurrent()) return
      items.value = []
      error.value = options.errorMessage?.(failure) ?? requestFailureMessage(failure, 'The search did not work.')
      status.value = 'failed'
    } finally {
      if (request.isCurrent()) suggesting.value = false
      request.finish()
    }
  }

  let asked = ''
  function start(wait: number) {
    cancel()
    asked = typed()
    if (!isActive()) {
      items.value = []
      status.value = 'idle'
      return
    }
    if (asked) {
      status.value = 'searching'
      timer = setTimeout(() => void ask(asked), wait)
      return
    }
    items.value = []
    status.value = 'idle'
    if (!options.suggest) return
    suggesting.value = true
    void ask('')
  }
  const now = () => {
    start(0)
  }

  // Synchronously: nothing is rendered between the letter and `searching`.
  // A space at the end changes nothing.
  watch(query, () => { if (typed() !== asked) start(options.delay ?? 200) }, { flush: 'sync' })
  if (options.active !== undefined) {
    watch(isActive, (on) => {
      query.value = ''
      if (on || asked || status.value !== 'idle' || items.value.length || suggesting.value) now()
    }, { flush: 'sync' })
  }
  if (options.restartOn) {
    watch(options.restartOn as WatchSource, () => {
      items.value = []
      now()
    }, { flush: 'sync' })
  }
  if (getCurrentScope()) onScopeDispose(() => clearTimeout(timer))
  if (isActive() && (typed() || options.suggest)) now()

  return {
    query,
    status: readonly(status),
    items,
    error: readonly(error),
    loading: computed(() => suggesting.value || status.value === 'searching'),
    retry: now,
    clear: () => {
      query.value = ''
    },
  }
}
