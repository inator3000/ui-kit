<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { TrashOutline } from '@vicons/ionicons5'
import { NButton, NIcon, NPopconfirm, NSpin } from 'naive-ui'
import type { BodyCompositionRecord, MeasurementMetric, MeasurementRecord } from './measurementTypes'

const props = withDefaults(defineProps<{
  metrics: MeasurementMetric[]
  measurements: MeasurementRecord[]
  bodyComposition?: BodyCompositionRecord[]
  loading?: boolean
  deletingId?: number | null
  allowDelete?: boolean
}>(), { bodyComposition: () => [], loading: false, deletingId: null, allowDelete: true })

const emit = defineEmits<{ delete: [measurement: MeasurementRecord] }>()
const selectedId = ref(props.metrics[0]?.id || 'weight')
watch(() => props.metrics, (metrics) => {
  if (!metrics.some((metric) => metric.id === selectedId.value)) selectedId.value = metrics[0]?.id || 'weight'
}, { immediate: true })

const selectedMetric = computed(() => props.metrics.find((metric) => metric.id === selectedId.value) || props.metrics[0])
const selectedRows = computed(() => props.measurements
  .filter((row) => row.metric_id === selectedId.value)
  .sort((a, b) => b.measured_at.localeCompare(a.measured_at)))
const chartRows = computed(() => [...selectedRows.value].reverse().slice(-30))
const latestComposition = computed(() => [...props.bodyComposition].sort((a, b) => b.measured_at.localeCompare(a.measured_at))[0])
const compositionStats = computed(() => {
  const row = latestComposition.value
  if (!row) return []
  return [
    ['BMI', row.bmi, '', 1],
    ['Body fat', row.body_fat_pct, '%', 1],
    ['Water', row.water_pct, '%', 1],
    ['Skeletal muscle', row.muscle_mass_kg, 'kg', 1],
    ['Lean mass', row.lean_body_mass_kg, 'kg', 1],
    ['Bone mass', row.bone_mass_kg, 'kg', 1],
    ['BMR', row.metabolism_kcal, 'kcal', 0],
    ['Visceral fat', row.visceral_fat, '', 1],
    ['Impedance', row.impedance_ohm, 'Ω', 0],
  ].filter(([, value]) => value !== null && value !== undefined) as Array<[string, number, string, number]>
})

const chart = computed(() => {
  const rows = chartRows.value
  const width = 760; const height = 230; const px = 28; const py = 24
  if (!rows.length) return { width, height, path: '', points: [] as Array<{ x: number; y: number }> }
  const values = rows.map((row) => row.value)
  let min = Math.min(...values); let max = Math.max(...values)
  const spread = max - min || Math.max(Math.abs(max) * 0.05, 1)
  min -= spread * 0.18; max += spread * 0.18
  const points = values.map((value, index) => ({
    x: px + (index / Math.max(values.length - 1, 1)) * (width - px * 2),
    y: py + ((max - value) / (max - min)) * (height - py * 2),
  }))
  return { width, height, points, path: points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ') }
})

function latest(metricId: string) { return props.measurements.filter((row) => row.metric_id === metricId).sort((a, b) => b.measured_at.localeCompare(a.measured_at))[0] }
function previous(metricId: string) { return props.measurements.filter((row) => row.metric_id === metricId).sort((a, b) => b.measured_at.localeCompare(a.measured_at))[1] }
function value(row: MeasurementRecord, metric: MeasurementMetric) {
  const first = row.value.toFixed(metric.decimals)
  return metric.dual_value && row.value2 !== null && row.value2 !== undefined ? `${first}/${row.value2.toFixed(metric.decimals)}` : first
}
function date(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) }
function source(row: MeasurementRecord) {
  if (!row.external_id) return row.source === 'scale' ? 'manual' : row.source || 'manual'
  return row.source || 'device'
}
</script>

