export interface LatestRequestToken {
  isCurrent(): boolean
}

export interface LatestRequestGate {
  start(): LatestRequestToken
  invalidate(): void
}

export interface AbortableRequestToken extends LatestRequestToken {
  readonly signal: AbortSignal
  finish(): void
}

export interface AbortableRequestGate {
  start(): AbortableRequestToken
  invalidate(): void
}

export type DurableMutationLease = () => void

export interface DurableMutationGate {
  begin(): DurableMutationLease | null
  isPending(): boolean
}

export function createLatestRequestGate(): LatestRequestGate {
  let generation = 0

  return {
    start() {
      const requestGeneration = ++generation
      return {
        isCurrent: () => requestGeneration === generation,
      }
    },
    invalidate() {
      generation += 1
    },
  }
}

export function createAbortableRequestGate(): AbortableRequestGate {
  let generation = 0
  let active: AbortController | null = null

  const invalidate = () => {
    generation += 1
    active?.abort()
    active = null
  }

  return {
    start() {
      invalidate()
      const requestGeneration = generation
      const controller = new AbortController()
      active = controller
      return {
        signal: controller.signal,
        isCurrent: () => (
          requestGeneration === generation
          && active === controller
          && !controller.signal.aborted
        ),
        finish: () => {
          if (requestGeneration === generation && active === controller) active = null
        },
      }
    },
    invalidate,
  }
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
