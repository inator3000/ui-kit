<script setup lang="ts" generic="T extends Record<string, any>">
import { computed, ref } from 'vue'
import { ClipboardOutline } from '@vicons/ionicons5'
import { NIcon, NInput, NTooltip } from 'naive-ui'
import type {
  AccountBatchResult,
  BatchRunnerActionOption,
  BatchRunnerProgress,
} from './batchRunnerContracts'
import { isNetworkFailure, UNREACHABLE_MESSAGE } from '../api/errors'
import { useToast } from '../v2/toast'
import ActionButton from './ActionButton.vue'
import BatchRunnerCore from './BatchRunnerCore.vue'
import FormField from './FormField.vue'
import ModalCard from './ModalCard.vue'
import ModalFooter from './ModalFooter.vue'
import SoftButton from './SoftButton.vue'

const props = withDefaults(defineProps<{
  selected: (number | string)[]
  selectionTotal?: number | null
  action: string | null
  concurrency?: number | null
  items: T[]
  actions: BatchRunnerActionOption[]
  running?: boolean
  disabled?: boolean
  pending?: boolean
  progress?: BatchRunnerProgress | null
  lastResult?: AccountBatchResult | null
  results?: AccountBatchResult[]
  showSelectByLogin?: boolean
  resolveByLogin?: (logins: string[]) => Promise<(number | string)[]>
  showConfigure?: boolean
  showLogAction?: boolean
  keyField?: keyof T & string
  loginField?: keyof T & string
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
  results: () => [],
  showSelectByLogin: false,
  resolveByLogin: undefined,
  showConfigure: false,
  showLogAction: false,
  keyField: 'id' as any,
  loginField: 'login' as any,
  minConcurrency: 1,
  maxConcurrency: 20,
})

const emit = defineEmits<{
  (event: 'update:selected', value: (number | string)[], meta?: { source: 'paste' | 'results' }): void
  (event: 'update:action', value: string | null): void
  (event: 'update:concurrency', value: number | null): void
  (event: 'run'): void
  (event: 'cancel'): void
  (event: 'configure-actions'): void
  (event: 'show-log'): void
}>()

defineSlots<{
  'selection-actions'(props: { disabled: boolean; pending: boolean }): unknown
}>()

// The v2 toasts: no provider between here and the `Toaster` the application mounts.
const toast = useToast()
const controlsDisabled = computed(() => props.disabled || props.pending)
const showSelectByLoginModal = ref(false)
const selectByLoginText = ref('')
const resolvingByLogin = ref(false)
const failedCount = computed(() => props.results.filter(result => result.type === 'fail').length)
const succeededCount = computed(
  () => props.results.filter(result => result.type === 'success').length,
)
const presentedLastResult = computed(() => {
  if (!props.lastResult) return null
  return {
    label: props.lastResult.login || `ID ${props.lastResult.account_id}`,
    type: props.lastResult.type,
    error: props.lastResult.error,
  }
})

function openSelectByLoginModal(): void {
  if (controlsDisabled.value || props.running) return
  const selected = new Set(props.selected)
  selectByLoginText.value = props.items
    .filter(item => selected.has(item[props.keyField]))
    .map(item => item[props.loginField])
    .join('\n')
  showSelectByLoginModal.value = true
}

async function applySelectByLogin(): Promise<void> {
  if (resolvingByLogin.value || controlsDisabled.value) return
  const lines = selectByLoginText.value.split('\n').map(line => line.trim()).filter(Boolean)
  const logins = lines.map(line => line.split(':')[0])
  const wanted = new Set(logins.map(login => login.toLowerCase()))
  resolvingByLogin.value = true
  try {
    const matchedIds = props.resolveByLogin
      ? await props.resolveByLogin(logins)
      : props.items
        .filter(item => wanted.has(String(item[props.loginField] ?? '').toLowerCase()))
        .map(item => item[props.keyField])
    if (controlsDisabled.value) return
    emit('update:selected', matchedIds, { source: 'paste' })
    showSelectByLoginModal.value = false
    selectByLoginText.value = ''
    if (matchedIds.length > 0) toast.success(`Selected ${matchedIds.length} accounts`)
    else toast.warning('No matching accounts found')
  } catch (error) {
    toast.error(isNetworkFailure(error) ? UNREACHABLE_MESSAGE : error instanceof Error ? error.message : 'Accounts could not be resolved')
  } finally {
    resolvingByLogin.value = false
  }
}

