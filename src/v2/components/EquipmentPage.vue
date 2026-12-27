<template>
  <div class="ik-equipment-page">
    <div v-if="showAdd && !readonly && equipment.length" class="ik-equipment-page__toolbar">
      <Button variant="primary" data-equipment-add @click="openWizard()">
        <template #icon><EquipmentPlusGlyph /></template>
        {{ addLabel }}
      </Button>
    </div>

    <Loading v-if="loading && !loaded" label="Loading equipment…" />
    <div v-else-if="error && !loaded" class="ik-equipment-page__error" role="alert">
      {{ error }}
      <Button size="small" @click="load">Retry</Button>
    </div>
    <template v-else>
      <EquipmentCards
        v-if="equipment.length"
        :equipment="equipment"
        :testing="testing"
        :meta="meta"
        :has-diagnostics="hasDiagnostics"
        :readonly="readonly"
        @diagnostics="openDiagnostics"
        @test="testCard"
        @configure="openWizard"
        @remove="askRemove"
      >
        <template v-if="$slots.icon" #icon="scope"><slot name="icon" v-bind="scope" /></template>
        <template v-if="$slots.chips" #chips="scope"><slot name="chips" v-bind="scope" /></template>
        <template v-if="$slots.extra" #extra="scope"><slot name="extra" v-bind="scope" /></template>
      </EquipmentCards>
      <EquipmentEmptyState
        v-else
        :title="emptyTitle"
        :text="emptyText"
        :kinds="providers.map(manifest => manifest.label)"
        :add-label="addLabel"
        :disabled="!providers.length"
        :readonly="readonly"
        @add="openWizard()"
      />
      <p v-if="note" class="ik-equipment-page__note">{{ note }}</p>
    </template>

    <EquipmentWizard
      v-model:show="wizardOpen"
      :providers="providers"
      :equipment="editing"
      :create="create"
      :update="update"
      :test-draft="testDraft"
      :app-name="appName"
      :choice-blocked="choiceBlocked"
      :choice-action="choiceAction"
      :draft-problems="draftProblems"
      :can-change-secrets="canChangeSecrets"
      @saved="onSaved"
    >
      <template v-if="$slots['wizard-before-fields']" #before-fields="scope"><slot name="wizard-before-fields" v-bind="scope" /></template>
      <template v-if="$slots['wizard-extra']" #extra="scope"><slot name="wizard-extra" v-bind="scope" /></template>
    </EquipmentWizard>

    <EquipmentDiagnosticsModal
      v-model:show="diagnosticsOpen"
      :equipment="diagnosticsTarget"
      :client="client"
      :readonly="readonly"
      @tested="onTested"
    />

    <ConfirmDialog
      v-model:show="confirmOpen"
      :title="`Delete ${removing?.name ?? 'equipment'}?`"
      content="Its settings and stored secrets are deleted. This cannot be undone."
      confirm-label="Delete"
      tone="danger"
      @confirm="confirmRemove"
    />
  </div>
</template>

<script setup lang="ts">
// The whole Equipment page body over an `EquipmentClient`: the cards with
// live state (or the empty state), Add equipment, the add/configure wizard,
// the diagnostics dialog and the delete question. A card's Test connection
// answers in a toast. The application keeps its page shell and heading;
// `openWizard()` is exposed for an Add button of its own (`show-add` off).
// The slots pass through: `icon`, `chips` and `extra` to the cards,
// `wizard-before-fields` and `wizard-extra` into the form (before and after
// the provider's settings).
import { computed, onMounted, ref } from 'vue'
import Button from './Button.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import EquipmentCards from './EquipmentCards.vue'
import EquipmentDiagnosticsModal from './EquipmentDiagnosticsModal.vue'
import EquipmentEmptyState from './EquipmentEmptyState.vue'
import EquipmentWizard from './EquipmentWizard.vue'
import Loading from './Loading.vue'
import { EquipmentPlusGlyph } from '../equipment/icons'
import { equipmentFailure } from '../equipment/failure'
import type { EquipmentDraft } from '../equipment/form'
import type { Equipment, EquipmentClient, EquipmentConnectionTest, EquipmentProviderManifest } from '../equipment/types'
import { useEquipment } from '../equipment/useEquipment'
import { showToast } from '../toast'

