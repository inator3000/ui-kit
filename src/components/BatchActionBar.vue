<script setup lang="ts" generic="T extends Record<string, any>">
import { computed } from 'vue'
import { NButton, NSpace, useMessage } from 'naive-ui'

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
  }>(),
  { keyField: 'id' as any, loginField: 'login' as any, results: () => [], busy: false },
)

const emit = defineEmits<{
  (e: 'update:selected', value: (number | string)[]): void
  (e: 'show-log'): void
}>()

const message = useMessage()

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
    message.success(`${label} (${text.split('\n').filter(Boolean).length}) copied`)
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

function copySelectedLogins() {
  const map = new Map<string | number, T>(props.items.map((it) => [it[props.keyField], it]))
  const logins = props.selected
    .map((id) => map.get(id)?.[props.loginField])
    .filter(Boolean)
    .sort()
  if (!logins.length) {
    message.warning('Nothing to copy')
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
    message.info(`No ${matchType === 'success' ? 'OK' : 'failed'} results`)
    return
  }
  setSelected(ids)
  message.info(`Selected ${ids.length} ${matchType === 'success' ? 'OK' : 'failed'}`)
}

function copyFromResults(matchType: 'success' | 'fail') {
  const logins = props.results
    .filter((r) => r.type === matchType)
    .map((r) => r.login || (r.account_id ? `ID ${r.account_id}` : ''))
    .filter(Boolean)
    .sort()
  if (!logins.length) {
    message.info(`No ${matchType === 'success' ? 'OK' : 'failed'} results`)
    return
  }
  copyText(logins.join('\n'), `${matchType === 'success' ? 'OK' : 'Failed'} logins`)
}

const hasResults = computed(() => (props.results?.length ?? 0) > 0)
</script>

<template>
  <div
    v-if="selectedCount > 0 || hasResults"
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
