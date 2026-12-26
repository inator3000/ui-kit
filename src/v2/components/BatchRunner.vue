<template>
  <section
    class="ik-batch-runner"
    aria-label="Batch actions"
    :aria-busy="pending || undefined"
    :aria-disabled="controlsDisabled || undefined"
  >
    <div class="ik-batch-runner__toolbar">
      <div class="ik-batch-runner__selection">
        <ToneChip :tone="selected.length ? 'info' : 'neutral'">{{ selectionLabel }}</ToneChip>
        <span
          v-if="$slots['selection-actions']"
          class="ik-batch-runner__selection-actions"
          :inert="controlsDisabled"
          :aria-disabled="controlsDisabled || undefined"
        >
          <slot name="selection-actions" :disabled="controlsDisabled" :pending="pending" />
        </span>
        <Button
          v-if="showSelectByLogin"
          variant="quiet"
          size="small"
          icon-only
          aria-label="Paste logins"
          title="Paste logins"
          :disabled="running || controlsDisabled"
          @click="openSelectByLogin"
        >
          <template #icon>
            <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="3" width="9" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M6 3V2h4v1M6 7h4M6 10h3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>
          </template>
        </Button>
      </div>

      <div class="ik-batch-runner__execution">
        <ComboBox
          class="ik-batch-runner__action"
          :model-value="action"
          :options="options"
          filterable
          placeholder="Choose action"
          aria-label="Batch action"
          :disabled="running || controlsDisabled"
          @update:model-value="updateAction"
        />
        <Button
          v-if="showConfigure"
          variant="quiet"
          size="small"
          icon-only
          aria-label="Configure visible actions"
          title="Configure visible actions"
          :disabled="running || controlsDisabled"
          @click="emit('configure-actions')"
        >
          <template #icon><Icon name="options" /></template>
        </Button>
        <NumberInput
          v-if="concurrency !== undefined"
          class="ik-batch-runner__concurrency"
          :model-value="concurrency"
          :min="minConcurrency"
          :max="maxConcurrency"
          prefix="×"
          stepper
          aria-label="Batch concurrency"
          decrease-label="Decrease batch concurrency"
          increase-label="Increase batch concurrency"
          :disabled="running || controlsDisabled"
          @update:model-value="(value: number | null) => emit('update:concurrency', value)"
        />
        <Button v-if="!running" variant="primary" size="small" :disabled="runDisabled" @click="emit('run')">
          <template #icon><Icon name="start" /></template>
          Run action
        </Button>
        <Button v-else size="small" tone="danger" @click="emit('cancel')">Cancel</Button>
      </div>
    </div>

    <div v-if="showProgress" class="ik-batch-runner__progress" aria-live="polite">
      <div class="ik-batch-runner__progress-heading">
        <span class="ik-batch-runner__progress-count">{{ progress?.current ?? 0 }}/{{ progress?.total ?? 0 }}</span>
        <span class="ik-batch-runner__progress-summary">
          <ToneChip compact tone="success">{{ progress?.succeeded ?? 0 }} ok</ToneChip>
          <ToneChip v-if="(progress?.failed ?? 0) > 0" compact tone="danger">{{ progress?.failed }} failed</ToneChip>
        </span>
      </div>
      <Progress
        v-if="(progress?.total ?? 0) > 0"
        :value="progress?.current ?? 0"
        :max="progress?.total ?? 0"
        :active="running"
        label="Batch progress"
      />
      <div
        v-if="lastShown"
        class="ik-batch-runner__last"
        :class="`ik-batch-runner__last--${lastShown.type === 'success' ? 'success' : 'danger'}`"
      >
        <span class="ik-batch-runner__last-name">{{ lastShown.label }}</span>
        <span>{{ lastShown.type === 'success' ? 'Completed' : lastShown.error || 'Failed' }}</span>
      </div>
      <div v-if="results.length > 0" class="ik-batch-runner__result-actions">
        <Button v-if="showLogAction" variant="quiet" size="small" :disabled="controlsDisabled" @click="emit('show-log')">
          Full log ({{ results.length }})
        </Button>
        <template v-if="!running">
          <Button v-if="failedCount > 0" variant="quiet" size="small" :disabled="controlsDisabled" @click="copyFailedLogins">Copy failed</Button>
          <Button v-if="failedCount > 0" variant="quiet" size="small" :disabled="controlsDisabled" @click="selectFromResults('fail')">Select failed</Button>
          <Button v-if="succeededCount > 0" variant="quiet" size="small" :disabled="controlsDisabled" @click="selectFromResults('success')">Select succeeded</Button>
        </template>
      </div>
    </div>

    <Modal
      v-model:show="loginDialog"
      title="Select by login"
      size="narrow"
      :busy="resolving || controlsDisabled"
      :dirty="(loginText ?? '') !== openedLogins"
    >
      <Field label="Account logins" hint="One per line; login:password is also accepted">
        <TextArea
          v-model="loginText"
          class="ik-batch-runner__logins"
          placeholder="login@example.com&#10;login2@example.com:password"
          :min-rows="10"
          :disabled="resolving || controlsDisabled"
        />
      </Field>
      <template #footer="{ requestClose }">
        <ModalFooter>
          <Button :disabled="resolving || controlsDisabled" @click="requestClose">Cancel</Button>
          <Button variant="primary" :loading="resolving" :disabled="controlsDisabled" @click="applySelectByLogin">Select matching</Button>
        </ModalFooter>
      </template>
    </Modal>
  </section>
