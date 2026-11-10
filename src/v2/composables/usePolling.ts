import { getCurrentScope, onScopeDispose, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

export interface PollingOptions {
  /** Time from the end of one run to the start of the next. */
  intervalMs: MaybeRefOrGetter<number>
  /** Run once at start, before the first interval. Default: true. */
  immediate?: boolean
  /**
   * Stop while the tab is hidden and run at once when it is shown again.
   * Default: true.
   */
  pauseWhenHidden?: boolean
  /** Poll only while this is true (a page that is open, a job that runs). Default: true. */
  enabled?: MaybeRefOrGetter<boolean>
}

export interface Polling {
  /** True while a run is in flight. */
  readonly running: Readonly<Ref<boolean>>
  /** Run now, unless a run is in flight; the next interval starts after it. */
  refresh(): Promise<void>
  /** Stop polling until `start()`. */
  stop(): void
  /** Start polling again after `stop()`: runs at once. */
  start(): void
}

/**
 * Run `task` every `intervalMs`, one run at a time: the next interval starts
 * when a run ends, so a slow response is never overtaken by the following
 * request, and a tick that falls in a run is skipped instead of piling up.
 * A hidden tab does not poll. A failing run does not stop polling; `task`
 * reports its own errors. Stops with the component or effect scope.
 */
export function usePolling(task: () => unknown, options: PollingOptions): Polling {
  const running = shallowRef(false)
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null
  let disposed = false

  const hidden = () => options.pauseWhenHidden !== false
    && typeof document !== 'undefined'
    && document.visibilityState === 'hidden'
  const active = () => !disposed && !stopped && toValue(options.enabled ?? true) && !hidden()

  function clear(): void {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  function schedule(): void {
    clear()
    if (!active()) return
    const interval = toValue(options.intervalMs)
    if (!Number.isFinite(interval) || interval <= 0) return
    timer = setTimeout(() => {
      timer = null
      void refresh()
    }, interval)
  }

  async function refresh(): Promise<void> {
    if (running.value || disposed) return
    clear()
    running.value = true
    try {
      await task()
    } catch {
      // The task shows its own failure; the next interval tries again.
    } finally {
      running.value = false
      schedule()
    }
  }

  function resume(): void {
    if (!active() || running.value) return
    void refresh()
  }

  const onVisibility = () => {
    if (hidden()) clear()
    else resume()
  }
  if (typeof document !== 'undefined' && options.pauseWhenHidden !== false) {
    document.addEventListener('visibilitychange', onVisibility)
  }

  watch(() => toValue(options.enabled ?? true), enabled => {
    if (enabled) resume()
    else clear()
  })
  watch(() => toValue(options.intervalMs), () => {
    if (!running.value) schedule()
  })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      clear()
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
    })
  }

  if (options.immediate === false) schedule()
  else resume()

  return {
    running: readonly(running),
    refresh,
    stop() {
      stopped = true
      clear()
    },
    start() {
      stopped = false
      resume()
    },
  }
}
