<script setup lang="ts" generic="T extends Record<string, any>">
import { computed, ref } from 'vue'
import {
  NButton, NInputNumber, NModal, NInput, NProgress, NSelect, NSpace, NTag, NTooltip,
  useMessage,
} from 'naive-ui'
import type { SelectGroupOption, SelectOption } from 'naive-ui'

type ActionOpt = SelectOption | SelectGroupOption

const props = withDefaults(
  defineProps<{
    /** v-model:selected — currently checked row keys */
    selected: (number | string)[]
    /** v-model:action — currently picked action id */
    action: string | null
    /** v-model:concurrency — parallelism for the run (omit input if undefined) */
    concurrency?: number | null
    /** Whole list (for Select All / select-by-login). */
    items: T[]
    /** Available actions for the dropdown (n-select options, supports groups). */
    actions: ActionOpt[]
    /** Run is in flight — disables inputs, swaps Run for Cancel. */
    running?: boolean
    /** Progress totals for the in-flight batch. */
    progress?: { current: number; total: number; succeeded: number; failed: number } | null
    /** Most recent result for the inline last-row line. */
    lastResult?: { login?: string; account_id?: number | string; type?: string; error?: string } | null
    /** Full results array — enables the Show Log + Select OK/Failed + Copy failed buttons under the progress block. */
    results?: { account_id?: number | string; login?: string; type?: string; [k: string]: any }[]
    /** Show the small 📋 (select-by-login) button. Pops a built-in paste modal. */
    showSelectByLogin?: boolean
    /** Show the ⚙ (configure visible actions) button. Caller handles the click. */
    showConfigure?: boolean
    /** Field on item that holds the unique key, default 'id'. */
    keyField?: keyof T & string
    /** Field on item that holds the user-visible login, default 'login'. */
    loginField?: keyof T & string
    /** Min/max concurrency for the input. */
    minConcurrency?: number
    maxConcurrency?: number
  }>(),
  {
    concurrency: undefined,
    running: false,
    progress: null,
    lastResult: null,
    results: () => [],
    showSelectByLogin: false,
    showConfigure: false,
    keyField: 'id' as any,
    loginField: 'login' as any,
    minConcurrency: 1,
    maxConcurrency: 20,
  },
)

const emit = defineEmits<{
  (e: 'update:selected', v: (number | string)[]): void
  (e: 'update:action', v: string | null): void
  (e: 'update:concurrency', v: number | null): void
  (e: 'run'): void
  (e: 'cancel'): void
  (e: 'configure-actions'): void
  (e: 'show-log'): void
}>()

const message = useMessage()

const selectAll = () => emit('update:selected', props.items.map((it) => it[props.keyField]))

const runDisabled = computed(() => !props.action || props.selected.length === 0)
const progressPct = computed(() => {
  const p = props.progress
  if (!p || p.total === 0) return 0
  return Math.round((p.current / p.total) * 100)
})
const showProgressBlock = computed(
  () => !!props.running || (props.progress && props.progress.total > 0),
)

// ─── Select by login ───────────────────────────────────────────────
const showSelectByLoginModal = ref(false)
const selectByLoginText = ref('')

function openSelectByLoginModal() {
  const idSet = new Set(props.selected)
  selectByLoginText.value = props.items
    .filter((it) => idSet.has(it[props.keyField]))
    .map((it) => it[props.loginField])
    .join('\n')
  showSelectByLoginModal.value = true
}

function applySelectByLogin() {
  const lines = selectByLoginText.value.split('\n').map((l) => l.trim()).filter(Boolean)
  // Accept "login" or "login:password..." format
  const wanted = new Set(lines.map((l) => l.split(':')[0].toLowerCase()))
  const matched = props.items.filter((it) => wanted.has(String(it[props.loginField] ?? '').toLowerCase()))
  emit('update:selected', matched.map((it) => it[props.keyField]))
  showSelectByLoginModal.value = false
  selectByLoginText.value = ''
  if (matched.length > 0) {
    message.success(`Selected ${matched.length} accounts`)
  } else {
    message.warning('No matching accounts found')
  }
}

// ─── Post-batch helpers (Copy failed / Select OK / Select Failed) ───
async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text)
    message.success(`${label} copied`)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    message.success(`${label} copied`)
  }
}

function copyFailedLogins() {
  const logins = props.results
    .filter((r) => r.type === 'fail')
    .map((r) => r.login || (r.account_id ? `ID ${r.account_id}` : ''))
    .filter(Boolean)
    .sort()
  if (!logins.length) { message.info('No failed results'); return }
  copyText(logins.join('\n'), `Failed logins (${logins.length})`)
}

