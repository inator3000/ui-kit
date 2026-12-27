<template>
  <Modal
    :show="show"
    :title="`${equipment?.name || 'Equipment'} diagnostics`"
    size="wide"
    :busy="testing"
    class="ik-equipment-diagnostics"
    @update:show="emit('update:show', $event)"
  >
    <Loading v-if="loading && !diagnostics" compact label="Reading current device state…" />
    <template v-if="diagnostics">
      <section class="ik-equipment-diagnostics__overview">
        <div class="ik-equipment-diagnostics__state">
          <span>Current device state</span>
          <strong data-equipment-diagnostics-state>{{ humanize(diagnostics.state.status) }}</strong>
        </div>
        <div class="ik-equipment-diagnostics__tags">
          <EquipmentStatus :state="{ ...diagnostics.state, stale: false }" />
          <span class="ik-equipment-diagnostics__tag" :class="`ik-equipment-diagnostics__tag--${freshnessTone}`">
            {{ freshnessLabel }}
          </span>
          <span class="ik-equipment-diagnostics__tag" :class="`ik-equipment-diagnostics__tag--${streamTone}`" data-equipment-stream>
            {{ streamLabel }}
          </span>
        </div>
      </section>

      <dl class="ik-equipment-diagnostics__facts">
        <div>
          <dt>Provider</dt>
          <dd>{{ diagnostics.provider_label || diagnostics.provider_id }}</dd>
        </div>
        <div>
          <dt>Last device update</dt>
          <dd>{{ dateLabel(diagnostics.freshness.last_update_at) }}</dd>
        </div>
        <div v-for="(value, label) in diagnostics.state.facts" :key="label">
          <dt>{{ label }}</dt>
          <dd>{{ value }}</dd>
        </div>
      </dl>

      <div v-if="diagnostics.freshness.state === 'stale'" class="ik-equipment-diagnostics__notice ik-equipment-diagnostics__notice--warning">
        The device state may be stale: the values are older than the provider’s freshness window
        ({{ diagnostics.freshness.stale_after_seconds }} s).
      </div>
      <div v-if="diagnostics.state.detail" class="ik-equipment-diagnostics__notice" :class="{ 'ik-equipment-diagnostics__notice--error': diagnostics.state.health === 'error' }">
        {{ diagnostics.state.detail }}
      </div>
      <div v-if="error" class="ik-equipment-diagnostics__notice ik-equipment-diagnostics__notice--error" role="alert">
        {{ error }}
        <Button v-if="streamState === 'disconnected'" size="small" @click="reconnect">Reconnect</Button>
      </div>
      <div v-if="testResult" class="ik-equipment-diagnostics__notice" :class="testResult.ok ? 'ik-equipment-diagnostics__notice--ok' : 'ik-equipment-diagnostics__notice--error'" role="status">
        {{ testResult.ok ? 'Connected' : 'Connection failed' }}: {{ testResult.message }}
      </div>

      <section class="ik-equipment-diagnostics__section">
        <header class="ik-equipment-diagnostics__header">
          <div>
            <h3>Reported metrics</h3>
            <p>Latest parsed values from the device runtime.</p>
          </div>
          <span class="ik-equipment-diagnostics__mono">{{ metrics.length }} values</span>
        </header>
        <div v-if="metrics.length" class="ik-equipment-diagnostics__metrics">
          <div v-for="metric in metrics" :key="metric.key" class="ik-equipment-diagnostics__metric">
            <span>{{ metric.label }}</span>
            <strong :title="metric.value">{{ metric.value }}</strong>
          </div>
        </div>
        <div v-else class="ik-equipment-diagnostics__empty">No parsed metrics have been reported yet.</div>
      </section>

      <section class="ik-equipment-diagnostics__section">
        <header class="ik-equipment-diagnostics__header">
          <div>
            <h3>Update feed</h3>
            <p>Newest first · parsed events and runtime decisions.</p>
          </div>
          <Button size="small" :disabled="events.length === 0" @click="clearView">Clear view</Button>
        </header>
        <div v-if="events.length" class="ik-equipment-diagnostics__feed">
          <article v-for="event in events" :key="event.id" class="ik-equipment-diagnostics__event" :data-event-id="event.id">
            <header>
              <time :datetime="event.at">{{ timeLabel(event.at) }}</time>
              <span class="ik-equipment-diagnostics__tag" :class="`ik-equipment-diagnostics__tag--${levelTone(event.level)}`">{{ humanize(event.level) }}</span>
              <span class="ik-equipment-diagnostics__tag">{{ humanize(event.direction) }}</span>
              <span class="ik-equipment-diagnostics__kind">{{ humanize(event.kind) }}</span>
            </header>
            <p>{{ event.summary }}</p>
            <details v-if="event.data || event.raw_hex">
              <summary>Event details</summary>
              <div v-if="event.data">
                <span>Parsed</span>
                <pre>{{ JSON.stringify(event.data, null, 2) }}</pre>
              </div>
              <div v-if="event.raw_hex">
                <span>Raw payload</span>
                <code>{{ event.raw_hex }}</code>
              </div>
            </details>
          </article>
        </div>
        <div v-else class="ik-equipment-diagnostics__empty">
          {{ clearedThrough ? 'View cleared. New device updates will appear here.' : 'No diagnostic events have been captured yet.' }}
        </div>
      </section>
    </template>
    <div v-else-if="error && !loading" class="ik-equipment-diagnostics__notice ik-equipment-diagnostics__notice--error" role="alert">
      {{ error }}
    </div>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <template #meta><span>{{ note }}</span></template>
        <Button @click="requestClose">Close</Button>
        <Button v-if="equipment?.can_test && !readonly" :loading="testing" :disabled="!diagnostics" data-equipment-test @click="test">
          Test connection
        </Button>
        <Button variant="primary" :loading="refreshing" :disabled="!diagnostics" @click="refresh">Refresh live state</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// One device's diagnostics: its current state with the health, freshness and
