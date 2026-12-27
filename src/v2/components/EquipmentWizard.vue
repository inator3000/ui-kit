<template>
  <Modal
    :show="show"
    :title="title"
    size="wide"
    :busy="saving"
    :dirty="dirty"
    class="ik-equipment-wizard"
    @update:show="emit('update:show', $event)"
  >
    <template v-if="step === 'choose'">
      <p class="ik-equipment-wizard__intro">{{ intro }}</p>
      <div class="ik-equipment-choices">
        <button
          v-for="manifest in providers"
          :key="manifest.id"
          type="button"
          class="ik-equipment-choice"
          :class="{ 'ik-equipment-choice--blocked': blockedOf(manifest) }"
          :data-provider-id="manifest.id"
          :disabled="Boolean(blockedOf(manifest))"
          @click="choose(manifest)"
        >
          <span class="ik-equipment-choice__icon" aria-hidden="true">
            <slot name="icon" :kind="manifest.kind"><component :is="equipmentGlyph(manifest.kind)" /></slot>
          </span>
          <span class="ik-equipment-choice__copy">
            <span class="ik-equipment-choice__title">{{ manifest.label }}</span>
            <span class="ik-equipment-choice__description">
              {{ manifest.description || 'Connect this device and follow its live state.' }}
            </span>
          </span>
          <span v-if="blockedOf(manifest)" class="ik-equipment-choice__badge">{{ blockedOf(manifest) }}</span>
          <span v-else class="ik-equipment-choice__action">{{ actionOf(manifest) }} <span aria-hidden="true">→</span></span>
        </button>
      </div>
    </template>

    <FormStack v-else-if="manifest && draft">
      <Field label="Name" :error="fieldErrors.name ?? ''" data-equipment-field="name">
        <TextInput v-model="draft.name" :placeholder="manifest.label" maxlength="160" :disabled="saving" />
      </Field>
      <slot name="before-fields" :manifest="manifest" :draft="draft" :errors="fieldErrors" :problems="appProblems" :disabled="saving" />
      <EquipmentConfigForm
        v-model:values="draft.values"
        v-model:clear-secrets="draft.clearSecrets"
        :fields="manifest.fields"
        :stored-secrets="equipment?.stored_secrets ?? []"
        :errors="fieldErrors"
        :disabled="saving"
        :secrets="canChangeSecrets"
      />
      <slot name="extra" :manifest="manifest" :draft="draft" :errors="fieldErrors" :problems="appProblems" :disabled="saving" />
      <Field label="Notes" optional data-equipment-field="notes">
        <TextArea v-model="draft.notes" :disabled="saving" />
      </Field>
      <div v-if="formError" class="ik-equipment-wizard__notice ik-equipment-wizard__notice--error" role="alert">
        {{ formError }}
      </div>
      <div
        v-if="testResult"
        class="ik-equipment-wizard__notice"
        :class="testResult.ok ? 'ik-equipment-wizard__notice--ok' : 'ik-equipment-wizard__notice--error'"
        role="status"
        data-equipment-test-result
      >
        <strong>{{ testResult.ok ? 'Connected' : 'Connection failed' }}</strong>
        <span>{{ testResult.message }}</span>
        <span v-if="Object.keys(testResult.details).length" class="ik-equipment-wizard__details">
          <span v-for="(value, key) in testResult.details" :key="key">{{ key }}: {{ value }}</span>
        </span>
      </div>
      <p class="ik-equipment-wizard__note">
        Settings are checked by the provider.<template v-if="hasSecrets && canChangeSecrets">
          Secrets stay on the server and are never returned by the API.</template>
      </p>
    </FormStack>

    <template v-if="step === 'configure'" #footer="{ requestClose }">
      <ModalFooter>
        <template v-if="!equipment && providers.length > 1" #meta>
          <Button variant="quiet" :disabled="saving" @click="back">Back</Button>
        </template>
        <Button :disabled="saving || testing" @click="requestClose">Cancel</Button>
        <Button
          v-if="manifest?.can_test && testDraft"
          :loading="testing"
          :disabled="saving || !ready"
          data-equipment-test
          @click="runTest"
        >
          Test connection
        </Button>
        <Button variant="primary" :loading="saving" :disabled="testing || !ready" data-equipment-save @click="save">
          {{ equipment ? 'Save changes' : `Add ${manifest?.kind ?? 'equipment'}` }}
        </Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// Adding or configuring a piece of equipment. A new one starts by choosing
