<!-- Optional recipient note for a single-use invite; the server's INVITE_TTL_DAYS is its lifetime. -->
<template>
  <ModalCard
    :show="true"
    title="Generate invite"
    subtitle="single-use code · self-hosted access"
    size="compact"
    :auto-focus="false"
    :busy="loading"
    @update:show="onShow"
  >
    <div class="ak-credential-fields">
      <FormField label="For" optional>
        <n-input
          v-model:value="note"
          placeholder="e.g. asuka"
          autofocus
          :maxlength="128"
          :disabled="loading"
        />
        <span class="ak-credential-help">
          just a note for yourself — the recipient picks their own username on signup.
        </span>
      </FormField>
    </div>

    <template #footer>
      <ModalFooter>
        <template #meta><template v-if="loading">generating…</template><span v-else class="inator-keyboard-hint">esc to close</span></template>
        <SoftButton :disabled="loading" @click="$emit('close')">Cancel</SoftButton>
        <ActionButton :loading="loading" @click="submit">Generate invite</ActionButton>
      </ModalFooter>
    </template>
  </ModalCard>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { NInput } from 'naive-ui'
import ActionButton from '../ActionButton.vue'
import FormField from '../FormField.vue'
import ModalCard from '../ModalCard.vue'
import ModalFooter from '../ModalFooter.vue'
import SoftButton from '../SoftButton.vue'
import type { CredentialExpiryPreset, InviteCreatePayload } from '../credentialTypes'

// Nobody picks a lifetime: the server's INVITE_TTL_DAYS (backend-kit) is it,
// so `submit` sends `expiresIn: ''`, every backend-kit's default.
const props = withDefaults(defineProps<{
  /** @deprecated Ignored: the server's INVITE_TTL_DAYS is the lifetime. Removed in 2.0. */
  presetExpiries?: readonly CredentialExpiryPreset[]
  /** @deprecated Ignored: the server's INVITE_TTL_DAYS is the lifetime. Removed in 2.0. */
  defaultExpiry?: string
  loading?: boolean
}>(), {
  presetExpiries: undefined,
  defaultExpiry: undefined,
  loading: false,
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit', payload: InviteCreatePayload): void
}>()

const note = ref('')

function submit() {
  if (props.loading) return
  emit('submit', { note: note.value.trim(), expiresIn: '' })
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
