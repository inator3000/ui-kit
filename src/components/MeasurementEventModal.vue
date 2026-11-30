<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useId, watch } from 'vue'
import {
  AddOutline,
  BodyOutline,
  ChevronBackOutline,
  ChevronForwardOutline,
  HeartOutline,
  OptionsOutline,
  PulseOutline,
  ScaleOutline,
  ThermometerOutline,
} from '@vicons/ionicons5'
import { NIcon } from 'naive-ui'
import ActionButton from './ActionButton.vue'
import ModalCard from './ModalCard.vue'
import ModalFooter from './ModalFooter.vue'
import SoftButton from './SoftButton.vue'
import type { EntityId } from '../types'
import type { MeasurementEventDraft, MeasurementGroup, MeasurementRepository } from './measurementTypes'
import { measurementGroupVisibleOptionalKeys } from './measurementModel'
import { parseDecimalInput } from '../runtime/decimals'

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
const form = reactive({ measured_at: '', source: 'manual', notes: '' })
const groupScroller = ref<HTMLElement | null>(null)
const canScrollBack = ref(false)
const canScrollForward = ref(false)
const fieldIdPrefix = `ak-measurement-value-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

const groupPresentations = {
  weight: { label: 'Weight', icon: ScaleOutline },
  body_dimensions: { label: 'Body', icon: BodyOutline },
  blood_pressure: { label: 'BP', icon: HeartOutline },
  resting_heart_rate: { label: 'Resting HR', icon: PulseOutline },
  temperature: { label: 'Temperature', icon: ThermometerOutline },
} as const

function visibleMembers(group: MeasurementGroup) {
  return group.members
    .filter((member) => !member.definition.hidden)
    .sort((a, b) => (a.definition.display_order ?? a.sort_order) - (b.definition.display_order ?? b.sort_order))
}

const groups = computed(() => props.repository.groups
  .filter((group) => {
    const members = visibleMembers(group)
    const hasHiddenRequiredMember = group.members.some((member) => member.required && member.definition.hidden)
    return members.length > 0 && !hasHiddenRequiredMember
  })
  .sort((a, b) => a.sort_order - b.sort_order))
const group = computed(() => groups.value.find((item) => item.id === groupId.value) ?? groups.value[0] ?? null)
const members = computed(() => group.value ? visibleMembers(group.value) : [])
const requiredMembers = computed(() => members.value.filter((member) => member.required))
const optionalMembers = computed(() => members.value.filter((member) => !member.required))
const visibleOptionalKeys = computed(() => new Set(measurementGroupVisibleOptionalKeys(group.value)))
const expandedEntryLayout = computed(() => visibleOptionalKeys.value.size > 0)
const deferredOptionalMembers = computed(() => optionalMembers.value
  .filter((member) => !visibleOptionalKeys.value.has(member.definition.key)))
const hiddenOptionalCount = computed(() => deferredOptionalMembers.value
  .filter((member) => !hasText(values[member.definition.id])).length)
// A collapsed parameter that holds text stays on screen: it is still
// submitted, or (when invalid) it is what keeps Log disabled.
const displayedMembers = computed(() => requiredMembers.value.length && !showOptional.value
  ? members.value.filter((member) => member.required
    || visibleOptionalKeys.value.has(member.definition.key)
    || hasText(values[member.definition.id]))
  : members.value)

function localNow() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function hasText(value: string | number | null | undefined) {
  return value !== null && value !== undefined && String(value).trim() !== ''
}

// A text field rather than type="number": a number field drops the decimal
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
    && form.measured_at
    && entered.length
    && !members.value.some((member) => isInvalid(member.definition.id))
    && requiredMembers.value.every((member) => entered.some((value) => value.definition_id === member.definition.id)),
  )
})

function resetValues() {
  Object.keys(values).forEach((key) => delete values[key])
}

function reset() {
  const preferred = groups.value.find((item) => item.id === props.initialGroupId)
    ?? groups.value.find((item) => item.key === 'weight')
    ?? groups.value[0]
  groupId.value = preferred?.id ?? null
  resetValues()
  form.measured_at = localNow()
  form.source = 'manual'
  form.notes = ''
  showOptional.value = false
}

function selectGroup(id: EntityId) {
  groupId.value = id
  resetValues()
  showOptional.value = false
}

function close() {
  emit('update:show', false)
}

function submit() {
  if (!group.value || !canSubmit.value) return
  emit('submit', {
    group_id: group.value.id,
    values: eventValues(),
    measured_at: new Date(form.measured_at).toISOString(),
    source: form.source.trim() || 'manual',
    notes: form.notes.trim() || null,
  })
}

function groupPresentation(item: MeasurementGroup) {
  return groupPresentations[item.key as keyof typeof groupPresentations]
    ?? { label: item.name, icon: OptionsOutline }
}

function updateScrollState() {
  const scroller = groupScroller.value
  if (!scroller) {
    canScrollBack.value = false
    canScrollForward.value = false
    return
  }
  const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
  canScrollBack.value = scroller.scrollLeft > 2
  canScrollForward.value = scroller.scrollLeft < maxScroll - 2
}

function scrollGroups(direction: -1 | 1) {
  const scroller = groupScroller.value
  if (!scroller) return
  scroller.scrollBy({ left: direction * Math.max(180, scroller.clientWidth * .72), behavior: 'smooth' })
}

let resizeObserver: ResizeObserver | null = null

watch(() => props.show, async (shown) => {
  if (!shown) return
  reset()
  await nextTick()
  groupScroller.value?.querySelector<HTMLElement>('[aria-selected="true"]')
    ?.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' })
  updateScrollState()
})

watch(groups, (items) => {
  if (items.some((item) => item.id === groupId.value)) return
  groupId.value = items[0]?.id ?? null
  resetValues()
  showOptional.value = false
})

watch(groupScroller, (scroller, previous) => {
  if (previous) resizeObserver?.unobserve(previous)
  if (scroller) resizeObserver?.observe(scroller)
  void nextTick(updateScrollState)
})

onMounted(() => {
  // jsdom has no ResizeObserver: the scroll state is then updated only when
  // the scroller changes.
  if (typeof ResizeObserver !== 'function') return
  resizeObserver = new ResizeObserver(updateScrollState)
  if (groupScroller.value) resizeObserver.observe(groupScroller.value)
})
onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<template>
  <ModalCard :show="show" title="Log measurement event" size="compact" :busy="saving" class="ak-measurement-event-modal" @update:show="emit('update:show', $event)">
    <div v-if="groups.length" class="ak-measurement-event-form">
      <section class="ak-measurement-event-section">
        <span class="ak-measurement-event-label">Group</span>
        <div class="ak-measurement-group-shell">
          <button type="button" class="ak-measurement-group-nav" :disabled="!canScrollBack" aria-label="Previous measurement groups" @click="scrollGroups(-1)">
            <n-icon aria-hidden="true" :component="ChevronBackOutline" />
          </button>
          <div ref="groupScroller" class="ak-measurement-group-picker" role="tablist" aria-label="Measurement group" @scroll="updateScrollState">
            <button
              v-for="item in groups"
              :key="item.id"
              type="button"
              role="tab"
              class="ak-measurement-group-option"
              :class="{ 'ak-measurement-group-option--active': item.id === groupId }"
              :aria-selected="item.id === groupId"
              :title="item.name"
              @click="selectGroup(item.id)"
            >
              <n-icon aria-hidden="true" :component="groupPresentation(item).icon" />
              <span>{{ groupPresentation(item).label }}</span>
            </button>
          </div>
          <button type="button" class="ak-measurement-group-nav" :disabled="!canScrollForward" aria-label="Next measurement groups" @click="scrollGroups(1)">
            <n-icon aria-hidden="true" :component="ChevronForwardOutline" />
          </button>
        </div>
      </section>

      <div
        class="ak-measurement-event-values"
        :class="{
          'ak-measurement-event-values--single': displayedMembers.length === 1,
          'ak-measurement-event-values--expanded-entry': expandedEntryLayout,
        }"
      >
        <div v-for="member in displayedMembers" :key="member.definition.id" class="ak-measurement-value-field">
          <label>
            <span>{{ member.definition.name }}<b v-if="member.required"> *</b></span>
            <div class="ak-measurement-unit-input">
              <input
                v-model="values[member.definition.id]"
                class="ak-measurement-native-input ak-measurement-native-input--mono"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                spellcheck="false"
                :aria-invalid="isInvalid(member.definition.id) || undefined"
                :aria-describedby="isInvalid(member.definition.id) ? `${fieldIdPrefix}-${member.definition.id}` : undefined"
              >
              <small>{{ member.definition.display_unit }}</small>
            </div>
          </label>
          <small v-if="isInvalid(member.definition.id)" :id="`${fieldIdPrefix}-${member.definition.id}`" class="ak-measurement-field-error">Enter one number, e.g. 80.5</small>
        </div>
      </div>

      <button
        v-if="requiredMembers.length && deferredOptionalMembers.length"
        type="button"
        class="ak-measurement-more"
        :aria-expanded="showOptional"
        @click="showOptional = !showOptional"
      >
        <n-icon aria-hidden="true" :component="AddOutline" :class="{ 'ak-measurement-more__icon--open': showOptional }" />
        <span>{{ showOptional ? 'Show default parameters' : 'Add more parameters' }}</span>
        <small v-if="!showOptional && hiddenOptionalCount">{{ hiddenOptionalCount }}</small>
      </button>

      <div class="ak-measurement-event-meta">
        <label><span>Date & time</span><input v-model="form.measured_at" class="ak-measurement-native-input ak-measurement-native-input--mono" type="datetime-local" max="9999-12-31T23:59"></label>
        <label><span>Source</span><input v-model="form.source" class="ak-measurement-native-input" placeholder="manual"></label>
      </div>
      <label><span>Notes</span><input v-model="form.notes" class="ak-measurement-native-input" placeholder="Optional context"></label>
    </div>
    <p v-else class="ak-measurement-event-empty">No visible measurement groups are available.</p>

    <template #footer>
      <ModalFooter>
        <SoftButton :disabled="saving" @click="close">Cancel</SoftButton>
        <ActionButton :loading="saving" :disabled="!canSubmit" @click="submit">
          <template #icon><n-icon aria-hidden="true" :component="AddOutline" /></template>
          Log
        </ActionButton>
      </ModalFooter>
    </template>
  </ModalCard>
</template>

<style scoped>
.ak-measurement-event-form { display: grid; gap: 16px; }
.ak-measurement-event-form label { display: grid; min-width: 0; gap: 6px; }
.ak-measurement-event-form label > span, .ak-measurement-event-label { color: var(--text-color-3, #888); font-size: var(--inator-font-caption); }
.ak-measurement-event-form label > span b { color: var(--color-brand, var(--primary-color, var(--inator-color-text-muted))); font-weight: 700; }
.ak-measurement-event-section { display: grid; min-width: 0; gap: 7px; }
.ak-measurement-group-shell { display: grid; grid-template-columns: 30px minmax(0, 1fr) 30px; min-width: 0; align-items: center; gap: 5px; }
.ak-measurement-group-picker { display: flex; min-width: 0; overflow-x: auto; gap: 7px; padding: 1px; scroll-behavior: smooth; scrollbar-width: none; }
.ak-measurement-group-picker::-webkit-scrollbar { display: none; }
.ak-measurement-group-nav { display: inline-grid; width: 30px; height: 36px; place-items: center; border: 1px solid var(--border-color, rgba(255,255,255,.1)); border-radius: 9px; background: rgba(255,255,255,.025); padding: 0; color: var(--text-color-2, #ccc); cursor: pointer; transition: border-color .16s ease, background .16s ease, color .16s ease, opacity .16s ease; }
.ak-measurement-group-nav:hover:not(:disabled) { border-color: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 45%, var(--border-color, rgba(255,255,255,.1))); background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 8%, transparent); color: var(--color-brand, var(--inator-color-text-muted)); }
.ak-measurement-group-nav:focus-visible, .ak-measurement-group-option:focus-visible, .ak-measurement-more:focus-visible { outline: 2px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 68%, transparent); outline-offset: 2px; }
.ak-measurement-group-nav:disabled { opacity: .18; cursor: default; }
.ak-measurement-group-option { display: inline-flex; min-height: 36px; flex: 0 0 auto; align-items: center; gap: 7px; border: 1px solid var(--border-color, rgba(255,255,255,.1)); border-radius: 10px; background: rgba(255,255,255,.025); padding: 8px 11px; color: var(--text-color-3, #888); cursor: pointer; font: inherit; font-size: var(--inator-font-caption); transition: border-color .16s ease, background .16s ease, color .16s ease; }
.ak-measurement-group-option:hover { border-color: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 45%, var(--border-color, rgba(255,255,255,.1))); color: var(--text-color-1, #e2e3e5); }
.ak-measurement-group-option--active { border-color: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 72%, transparent); background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 11%, transparent); color: var(--color-brand, var(--inator-color-text-muted)); }
.ak-measurement-group-option :deep(.n-icon) { font-size: var(--inator-font-section); }
.ak-measurement-event-values { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ak-measurement-event-values--single { grid-template-columns: minmax(0, 1fr); }
.ak-measurement-event-values--expanded-entry > .ak-measurement-value-field:last-child:nth-child(odd) { grid-column: 1 / -1; }
/* Top-aligned, so an error line under one field does not shift its neighbour. */
.ak-measurement-value-field { display: grid; min-width: 0; align-content: start; gap: 6px; }
.ak-measurement-unit-input { position: relative; width: 100%; }
.ak-measurement-unit-input input { width: 100%; padding-right: 72px; }
.ak-measurement-unit-input small { position: absolute; top: 50%; right: 12px; max-width: 58px; overflow: hidden; transform: translateY(-50%); color: var(--text-color-3, #888); font-size: var(--inator-font-caption); text-overflow: ellipsis; white-space: nowrap; pointer-events: none; }
.ak-measurement-native-input { width: 100%; min-width: 0; height: 34px; box-sizing: border-box; border: 1px solid var(--border-color, rgba(255,255,255,.1)); border-radius: 9px; outline: none; background: var(--input-color, var(--color-surface-inset, #222226)); padding: 0 11px; color: var(--text-color-1, #e2e3e5); color-scheme: dark; font: inherit; }
.ak-measurement-native-input--mono { font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: var(--inator-font-body); }
.ak-measurement-field-error { color: var(--color-danger, var(--color-error, #ff8fa1)); font-size: var(--inator-font-caption); }
.ak-measurement-native-input:focus { border-color: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 62%, var(--border-color, rgba(255,255,255,.1))); }
.ak-measurement-native-input[aria-invalid="true"] { border-color: color-mix(in srgb, var(--color-danger, var(--color-error, #ff8fa1)) 62%, transparent); }
.ak-measurement-more { display: inline-flex; min-height: 30px; justify-self: start; align-items: center; gap: 7px; border: 0; border-radius: 8px; background: transparent; padding: 6px 9px; color: var(--color-brand, var(--inator-color-text-muted)); cursor: pointer; font: inherit; font-size: var(--inator-font-caption); }
.ak-measurement-more:hover { background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 8%, transparent); }
.ak-measurement-more :deep(.n-icon) { transition: transform .16s ease; }
.ak-measurement-more__icon--open { transform: rotate(45deg); }
.ak-measurement-more small { display: inline-grid; min-width: 18px; height: 18px; place-items: center; border-radius: 999px; background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 13%, transparent); color: var(--text-color-2, #ccc); font-size: var(--inator-font-label); }
.ak-measurement-event-meta { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, .8fr); gap: 12px; padding-top: 2px; }
.ak-measurement-event-empty { margin: 8px 0; color: var(--text-color-3, #888); font-size: var(--inator-font-body); }
@media (max-width: 640px) {
  .ak-measurement-event-values:not(.ak-measurement-event-values--expanded-entry), .ak-measurement-event-meta { grid-template-columns: minmax(0, 1fr); }
}
</style>