// its provider (skipped when there is one); then the provider's settings
// form (`EquipmentConfigForm`), a name and notes. Test connection checks the
// settings as typed before anything is saved (a stored secret left empty is
// the stored one); Save sends them. A refusal lands on its fields, the
// rest of the message above the buttons. Leaving with changes asks first.
import { computed, nextTick, ref, watch } from 'vue'
import Button from './Button.vue'
import EquipmentConfigForm from './EquipmentConfigForm.vue'
import Field from './Field.vue'
import FormStack from './FormStack.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import TextArea from './TextArea.vue'
import TextInput from './TextInput.vue'
import {
  equipmentClearedSecrets,
  equipmentConfigPayload,
  equipmentDraft,
  equipmentDraftProblems,
  equipmentErrorFields,
  type EquipmentDraft,
} from '../equipment/form'
import { equipmentGlyph } from '../equipment/icons'
import type {
  Equipment,
  EquipmentConnectionTest,
  EquipmentCreateInput,
  EquipmentDraftTestInput,
  EquipmentId,
  EquipmentProviderManifest,
  EquipmentUpdateInput,
} from '../equipment/types'

const props = withDefaults(defineProps<{
  show: boolean
  providers: EquipmentProviderManifest[]
  /** The equipment to configure; null adds a new one. */
  equipment?: Equipment | null
  create: (input: EquipmentCreateInput) => Promise<unknown>
  update: (id: EquipmentId, input: EquipmentUpdateInput) => Promise<unknown>
  /** Tests unsaved settings; without it there is no Test connection button. */
  testDraft?: (input: EquipmentDraftTestInput) => Promise<EquipmentConnectionTest>
  /** "Choose how this equipment connects to <appName>." */
  appName?: string
  /**
   * Why a provider cannot be chosen yet ("Add gateway first"), or null: the
   * choice is disabled and shows the reason instead of its action.
   */
  choiceBlocked?: (manifest: EquipmentProviderManifest) => string | null
  /** A choice's action word, "Configure" by default ("Add" for a device without settings). */
  choiceAction?: (manifest: EquipmentProviderManifest) => string
  /**
   * The application's own checks of a draft, for settings it renders in the
   * `before-fields` or `extra` slot: `{key: message}`. While any is found,
   * Save and Test connection stay disabled; the slots get them as `problems`.
   */
  draftProblems?: (manifest: EquipmentProviderManifest, draft: EquipmentDraft) => Record<string, string>
  /**
   * False when this person may not set or remove secrets (backend-kit's
   * `may_change_secrets`): secret fields are not shown at all.
   */
  canChangeSecrets?: boolean
}>(), {
  equipment: null,
  testDraft: undefined,
  appName: '',
  choiceBlocked: undefined,
  choiceAction: undefined,
  draftProblems: undefined,
  canChangeSecrets: true,
})

const emit = defineEmits<{
  'update:show': [value: boolean]
  saved: [result: unknown]
}>()

const step = ref<'choose' | 'configure'>('choose')
const manifest = ref<EquipmentProviderManifest | null>(null)
const draft = ref<EquipmentDraft | null>(null)
const initial = ref('')
const fieldErrors = ref<Record<string, string>>({})
const formError = ref<string | null>(null)
const testResult = ref<EquipmentConnectionTest | null>(null)
const saving = ref(false)
const testing = ref(false)

