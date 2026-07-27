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
        <template #meta>{{ loading ? 'creating…' : 'esc to close' }}</template>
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
import type { CredentialExpiryPreset, TokenCreatePayload } from '../credentialTypes'

const props = withDefaults(defineProps<{
  presetExpiries?: readonly CredentialExpiryPreset[]
  defaultExpiry?: string
  loading?: boolean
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
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit', payload: TokenCreatePayload): void
}>()

const name = ref('')
const expiry = ref(props.defaultExpiry)
const expiryOptions = computed(() => props.presetExpiries.map(([value, label]) => ({
  value,
  label,
  tone: 'var(--color-brand, #fbbf24)',
  indicator: false,
})))

const canSubmit = computed(() => Boolean(name.value.trim()))

function submit() {
  if (!canSubmit.value || props.loading) return
  emit('submit', { name: name.value.trim(), expiresIn: expiry.value })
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
</style>
