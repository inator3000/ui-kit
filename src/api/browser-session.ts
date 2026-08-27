export type BrowserSessionState = 'present' | 'absent'

export interface BrowserSessionMarker {
  raw: string
  revision: string
  state: BrowserSessionState
}

export interface BrowserLockManager {
  request<T>(name: string, callback: () => T | PromiseLike<T>): Promise<T>
}

export function parseBrowserSessionMarker(raw: string | null): BrowserSessionMarker | null {
  if (!raw) return null
  const separator = raw.indexOf(':')
  if (separator <= 0) return null
  const state = raw.slice(0, separator)
  const revision = raw.slice(separator + 1)
  if ((state !== 'present' && state !== 'absent') || !revision) return null
  return { raw, revision, state }
}

export function newBrowserSessionRevision(): string {
  const randomUuid = globalThis.crypto?.randomUUID?.()
  return randomUuid ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export function staleSessionError(): Error {
  const error = new Error(
    'Authenticated session changed while the request was in flight',
  )
  error.name = 'AbortError'
  return error
}

/** Serialize cookie mutations within this client and, when available, across tabs. */
export function createCookieMutationQueue(
  lockManager: BrowserLockManager | undefined,
  lockName: string,
) {
  let tail: Promise<void> = Promise.resolve()
  let sequence = 0
  let activeSequence: number | null = null

  const enqueue = <T>(operation: () => Promise<T>): Promise<T> => {
    const operationSequence = ++sequence
    const run = async () => {
      const previousSequence = activeSequence
      activeSequence = operationSequence
      try {
        return await operation()
      } finally {
        activeSequence = previousSequence
      }
    }
    const execute = () => (
      lockManager
        ? lockManager.request(lockName, run)
        : run()
    )
    const result = tail.then(execute, execute)
    tail = result.then(() => undefined, () => undefined)
    return result
  }

  return {
    activeSequence: () => activeSequence,
    enqueue,
  }
}
