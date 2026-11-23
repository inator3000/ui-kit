<template>
  <component
    :is="variant === 'group' ? SettingsGroup : SettingsSection"
    :title="title"
    :description="description"
    v-bind="variant === 'group' ? { 'aria-busy': (loading || saving) || undefined } : { busy: loading || saving }"
  >
    <template v-if="loadError && !settings">
      <SettingsRow label="Couldn’t load the settings" :description="loadError">
        <Button size="small" @click="reload">{{ retryLabel }}</Button>
      </SettingsRow>
    </template>
    <template v-else-if="settings">
      <SettingsRow label="Registration" :description="modeDescription" :control-id="`${uid}-mode`">
        <Select :id="`${uid}-mode`" :model-value="settings.registration_mode" :options="modeOptions" :disabled="saving" @update:model-value="value => save({ registration_mode: value as KitAdminSettings['registration_mode'] })" />
      </SettingsRow>
      <SettingsRow label="Who may create invites" :description="creatorsDescription" :control-id="`${uid}-creators`">
        <Select :id="`${uid}-creators`" :model-value="settings.invite_creators" :options="creatorOptions" :disabled="saving" @update:model-value="value => save({ invite_creators: value as KitAdminSettings['invite_creators'] })" />
      </SettingsRow>
      <SettingsRow label="Invites expire after" :description="expiryDescription" :control-id="`${uid}-expiry`">
        <Select :id="`${uid}-expiry`" :model-value="settings.invite_default_expires_in" :options="expiryOptions" :disabled="saving" @update:model-value="value => save({ invite_default_expires_in: String(value) })" />
      </SettingsRow>
    </template>
  </component>
</template>

<script setup lang="ts">
// Settings → Instance → Invites and registration, over backend-kit's
// `/admin/settings` (`createKitRoutes(...).admin`): the registration mode
// (invite-only, open, closed), who may create invites (admins only, the
// default, or everyone) and the lifetime a new invite starts with (what the
// Invites page's Generate dialog preselects; an unused code stops working
// after it), each a `Select` on a
// `SettingsRow` that saves on change. The lifetimes offered stop at the
// server's maximum. A refused save comes back as a toast and the row shows
// the stored value again; `saved` carries the settings after a save.
// `variant="group"` frames the rows as a dialog page's `SettingsGroup`
// (`SettingsRegistrationPage`) instead of a card.
import { computed, onMounted, ref, useId } from 'vue'
import { invitePresetsWithin, lifetimeLabel, type AdminSettingsRoutes, type KitAdminSettings } from '../credentials/admin'
import { requestFailureMessage } from '../api/errors'
import { useToast } from '../toast'
import Button from './Button.vue'
import Select from './Select.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsRow from './SettingsRow.vue'
import SettingsSection from './SettingsSection.vue'
import type { SelectOption } from './select'

const props = withDefaults(defineProps<{
  routes: AdminSettingsRoutes
  title?: string
  description?: string
  retryLabel?: string
  /** The lifetimes offered, as `[value, label]`; the server's maximum trims them. */
  presetExpiries?: readonly (readonly [string, string])[]
  /** `section`: a card of its own (`SettingsSection`); `group`: a `SettingsGroup`, as on a Settings dialog page. */
  variant?: 'section' | 'group'
}>(), {
  variant: 'section',
  title: 'Invites and registration',
  description: 'Who can make an account here, and how.',
  retryLabel: 'Try again',
  presetExpiries: () => [['1d', '1 day'], ['7d', '7 days'], ['30d', '30 days'], ['1y', '1 year'], ['never', 'Never']],
})

const emit = defineEmits<{ saved: [settings: KitAdminSettings] }>()

const uid = useId()
const toast = useToast()
const settings = ref<KitAdminSettings | null>(null)
const loading = ref(false)
const saving = ref(false)
const loadError = ref('')

const modeOptions: SelectOption<string>[] = [
  { value: 'invite', label: 'Invite only' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
]
// Admins only first: backend-kit's default since 1.12.
const creatorOptions: SelectOption<string>[] = [
  { value: 'admins', label: 'Admins only' },
  { value: 'all', label: 'Everyone' },
]
const creatorsDescription = computed(() => (settings.value?.invite_creators === 'all'
  ? 'Every account can make invite codes; admins always can.'
  : 'Only admins make invite codes (the default).'))

const modeDescription = computed(() => ({
  invite: 'New accounts need an invite code.',
  open: 'Anyone who can reach this instance can make an account.',
  closed: 'Nobody can make an account; invites stop working.',
}[settings.value?.registration_mode ?? 'invite']))

const expiryOptions = computed<SelectOption<string>[]>(() => {
  if (!settings.value) return []
  return invitePresetsWithin(props.presetExpiries, {
    default_expires_in: settings.value.invite_default_expires_in,
    max_expires_in: settings.value.invite_max_expires_in,
  }).map(([value, label]) => ({ value, label }))
})

const expiryDescription = computed(() => {
  const max = settings.value?.invite_max_expires_in
  const lead = 'How long a new invite code works if it is not used: Generate invite starts on it. After it, the code stops signing anyone up.'
  return max ? `${lead} At most ${lifetimeLabel(max).toLowerCase()}.` : lead
})

async function reload() {
  loading.value = true
  loadError.value = ''
  try {
    settings.value = await props.routes.settings()
  } catch (error) {
    loadError.value = requestFailureMessage(error, 'Couldn’t load the settings')
  } finally {
    loading.value = false
  }
}

async function save(changes: Partial<Omit<KitAdminSettings, 'invite_max_expires_in'>>) {
  if (!settings.value) return
  const before = settings.value
  settings.value = { ...before, ...changes }
  saving.value = true
  try {
    settings.value = await props.routes.updateSettings(changes)
    emit('saved', settings.value)
  } catch (error) {
    settings.value = before
    toast.error(requestFailureMessage(error, 'Couldn’t save the setting'))
  } finally {
    saving.value = false
  }
}

onMounted(reload)
defineExpose({ reload })
</script>
