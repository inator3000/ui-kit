<!-- Show-once token reveal. The host remains responsible for clearing its value on close. -->
<template>
  <ModalCard
    :show="true"
    size="compact"
    :mask-closable="false"
    :auto-focus="false"
    @update:show="onShow"
  >
    <template #title>
      <span class="ak-modal-title-group">
        <span>Token created</span>
        <StatusChip status="active" />
      </span>
    </template>
    <template #subtitle>
      {{ meta.name }}<template v-if="meta.expires"> · expires {{ meta.expires }}</template>
    </template>

    <div class="ak-warn">
      <span class="ak-warn-icon">!</span>
      <div class="ak-warn-text">
        <b>Copy this token now.</b> It's the only time we'll show it.
        If you lose it, you'll need to revoke and create a new one.
      </div>
    </div>

    <div class="ak-token-box">
      <code class="ak-token-text">{{ token }}</code>
      <SoftButton size="small" @click="copyToken">
        <template #icon>
          <n-icon aria-hidden="true" :component="copied === 'token' ? CheckmarkOutline : CopyOutline" :size="14" />
        </template>
        {{ copied === 'token' ? 'Copied' : 'Copy' }}
      </SoftButton>
    </div>

    <div class="ak-quickstart">
      <div class="ak-eyebrow">quick start</div>
      <slot name="quickStart">
        <pre class="ak-code">{{ quickStartSnippet }}</pre>
      </slot>
    </div>

    <template #footer>
      <ModalFooter>
        <ActionButton @click="$emit('close')">I've saved it — done</ActionButton>
      </ModalFooter>
    </template>
  </ModalCard>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { NIcon } from 'naive-ui'
import { CheckmarkOutline, CopyOutline } from '@vicons/ionicons5'
import ActionButton from '../ActionButton.vue'
import ModalCard from '../ModalCard.vue'
import ModalFooter from '../ModalFooter.vue'
import SoftButton from '../SoftButton.vue'
import type { TokenRevealMeta } from '../credentialTypes'
import { normalizeCredentialBaseUrl, useCredentialClipboard } from '../credentials/credentialUtils'
import StatusChip from './StatusChip.vue'

const props = defineProps<{
  token: string
  meta: TokenRevealMeta
  baseUrl?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { copied, copy } = useCredentialClipboard<'token'>()
const resolvedBaseUrl = computed(() => {
  const override = props.baseUrl?.trim()
  if (override) return normalizeCredentialBaseUrl(override.replace(/\/+$/, ''))
  if (typeof window !== 'undefined' && window.location.origin) {
    return normalizeCredentialBaseUrl(window.location.origin)
  }
  return ''
})
// backend-kit's whoami (1.12): answered by the token alone, a request that works as shown.
const quickStartUrl = computed(() => `${resolvedBaseUrl.value}/api/tokens/whoami`)
const quickStartSnippet = computed(
  () => `curl -H "X-API-Token: ${props.token}" \\\n  ${quickStartUrl.value}`,
)

function copyToken() {
  void copy(props.token, 'token')
}

function onShow(show: boolean) {
  if (!show) emit('close')
}
</script>

<style scoped>
.ak-modal-title-group {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.ak-warn {
  padding: 12px 14px;
  border: 1px solid var(--color-warn-ring, rgba(255,182,72,.22));
  border-radius: 8px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 14px;
  background: var(--color-warn-soft, rgba(255,182,72,.08));
}

.ak-warn-icon {
  margin-top: 1px;
  color: var(--color-warn, #ffb648);
  font-size: var(--inator-font-control);
  font-weight: 700;
}

.ak-warn-text {
  color: var(--color-text, #cccccc);
  font-size: var(--inator-font-body);
  line-height: 1.55;
}

.ak-warn-text b { color: var(--color-text-strong, #e2e3e5); }

.ak-token-box {
  padding: 16px 14px;
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--color-surface-0, #131316);
}

.ak-token-text {
  flex: 1;
  background: transparent;
  color: var(--color-text-strong, #e2e3e5);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-control);
  letter-spacing: .3px;
  user-select: all;
  word-break: break-all;
}

.ak-quickstart { margin-top: 14px; }

.ak-eyebrow {
  margin-bottom: 8px;
  color: var(--color-text-dim, #90909a);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  font-weight: 600;
  letter-spacing: 1.4px;
  text-transform: uppercase;
}

.ak-code {
  overflow-x: auto;
  margin: 0;
  padding: 12px 14px;
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 8px;
  background: var(--color-surface-0, #131316);
  color: var(--color-text, #cccccc);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  white-space: pre;
}
</style>
