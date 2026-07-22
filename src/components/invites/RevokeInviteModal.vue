<!--
  RevokeInviteModal.vue — lightweight confirm.
  No type-to-confirm gate (invites aren't used by automations, so a missed click
  is recoverable: just generate a new one). Just one button + brief warning.

  props:
    invite:  Invite
    loading: boolean

  emits:
    close
    confirm
-->
<template>
  <n-modal :show="true" @update:show="onShow" mask-closable :auto-focus="false">
    <div class="ak-modal ak-modal-narrow">
      <header class="ak-modal-head">
        <h2>Revoke invite?</h2>
        <SoftButton icon-only size="tiny" aria-label="Close" @click="$emit('close')">
          <template #icon><n-icon :component="CloseOutline" :size="14" /></template>
        </SoftButton>
      </header>

      <p class="ak-revoke-copy">
        The code <code class="ak-code-inline">{{ invite.code }}</code> will stop working immediately.
        If someone is mid-signup with it, they'll get an error.
      </p>

      <div class="ak-summary">
        <div class="ak-summary-strong">{{ invite.note || 'unassigned' }}</div>
        <div class="ak-summary-info">
          created {{ relTime(invite.created) }}
          <template v-if="invite.expires">
            <span class="ak-summary-sep">·</span>
            expires {{ relTime(invite.expires, true) }}
          </template>
        </div>
      </div>

      <footer class="ak-modal-foot">
        <span class="ak-kbd">esc to cancel</span>
        <div class="ak-foot-actions">
          <SoftButton @click="$emit('close')">Cancel</SoftButton>
          <SoftButton tone="danger" :loading="loading" @click="$emit('confirm')">
            Revoke invite
          </SoftButton>
        </div>
      </footer>
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { NIcon, NModal } from 'naive-ui'
import { CloseOutline } from '@vicons/ionicons5'
import SoftButton from '../SoftButton.vue'
import type { Invite } from './InviteList.vue'

defineProps<{
  invite: Invite
  loading?: boolean
}>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'confirm'): void
}>()

function onShow(show: boolean) {
  if (!show) emit('close')
}

function relTime(iso: string | null, future = false): string {
  if (!iso) return 'never'
  const now = Date.now()
  const then = new Date(iso.replace(' ', 'T') + (iso.includes('T') || iso.includes(' ') ? '' : 'T00:00:00') + (iso.endsWith('Z') ? '' : 'Z')).getTime()
  const diff = future ? (then - now) / 1000 : (now - then) / 1000
  const suffix = future ? '' : ' ago'
  const prefix = future ? 'in ' : ''
  if (diff < -60) return 'expired'
  if (Math.abs(diff) < 60) return future ? 'soon' : 'just now'
  if (Math.abs(diff) < 3600) return `${prefix}${Math.round(Math.abs(diff) / 60)}m${suffix}`
  if (Math.abs(diff) < 86400) return `${prefix}${Math.round(Math.abs(diff) / 3600)}h${suffix}`
  if (Math.abs(diff) < 86400 * 30) return `${prefix}${Math.round(Math.abs(diff) / 86400)}d${suffix}`
  return iso.slice(0, 10)
}
</script>

<style scoped>
.ak-modal {
  width: 560px;
  max-width: 95vw;
  background: var(--color-surface-1, #1c1c20);
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 14px;
  padding: 22px 24px 20px;
  box-shadow: 0 30px 80px rgba(0,0,0,.55), 0 8px 24px rgba(0,0,0,.4);
  color: var(--color-text-strong, #e2e3e5);
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
}
.ak-modal-narrow { width: 440px; }
.ak-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.ak-modal-head h2 {
  margin: 0;
  font-size: var(--inator-font-section);
  font-weight: 600;
  letter-spacing: -0.3px;
}
.ak-revoke-copy {
  margin: 14px 0 0;
  font-size: var(--inator-font-control);
  color: var(--color-text, #cccccc);
  line-height: 1.55;
}
.ak-code-inline {
  background: rgba(255,255,255,.04);
  padding: 1px 6px;
  border-radius: 4px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  color: var(--color-text-strong, #e2e3e5);
  font-weight: 600;
}

.ak-summary {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 8px;
  background: rgba(255,255,255,.025);
  border: 1px solid var(--color-divider, #1f1f23);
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

.ak-modal-foot {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid var(--color-divider, #1f1f23);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ak-kbd {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  color: var(--color-text-dim, #90909a);
}
.ak-foot-actions { display: flex; gap: 8px; }
</style>
