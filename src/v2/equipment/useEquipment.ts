// The Equipment page's state: the installed providers, the caller's
// equipment with its live state, and the changes. With the client's
// `streamStatus` the cards follow every device's state as the server
// publishes it; a frame that names equipment the page does not have, or
// leaves out some it has (added or deleted elsewhere), re-reads the list.
// Without it, `pollSeconds` re-reads the list.
import { computed, getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue'
import type {
  Equipment,
  EquipmentClient,
  EquipmentConnectionTest,
  EquipmentCreateInput,
  EquipmentDraftTestInput,
  EquipmentId,
  EquipmentProviderManifest,
  EquipmentState,
  EquipmentStreamStop,
  EquipmentUpdateInput,
} from './types'

export interface UseEquipmentOptions {
  /** Follow live state (the status stream, or polling). Default true. */
  live?: boolean
  /** Without a status stream, re-read the list this often; 0 never. Default 15. */
  pollSeconds?: number
}

function failure(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

export function useEquipment(client: EquipmentClient, options: UseEquipmentOptions = {}) {
  const live = options.live ?? true
  const pollSeconds = options.pollSeconds ?? 15
  const providers = shallowRef<EquipmentProviderManifest[]>([])
  const equipment = ref<Equipment[]>([])
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<string | null>(null)
  const testing = ref<Record<EquipmentId, boolean>>({})
  const liveConnected = ref(false)
  let stopStream: EquipmentStreamStop | null = null
  let rereading: Promise<void> | null = null
  let pollTimer: ReturnType<typeof setInterval> | undefined
  let disposed = false

  const byProvider = computed(() => new Map(providers.value.map(manifest => [manifest.id, manifest])))

  function provider(id: string): EquipmentProviderManifest | undefined {
    return byProvider.value.get(id)
  }

  function applyState(id: EquipmentId, state: EquipmentState) {
    const item = equipment.value.find(row => row.id === id)
    if (item) item.state = state
  }

  function stopLive() {
    stopStream?.()
    stopStream = null
    if (pollTimer) clearInterval(pollTimer)
    pollTimer = undefined
    liveConnected.value = false
  }

  function startLive() {
    stopLive()
    if (!live || disposed) return
    if (client.streamStatus) {
      stopStream = client.streamStatus({
        onFrame: ({ items }) => {
          for (const item of items) applyState(item.id, item.state)
          const named = new Set(items.map(item => item.id))
          const known = new Set(equipment.value.map(row => row.id))
          const differs = named.size !== known.size || [...named].some(id => !known.has(id))
          if (differs && !rereading) {
            rereading = refresh().finally(() => { rereading = null })
          }
        },
        onConnectionChange: (connected) => { liveConnected.value = connected },
      })
    } else if (pollSeconds > 0) {
      pollTimer = setInterval(() => { void refresh() }, pollSeconds * 1000)
    }
  }

  async function refresh() {
    try {
      const rows = await client.list()
      equipment.value = rows
      error.value = null
    } catch (problem) {
      error.value = failure(problem, 'Equipment could not be loaded')
    }
  }

  /** Read the providers and the equipment, then follow live state. */
  async function load() {
    loading.value = true
    try {
      const [manifests, rows] = await Promise.all([client.providers(), client.list()])
      providers.value = manifests
      equipment.value = rows
      error.value = null
      loaded.value = true
      startLive()
    } catch (problem) {
      error.value = failure(problem, 'Equipment could not be loaded')
    } finally {
      loading.value = false
    }
  }

  async function create(input: EquipmentCreateInput): Promise<Equipment> {
    const item = await client.create(input)
    equipment.value = [...equipment.value, item]
    return item
  }

  async function update(id: EquipmentId, input: EquipmentUpdateInput): Promise<Equipment> {
    const item = await client.update(id, input)
    equipment.value = equipment.value.map(row => (row.id === id ? item : row))
    return item
  }

  async function remove(id: EquipmentId): Promise<void> {
    await client.remove(id)
    equipment.value = equipment.value.filter(row => row.id !== id)
  }

  /** Test saved equipment; its card shows the state the test saw. */
  async function test(id: EquipmentId): Promise<EquipmentConnectionTest> {
    testing.value = { ...testing.value, [id]: true }
    try {
      const result = await client.test(id)
      if (result.state) applyState(id, { ...result.state })
      return result
    } finally {
      const { [id]: _, ...rest } = testing.value
      testing.value = rest
    }
  }

  function testDraft(input: EquipmentDraftTestInput): Promise<EquipmentConnectionTest> {
    return client.testDraft(input)
  }

  function dispose() {
    disposed = true
    stopLive()
  }

  if (getCurrentScope()) onScopeDispose(dispose)

  return {
    providers,
    equipment,
    loading,
    loaded,
    error,
    testing,
    liveConnected,
    provider,
    load,
    refresh,
    create,
    update,
    remove,
    test,
    testDraft,
    dispose,
  }
}

export type EquipmentController = ReturnType<typeof useEquipment>