// stream chips; facts (the provider, the last update, the runtime's own);
// the reported metrics; and the update feed, newest first, live from the
// diagnostics stream while the dialog is open. Test connection (when the
// provider can) and Refresh live state in the footer; a test's result shows
// above the metrics and goes out as `tested`.
import { formatDateTime, formatTime } from '../datetime/format'
import { computed, ref } from 'vue'
import Button from './Button.vue'
import EquipmentStatus from './EquipmentStatus.vue'
import Loading from './Loading.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import { equipmentFailure } from '../equipment/failure'
import { humanize } from '../equipment/form'
import type { Equipment, EquipmentClient, EquipmentConnectionTest } from '../equipment/types'
import { useEquipmentDiagnostics } from '../equipment/useEquipmentDiagnostics'

const props = withDefaults(defineProps<{
  show: boolean
  equipment: Equipment | null
  client: EquipmentClient
  /** The footer's note at the left. */
  note?: string
  /** Only to look at: no Test connection. */
  readonly?: boolean
}>(), {
  note: 'Live refresh only reads device state; it sends no commands.',
  readonly: false,
})

const emit = defineEmits<{
  'update:show': [value: boolean]
  tested: [result: EquipmentConnectionTest]
}>()

const watched = computed(() => (props.show && props.equipment ? props.equipment.id : null))
const {
  diagnostics,
  events,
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
} = useEquipmentDiagnostics(props.client, watched)
const testResult = ref<EquipmentConnectionTest | null>(null)

const freshnessLabel = computed(() => {
  const freshness = diagnostics.value?.freshness
  if (!freshness || freshness.state === 'never') return 'No update yet'
  if (freshness.state === 'stale') return 'Stale'
  return 'Fresh'
})
const freshnessTone = computed(() => ({ live: 'success', stale: 'warning', never: 'neutral' })[diagnostics.value?.freshness.state ?? 'never'])
const streamLabel = computed(() => ({
  live: 'Live updates',
  connecting: 'Connecting',
  polling: 'Polling',
  disconnected: 'Disconnected',
})[streamState.value])
const streamTone = computed(() => ({ live: 'success', polling: 'success', connecting: 'warning', disconnected: 'danger' })[streamState.value])

const metrics = computed(() => Object.entries(diagnostics.value?.state.metrics ?? {}).map(([key, value]) => ({
  key,
  label: humanize(key),
  value: value === null ? '—' : typeof value === 'number' ? String(Math.round(value * 1000) / 1000) : String(value),
})))