function selectFromResults(matchType: 'success' | 'fail') {
  const ids = props.results
    .filter((r) => r.type === matchType)
    .map((r) => r.account_id)
    .filter((x) => x !== undefined && x !== null) as (number | string)[]
  if (!ids.length) {
    message.info(`No ${matchType === 'success' ? 'OK' : 'failed'} results`)
    return
  }
  emit('update:selected', ids)
  message.info(`Selected ${ids.length} ${matchType === 'success' ? 'OK' : 'failed'}`)
}

const failedCount = computed(() => props.results.filter((r) => r.type === 'fail').length)
const succeededCount = computed(() => props.results.filter((r) => r.type === 'success').length)
</script>

<template>
  <div>
    <n-space
      align="center"
      size="small"
      style="padding: 12px; border: 1px solid #333; border-radius: 8px; background: rgba(255,255,255,0.02)"
    >
      <n-button size="small" :disabled="running" @click="selectAll">Select All</n-button>
      <n-button
        v-if="showSelectByLogin"
        size="small"
        :disabled="running"
        title="Select by pasting logins"
        @click="openSelectByLoginModal"
      >
        📋
      </n-button>
      <n-tag size="small">{{ selected.length }} selected</n-tag>

      <n-select
        :value="action"
        :options="actions as any"
        :disabled="running"
        filterable
        placeholder="Action"
        size="small"
        style="width: 220px"
        :max-tag-count="1"
        @update:value="(v) => $emit('update:action', v)"
      />
      <n-button
        v-if="showConfigure"
        size="small"
        quaternary
        title="Configure visible actions"
        @click="$emit('configure-actions')"
      >
        ⚙
      </n-button>

      <n-input-number
        v-if="concurrency !== undefined"
        :value="concurrency"
        :min="minConcurrency"
        :max="maxConcurrency"
        size="small"
        style="width: 100px"
        :disabled="running"
        @update:value="(v) => $emit('update:concurrency', v)"
      >
        <template #prefix>×</template>
      </n-input-number>

      <n-button
        type="warning"
        size="small"
        :loading="running"
        :disabled="runDisabled"
        @click="$emit('run')"
      >
        Run Batch
      </n-button>
      <n-button v-if="running" type="error" size="small" @click="$emit('cancel')">
        Cancel
      </n-button>
    </n-space>

    <div v-if="showProgressBlock" style="margin-top: 12px">
      <n-space align="center" size="small">
        <span style="font-size: var(--inator-font-control)">
          {{ progress?.current ?? 0 }}/{{ progress?.total ?? 0 }}
          — <span style="color: #18a058">{{ progress?.succeeded ?? 0 }} ok</span>
          <span v-if="(progress?.failed ?? 0) > 0" style="color: #d03050">
            / {{ progress?.failed }} failed
          </span>
        </span>
        <n-progress
          v-if="(progress?.total ?? 0) > 0"
          type="line"
          :percentage="progressPct"
          :show-indicator="false"
          style="flex: 1; min-width: 200px"
        />
      </n-space>
      <div
        v-if="lastResult"
        style="margin-top: 4px; font-size: var(--inator-font-body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap"
        :style="{ color: lastResult.type === 'success' ? '#18a058' : '#d03050' }"
      >
        {{ lastResult.login || `ID ${lastResult.account_id}` }}:
        {{ lastResult.type === 'success' ? '✓' : `✗ ${lastResult.error || ''}` }}
      </div>

      <n-space v-if="results.length > 0" size="small" style="margin-top: 6px">
        <n-button size="tiny" quaternary @click="$emit('show-log')">
          Full Log ({{ results.length }})
        </n-button>
        <n-tooltip v-if="!running && failedCount > 0">
          <template #trigger>
            <n-button size="tiny" quaternary @click="copyFailedLogins">📋</n-button>
          </template>
          Copy failed logins
        </n-tooltip>
        <n-tooltip v-if="!running && failedCount > 0">
          <template #trigger>
            <n-button size="tiny" quaternary @click="selectFromResults('fail')">✗</n-button>
          </template>
          Select failed
        </n-tooltip>
        <n-tooltip v-if="!running && succeededCount > 0">
          <template #trigger>
            <n-button size="tiny" quaternary @click="selectFromResults('success')">✓</n-button>
          </template>
          Select succeeded
        </n-tooltip>
      </n-space>
    </div>

    <n-modal v-model:show="showSelectByLoginModal" preset="card" title="Select by login" style="width: 420px">
      <n-input
        v-model:value="selectByLoginText"
        type="textarea"
        placeholder="login&#10;login:password&#10;login2:password2"
        :rows="10"
        style="font-family: monospace"
      />
      <n-button type="primary" size="small" @click="applySelectByLogin" style="margin-top: 8px" block>
        Select matching
      </n-button>
    </n-modal>
  </div>
</template>
