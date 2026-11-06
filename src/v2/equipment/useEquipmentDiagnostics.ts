// One device's diagnostics while a view shows them: a snapshot, then the
// client's diagnostics stream resuming after its newest event (polling every
// `pollSeconds` without one). Frames carry the current state and only new
// events; the feed keeps the newest `maxEvents`, newest first. "Clear view"
// hides what is there now; what arrives later shows.
import { computed, getCurrentScope, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import type {
  EquipmentClient,
  EquipmentConnectionTest,
  EquipmentDiagnosticEvent,
  EquipmentDiagnostics,
  EquipmentId,
  EquipmentStreamStop,
} from './types'

export type EquipmentStreamState = 'connecting' | 'live' | 'disconnected' | 'polling'

export interface UseEquipmentDiagnosticsOptions {
  maxEvents?: number
  pollSeconds?: number
}

function failure(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

export function useEquipmentDiagnostics(
  client: EquipmentClient,
  equipmentId: Readonly<Ref<EquipmentId | null>>,
  options: UseEquipmentDiagnosticsOptions = {},
) {
  const maxEvents = options.maxEvents ?? 200
  const pollSeconds = options.pollSeconds ?? 5
  const diagnostics = shallowRef<EquipmentDiagnostics | null>(null)
  const events = shallowRef<EquipmentDiagnosticEvent[]>([])
  const clearedThrough = ref<string | null>(null)
  const loading = ref(false)
  const refreshing = ref(false)
  const testing = ref(false)
  const error = ref<string | null>(null)
  const streamState = ref<EquipmentStreamState>('disconnected')
  let stopStream: EquipmentStreamStop | null = null
  let pollTimer: ReturnType<typeof setInterval> | undefined
  let generation = 0

  const feed = computed(() => {
    if (clearedThrough.value === null) return events.value
    const index = events.value.findIndex(event => event.id === clearedThrough.value)
    return index < 0 ? events.value : events.value.slice(0, index)
  })

  function apply(frame: EquipmentDiagnostics) {
    const known = new Set(events.value.map(event => event.id))
    const fresh = frame.events.filter(event => !known.has(event.id))
    events.value = [...fresh, ...events.value].slice(0, maxEvents)
    diagnostics.value = { ...frame, latest_event_id: frame.latest_event_id ?? diagnostics.value?.latest_event_id ?? null }
  }

  function stopLive() {
    stopStream?.()
    stopStream = null
    if (pollTimer) clearInterval(pollTimer)
    pollTimer = undefined
    streamState.value = 'disconnected'
  }

  function follow(id: EquipmentId, current: number) {
    stopLive()
    // A new attempt: the failure that ended the last one no longer applies.
    error.value = null
    if (client.streamDiagnostics) {
      streamState.value = 'connecting'
      stopStream = client.streamDiagnostics(id, diagnostics.value?.latest_event_id ?? null, {
        onFrame: (frame) => {
          if (current !== generation) return
          apply(frame)
          streamState.value = 'live'
        },
        onConnectionChange: (connected) => {
          if (current !== generation) return
          streamState.value = connected ? 'live' : 'disconnected'
        },
        onError: (message) => {
          if (current !== generation) return
          error.value = message
          streamState.value = 'disconnected'
        },
      })
    } else if (pollSeconds > 0) {
      streamState.value = 'polling'
      pollTimer = setInterval(() => { void poll(id, current) }, pollSeconds * 1000)
    }
  }

  async function poll(id: EquipmentId, current: number) {
    try {
      const frame = await client.diagnostics(id, { after: diagnostics.value?.latest_event_id ?? null })
      if (current === generation) apply(frame)
    } catch (problem) {
      if (current === generation) error.value = failure(problem, 'Diagnostics could not be read')
    }
  }

  async function open(id: EquipmentId) {
    const current = ++generation
    stopLive()
    diagnostics.value = null
    events.value = []
    clearedThrough.value = null
    error.value = null
    loading.value = true
    try {
      const snapshot = await client.diagnostics(id)
      if (current !== generation) return
      apply(snapshot)
      follow(id, current)
    } catch (problem) {
      if (current === generation) error.value = failure(problem, 'Diagnostics could not be read')
    } finally {
      if (current === generation) loading.value = false
    }
  }

  function close() {
    generation++
    stopLive()
  }

  /** Read the state again now; the feed keeps what it has. */
  async function refresh() {
    const id = equipmentId.value
    if (!id) return
    const current = generation
    refreshing.value = true
    try {
      const frame = await client.diagnostics(id, { after: diagnostics.value?.latest_event_id ?? null })
      if (current === generation) {
        apply(frame)
        error.value = null
      }
    } catch (problem) {
      if (current === generation) error.value = failure(problem, 'Diagnostics could not be read')
    } finally {
      refreshing.value = false
    }
  }

  /** Open the stream again at once (after it gave up). */
  function reconnect() {
    const id = equipmentId.value
    if (id) follow(id, generation)
  }

  function clearView() {
    clearedThrough.value = events.value[0]?.id ?? clearedThrough.value
  }

  async function testConnection(): Promise<EquipmentConnectionTest | null> {
    const id = equipmentId.value
    if (!id) return null
    testing.value = true
    try {
      const result = await client.test(id)
      await refresh()
      return result
    } finally {
      testing.value = false
    }
  }

  watch(equipmentId, (id) => {
    if (id) void open(id)
    else close()
  }, { immediate: true })

  if (getCurrentScope()) onScopeDispose(close)

  return {
    diagnostics,
    events: feed,
    clearedThrough,
    loading,
    refreshing,
    testing,
    error,
    streamState,
    refresh,
    reconnect,
    clearView,
    testConnection,
    close,
  }
}
