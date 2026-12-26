<template>
  <Modal
    :show="show"
    title="Log measurement event"
    size="compact"
    :busy="saving"
    :dirty="dirty"
    class="ik-measurement-event-modal"
    @update:show="emit('update:show', $event)"
  >
    <div v-if="groups.length" class="ik-measurement-event">
      <Field label="Group" group>
        <ScrollRow ref="groupRow" class="ik-measurement-event__groups">
          <div ref="tabs" role="tablist" aria-label="Measurement group" class="ik-measurement-event__tabs">
            <button
              v-for="item in groups"
              :key="item.id"
              type="button"
              role="tab"
              class="ik-measurement-event__group"
              :class="{ 'ik-measurement-event__group--active': item.id === groupId }"
              :aria-selected="item.id === groupId"
              :title="item.name"
              @click="selectGroup(item.id)"
            >
              <Icon :name="groupPresentation(item).icon" />
              <span>{{ groupPresentation(item).label }}</span>
            </button>
          </div>
        </ScrollRow>
      </Field>

      <div
        class="ik-measurement-event__values"
        :class="{
          'ik-measurement-event__values--single': displayedMembers.length === 1,
          'ik-measurement-event__values--expanded': expandedEntryLayout,
        }"
      >
        <Field
          v-for="member in displayedMembers"
          :key="member.definition.id"
          :label="member.definition.name"
          :optional="!member.required"
          :error="isInvalid(member.definition.id) ? 'Enter one number, e.g. 80.5' : ''"
          class="ik-measurement-event__value"
        >
          <TextInput
            :model-value="text(member.definition.id)"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
            mono
            @update:model-value="values[member.definition.id] = $event"
          >
            <template #suffix>{{ member.definition.display_unit }}</template>
          </TextInput>
        </Field>
      </div>

      <Button
        v-if="requiredMembers.length && deferredOptionalMembers.length"
        variant="ghost"
        size="small"
        class="ik-measurement-event__more"
        :class="{ 'ik-measurement-event__more--open': showOptional }"
        :aria-expanded="showOptional"
        @click="showOptional = !showOptional"
      >
        <template #icon><Icon name="add" /></template>
        {{ showOptional ? 'Show default parameters' : 'Add more parameters' }}
        <span v-if="!showOptional && hiddenOptionalCount" class="ik-measurement-event__count">{{ hiddenOptionalCount }}</span>
      </Button>

      <div class="ik-measurement-event__meta">
        <Field label="Date & time" group>
          <div class="ik-measurement-event__when">
            <DateInput v-model="form.date" aria-label="Date" max="9999-12-31" />
            <TimeInput v-model="form.time" aria-label="Time" />
          </div>
        </Field>
        <Field label="Source">
          <TextInput v-model="form.source" placeholder="manual" />
        </Field>
      </div>
      <Field label="Notes">
        <TextInput v-model="form.notes" placeholder="Optional context" />
      </Field>
    </div>
    <p v-else class="ik-measurement-event__empty">No visible measurement groups are available.</p>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button :disabled="saving" @click="requestClose">Cancel</Button>
        <Button variant="primary" :loading="saving" :disabled="!canSubmit" @click="submit">
          <template #icon><Icon name="add" /></template>
          Log
        </Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// "Log measurement event", the v2 dialog over a measurement repository
// (healthinator's measurements, fitnessinator's body page): the group (a tab
// row of chips with their icons, sideways under a finger), a field per
// parameter of the group (a decimal comma read as a point, "80,5" is 80.5;
// text that is not one number is refused with an error under the field and
// keeps Log disabled), the group's optional parameters behind "Add more
// parameters" unless `metadata.entry_visible_optional_keys` names them, the
// date and the time (now by default), the source and notes. Emits the draft
// (`MeasurementEventDraft`, ids as given) on Log; the page saves it, passes
// `saving` meanwhile (the dialog cannot be left), and closes it. Left with
// something typed or the date or time changed, it asks "Discard changes?".
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'
import type { MeasurementEventDraft, MeasurementGroup, MeasurementRepository } from './measurementTypes'
import { measurementGroupVisibleOptionalKeys } from './measurementModel'
import { parseDecimalInput } from '../runtime/decimals'

