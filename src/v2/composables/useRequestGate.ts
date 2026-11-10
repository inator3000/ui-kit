import { getCurrentScope, onScopeDispose, watch, type WatchSource } from 'vue'
import {
  createAbortableRequestGate,
  createLatestRequestGate,
  type AbortableRequestGate,
  type LatestRequestGate,
} from '../runtime/requests'

export interface RequestGateOptions {
  /**
   * Drop every request started so far when one of these sources changes: a
   * route id, the active workspace, a dialog's `show`. Checked synchronously,
   * so a response that arrives after the change is never current.
   */
  invalidateOn?: WatchSource | readonly WatchSource[]
}

export interface ScopedGate {
  /** False once the component or effect scope that created the gate is gone. */
  isScopeActive(): boolean
}

export type ScopedLatestRequestGate = LatestRequestGate & ScopedGate
export type ScopedAbortableRequestGate = AbortableRequestGate & ScopedGate

/**
 * `createLatestRequestGate` (or, with `abortable: true`,
 * `createAbortableRequestGate`) tied to the current component or effect scope:
 * the gate is invalidated when the scope is disposed and whenever a source in
 * `invalidateOn` changes.
 */
export function useRequestGate(options?: RequestGateOptions & { abortable?: false }): ScopedLatestRequestGate
export function useRequestGate(options: RequestGateOptions & { abortable: true }): ScopedAbortableRequestGate
export function useRequestGate(
  options: RequestGateOptions & { abortable?: boolean } = {},
): ScopedLatestRequestGate | ScopedAbortableRequestGate {
  const gate = options.abortable ? createAbortableRequestGate() : createLatestRequestGate()
  let scopeActive = true
  if (options.invalidateOn) {
    watch(options.invalidateOn as WatchSource, () => gate.invalidate(), { flush: 'sync' })
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      scopeActive = false
      gate.invalidate()
    })
  }
  return { ...gate, isScopeActive: () => scopeActive }
}
