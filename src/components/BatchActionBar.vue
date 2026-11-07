<script setup lang="ts" generic="T extends Record<string, any>">
import { computed } from 'vue'
import { NButton, NSpace } from 'naive-ui'
import SoftButton from './SoftButton.vue'
import ToneChip from './ToneChip.vue'
import type { BatchActionBarHelper } from './batchRunnerContracts'
import { formatCount } from '../runtime/numbers'
import { useToast } from '../v2/toast'

const props = withDefaults(
  defineProps<{
    /** Currently selected row keys (usually IDs). v-model:selected. */
    selected: (number | string)[]
    /** Whole list — used for Select All and to map ids → logins for Copy Logins. */
    items: T[]
    /** Field on item that holds the unique key, default 'id'. */
    keyField?: keyof T & string
    /** Field on item that holds the user-visible login/name, default 'login'. */
    loginField?: keyof T & string
    /** Optional batch results array (per-row {account_id, login, type: 'success'|'fail'}). */
    results?: { account_id?: number | string; login?: string; type?: string; [k: string]: any }[]
    /** Disable all built-in buttons (e.g. while a batch is running). */
    busy?: boolean
    /**
     * Keep the bar on the page with nothing selected: a card that shows
     * "0 selected" and disables the helpers that need a selection, so
     * selecting rows does not push the content below it down. Off by default:
     * the bar appears with the first selected row.
     */
    persistent?: boolean
    /** Built-in helpers a persistent bar shows, in this order. */
    helpers?: readonly BatchActionBarHelper[]
  }>(),
  {
    keyField: 'id' as any,
    loginField: 'login' as any,
    results: () => [],
    busy: false,
    persistent: false,
    helpers: () => ['select-all', 'copy', 'clear'],
  },
)

const emit = defineEmits<{
  (e: 'update:selected', value: (number | string)[]): void
  (e: 'show-log'): void
}>()

// The v2 toasts: no provider between here and the `Toaster` the application mounts.
const toast = useToast()

const selectedCount = computed(() => props.selected.length)

function setSelected(ids: (number | string)[]) {
  emit('update:selected', ids)
}

function selectAll() {
  setSelected(props.items.map((it) => it[props.keyField]))
}

function clearSelection() {
  setSelected([])
}