const title = computed(() => {
  if (props.equipment) return `Configure ${props.equipment.name}`
  return manifest.value && step.value === 'configure' ? `Add ${manifest.value.label}` : 'Add equipment'
})
const intro = computed(() => `Choose how this equipment connects${props.appName ? ` to ${props.appName}` : ''}.`)
const hasSecrets = computed(() => manifest.value?.fields.some(field => field.secret) ?? false)
const dirty = computed(() => step.value === 'configure' && draft.value !== null && JSON.stringify(draft.value) !== initial.value)
const appProblems = computed<Record<string, string>>(() =>
  manifest.value && draft.value && props.draftProblems ? props.draftProblems(manifest.value, draft.value) : {},
)
const ready = computed(() => Boolean(draft.value?.name.trim()) && Object.keys(appProblems.value).length === 0)

// A person who may not set secrets cannot add a provider whose settings need one.
const SECRET_NEEDED = 'Needs a secret you cannot set'

function blockedOf(chosen: EquipmentProviderManifest): string | null {
  const reason = props.choiceBlocked?.(chosen) ?? null
  if (reason) return reason
  if (!props.canChangeSecrets && chosen.fields.some(field => field.secret && field.required)) return SECRET_NEEDED
  return null
}

function actionOf(chosen: EquipmentProviderManifest): string {
  return props.choiceAction?.(chosen) ?? 'Configure'
}

function start(chosen: EquipmentProviderManifest, equipment: Equipment | null) {
  manifest.value = chosen
  draft.value = equipmentDraft(chosen, equipment)
  initial.value = JSON.stringify(draft.value)
  // What the application's slots fill in as they appear (a first transport, a
  // device name) is how the form opens, not a change this person made.
  const opened = draft.value
  void nextTick(() => { if (draft.value === opened) initial.value = JSON.stringify(opened) })
  fieldErrors.value = {}
  formError.value = null
  testResult.value = null
  step.value = 'configure'
}

function reset() {
  const editing = props.equipment
  const chosen = editing
    ? props.providers.find(item => item.id === editing.provider_id)
    : props.providers.length === 1 && !blockedOf(props.providers[0]) ? props.providers[0] : undefined
  if (chosen) start(chosen, editing)
  else {
    step.value = 'choose'
    manifest.value = null
    draft.value = null
    initial.value = ''
  }
}

function forgetSecrets() {
  // A typed secret leaves the page with the dialog: the closed form keeps
  // its controls, and nothing reads the value again.
  const values = draft.value?.values
  if (!values || !manifest.value) return
  for (const field of manifest.value.fields) if (field.secret) values[field.key] = ''
}

watch(() => props.show, (open) => { if (open) reset(); else forgetSecrets() }, { immediate: true })

function choose(chosen: EquipmentProviderManifest) {
  if (blockedOf(chosen)) return
  start(chosen, null)
}

function back() {
  step.value = 'choose'
  draft.value = null
  manifest.value = null
}

function problems(): boolean {
  if (!manifest.value || !draft.value) return true
  const found = equipmentDraftProblems(manifest.value, draft.value, props.equipment)
  if (!draft.value.name.trim()) found.name = 'Required'
  fieldErrors.value = found
  formError.value = hiddenProblem(found)
  return Object.keys(found).length > 0
}

// A problem on a field this person does not see (a hidden secret) is said
// above the buttons, by the field's label.
function hiddenProblem(found: Record<string, string>): string | null {
  if (props.canChangeSecrets || !manifest.value) return null
  const hidden = manifest.value.fields.filter(field => field.secret && found[field.key])
  return hidden.length ? hidden.map(field => `${field.label}: ${found[field.key]}`).join('; ') : null
}

function refused(error: unknown, fallback: string) {
  const { message, fields } = equipmentErrorFields(error)
  fieldErrors.value = fields
  formError.value = hiddenProblem(fields) ?? (Object.keys(fields).length && message === 'Some settings are not valid'
    ? null
    : message ?? fallback)
}

async function save() {
  if (!manifest.value || !draft.value || problems()) return
  saving.value = true
  formError.value = null
  const config = equipmentConfigPayload(manifest.value, draft.value)
  const notes = draft.value.notes.trim() || null
  try {
    const result = props.equipment
      ? await props.update(props.equipment.id, {
          name: draft.value.name.trim(),
          notes,
          config,
          clear_secrets: equipmentClearedSecrets(draft.value, props.equipment),
        })
      : await props.create({ provider_id: manifest.value.id, name: draft.value.name.trim(), notes, config })
    initial.value = JSON.stringify(draft.value)
    emit('saved', result)
    emit('update:show', false)
  } catch (error) {
    refused(error, 'The equipment could not be saved')
  } finally {
    saving.value = false
  }
}

