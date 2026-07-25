<script setup lang="ts" generic="T extends Record<string, any>">
import { computed, ref } from 'vue'
import {
  ClipboardOutline,
  OptionsOutline,
  PlayOutline,
} from '@vicons/ionicons5'
import {
  NIcon,
  NInput,
  NInputNumber,
  NProgress,
  NSelect,
  NTooltip,
  useMessage,
} from 'naive-ui'
import type { SelectGroupOption, SelectOption, SelectProps } from 'naive-ui'
import ActionButton from './ActionButton.vue'
import FormField from './FormField.vue'
import ModalCard from './ModalCard.vue'
import ModalFooter from './ModalFooter.vue'
import SoftButton from './SoftButton.vue'
import ToneChip from './ToneChip.vue'

type ActionOpt = SelectOption | SelectGroupOption

const props = withDefaults(
  defineProps<{
    /** v-model:selected — currently checked row keys */
    selected: (number | string)[]
    /** Total rows matching the active scope; omit when the total is unknown. */
    selectionTotal?: number | null
    /** v-model:action — currently picked action id */
    action: string | null
    /** v-model:concurrency — parallelism for the run (omit input if undefined) */
    concurrency?: number | null
    /** Currently available rows used by the built-in select-by-login modal. */
    items: T[]
    /** Available actions for the dropdown (n-select options, supports groups). */
    actions: ActionOpt[]
    /** Run is in flight — disables inputs and swaps Run for Cancel. */
    running?: boolean
    /** Progress totals for the in-flight batch. */
    progress?: { current: number; total: number; succeeded: number; failed: number } | null
    /** Most recent result for the inline last-row line. */
    lastResult?: { login?: string; account_id?: number | string; type?: string; error?: string } | null
    /** Full results array — enables the Show Log + Select OK/Failed + Copy failed buttons under the progress block. */
    results?: { account_id?: number | string; login?: string; type?: string; [k: string]: any }[]
    /** Show the select-by-login button. Pops a built-in paste modal. */
    showSelectByLogin?: boolean
    /** Optional server-aware resolver for logins outside the currently loaded rows. */
    resolveByLogin?: (logins: string[]) => Promise<(number | string)[]>
    /** Show the configure-visible-actions button. Caller handles the click. */
    showConfigure?: boolean
    /** Show an app-owned full-log action. Hidden unless the caller handles show-log. */
    showLogAction?: boolean
    /** Field on item that holds the unique key, default 'id'. */
    keyField?: keyof T & string
    /** Field on item that holds the user-visible login, default 'login'. */
    loginField?: keyof T & string
    /** Min/max concurrency for the input. */
    minConcurrency?: number
    maxConcurrency?: number
  }>(),
  {
    selectionTotal: null,
    concurrency: undefined,
    running: false,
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
  },
)

const emit = defineEmits<{
  (
    e: 'update:selected',
    v: (number | string)[],
    meta?: { source: 'paste' | 'results' },
  ): void
  (e: 'update:action', v: string | null): void
  (e: 'update:concurrency', v: number | null): void
  (e: 'run'): void
  (e: 'cancel'): void
  (e: 'configure-actions'): void
  (e: 'show-log'): void
}>()

defineSlots<{
  'selection-actions'(): unknown
}>()

const message = useMessage()
const countFormatter = new Intl.NumberFormat()
const actionSelectMenuProps: NonNullable<SelectProps['menuProps']> = {
  class: 'inator-batch-runner__action-menu',
}
const actionSelectThemeOverrides: NonNullable<SelectProps['themeOverrides']> = {
  menuBoxShadow: '0 18px 48px rgba(0, 0, 0, .52), 0 4px 14px rgba(0, 0, 0, .28)',
  peers: {
    InternalSelection: {
      heightSmall: '32px',
      borderRadius: '8px',
      fontSizeSmall: 'var(--inator-font-body, 13px)',
      fontWeight: '700',
      textColor: 'var(--color-text-strong, #e2e3e5)',
      textColorDisabled: 'var(--color-text-disabled, #66666d)',
      placeholderColor: 'var(--color-text-muted, #a0a0a8)',
      placeholderColorDisabled: 'var(--color-text-disabled, #66666d)',
      color: 'rgba(255, 255, 255, .045)',
      colorDisabled: 'rgba(255, 255, 255, .015)',
      colorActive: 'color-mix(in srgb, var(--color-brand, #fbbf24) 7%, rgba(255, 255, 255, .045))',
      border: '1px solid rgba(255, 255, 255, .1)',
      borderHover: '1px solid rgba(255, 255, 255, .18)',
      borderActive: '1px solid color-mix(in srgb, var(--color-brand, #fbbf24) 60%, transparent)',
      borderFocus: '1px solid color-mix(in srgb, var(--color-brand, #fbbf24) 60%, transparent)',
      boxShadowHover: 'none',
      boxShadowActive: '0 0 0 2px color-mix(in srgb, var(--color-brand, #fbbf24) 18%, transparent)',
      boxShadowFocus: '0 0 0 2px color-mix(in srgb, var(--color-brand, #fbbf24) 18%, transparent)',
      caretColor: 'var(--color-brand, #fbbf24)',
      arrowColor: 'var(--color-text-muted, #a0a0a8)',
      arrowColorDisabled: 'var(--color-text-disabled, #66666d)',
      loadingColor: 'var(--color-brand, #fbbf24)',
      paddingSingle: '0 30px 0 11px',
      arrowSize: '14px',
    },
    InternalSelectMenu: {
      optionFontSizeSmall: 'var(--inator-font-body, 13px)',
      optionHeightSmall: '34px',
      borderRadius: '10px',
      color: 'var(--color-surface-2, #222226)',
      groupHeaderTextColor: 'var(--color-text-dim, #90909a)',
      actionDividerColor: 'var(--color-border, #2a2a2e)',
      optionTextColor: 'var(--color-text, #cccccc)',
      optionTextColorPressed: 'var(--color-text-strong, #e2e3e5)',
      optionTextColorDisabled: 'var(--color-text-disabled, #66666d)',
      optionTextColorActive: 'var(--color-brand, #fbbf24)',
      optionCheckColor: 'var(--color-brand, #fbbf24)',
      optionColorPending: 'rgba(255, 255, 255, .055)',
      optionColorActive: 'color-mix(in srgb, var(--color-brand, #fbbf24) 10%, transparent)',
      optionColorActivePending: 'color-mix(in srgb, var(--color-brand, #fbbf24) 15%, transparent)',
      paddingSmall: '6px',
      optionPaddingSmall: '0 9px',
    },
  },
}

