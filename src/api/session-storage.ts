import type { ApiStorage } from './contracts'

export function defaultApiStorage(): ApiStorage {
  try {
    if (typeof globalThis.localStorage !== 'undefined') return globalThis.localStorage
  } catch {
    // Sandboxed browsers may expose localStorage while denying access to it.
  }

  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

// Browser-session coordination deliberately lives outside Web Storage (but for
// the turns tabs take on plain http: `tab-turns.ts`). The
// in-memory map keeps clients in the same JavaScript realm coherent, while a
// BroadcastChannel carries revisions between tabs. A full reload starts from
// `unknown` and proves the HttpOnly cookie through `/auth/refresh`.
const browserSessionMarkers = new Map<string, string>()
const browserSessionChannels = new Map<string, BroadcastChannel>()

export function enableBrowserSessionBroadcast(key: string): void {
  if (
    browserSessionChannels.has(key)
    || typeof globalThis.window === 'undefined'
    || typeof globalThis.BroadcastChannel !== 'function'
  ) return

  const channel = new globalThis.BroadcastChannel(`inator-browser-session:${key}`)
  channel.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (typeof event.data === 'string') browserSessionMarkers.set(key, event.data)
  })
  browserSessionChannels.set(key, channel)
}

export function readSharedBrowserSessionMarker(key: string): string | null {
  return browserSessionMarkers.get(key) ?? null
}

/** Another tab's marker, come by another way than its broadcast: known here, not sent on. */
export function receiveSharedBrowserSessionMarker(key: string, marker: string): void {
  browserSessionMarkers.set(key, marker)
}

export function writeSharedBrowserSessionMarker(key: string, marker: string): void {
  browserSessionMarkers.set(key, marker)
  browserSessionChannels.get(key)?.postMessage(marker)
}