/** An entity's id (the root's `EntityId`; v2 says `string`). */
type EntityId = string
import Button from '../components/Button.vue'
import DateInput from '../components/DateInput.vue'
import Field from '../components/Field.vue'
import Icon from '../components/Icon.vue'
import Modal from '../components/Modal.vue'
import ModalFooter from '../components/ModalFooter.vue'
import ScrollRow from '../components/ScrollRow.vue'
import TextInput from '../components/TextInput.vue'
import TimeInput from '../components/TimeInput.vue'
import type { IconName } from '../icons/icons'

const props = withDefaults(defineProps<{
  show: boolean
  repository: MeasurementRepository
  saving?: boolean
  initialGroupId?: EntityId | null
}>(), {
  saving: false,
  initialGroupId: null,
})

const emit = defineEmits<{
  'update:show': [show: boolean]
  submit: [draft: MeasurementEventDraft]
}>()

const groupId = ref<EntityId | null>(null)
const showOptional = ref(false)
const values = reactive<Record<EntityId, string | number | null>>({})
const form = reactive<{ date: string | null; time: string | null; source: string; notes: string }>({ date: null, time: null, source: 'manual', notes: '' })

const groupPresentations: Record<string, { label: string; icon: IconName }> = {
  weight: { label: 'Weight', icon: 'weight' },
  body_dimensions: { label: 'Body', icon: 'body' },
  blood_pressure: { label: 'BP', icon: 'heart' },
  resting_heart_rate: { label: 'Resting HR', icon: 'pulse' },
  temperature: { label: 'Temperature', icon: 'temperature' },
}

function visibleMembers(group: MeasurementGroup) {
  return group.members
    .filter(member => !member.definition.hidden)
    .sort((a, b) => (a.definition.display_order ?? a.sort_order) - (b.definition.display_order ?? b.sort_order))
}

const groups = computed(() => props.repository.groups
  .filter((group) => {
    const members = visibleMembers(group)
    const hasHiddenRequiredMember = group.members.some(member => member.required && member.definition.hidden)
    return members.length > 0 && !hasHiddenRequiredMember
  })
  .sort((a, b) => a.sort_order - b.sort_order))
const group = computed(() => groups.value.find(item => item.id === groupId.value) ?? groups.value[0] ?? null)
const members = computed(() => (group.value ? visibleMembers(group.value) : []))
const requiredMembers = computed(() => members.value.filter(member => member.required))
const optionalMembers = computed(() => members.value.filter(member => !member.required))
const visibleOptionalKeys = computed(() => new Set(measurementGroupVisibleOptionalKeys(group.value)))
const expandedEntryLayout = computed(() => visibleOptionalKeys.value.size > 0)
const deferredOptionalMembers = computed(() => optionalMembers.value
  .filter(member => !visibleOptionalKeys.value.has(member.definition.key)))
const hiddenOptionalCount = computed(() => deferredOptionalMembers.value
  .filter(member => !hasText(values[member.definition.id])).length)
// A collapsed parameter that holds text stays on screen: it is still
// submitted, or (when invalid) it is what keeps Log disabled.
const displayedMembers = computed(() => (requiredMembers.value.length && !showOptional.value
  ? members.value.filter(member => member.required
    || visibleOptionalKeys.value.has(member.definition.key)
    || hasText(values[member.definition.id]))
  : members.value))

function hasText(value: string | number | null | undefined) {
  return value !== null && value !== undefined && String(value).trim() !== ''
}

function text(id: EntityId) {
  const value = values[id]
  return value === null || value === undefined ? '' : String(value)
}

// A text field rather than a number one: a number field drops the decimal
// comma that phone keypads and many locales type, so "80,5" became 805.
function isInvalid(id: EntityId) {
  return !parseDecimalInput(values[id]).valid
}

function eventValues() {
  return members.value.flatMap((member) => {
    const reading = parseDecimalInput(values[member.definition.id])
    return reading.valid && reading.value !== null
      ? [{ definition_id: member.definition.id, value: reading.value, provenance: 'manual' as const }]
      : []
  })
}