const props = withDefaults(defineProps<{
  client: EquipmentClient
  /** The application's name, in the wizard's "Choose how this equipment connects to …". */
  appName?: string
  addLabel?: string
  /** Show the page's own Add button above the cards. */
  showAdd?: boolean
  emptyTitle?: string
  emptyText?: string
  /** A line under the cards ("Offline equipment never blocks a workout"). */
  note?: string
  meta?: (item: Equipment) => string
  /** See EquipmentCards. */
  hasDiagnostics?: (item: Equipment) => boolean
  /** See EquipmentWizard: `choiceBlocked`, `choiceAction`, `draftProblems`, `canChangeSecrets`. */
  choiceBlocked?: (manifest: EquipmentProviderManifest) => string | null
  choiceAction?: (manifest: EquipmentProviderManifest) => string
  draftProblems?: (manifest: EquipmentProviderManifest, draft: EquipmentDraft) => Record<string, string>
  canChangeSecrets?: boolean
  /**
   * This person may only look (a workspace's viewer): the cards keep their
   * state and diagnostics, and nothing offers to add, test, configure or delete.
   */
  readonly?: boolean
}>(), {
  hasDiagnostics: undefined,
  choiceBlocked: undefined,
  choiceAction: undefined,
  draftProblems: undefined,
  canChangeSecrets: true,
  readonly: false,
  appName: '',
  addLabel: 'Add equipment',
  showAdd: true,
  emptyTitle: undefined,
  emptyText: undefined,
  note: '',
  meta: undefined,
})

const controller = useEquipment(props.client)
const { providers, equipment, loading, loaded, error, testing, load, create, update, remove, test, testDraft } = controller

const wizardOpen = ref(false)
const editing = ref<Equipment | null>(null)
const diagnosticsOpen = ref(false)
const diagnosticsTargetId = ref<string | null>(null)
const diagnosticsTarget = computed(() => equipment.value.find(item => item.id === diagnosticsTargetId.value) ?? null)
const confirmOpen = ref(false)
const removing = ref<Equipment | null>(null)

onMounted(() => { void load() })

function openWizard(item: Equipment | null = null) {
  if (props.readonly) return
  editing.value = item
  wizardOpen.value = true
}

function openDiagnostics(item: Equipment) {
  diagnosticsTargetId.value = item.id
  diagnosticsOpen.value = true
}

function onSaved(result: unknown) {
  const item = result as Equipment | undefined
  if (item?.name) showToast('success', editing.value ? `${item.name} saved` : `${item.name} added`)
}

function report(result: EquipmentConnectionTest, name: string) {
  showToast(result.ok ? 'success' : 'error', `${name}: ${result.ok ? 'connected' : 'connection failed'}. ${result.message}`)
}

async function testCard(item: Equipment) {
  try {
    report(await test(item.id), item.name)
  } catch (problem) {
    showToast('error', equipmentFailure(problem, 'The connection could not be tested'))
  }
}

function onTested(result: EquipmentConnectionTest) {
  if (result.state && diagnosticsTarget.value) diagnosticsTarget.value.state = result.state
}

function askRemove(item: Equipment) {
  removing.value = item
  confirmOpen.value = true
}

async function confirmRemove() {
  const item = removing.value
  if (!item) return
  try {
    await remove(item.id)
    showToast('success', `${item.name} deleted`)
  } catch (problem) {
    showToast('error', equipmentFailure(problem, 'The equipment could not be deleted'))
  }
}

defineExpose({ openWizard, controller })
</script>

<style>
.ik-equipment-page__toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}

.ik-equipment-page__note {
  margin: 14px 0 0;
  color: var(--color-text-dim, var(--color-text-muted));
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 12px;
  line-height: 1.55;
}

.ik-equipment-page__error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--color-danger) 35%, var(--color-border));
  border-radius: 10px;
  color: var(--color-danger);
  font-size: 13px;
}
</style>
