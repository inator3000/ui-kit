<!-- Name + expiry form for a new long-lived API token. -->
<template>
  <ModalCard
    :show="true"
    title="New API token"
    subtitle="long-lived bearer credential"
    size="compact"
    :auto-focus="false"
    :busy="loading"
    @update:show="onShow"
  >
    <div class="ak-credential-fields">
      <FormField label="Name">
        <n-input
          v-model:value="name"
          placeholder="e.g. home-server sync"
          autofocus
          :maxlength="128"
          :disabled="loading"
        />
        <span class="ak-credential-help">you'll see this in the list — pick something memorable.</span>
      </FormField>

      <!-- An empty placeholder keeps naive-ui's "Please Input" out of the
           field and its accessible name; the label says it all. -->
      <FormField v-if="requireCurrentPassword" :label="currentPasswordLabel">
        <n-input
          v-model:value="currentPassword"
          type="password"
          placeholder=""
          show-password-on="click"
          :input-props="{ autocomplete: 'current-password', name: 'current-password' }"
          :disabled="loading"
        />
        <span class="ak-credential-help">a token outlives this session, so it asks for your password.</span>
      </FormField>

      <FormField v-if="scopeOptions.length" label="Access" group>
        <SegmentedPicker
          v-model="scope"
          :options="scopePickerOptions"
          aria-label="Token access"
          hide-indicators-on-mobile
          :disabled="loading"
        />
        <span v-if="scopeHelp" class="ak-credential-help">{{ scopeHelp }}</span>
      </FormField>

      <FormField label="Expires in" group>
        <SegmentedPicker
          v-model="expiry"
          :options="expiryOptions"
          aria-label="Token expiry"
          hide-indicators-on-mobile
          :disabled="loading"
        />
        <span class="ak-credential-help">shorter expiries are safer. you can always rotate later.</span>
      </FormField>
    </div>

    <template #footer>
      <ModalFooter>
        <template #meta><template v-if="loading">creating…</template><span v-else class="inator-keyboard-hint">esc to close</span></template>
        <SoftButton :disabled="loading" @click="$emit('close')">Cancel</SoftButton>
        <ActionButton
          :disabled="!canSubmit"
          :loading="loading"
          @click="submit"
        >
          Create token
        </ActionButton>
      </ModalFooter>
    </template>
  </ModalCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { NInput } from 'naive-ui'
import ActionButton from '../ActionButton.vue'
import FormField from '../FormField.vue'
import ModalCard from '../ModalCard.vue'
import ModalFooter from '../ModalFooter.vue'
import SegmentedPicker from '../SegmentedPicker.vue'
import SoftButton from '../SoftButton.vue'
import type { CredentialExpiryPreset, TokenCreatePayload, TokenScopeOption } from '../credentialTypes'

const props = withDefaults(defineProps<{
  presetExpiries?: readonly CredentialExpiryPreset[]
  defaultExpiry?: string
  loading?: boolean
  /** Ask for the current password and send it as `currentPassword`. */
  requireCurrentPassword?: boolean
  currentPasswordLabel?: string
  /**
   * Scopes to pick one from (backend-kit `token_scopes`, plus `all`); the
   * first is preselected. Empty: no picker and no `scopes` in the payload.
   */
  scopeOptions?: readonly TokenScopeOption[]
}>(), {
  presetExpiries: () => [
    ['7d', '7 days'],
    ['30d', '30 days'],
    ['90d', '90 days'],
    ['1y', '1 year'],
    ['never', 'never'],
  ],
  defaultExpiry: '90d',
  loading: false,
  requireCurrentPassword: false,
  currentPasswordLabel: 'Current password',
  scopeOptions: () => [],
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit', payload: TokenCreatePayload): void
}>()

const name = ref('')
const currentPassword = ref('')
const expiry = ref(props.defaultExpiry)
const scope = ref(props.scopeOptions[0]?.[0] ?? '')
const scopePickerOptions = computed(() => props.scopeOptions.map(([value, label]) => ({
  value,
  label,
  tone: 'var(--color-brand, var(--inator-color-text-muted))',
  indicator: false,
})))
const scopeHelp = computed(() => props.scopeOptions.find(([value]) => value === scope.value)?.[2] ?? '')
const expiryOptions = computed(() => props.presetExpiries.map(([value, label]) => ({
  value,
  label,
  tone: 'var(--color-brand, var(--inator-color-text-muted))',
  indicator: false,
})))

const canSubmit = computed(() => Boolean(
  name.value.trim() && (!props.requireCurrentPassword || currentPassword.value),
))

function submit() {
  if (!canSubmit.value || props.loading) return
  const payload: TokenCreatePayload = { name: name.value.trim(), expiresIn: expiry.value }
  // Only when asked: a backend without the option has no such field.
  if (props.requireCurrentPassword) payload.currentPassword = currentPassword.value
  if (props.scopeOptions.length) payload.scopes = [scope.value]
  emit('submit', payload)
}

function onShow(show: boolean) {
  if (!show) emit('close')
}
</script>

<style scoped>
.ak-credential-fields {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ak-credential-help {
  margin-top: 2px;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-caption);
}

/* A help line stays as close under a picker in a group as under a field's
   control, not as far as the group's next control. */
.inator-form-field--group > .ak-credential-help {
  margin-top: calc(2px + var(--inator-form-field-label-gap) - var(--inator-form-field-group-gap));
}
</style>
