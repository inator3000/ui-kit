// The latest-wins and the abortable gates moved under src/v2
// (`src/v2/runtime/requests.ts`): the v2 auth page controller runs on the
// first, the v2 `useRequestGate` on both. Re-exported here, one module. The
// durable mutation gate stays on the root.
export {
  createAbortableRequestGate,
  createLatestRequestGate,
  type AbortableRequestGate,
  type AbortableRequestToken,
  type LatestRequestGate,
  type LatestRequestToken,
} from '../v2/runtime/requests'

export type DurableMutationLease = () => void

export interface DurableMutationGate {
  begin(): DurableMutationLease | null
  isPending(): boolean
}

export function createDurableMutationGate(
  onPendingChange: (pending: boolean) => void = () => {},
): DurableMutationGate {
  let activeLease: symbol | null = null

  return {
    begin() {
      if (activeLease) return null
      const lease = Symbol('durable-mutation')
      activeLease = lease
      onPendingChange(true)
      return () => {
        if (activeLease !== lease) return
        activeLease = null
        onPendingChange(false)
      }
    },
    isPending: () => activeLease !== null,
  }
}
