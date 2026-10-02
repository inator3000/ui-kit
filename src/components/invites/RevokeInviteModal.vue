<!-- Lightweight destructive confirmation for a still-unused invite. -->
<template>
  <ModalCard
    :show="true"
    title="Revoke invite?"
    size="narrow"
    :auto-focus="false"
    :busy="loading"
    @update:show="onShow"
  >
    <p class="ak-revoke-copy">
      The code <code class="ak-code-inline">{{ invite.code }}</code> will stop working immediately.
      If someone is mid-signup with it, they'll get an error.
    </p>

    <div class="ak-summary">
      <div class="ak-summary-strong">{{ invite.note || 'unassigned' }}</div>
      <div class="ak-summary-info">
        created {{ formatCredentialTime(invite.created) }}
        <template v-if="invite.expires">
          <span class="ak-summary-sep">·</span>
          expires {{ formatCredentialTime(invite.expires, 'future') }}
        </template>
      </div>
    </div>

    <template #footer>
      <ModalFooter>
        <template #meta><template v-if="loading">revoking…</template><span v-else class="inator-keyboard-hint">esc to cancel</span></template>
        <SoftButton :disabled="loading" @click="$emit('close')">Cancel</SoftButton>
        <SoftButton tone="danger" :loading="loading" @click="$emit('confirm')">
          Revoke invite
        </SoftButton>
      </ModalFooter>
    </template>
  </ModalCard>
</template>

<script setup lang="ts">
import ModalCard from '../ModalCard.vue'
import ModalFooter from '../ModalFooter.vue'
import SoftButton from '../SoftButton.vue'
import type { InviteListItem } from '../credentialTypes'
import { formatCredentialTime } from '../credentials/credentialUtils'

defineProps<{
  invite: InviteListItem
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'confirm'): void
}>()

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

.ak-code-inline {
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(255,255,255,.04);
  color: var(--color-text-strong, #e2e3e5);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  font-weight: 600;
}

.ak-summary {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid var(--color-divider, #1f1f23);
  border-radius: 8px;
  background: rgba(255,255,255,.025);
}

.ak-summary-strong {
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-control);
  font-weight: 500;
}

.ak-summary-info {
  margin-top: 10px;
  color: var(--color-text-mute, #a0a0a8);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
}

.ak-summary-sep { margin: 0 8px; }
</style>