const canSubmit = computed(() => {
  const entered = eventValues()
  return Boolean(
    group.value
    && form.date
    && form.time
    && entered.length
    && !members.value.some(member => isInvalid(member.definition.id))
    && requiredMembers.value.every(member => entered.some(value => value.definition_id === member.definition.id)),
  )
})

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function resetValues() {
  Object.keys(values).forEach((key) => { delete values[key] })
}

function reset() {
  const preferred = groups.value.find(item => item.id === props.initialGroupId)
    ?? groups.value.find(item => item.key === 'weight')
    ?? groups.value[0]
  groupId.value = preferred?.id ?? null
  resetValues()
  const now = new Date()
  form.date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  form.time = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  form.source = 'manual'
  form.notes = ''
  opened.value = formText()
  showOptional.value = false
}

// What the form held as it opened; the group alone is a choice of view.
const opened = ref('')
function formText() {
  return JSON.stringify([form.date, form.time, form.source, form.notes])
}
const dirty = computed(() => Object.values(values).some(hasText) || formText() !== opened.value)

function selectGroup(id: EntityId) {
  groupId.value = id
  resetValues()
  showOptional.value = false
}

function submit() {
  if (!group.value || !canSubmit.value) return
  emit('submit', {
    group_id: group.value.id,
    values: eventValues(),
    // The date and the time as the user's clock reads them.
    measured_at: new Date(`${form.date}T${form.time}`).toISOString(),
    source: form.source.trim() || 'manual',
    notes: form.notes.trim() || null,
  })
}

function groupPresentation(item: MeasurementGroup): { label: string; icon: IconName } {
  return groupPresentations[item.key] ?? { label: item.name, icon: 'options' }
}

// The chosen group's chip in view as it opens (the root scrolled it in): the
// focus lands on the dialog's first field, not on the chip, so the row would
// not bring it out from under its fade by itself.
const tabs = useTemplateRef<HTMLElement>('tabs')
const groupRow = useTemplateRef<InstanceType<typeof ScrollRow>>('groupRow')
function revealChosenGroup() {
  const chosen = tabs.value?.querySelector('[aria-selected="true"]')
  if (chosen) groupRow.value?.reveal(chosen)
}

watch(() => props.show, async (shown) => {
  if (!shown) return
  reset()
  await nextTick()
  requestAnimationFrame(revealChosenGroup)
}, { immediate: true })

watch(groups, (items) => {
  if (items.some(item => item.id === groupId.value)) return
  groupId.value = items[0]?.id ?? null
  resetValues()
  showOptional.value = false
})
</script>

<style>
.ik-measurement-event {
  display: grid;
  gap: 16px;
}

.ik-measurement-event__tabs {
  display: flex;
  gap: 6px;
}

/* A group: a chip with its icon, the brand's when chosen. */
.ik-measurement-event__group {
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 7px;
  min-height: 32px;
  padding: 0 11px;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: border-color .15s, background-color .15s, color .15s;
}

.ik-measurement-event__group .ik-icon {
  font-size: 15px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-measurement-event__group:hover {
    color: var(--color-text-strong);
  }
}

.ik-measurement-event__group:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
}

.ik-measurement-event__group--active,
.ik-measurement-event__group--active:hover {
  border-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 72%, transparent);
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 11%, transparent);
  color: var(--color-brand, var(--color-text-strong));
}

.ik-measurement-event__values {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 12px;
}

.ik-measurement-event__values--single {
  grid-template-columns: minmax(0, 1fr);
}

.ik-measurement-event__values--expanded > .ik-measurement-event__value:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.ik-measurement-event__more {
  justify-self: start;
}

.ik-measurement-event__more .ik-icon {
  transition: transform .16s ease;
}

.ik-measurement-event__more--open .ik-icon {
  transform: rotate(45deg);
}

.ik-measurement-event__count {
  display: inline-grid;
  min-width: 18px;
  height: 18px;
  place-items: center;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 13%, transparent);
  color: var(--color-text);
  font-size: 11px;
}

.ik-measurement-event__meta {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, .8fr);
  gap: 12px;
}

.ik-measurement-event__when {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 8px;
}

.ik-measurement-event__empty {
  margin: 8px 0;
  color: var(--color-text-muted);
  font-size: 14px;
}

@media (max-width: 640px) {
  .ik-measurement-event__values:not(.ik-measurement-event__values--expanded),
  .ik-measurement-event__meta {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