function levelTone(level: string): string {
  return level === 'error' ? 'danger' : level === 'warning' ? 'warning' : 'neutral'
}

function dateLabel(value: string | null): string {
  return formatDateTime(value, { empty: 'Never', seconds: true })
}

function timeLabel(value: string): string {
  return formatTime(value, { seconds: true })
}

async function test() {
  testResult.value = null
  try {
    const result = await testConnection()
    if (result) {
      testResult.value = result
      emit('tested', result)
    }
  } catch (problem) {
    error.value = equipmentFailure(problem, 'The connection could not be tested')
  }
}
</script>

<style>
.ik-equipment-diagnostics__overview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.ik-equipment-diagnostics__state span {
  display: block;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 11.5px;
  letter-spacing: .06em;
  text-transform: uppercase;
}

.ik-equipment-diagnostics__state strong {
  display: block;
  margin-top: 4px;
  color: var(--color-text-strong);
  font-size: 20px;
  line-height: 1.2;
}

.ik-equipment-diagnostics__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ik-equipment-diagnostics__tag {
  --ik-equipment-tag: var(--color-text-muted);
  padding: 1px 8px;
  border: 1px solid color-mix(in srgb, var(--ik-equipment-tag) 28%, transparent);
  border-radius: 999px;
  color: var(--ik-equipment-tag);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 11.5px;
  line-height: 18px;
  white-space: nowrap;
}

.ik-equipment-diagnostics__tag--success { --ik-equipment-tag: var(--color-success); }
.ik-equipment-diagnostics__tag--warning { --ik-equipment-tag: var(--color-warning); }
.ik-equipment-diagnostics__tag--danger { --ik-equipment-tag: var(--color-danger); }

.ik-equipment-diagnostics__facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
  margin: 0 0 14px;
}

.ik-equipment-diagnostics__facts div,
.ik-equipment-diagnostics__metric {
  min-width: 0;
  padding: 9px 11px;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background: var(--color-surface-2);
}

.ik-equipment-diagnostics__facts dt,
.ik-equipment-diagnostics__metric span {
  color: var(--color-text-muted);
  font-size: 12px;
}

.ik-equipment-diagnostics__facts dd,
.ik-equipment-diagnostics__metric strong {
  display: block;
  margin: 3px 0 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-equipment-diagnostics__notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background: var(--color-surface-2);
  font-size: 13px;
  line-height: 1.45;
}

.ik-equipment-diagnostics__notice--ok { color: var(--color-success); }
.ik-equipment-diagnostics__notice--warning { color: var(--color-warning); }
.ik-equipment-diagnostics__notice--error { color: var(--color-danger); }

.ik-equipment-diagnostics__section {
  margin-top: 18px;
}

.ik-equipment-diagnostics__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.ik-equipment-diagnostics__header h3 {
  margin: 0;
  color: var(--color-text-strong);
  font-size: 14px;
}

.ik-equipment-diagnostics__header p {
  margin: 3px 0 0;
  color: var(--color-text-muted);
  font-size: 12px;
}

.ik-equipment-diagnostics__mono,
.ik-equipment-diagnostics__kind,
.ik-equipment-diagnostics__event time {
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 12px;
}

.ik-equipment-diagnostics__metrics {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
}

.ik-equipment-diagnostics__feed {
  display: grid;
  gap: 8px;
  max-height: 340px;
  overflow-y: auto;
}

.ik-equipment-diagnostics__event {
  padding: 9px 11px;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background: var(--color-surface-2);
}

.ik-equipment-diagnostics__event header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.ik-equipment-diagnostics__event p {
  margin: 6px 0 0;
  color: var(--color-text);
  font-size: 13px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.ik-equipment-diagnostics__event details {
  margin-top: 6px;
  color: var(--color-text-muted);
  font-size: 12px;
}

.ik-equipment-diagnostics__event pre,
.ik-equipment-diagnostics__event code {
  display: block;
  margin: 4px 0 0;
  overflow-x: auto;
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 11.5px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ik-equipment-diagnostics__empty {
  padding: 14px;
  border: 1px dashed var(--color-border);
  border-radius: 9px;
  color: var(--color-text-muted);
  font-size: 13px;
  text-align: center;
}
</style>
