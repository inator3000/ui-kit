<script setup lang="ts" generic="T extends Record<string, any>">
import { computed } from 'vue'
import {
  NButton, NInputNumber, NProgress, NSelect, NSpace, NTag,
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
    /** Whole list (for Select All). */
    items: T[]
    /** Available actions for the dropdown (n-select options, supports groups). */
    actions: ActionOpt[]
    /** Run is in flight — disables inputs, swaps Run for Cancel. */
    running?: boolean
    /** Progress totals for the in-flight batch. */
    progress?: { current: number; total: number; succeeded: number; failed: number } | null
    /** Most recent result (login, type: 'success'|'fail', error?). */
    lastResult?: { login?: string; account_id?: number | string; type?: string; error?: string } | null
    /** Show the small 📋 (select-by-login) button. */
    showSelectByLogin?: boolean
    /** Show the ⚙ (configure visible actions) button. */
    showConfigure?: boolean
    /** Field on item that holds the unique key, default 'id'. */
    keyField?: keyof T & string
    /** Min/max concurrency for the input. */
    minConcurrency?: number
    maxConcurrency?: number
  }>(),
  {
    concurrency: undefined,
    running: false,
    progress: null,
    lastResult: null,
    showSelectByLogin: false,
    showConfigure: false,
    keyField: 'id' as any,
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
  (e: 'select-by-login'): void
  (e: 'configure-actions'): void
}>()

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
        @click="$emit('select-by-login')"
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
        <span style="font-size: 13px">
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
        style="margin-top: 4px; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap"
        :style="{ color: lastResult.type === 'success' ? '#18a058' : '#d03050' }"
      >
        {{ lastResult.login || `ID ${lastResult.account_id}` }}:
        {{ lastResult.type === 'success' ? '✓' : `✗ ${lastResult.error || ''}` }}
      </div>
    </div>
  </div>
</template>
