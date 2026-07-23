import { readonly, ref, type Ref } from 'vue'

export type AsyncActionHandler<Args extends unknown[], Result> = (
  ...args: Args
) => Result | PromiseLike<Result>

export type AsyncActionRunner<Args extends unknown[], Result> = (
  ...args: Args
) => Promise<Result>

export type AsyncActionState<Args extends unknown[], Result> = {
  pending: Readonly<Ref<boolean>>
  run: AsyncActionRunner<Args, Result>
}

/**
 * Wraps an action in a single-flight guard.
 *
 * Calls made while the action is pending receive the same promise without
 * invoking the action again. Fulfilled values and rejection reasons pass
 * through unchanged, and the action can be run again after it settles.
 */
export function useAsyncAction<Args extends unknown[], Result>(
  action: AsyncActionHandler<Args, Result>,
): AsyncActionState<Args, Result> {
  const pending = ref(false)
  let inFlight: Promise<Result> | null = null

  const run: AsyncActionRunner<Args, Result> = (...args) => {
    if (inFlight) return inFlight

    pending.value = true
    const execution = Promise.resolve().then(() => action(...args))
    inFlight = execution.finally(() => {
      inFlight = null
      pending.value = false
    })
    return inFlight
  }

  return {
    pending: readonly(pending),
    run,
  }
}
