<!--
  Destructive token confirmation with a type-to-confirm gate. An expired token
  is deleted rather than revoked: it already stopped working, so the copy says
  so and the user types `deleteConfirmWord` instead of `confirmWord`.
-->
<template>
  <ModalCard
    :show="true"
    :title="expired ? 'Delete token?' : 'Revoke token?'"
    size="narrow"
    :auto-focus="false"
    :busy="loading"
    @update:show="onShow"
  >
    <p v-if="expired" class="ak-revoke-copy">
      <b>{{ token.name }}</b> has expired and no longer works. Deleting it
      removes it from this list.
    </p>
    <p v-else class="ak-revoke-copy">
      <b>{{ token.name }}</b> will stop working immediately. Anything using it
      will start failing with <code class="ak-code-inline">401 Unauthorized</code>.
    </p>

    <div class="ak-token-summary">
      <div class="ak-token-row">
        <n-icon aria-hidden="true" :component="KeyOutline" :size="16" class="ak-key-icon" />
        <div class="ak-token-meta">
          <div class="ak-token-name">{{ token.name }}</div>
          <MaskedToken :prefix="token.prefix" :last4="token.last4" :mask="12" />
        </div>
      </div>
      <div class="ak-token-info">
        last used {{ formatCredentialTime(token.last_used) }} ·
        created {{ formatCredentialTime(token.created) }}
      </div>
    </div>

    <div class="ak-confirm-field">
      <FormField :label="`Type ${word} to confirm`">
        <n-input
          v-model:value="typed"
          :placeholder="word"
          :input-props="{ style: `font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; letter-spacing: .4px` }"
          :disabled="loading"
        />
      </FormField>
    </div>

    <template #footer>
      <ModalFooter>
        <template #meta><template v-if="loading">{{ expired ? 'deleting…' : 'revoking…' }}</template><span v-else class="inator-keyboard-hint">esc to cancel</span></template>
        <SoftButton :disabled="loading" @click="$emit('close')">Cancel</SoftButton>
        <SoftButton
          tone="danger"
          :disabled="!canSubmit"
          :loading="loading"
          @click="$emit('confirm')"
        >
          {{ expired ? 'Delete token' : 'Revoke token' }}
        </SoftButton>
      </ModalFooter>
    </template>
  </ModalCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { NIcon, NInput } from 'naive-ui'
import { KeyOutline } from '@vicons/ionicons5'
import FormField from '../FormField.vue'
import ModalCard from '../ModalCard.vue'
import ModalFooter from '../ModalFooter.vue'
import SoftButton from '../SoftButton.vue'
import type { TokenListItem } from '../credentialTypes'
import { formatCredentialTime } from '../credentials/credentialUtils'
import MaskedToken from './MaskedToken.vue'

const props = withDefaults(defineProps<{
  token: TokenListItem
  loading?: boolean
  confirmWord?: string
  deleteConfirmWord?: string
}>(), {
  loading: false,
  confirmWord: 'revoke',
  deleteConfirmWord: 'delete',
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'confirm'): void
}>()

const expired = computed(() => props.token.status === 'expired')
const word = computed(() => (expired.value ? props.deleteConfirmWord : props.confirmWord))
const typed = ref('')
const canSubmit = computed(() => typed.value.trim().toLowerCase() === word.value.toLowerCase())

function onShow(show: boolean) {
  if (!show) emit('close')
}
</script>

<style scoped>
.ak-revoke-copy {
  margin: 0;
  color: var(--color-text, #cccccc);
  font-size: var(--inator-font-control);
  line-height: 1.55;
}

.ak-revoke-copy b { color: var(--color-text-strong, #e2e3e5); }

.ak-code-inline {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255,255,255,.04);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
}

.ak-token-summary {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid var(--color-divider, #1f1f23);
  border-radius: 8px;
  background: rgba(255,255,255,.025);
}

.ak-token-row { display: flex; align-items: center; gap: 10px; }
.ak-key-icon { color: var(--color-text-dim, #90909a); }

.ak-token-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.ak-token-name {
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-control);
  font-weight: 500;
}

.ak-token-info {
  margin-top: 10px;
  color: var(--color-text-mute, #a0a0a8);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
}

.ak-confirm-field { margin-top: 14px; }
</style>