async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${label} (${text.split('\n').filter(Boolean).length}) copied`)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    toast.success(`${label} copied`)
  }
}

function copySelectedLogins() {
  const map = new Map<string | number, T>(props.items.map((it) => [it[props.keyField], it]))
  const logins = props.selected
    .map((id) => map.get(id)?.[props.loginField])
    .filter(Boolean)
    .sort()
  if (!logins.length) {
    toast.warning('Nothing to copy')
    return
  }
  copyText(logins.join('\n'), 'Logins')
}

function selectFromResults(matchType: 'success' | 'fail') {
  const ids = props.results
    .filter((r) => r.type === matchType)
    .map((r) => r.account_id)
    .filter((x) => x !== undefined && x !== null) as (number | string)[]
  if (!ids.length) {
    toast.info(`No ${matchType === 'success' ? 'OK' : 'failed'} results`)
    return
  }
  setSelected(ids)
  toast.info(`Selected ${ids.length} ${matchType === 'success' ? 'OK' : 'failed'}`)
}

function copyFromResults(matchType: 'success' | 'fail') {
  const logins = props.results
    .filter((r) => r.type === matchType)
    .map((r) => r.login || (r.account_id ? `ID ${r.account_id}` : ''))
    .filter(Boolean)
    .sort()
  if (!logins.length) {
    toast.info(`No ${matchType === 'success' ? 'OK' : 'failed'} results`)
    return
  }
  copyText(logins.join('\n'), `${matchType === 'success' ? 'OK' : 'Failed'} logins`)
}

const hasResults = computed(() => (props.results?.length ?? 0) > 0)
// By membership, not by count: the selection may still hold keys of rows a
// filter has since hidden.
const allItemsSelected = computed(() => {
  const selected = new Set(props.selected)
  return props.items.every((item) => selected.has(item[props.keyField]))
})
const selectedLabel = computed(() => `${formatCount(selectedCount.value)} selected`)
</script>

<template>
  <section
    v-if="persistent"
    class="inator-batch-action-bar"
    aria-label="Selected rows"
  >
    <div class="inator-batch-action-bar__selection">
      <ToneChip :tone="selectedCount ? 'info' : 'neutral'" aria-live="polite">
        {{ selectedLabel }}
      </ToneChip>
      <template v-for="helper in helpers" :key="helper">
        <SoftButton
          v-if="helper === 'select-all'"
          size="small"
          variant="quiet"
          :disabled="busy || allItemsSelected"
          @click="selectAll"
        >
          Select All
        </SoftButton>
        <SoftButton
          v-else-if="helper === 'copy'"
          size="small"
          variant="quiet"
          :disabled="busy || selectedCount === 0"
          @click="copySelectedLogins"
        >
          Copy Logins
        </SoftButton>
        <SoftButton
          v-else-if="helper === 'clear'"
          size="small"
          variant="quiet"
          :disabled="busy || selectedCount === 0"
          @click="clearSelection"
        >
          Clear
        </SoftButton>
      </template>
    </div>
    <div class="inator-batch-action-bar__actions">
      <slot :selected="selected" :busy="busy" />
    </div>
    <div v-if="hasResults" class="inator-batch-action-bar__results">
      <SoftButton size="small" variant="quiet" :disabled="busy" @click="$emit('show-log')">
        Show Log ({{ results.length }})
      </SoftButton>
      <SoftButton size="small" variant="quiet" :disabled="busy" @click="selectFromResults('success')">
        Select OK
      </SoftButton>
      <SoftButton size="small" variant="quiet" :disabled="busy" @click="selectFromResults('fail')">
        Select Failed
      </SoftButton>
      <SoftButton size="small" variant="quiet" :disabled="busy" @click="copyFromResults('fail')">
        Copy Failed
      </SoftButton>
    </div>
  </section>
  <div
    v-else-if="selectedCount > 0 || hasResults"
    style="margin-bottom: 8px; padding: 6px 10px; background: rgba(99, 226, 183, 0.05); border: 1px solid #2a3a2a; border-radius: 6px"
  >
    <n-space size="small" align="center" :wrap-item="false" wrap>
      <span v-if="selectedCount > 0" style="font-size: var(--inator-font-control); color: #ccc">{{ selectedCount }} selected</span>

      <!-- Selection helpers -->
      <n-button
        v-if="selectedCount < items.length"
        size="small"
        quaternary
        :disabled="busy || items.length === 0"
        @click="selectAll"
      >
        Select All
      </n-button>
      <n-button
        v-if="selectedCount > 0"
        size="small"
        quaternary
        :disabled="busy"
        @click="copySelectedLogins"
      >
        Copy Logins
      </n-button>
      <n-button
        v-if="selectedCount > 0"
        size="small"
        quaternary
        :disabled="busy"
        @click="clearSelection"
      >
        Clear
      </n-button>

      <!-- Caller-provided action buttons -->
      <slot :selected="selected" :busy="busy" />

      <!-- Results-based helpers (only when batch has run) -->
      <template v-if="hasResults">
        <span style="border-left: 1px solid #444; height: 18px; margin: 0 4px"></span>
        <n-button size="small" quaternary :disabled="busy" @click="$emit('show-log')">
          Show Log ({{ results.length }})
        </n-button>
        <n-button size="small" quaternary :disabled="busy" @click="selectFromResults('success')">
          Select OK
        </n-button>
        <n-button size="small" quaternary :disabled="busy" @click="selectFromResults('fail')">
          Select Failed
        </n-button>
        <n-button size="small" quaternary :disabled="busy" @click="copyFromResults('fail')">
          Copy Failed
        </n-button>
      </template>
    </n-space>
  </div>
</template>

<style scoped>
/* The same card as BatchRunner's toolbar, so a page's action card looks the
   same whichever of the two it uses. */
.inator-batch-action-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 18px;
  padding: 12px 14px;
  border: 1px solid var(--inator-page-card-border, var(--color-border));
  border-radius: var(--inator-page-card-radius, 14px);
  background: var(--inator-page-card-background, var(--color-surface-1));
  color: var(--color-text);
}

.inator-batch-action-bar__selection,
.inator-batch-action-bar__actions,
.inator-batch-action-bar__results {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.inator-batch-action-bar__actions {
  margin-left: auto;
  justify-content: flex-end;
}

.inator-batch-action-bar__actions:empty { display: none; }

.inator-batch-action-bar__results {
  flex-basis: 100%;
  padding-top: 10px;
  border-top: 1px solid var(--inator-section-divider, var(--color-divider));
}

@media (max-width: 767px) {
  .inator-batch-action-bar {
    gap: 10px;
    padding: 12px;
  }
}
</style>