</template>

<script setup lang="ts" generic="T extends Record<string, any>">
// A batch of accounts and the action to run on them (steaminator's and
// mailinator's account lists): how many are picked ("3/214 selected"), the
// action (a filterable `ComboBox`, its groups as headings), how many at once
// (`concurrency`, ×1–20), Run, and Cancel while it runs. Under it while a
// run goes on or has finished: done/total, the ok and failed counts, a
// progress bar, the last account's outcome, and helpers over the results:
// Copy failed (their logins), Select failed, Select succeeded, Full log
// (`showLogAction`). `showSelectByLogin` adds Paste logins: a dialog where
// a list of logins (one per line, `login:password` taken too) picks the
// matching rows, or the ids `resolveByLogin` returns. What it did is said in
// a toast. The root's `BatchRunner`, the same props, events and
// `#selection-actions`, on v2 controls.
import { computed, ref } from 'vue'
import { isNetworkFailure, UNREACHABLE_MESSAGE } from '../api/errors'
import { formatCount } from '../number'
import { useToast } from '../toast'
import { batchRunnerOptions, type BatchRunnerAction, type BatchRunnerProgress, type BatchRunnerResult } from './batchRunner'
import Button from './Button.vue'
import ComboBox from './ComboBox.vue'
import Field from './Field.vue'
import Icon from './Icon.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import NumberInput from './NumberInput.vue'
import Progress from './Progress.vue'
import TextArea from './TextArea.vue'
import ToneChip from './ToneChip.vue'

const props = withDefaults(defineProps<{
  /** The picked rows' ids (`keyField`). */
  selected: (number | string)[]
  /** How many rows there are, for "3/214 selected"; null says "3 selected". */
  selectionTotal?: number | null
  action: string | null
  /** How many at once; leave it out for no concurrency control. */
  concurrency?: number | null
  items: T[]
  actions: readonly BatchRunnerAction[]
  running?: boolean
  disabled?: boolean
  pending?: boolean
  progress?: BatchRunnerProgress | null
  lastResult?: BatchRunnerResult | null
  results?: BatchRunnerResult[]
  showSelectByLogin?: boolean
  /** The server's ids for pasted logins, instead of matching `items`. */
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
  keyField: 'id' as never,
  loginField: 'login' as never,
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
  /** Buttons over the selection (Select all, Clear), inert while the runner is. */
  'selection-actions'?(props: { disabled: boolean; pending: boolean }): unknown
}>()

const toast = useToast()
// The id and the login of a row, by the fields the application names.
const keyOf = (item: T) => item[props.keyField as keyof T] as number | string
const loginOf = (item: T) => item[props.loginField as keyof T]
const options = computed(() => batchRunnerOptions(props.actions))
const controlsDisabled = computed(() => props.disabled || props.pending)
const runDisabled = computed(() => controlsDisabled.value || !props.action || props.selected.length === 0)
const selectionLabel = computed(() => {
  const picked = formatCount(props.selected.length)
  return props.selectionTotal === null ? `${picked} selected` : `${picked}/${formatCount(props.selectionTotal)} selected`
})
const showProgress = computed(() => Boolean(props.running || (props.progress && props.progress.total > 0)))
const failedCount = computed(() => props.results.filter(result => result.type === 'fail').length)
const succeededCount = computed(() => props.results.filter(result => result.type === 'success').length)
const lastShown = computed(() => {
  const last = props.lastResult
  if (!last) return null
  return { label: last.login || `ID ${last.account_id}`, type: last.type, error: last.error }
})

function updateAction(value: unknown) {
  emit('update:action', typeof value === 'string' ? value : null)
}

const loginDialog = ref(false)
const loginText = ref('')
// The list as the dialog opened with it: the picked rows' logins.
const openedLogins = ref('')
const resolving = ref(false)

function openSelectByLogin() {
  if (controlsDisabled.value || props.running) return
  const picked = new Set(props.selected)
  loginText.value = props.items
    .filter(item => picked.has(keyOf(item)))
    .map(loginOf)
    .join('\n')
  openedLogins.value = loginText.value
  loginDialog.value = true
}

async function applySelectByLogin() {
  if (resolving.value || controlsDisabled.value) return
  const logins = (loginText.value ?? '').split('\n').map(line => line.trim()).filter(Boolean).map(line => line.split(':')[0])
  const wanted = new Set(logins.map(login => login.toLowerCase()))
  resolving.value = true
  try {
    const ids = props.resolveByLogin
      ? await props.resolveByLogin(logins)
      : props.items
        .filter(item => wanted.has(String(loginOf(item) ?? '').toLowerCase()))
        .map(keyOf)
    if (controlsDisabled.value) return
    emit('update:selected', ids, { source: 'paste' })
    loginDialog.value = false
    loginText.value = ''
    if (ids.length > 0) toast.success(`Selected ${ids.length} accounts`)
    else toast.warning('No matching accounts found')
  } catch (error) {
    toast.error(isNetworkFailure(error) ? UNREACHABLE_MESSAGE : error instanceof Error ? error.message : 'Accounts could not be resolved')
  } finally {
    resolving.value = false
  }
}

// The clipboard API needs a secure origin; an application served over plain
// HTTP on a LAN (steaminator) has none, so the copy falls back to the
// document's own copy command, and says it worked only when it did.
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.cssText = 'position: fixed; inset: 0 auto auto 0; opacity: 0'
    document.body.append(area)
    area.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      area.remove()
    }
  }
}

