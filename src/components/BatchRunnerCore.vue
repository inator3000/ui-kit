<script setup lang="ts">
import { computed } from 'vue'
import { OptionsOutline, PlayOutline } from '@vicons/ionicons5'
import { NIcon, NProgress, NSelect } from 'naive-ui'
import type {
  BatchRunnerActionOption,
  BatchRunnerProgress,
  BatchRunnerResultPresentation,
} from './batchRunnerContracts'
import ActionButton from './ActionButton.vue'
import NumberStepper from './NumberStepper.vue'
import SoftButton from './SoftButton.vue'
import ToneChip from './ToneChip.vue'
import { vFocusLabel } from '../directives/focusLabel'
import { formatCount } from '../runtime/numbers'

const props = withDefaults(defineProps<{
  selectedCount: number
  selectionTotal?: number | null
  action: string | null
  concurrency?: number | null
  actions: BatchRunnerActionOption[]
  running?: boolean
  disabled?: boolean
  pending?: boolean
  progress?: BatchRunnerProgress | null
  lastResult?: BatchRunnerResultPresentation | null
  resultCount?: number
  showConfigure?: boolean
  showLogAction?: boolean
  minConcurrency?: number
  maxConcurrency?: number
}>(), {
  selectionTotal: null,
  concurrency: undefined,
  running: false,
  disabled: false,
  pending: false,
  progress: null,
  lastResult: null,
  resultCount: 0,
  showConfigure: false,
  showLogAction: false,
  minConcurrency: 1,
  maxConcurrency: 20,
})

const emit = defineEmits<{
  (event: 'update:action', value: string | null): void
  (event: 'update:concurrency', value: number | null): void
  (event: 'run'): void
  (event: 'cancel'): void
  (event: 'configure-actions'): void
  (event: 'show-log'): void
}>()

defineSlots<{
  'selection-actions'(props: { disabled: boolean; pending: boolean }): unknown
  'selection-extra'(props: { disabled: boolean; pending: boolean }): unknown
  'result-actions'(props: { disabled: boolean; running: boolean }): unknown
}>()

const controlsDisabled = computed(() => props.disabled || props.pending)
const runDisabled = computed(
  () => controlsDisabled.value || !props.action || props.selectedCount === 0,
)
const selectionLabel = computed(() => {
  const selected = formatCount(props.selectedCount)
  return props.selectionTotal === null
    ? `${selected} selected`
    : `${selected}/${formatCount(props.selectionTotal)} selected`
})
const progressPct = computed(() => {
  if (!props.progress || props.progress.total === 0) return 0
  return Math.round((props.progress.current / props.progress.total) * 100)
})
const showProgressBlock = computed(
  () => Boolean(props.running || (props.progress && props.progress.total > 0)),
)

function updateAction(value: unknown): void {
  emit('update:action', typeof value === 'string' ? value : null)
}
</script>