async function copyText(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = text
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
  }
  toast.success(`${label} copied`)
}

function copyFailedLogins(): void {
  const logins = props.results
    .filter(result => result.type === 'fail')
    .map(result => result.login || (result.account_id ? `ID ${result.account_id}` : ''))
    .filter(Boolean)
    .sort()
  if (!logins.length) {
    toast.info('No failed results')
    return
  }
  void copyText(logins.join('\n'), `Failed logins (${logins.length})`)
}

function selectFromResults(matchType: 'success' | 'fail'): void {
  const ids = props.results
    .filter(result => result.type === matchType)
    .map(result => result.account_id)
    .filter(value => value !== undefined && value !== null) as (number | string)[]
  if (!ids.length) {
    toast.info(`No ${matchType === 'success' ? 'OK' : 'failed'} results`)
    return
  }
  emit('update:selected', ids, { source: 'results' })
  toast.info(`Selected ${ids.length} ${matchType === 'success' ? 'OK' : 'failed'}`)
}
</script>

<template>
  <BatchRunnerCore
    :selected-count="selected.length"
    :selection-total="selectionTotal"
    :action="action"
    :concurrency="concurrency"
    :actions="actions"
    :running="running"
    :disabled="disabled"
    :pending="pending"
    :progress="progress"
    :last-result="presentedLastResult"
    :result-count="results.length"
    :show-configure="showConfigure"
    :show-log-action="showLogAction"
    :min-concurrency="minConcurrency"
    :max-concurrency="maxConcurrency"
    @update:action="$emit('update:action', $event)"
    @update:concurrency="$emit('update:concurrency', $event)"
    @run="$emit('run')"
    @cancel="$emit('cancel')"
    @configure-actions="$emit('configure-actions')"
    @show-log="$emit('show-log')"
  >
    <template v-if="$slots['selection-actions']" #selection-actions="slotProps">
      <slot name="selection-actions" v-bind="slotProps" />
    </template>
    <template v-if="showSelectByLogin" #selection-extra="{ disabled: slotDisabled }">
      <n-tooltip trigger="hover">
        <template #trigger>
          <SoftButton
            icon-only
            size="small"
            variant="quiet"
            :disabled="running || slotDisabled"
            aria-label="Paste logins"
            @click="openSelectByLoginModal"
          >
            <template #icon><n-icon aria-hidden="true" :component="ClipboardOutline" /></template>
          </SoftButton>
        </template>
        Paste logins
      </n-tooltip>
    </template>
    <template #result-actions="{ disabled: slotDisabled, running: slotRunning }">
      <SoftButton
        v-if="!slotRunning && failedCount > 0"
        size="tiny"
        variant="quiet"
        :disabled="slotDisabled"
        @click="copyFailedLogins"
      >Copy failed</SoftButton>
      <SoftButton
        v-if="!slotRunning && failedCount > 0"
        size="tiny"
        variant="quiet"
        :disabled="slotDisabled"
        @click="selectFromResults('fail')"
      >Select failed</SoftButton>
      <SoftButton
        v-if="!slotRunning && succeededCount > 0"
        size="tiny"
        variant="quiet"
        :disabled="slotDisabled"
        @click="selectFromResults('success')"
      >Select succeeded</SoftButton>
    </template>
  </BatchRunnerCore>

  <ModalCard
    v-model:show="showSelectByLoginModal"
    title="Select by login"
    size="narrow"
    :busy="resolvingByLogin || controlsDisabled"
  >
    <FormField label="Account logins" hint="One per line; login:password is also accepted">
      <n-input
        v-model:value="selectByLoginText"
        class="inator-batch-runner__login-input"
        type="textarea"
        placeholder="login@example.com&#10;login2@example.com:password"
        :rows="10"
        :disabled="resolvingByLogin || controlsDisabled"
      />
    </FormField>
    <ModalFooter>
      <SoftButton
        :disabled="resolvingByLogin || controlsDisabled"
        @click="showSelectByLoginModal = false"
      >Cancel</SoftButton>
      <ActionButton
        :loading="resolvingByLogin"
        :disabled="controlsDisabled"
        @click="applySelectByLogin"
      >Select matching</ActionButton>
    </ModalFooter>
  </ModalCard>
</template>

<style scoped>
.inator-batch-runner__login-input {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
}
</style>