async function copyFailedLogins() {
  const logins = props.results
    .filter(result => result.type === 'fail')
    .map(result => result.login || (result.account_id ? `ID ${result.account_id}` : ''))
    .filter(Boolean)
    .sort()
  if (!logins.length) {
    toast.info('No failed results')
    return
  }
  if (await copyText(logins.join('\n'))) toast.success(`Failed logins (${logins.length}) copied`)
  else toast.error('Copy failed')
}

function selectFromResults(type: 'success' | 'fail') {
  const ids = props.results
    .filter(result => result.type === type)
    .map(result => result.account_id)
    .filter((id): id is number | string => id !== undefined && id !== null)
  if (!ids.length) {
    toast.info(`No ${type === 'success' ? 'OK' : 'failed'} results`)
    return
  }
  emit('update:selected', ids, { source: 'results' })
  toast.info(`Selected ${ids.length} ${type === 'success' ? 'OK' : 'failed'}`)
}
</script>

<style>
/* A card of its own, as the root's runner was: the v2 card's frame,
   corners and surface (its tokens, so a view that sets them sets this too),
   its parts 12px apart inside a 12px × 16px inset. */
.ik-batch-runner {
  display: grid;
  gap: 12px;
  box-sizing: border-box;
  min-width: 0;
  padding: 12px 16px;
  border: 1px solid var(--ik-card-border, var(--color-border, #2a2a2e));
  border-radius: var(--ik-card-radius, 14px);
  background: var(--ik-card-background, var(--color-surface-1, #18181c));
  color: var(--color-text);
}

.ik-batch-runner__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  min-width: 0;
}

.ik-batch-runner__selection,
.ik-batch-runner__selection-actions,
.ik-batch-runner__execution,
.ik-batch-runner__result-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ik-batch-runner__action {
  width: 240px;
  max-width: 100%;
}

.ik-batch-runner__concurrency {
  width: 120px;
}

.ik-batch-runner__progress {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.ik-batch-runner__progress-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ik-batch-runner__progress-count {
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.ik-batch-runner__progress-summary {
  display: flex;
  gap: 6px;
}

.ik-batch-runner__last {
  display: flex;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
}

.ik-batch-runner__last--success { color: var(--color-success, var(--ik-tone-success-fallback)); }
.ik-batch-runner__last--danger { color: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback))); }

.ik-batch-runner__last-name {
  overflow: hidden;
  color: var(--color-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-batch-runner__logins textarea {
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
}

@media (max-width: 767px) {
  .ik-batch-runner__action { flex: 1 1 200px; width: auto; }
}
</style>