const runDisabled = computed(() => !props.action || props.selected.length === 0)
const selectionLabel = computed(() => {
  const selected = countFormatter.format(props.selected.length)
  return props.selectionTotal === null
    ? `${selected} selected`
    : `${selected}/${countFormatter.format(props.selectionTotal)} selected`
})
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
const resolvingByLogin = ref(false)

function openSelectByLoginModal() {
  const idSet = new Set(props.selected)
  selectByLoginText.value = props.items
    .filter((it) => idSet.has(it[props.keyField]))
    .map((it) => it[props.loginField])
    .join('\n')
  showSelectByLoginModal.value = true
}

async function applySelectByLogin() {
  if (resolvingByLogin.value) return
  const lines = selectByLoginText.value.split('\n').map((l) => l.trim()).filter(Boolean)
  // Accept "login" or "login:password..." format
  const logins = lines.map((l) => l.split(':')[0])
  const wanted = new Set(logins.map((login) => login.toLowerCase()))
  resolvingByLogin.value = true
  try {
    const matchedIds = props.resolveByLogin
      ? await props.resolveByLogin(logins)
      : props.items
        .filter((it) => wanted.has(String(it[props.loginField] ?? '').toLowerCase()))
        .map((it) => it[props.keyField])
    emit('update:selected', matchedIds, { source: 'paste' })
    showSelectByLoginModal.value = false
    selectByLoginText.value = ''
    if (matchedIds.length > 0) {
      message.success(`Selected ${matchedIds.length} accounts`)
    } else {
      message.warning('No matching accounts found')
    }
  } catch (error) {
    message.error(error instanceof Error ? error.message : 'Accounts could not be resolved')
  } finally {
    resolvingByLogin.value = false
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
  emit('update:selected', ids, { source: 'results' })
  message.info(`Selected ${ids.length} ${matchType === 'success' ? 'OK' : 'failed'}`)
}

const failedCount = computed(() => props.results.filter((r) => r.type === 'fail').length)
const succeededCount = computed(() => props.results.filter((r) => r.type === 'success').length)
</script>

<template>
  <section class="inator-batch-runner" aria-label="Batch actions">
    <div class="inator-batch-runner__toolbar">
      <div class="inator-batch-runner__selection">
        <ToneChip :tone="selected.length ? 'info' : 'neutral'">
          {{ selectionLabel }}
        </ToneChip>
        <slot name="selection-actions" />
        <n-tooltip v-if="showSelectByLogin" trigger="hover">
          <template #trigger>
            <SoftButton
              icon-only
              size="small"
              variant="quiet"
              :disabled="running"
              aria-label="Paste logins"
              @click="openSelectByLoginModal"
            >
              <template #icon><n-icon :component="ClipboardOutline" /></template>
            </SoftButton>
          </template>
          Paste logins
        </n-tooltip>
      </div>

      <div class="inator-batch-runner__execution">
        <n-select
          class="inator-batch-runner__action-select"
          :value="action"
          :options="actions as any"
          :disabled="running"
          filterable
          placeholder="Choose action"
          aria-label="Batch action"
          size="small"
          menu-size="small"
          :menu-props="actionSelectMenuProps"
          :theme-overrides="actionSelectThemeOverrides"
          :max-tag-count="1"
          @update:value="(v) => $emit('update:action', v)"
        />
        <SoftButton
          v-if="showConfigure"
          icon-only
          size="small"
          variant="quiet"
          aria-label="Configure visible actions"
          title="Configure visible actions"
          @click="$emit('configure-actions')"
        >
          <template #icon><n-icon :component="OptionsOutline" /></template>
        </SoftButton>

        <n-input-number
          v-if="concurrency !== undefined"
          class="inator-batch-runner__concurrency"
          :value="concurrency"
          :min="minConcurrency"
          :max="maxConcurrency"
          size="small"
          aria-label="Batch concurrency"
          :disabled="running"
          @update:value="(v) => $emit('update:concurrency', v)"
        >
          <template #prefix>×</template>
        </n-input-number>

        <ActionButton
          v-if="!running"
          size="small"
          :disabled="runDisabled"
          @click="$emit('run')"
        >
          <template #icon><n-icon :component="PlayOutline" /></template>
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
          {{ lastResult.login || `ID ${lastResult.account_id}` }}
        </span>
        <span>
          {{ lastResult.type === 'success' ? 'Completed' : lastResult.error || 'Failed' }}
        </span>
      </div>

      <div v-if="results.length > 0" class="inator-batch-runner__result-actions">
        <SoftButton
          v-if="showLogAction"
          size="tiny"
          variant="quiet"
          @click="$emit('show-log')"
        >
          Full log ({{ results.length }})
        </SoftButton>
        <SoftButton
          v-if="!running && failedCount > 0"
          size="tiny"
          variant="quiet"
          @click="copyFailedLogins"
        >
          Copy failed
        </SoftButton>
        <SoftButton
          v-if="!running && failedCount > 0"
          size="tiny"
          variant="quiet"
          @click="selectFromResults('fail')"
        >
          Select failed
        </SoftButton>
        <SoftButton
          v-if="!running && succeededCount > 0"
          size="tiny"
          variant="quiet"
          @click="selectFromResults('success')"
        >
          Select succeeded
        </SoftButton>
      </div>
    </div>

    <ModalCard
      v-model:show="showSelectByLoginModal"
      title="Select by login"
      size="narrow"
      :busy="resolvingByLogin"
    >
      <FormField
        label="Account logins"
        hint="One per line; login:password is also accepted"
      >
        <n-input
          v-model:value="selectByLoginText"
          class="inator-batch-runner__login-input"
          type="textarea"
          placeholder="login@example.com&#10;login2@example.com:password"
          :rows="10"
          :disabled="resolvingByLogin"
        />
      </FormField>
      <ModalFooter>
        <SoftButton :disabled="resolvingByLogin" @click="showSelectByLoginModal = false">
          Cancel
        </SoftButton>
        <ActionButton :loading="resolvingByLogin" @click="applySelectByLogin">
          Select matching
        </ActionButton>
      </ModalFooter>
    </ModalCard>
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
.inator-batch-runner__execution,
.inator-batch-runner__progress-heading,
.inator-batch-runner__progress-summary,
.inator-batch-runner__result-actions {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.inator-batch-runner__selection,
.inator-batch-runner__result-actions {
  flex-wrap: wrap;
}

.inator-batch-runner__execution {
  justify-content: flex-end;
}

.inator-batch-runner__action-select {
  width: min(100%, 260px);
  min-width: 180px;
}

.inator-batch-runner__concurrency {
  width: 92px;
  flex: 0 0 92px;
}

.inator-batch-runner__progress {
  display: grid;
  gap: 9px;
  padding: 12px 14px 14px;
  border-top: 1px solid var(--inator-section-divider, var(--color-divider));
  background: var(--color-surface-inset, rgba(0, 0, 0, .12));
}

.inator-batch-runner__progress-heading {
  justify-content: space-between;
}

.inator-batch-runner__progress-count {
  color: var(--color-text-strong);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  font-weight: 700;
}

.inator-batch-runner__progress-bar {
  min-width: 0;
}

.inator-batch-runner__last-result {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 8px;
  color: var(--color-text-muted);
  font-size: var(--inator-font-body);
}

.inator-batch-runner__last-result--success {
  color: var(--color-success, #5be7a9);
}

.inator-batch-runner__last-result--danger {
  color: var(--color-danger, #ff8fa1);
}

.inator-batch-runner__last-result-name {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-batch-runner__login-input {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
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

  .inator-batch-runner__action-select {
    width: 100%;
    min-width: 0;
  }

  .inator-batch-runner__concurrency {
    width: 100%;
    grid-column: 1 / -1;
  }

  .inator-batch-runner__progress {
    padding: 12px;
  }

  .inator-batch-runner__last-result {
    align-items: flex-start;
    flex-direction: column;
    gap: 2px;
  }
}
</style>

<style>
.inator-batch-runner__action-menu {
  overflow: hidden;
  border: 1px solid var(--inator-page-card-border, var(--color-border, #2a2a2e));
}

.inator-batch-runner__action-menu .n-base-select-group-header {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label, 11px);
  font-weight: 650;
  letter-spacing: .07em;
  text-transform: uppercase;
}
</style>