<template>
  <n-spin :show="loading">
    <div class="measurement-explorer">
      <div class="measurement-cards">
        <button v-for="metric in metrics" :key="metric.id" type="button" class="measurement-card" :class="{ active: selectedId === metric.id }" @click="selectedId = metric.id">
          <div class="measurement-label">{{ metric.name }}</div>
          <div class="measurement-card-value">
            <template v-if="latest(metric.id)">{{ value(latest(metric.id)!, metric) }}</template><template v-else>—</template>
            <span>{{ metric.unit }}</span>
          </div>
          <div class="measurement-card-meta">
            <template v-if="latest(metric.id)">
              {{ date(latest(metric.id)!.measured_at) }}
              <b v-if="previous(metric.id) && !metric.dual_value">{{ latest(metric.id)!.value - previous(metric.id)!.value > 0 ? '+' : '' }}{{ (latest(metric.id)!.value - previous(metric.id)!.value).toFixed(metric.decimals) }}</b>
            </template><template v-else>No data</template>
          </div>
        </button>
      </div>

      <section v-if="selectedId === 'weight' && compositionStats.length" class="measurement-panel">
        <div class="measurement-panel-head"><h3>Body composition</h3></div>
        <div class="composition-grid">
          <div v-for="stat in compositionStats" :key="stat[0]" class="composition-stat">
            <span>{{ stat[0] }}</span><strong>{{ stat[1].toFixed(stat[3]) }} <small>{{ stat[2] }}</small></strong>
          </div>
        </div>
      </section>

      <section class="measurement-panel">
        <div class="measurement-panel-head"><div><div class="measurement-label">Trend</div><h3>{{ selectedMetric?.name || 'Measurement' }}</h3></div><span>{{ chartRows.length }} readings</span></div>
        <div v-if="chartRows.length" class="chart-wrap">
          <svg :viewBox="`0 0 ${chart.width} ${chart.height}`" role="img" :aria-label="`${selectedMetric?.name} trend`">
            <line x1="28" x2="732" y1="206" y2="206" class="chart-axis" />
            <path :d="chart.path" class="chart-line" />
            <circle v-for="(point, index) in chart.points" :key="index" :cx="point.x" :cy="point.y" r="4" class="chart-point"><title>{{ value(chartRows[index], selectedMetric!) }} {{ selectedMetric?.unit }} · {{ date(chartRows[index].measured_at) }}</title></circle>
          </svg>
        </div>
        <div v-else class="measurement-empty">No measurements yet.</div>
      </section>

      <section class="measurement-panel history-panel">
        <div class="measurement-panel-head"><div><div class="measurement-label">History</div><h3>{{ selectedMetric?.name || 'Measurement' }}</h3></div></div>
        <div v-if="selectedRows.length">
          <div v-for="row in selectedRows" :key="row.id" class="measurement-row">
            <div><strong>{{ value(row, selectedMetric!) }} <small>{{ selectedMetric?.unit }}</small></strong><span>{{ date(row.measured_at) }}</span></div>
            <div class="measurement-row-note">{{ row.notes || source(row) }}</div>
            <n-popconfirm v-if="allowDelete" positive-text="Delete" negative-text="Cancel" :positive-button-props="{ type: 'error' }" @positive-click="emit('delete', row)">
              <template #trigger><n-button quaternary circle size="small" type="error" :loading="deletingId === row.id" aria-label="Delete measurement"><template #icon><n-icon :component="TrashOutline" /></template></n-button></template>
              <div><strong>Delete measurement?</strong><div class="confirm-meta">{{ value(row, selectedMetric!) }} {{ selectedMetric?.unit }} · {{ date(row.measured_at) }}</div></div>
            </n-popconfirm>
          </div>
        </div>
        <div v-else class="measurement-empty">No history for this metric.</div>
      </section>
    </div>
  </n-spin>
</template>

<style scoped>
.measurement-explorer{display:grid;gap:16px}.measurement-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.measurement-card,.measurement-panel{border:1px solid var(--measurement-line,var(--fit-line,#303239));background:var(--measurement-panel,var(--fit-panel,#202126));border-radius:14px;color:inherit}.measurement-card{padding:16px;text-align:left;cursor:pointer;transition:.18s ease}.measurement-card:hover,.measurement-card.active{border-color:color-mix(in srgb,var(--color-brand,#a3e635) 65%,transparent);transform:translateY(-1px)}.measurement-card.active{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--color-brand,#a3e635) 24%,transparent)}.measurement-label{text-transform:uppercase;letter-spacing:.12em;font:700 10px/1.2 ui-monospace,monospace;color:var(--measurement-muted,var(--fit-muted,#8b8e98))}.measurement-card-value{margin-top:13px;font:750 27px/1 ui-monospace,monospace}.measurement-card-value span,.composition-stat small,.measurement-row small{font-size:11px;color:var(--measurement-muted,var(--fit-muted,#8b8e98))}.measurement-card-meta{margin-top:10px;font-size:11px;color:var(--measurement-muted,var(--fit-muted,#8b8e98));display:flex;gap:8px}.measurement-card-meta b{color:var(--color-brand,#a3e635)}.measurement-panel{overflow:hidden}.measurement-panel-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px;border-bottom:1px solid var(--measurement-line,var(--fit-line,#303239))}.measurement-panel-head h3{font-size:15px;margin:4px 0 0}.measurement-panel-head>span{font-size:11px;color:var(--measurement-muted,var(--fit-muted,#8b8e98))}.composition-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:1px;background:var(--measurement-line,var(--fit-line,#303239))}.composition-stat{background:var(--measurement-panel,var(--fit-panel,#202126));padding:15px;display:grid;gap:8px}.composition-stat>span{font-size:11px;color:var(--measurement-muted,var(--fit-muted,#8b8e98))}.composition-stat strong{font:700 18px ui-monospace,monospace}.chart-wrap{padding:12px 16px 4px}.chart-wrap svg{width:100%;height:230px;overflow:visible}.chart-axis{stroke:var(--measurement-line,var(--fit-line,#303239))}.chart-line{fill:none;stroke:var(--color-brand,#a3e635);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.chart-point{fill:var(--measurement-panel,var(--fit-panel,#202126));stroke:var(--color-brand,#a3e635);stroke-width:3}.measurement-row{display:grid;grid-template-columns:minmax(170px,1fr) minmax(120px,1fr) auto;align-items:center;gap:14px;padding:14px 16px;border-bottom:1px solid var(--measurement-line,var(--fit-line,#303239))}.measurement-row:last-child{border-bottom:0}.measurement-row>div:first-child{display:grid;gap:5px}.measurement-row>div:first-child>span,.measurement-row-note,.confirm-meta{font-size:11px;color:var(--measurement-muted,var(--fit-muted,#8b8e98))}.measurement-row-note{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.measurement-empty{padding:36px;text-align:center;font-size:12px;color:var(--measurement-muted,var(--fit-muted,#8b8e98))}.confirm-meta{margin-top:5px}@media(max-width:640px){.measurement-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.measurement-row{grid-template-columns:1fr auto}.measurement-row-note{display:none}.chart-wrap svg{height:180px}}
</style>