async function runTest() {
  if (!props.testDraft || !manifest.value || !draft.value) return
  testing.value = true
  testResult.value = null
  formError.value = null
  fieldErrors.value = {}
  try {
    testResult.value = await props.testDraft({
      provider_id: manifest.value.id,
      config: equipmentConfigPayload(manifest.value, draft.value),
      equipment_id: props.equipment?.id ?? null,
      clear_secrets: equipmentClearedSecrets(draft.value, props.equipment),
    })
  } catch (error) {
    refused(error, 'The connection could not be tested')
  } finally {
    testing.value = false
  }
}
</script>

<style>
.ik-equipment-wizard__intro {
  margin: -4px 0 18px;
  color: var(--color-text-muted);
  font-size: 14px;
  line-height: 1.5;
}

.ik-equipment-choices {
  display: grid;
  gap: 10px;
}

.ik-equipment-choice {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 82px;
  box-sizing: border-box;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface-2);
  color: var(--color-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease, transform 140ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .ik-equipment-choice:hover {
    border-color: color-mix(in srgb, var(--color-brand) 58%, var(--color-border));
    background: color-mix(in srgb, var(--color-brand) 5%, var(--color-surface-2));
    transform: translateY(-1px);
  }
}

.ik-equipment-choice--blocked,
.ik-equipment-choice--blocked:hover {
  cursor: not-allowed;
  opacity: .5;
  border-color: var(--color-border);
  background: color-mix(in srgb, var(--color-surface-1) 70%, transparent);
  transform: none;
}

.ik-equipment-choice__badge {
  padding: 5px 8px;
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface-1);
}

.ik-equipment-choice:focus-visible {
  outline: 2px solid var(--color-brand);
  outline-offset: 2px;
}

.ik-equipment-choice__icon {
  display: grid;
  width: 48px;
  height: 48px;
  box-sizing: border-box;
  place-items: center;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface-1);
  color: var(--color-text-muted);
}

.ik-equipment-choice__icon svg {
  width: 24px;
  height: 24px;
}

.ik-equipment-choice__copy {
  min-width: 0;
}

.ik-equipment-choice__title,
.ik-equipment-choice__description {
  display: block;
}

.ik-equipment-choice__title {
  color: var(--color-text-strong);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.3;
}

.ik-equipment-choice__description {
  margin-top: 5px;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1.45;
}

.ik-equipment-choice__action {
  color: var(--color-brand);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .06em;
  text-transform: uppercase;
  white-space: nowrap;
}

.ik-equipment-wizard__notice {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background: var(--color-surface-2);
  color: var(--color-text);
  font-size: 13px;
  line-height: 1.45;
}

.ik-equipment-wizard__notice--ok {
  border-color: color-mix(in srgb, var(--color-success) 35%, var(--color-border));
}

.ik-equipment-wizard__notice--ok strong {
  color: var(--color-success);
}

.ik-equipment-wizard__notice--error {
  border-color: color-mix(in srgb, var(--color-danger) 35%, var(--color-border));
}

.ik-equipment-wizard__notice--error strong,
.ik-equipment-wizard__notice--error:not(:has(strong)) {
  color: var(--color-danger);
}

.ik-equipment-wizard__details {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 12px;
}

.ik-equipment-wizard__note {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.5;
}

@media (max-width: 560px) {
  .ik-equipment-choice {
    grid-template-columns: 42px minmax(0, 1fr);
    gap: 12px;
    padding: 13px;
  }

  .ik-equipment-choice__icon {
    width: 42px;
    height: 42px;
  }

  .ik-equipment-choice__action,
  .ik-equipment-choice__badge {
    grid-column: 2;
    justify-self: start;
    margin-top: -2px;
  }
}
</style>