<template>
  <section
    class="inator-batch-runner"
    aria-label="Batch actions"
    :aria-busy="pending || undefined"
    :aria-disabled="controlsDisabled || undefined"
  >
    <div class="inator-batch-runner__toolbar">
      <div class="inator-batch-runner__selection">
        <ToneChip :tone="selectedCount ? 'info' : 'neutral'">
          {{ selectionLabel }}
        </ToneChip>
        <span
          v-if="$slots['selection-actions']"
          class="inator-batch-runner__selection-actions"
          :inert="controlsDisabled"
          :aria-disabled="controlsDisabled || undefined"
        >
          <slot
            name="selection-actions"
            :disabled="controlsDisabled"
            :pending="pending"
          />
        </span>
        <slot
          name="selection-extra"
          :disabled="controlsDisabled"
          :pending="pending"
        />
      </div>

      <div class="inator-batch-runner__execution">
        <n-select
          class="inator-batch-runner__action-select inator-filter-field"
          :value="action"
          :options="actions as any"
          :disabled="running || controlsDisabled"
          filterable
          placeholder="Choose action"
          v-focus-label="'Batch action'"
          aria-label="Batch action"
          @update:value="updateAction"
        />
        <SoftButton
          v-if="showConfigure"
          icon-only
          size="small"
          variant="quiet"
          aria-label="Configure visible actions"
          title="Configure visible actions"
          :disabled="running || controlsDisabled"
          @click="$emit('configure-actions')"
        >
          <template #icon><n-icon aria-hidden="true" :component="OptionsOutline" /></template>
        </SoftButton>

        <NumberStepper
          v-if="concurrency !== undefined"
          class="inator-batch-runner__concurrency"
          :model-value="concurrency"
          :min="minConcurrency"
          :max="maxConcurrency"
          prefix="×"
          aria-label="Batch concurrency"
          decrease-label="Decrease batch concurrency"
          increase-label="Increase batch concurrency"
          :disabled="running || controlsDisabled"
          @update:model-value="(value) => $emit('update:concurrency', value)"
        />

        <ActionButton
          v-if="!running"
          size="small"
          :disabled="runDisabled"
          @click="$emit('run')"
        >
          <template #icon><n-icon aria-hidden="true" :component="PlayOutline" /></template>
          Run action
        </ActionButton>
        <SoftButton
          v-else
          size="small"
          tone="danger"
          @click="$emit('cancel')"
        >
          Cancel
        </SoftButton>
      </div>
    </div>

    <div
      v-if="showProgressBlock"
      class="inator-batch-runner__progress"
      aria-live="polite"
    >
      <div class="inator-batch-runner__progress-heading">
        <span class="inator-batch-runner__progress-count">
          {{ progress?.current ?? 0 }}/{{ progress?.total ?? 0 }}
        </span>
        <div class="inator-batch-runner__progress-summary">
          <ToneChip compact tone="success">
            {{ progress?.succeeded ?? 0 }} ok
          </ToneChip>
          <ToneChip v-if="(progress?.failed ?? 0) > 0" compact tone="danger">
            {{ progress?.failed }} failed
          </ToneChip>
        </div>
      </div>
      <n-progress
        v-if="(progress?.total ?? 0) > 0"
        class="inator-batch-runner__progress-bar"
        type="line"
        :percentage="progressPct"
        :show-indicator="false"
      />
      <div
        v-if="lastResult"
        class="inator-batch-runner__last-result"
        :class="`inator-batch-runner__last-result--${lastResult.type === 'success' ? 'success' : 'danger'}`"
      >
        <span class="inator-batch-runner__last-result-name">
          {{ lastResult.label }}
        </span>
        <span>
          {{ lastResult.type === 'success' ? 'Completed' : lastResult.error || 'Failed' }}
        </span>
      </div>

      <div v-if="resultCount > 0" class="inator-batch-runner__result-actions">
        <SoftButton
          v-if="showLogAction"
          size="tiny"
          variant="quiet"
          :disabled="controlsDisabled"
          @click="$emit('show-log')"
        >
          Full log ({{ resultCount }})
        </SoftButton>
        <slot
          name="result-actions"
          :disabled="controlsDisabled"
          :running="running"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.inator-batch-runner {
  overflow: hidden;
  border: 1px solid var(--inator-page-card-border, var(--color-border));
  border-radius: var(--inator-page-card-radius, 14px);
  background: var(--inator-page-card-background, var(--color-surface-1));
  color: var(--color-text);
}

.inator-batch-runner__toolbar {
  display: grid;
  grid-template-columns: minmax(0, auto) minmax(320px, 1fr);
  align-items: center;
  gap: 12px 18px;
  padding: 12px 14px;
}

.inator-batch-runner__selection,
.inator-batch-runner__selection-actions,
.inator-batch-runner__execution,
.inator-batch-runner__progress-heading,
.inator-batch-runner__progress-summary,
.inator-batch-runner__result-actions {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.inator-batch-runner__selection-actions[aria-disabled="true"] { opacity: .55; }
.inator-batch-runner__selection,
.inator-batch-runner__result-actions { flex-wrap: wrap; }
.inator-batch-runner__execution { justify-content: flex-end; }

.inator-batch-runner__action-select {
  --inator-filter-control-boundary: transparent;
  width: min(100%, 260px);
  min-width: 180px;
}

.inator-batch-runner__concurrency { width: 112px; flex: 0 0 112px; }

.inator-batch-runner__progress {
  display: grid;
  gap: 9px;
  padding: 12px 14px 14px;
  border-top: 1px solid var(--inator-section-divider, var(--color-divider));
  background: var(--color-surface-inset, rgba(0, 0, 0, .12));
}

.inator-batch-runner__progress-heading { justify-content: space-between; }
.inator-batch-runner__progress-count {
  color: var(--color-text-strong);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  font-weight: 700;
}
.inator-batch-runner__progress-bar { min-width: 0; }
.inator-batch-runner__last-result {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 8px;
  color: var(--color-text-muted);
  font-size: var(--inator-font-body);
}
.inator-batch-runner__last-result--success { color: var(--color-success, #5be7a9); }
.inator-batch-runner__last-result--danger { color: var(--color-danger, #ff8fa1); }
.inator-batch-runner__last-result-name {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 767px) {
  .inator-batch-runner__toolbar {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    padding: 12px;
  }
  .inator-batch-runner__execution {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    justify-content: stretch;
  }
  .inator-batch-runner__action-select { width: 100%; min-width: 0; }
  .inator-batch-runner__concurrency { width: 100%; grid-column: 1 / -1; }
  .inator-batch-runner__progress { padding: 12px; }
  .inator-batch-runner__last-result {
    align-items: flex-start;
    flex-direction: column;
    gap: 2px;
  }
}
</style>
