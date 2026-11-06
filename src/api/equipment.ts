import type {
  Equipment,
  EquipmentClient,
  EquipmentConnectionTest,
  EquipmentDiagnostics,
  EquipmentProviderManifest,
  EquipmentStatusItem,
} from '../v2/equipment/types'
import type { ApiClient } from './contracts'
import { openEventStream, type EventStreamRequest } from './event-stream'
import { withQuery } from './transport'

export interface EquipmentClientOptions {
  /** Where the application mounted backend-kit's equipment router. Default `/equipment`. */
  basePath?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** A diagnostics frame as the view reads it, or null (a proxy page, another contract). */
function diagnosticsFrame(value: unknown): EquipmentDiagnostics | null {
  if (!isRecord(value)) return null
  return typeof value.equipment_id === 'string' &&
    isRecord(value.state) &&
    isRecord(value.freshness) &&
    Array.isArray(value.events)
    ? value as unknown as EquipmentDiagnostics
    : null
}

function statusFrame(value: unknown): { items: EquipmentStatusItem[] } | null {
  return isRecord(value) && Array.isArray(value.items) ? value as { items: EquipmentStatusItem[] } : null
}

/**
 * The v2 Equipment components' client over backend-kit's equipment routes
 * (`create_equipment_router`), on the application's `ApiClient`: the same
 * session, workspace and refresh as every other call. The streams reconnect
 * on a drop and end on a refusal or a `revoked` event.
 */
export function createEquipmentClient(
  client: ApiClient,
  options: EquipmentClientOptions = {},
): EquipmentClient {
  const base = (options.basePath ?? '/equipment').replace(/\/+$/, '')
  const path = (id: string, rest = '') => `${base}/${encodeURIComponent(id)}${rest}`
  const request: EventStreamRequest = (streamPath, streamOptions) =>
    client.request<Response>(streamPath, { ...streamOptions, headers: { Accept: 'text/event-stream' } })

  function stream<T>(
    streamPath: string,
    eventName: string,
    parse: (value: unknown) => T | null,
    handlers: { onFrame: (frame: T) => void, onConnectionChange?: (connected: boolean) => void, onError?: (message: string) => void },
  ) {
    let ended = false
    const opened = openEventStream(request, streamPath, (data, frame) => {
      if (frame === null) {
        handlers.onError?.((data as { message?: string }).message || 'The live stream ended')
        return
      }
      if (frame.event === 'revoked') {
        ended = true
        opened.abort()
        handlers.onError?.('Live updates stopped: sign in again to resume them')
        return
      }
      if (frame.event !== eventName) return
      const parsed = parse(data)
      if (parsed !== null) handlers.onFrame(parsed)
    }, {
      reconnect: true,
      shouldReconnect: () => !ended,
      onConnectionChange: handlers.onConnectionChange,
    })
    return () => {
      ended = true
      opened.abort()
    }
  }

  return {
    providers: () => client.get<EquipmentProviderManifest[]>(`${base}/providers`),
    list: () => client.get<Equipment[]>(base),
    create: input => client.post<Equipment>(base, input),
    update: (id, input) => client.put<Equipment>(path(id), input),
    remove: async (id) => { await client.delete<unknown>(path(id)) },
    test: id => client.post<EquipmentConnectionTest>(path(id, '/test')),
    testDraft: input => client.post<EquipmentConnectionTest>(`${base}/test`, input),
    diagnostics: (id, query = {}) => client.get<EquipmentDiagnostics>(
      withQuery(path(id, '/diagnostics'), { after: query.after ?? undefined, limit: query.limit }),
    ),
    streamDiagnostics: (id, after, handlers) => stream(
      withQuery(path(id, '/diagnostics/events'), { after: after ?? undefined }),
      'diagnostics',
      diagnosticsFrame,
      handlers,
    ),
    streamStatus: handlers => stream(`${base}/status/events`, 'status', statusFrame, handlers),
  }
}
