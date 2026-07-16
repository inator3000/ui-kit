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
        <button class="ak-x" @click="$emit('close')">
          <n-icon :component="CloseOutline" :size="14" />
        </button>
      </header>

      <p class="ak-revoke-copy">
        The code <code class="ak-code-inline">{{ invite.code }}</code> will stop working immediately.
        If someone is mid-signup with it, they'll get an error.
      </p>

      <div class="ak-summary">
        <span class="ak-summary-strong">{{ invite.note || 'unassigned' }}</span>
        <span class="ak-summary-sep">·</span>
        created {{ relTime(invite.created) }}
        <template v-if="invite.expires">
          <span class="ak-summary-sep">·</span>
          expires {{ relTime(invite.expires, true) }}
        </template>
      </div>

      <footer class="ak-modal-foot">
        <span class="ak-kbd">esc to cancel</span>
        <div class="ak-foot-actions">
          <button class="ak-btn-ghost" @click="$emit('close')">Cancel</button>
          <button class="ak-btn-danger" :disabled="loading" @click="$emit('confirm')">
            {{ loading ? 'Revoking…' : 'Revoke invite' }}
          </button>
        </div>
      </footer>
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { NIcon, NModal } from 'naive-ui'
import { CloseOutline } from '@vicons/ionicons5'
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
.ak-x {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--color-text-dim, #555555);
  cursor: pointer;
}
.ak-x:hover { color: var(--color-text-strong, #e2e3e5); background: rgba(255,255,255,.03); }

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
  font-size: var(--inator-font-body);
  color: var(--color-text-mute, #888888);
}
.ak-summary-strong { color: var(--color-text-strong, #e2e3e5); font-weight: 500; }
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
  color: var(--color-text-dim, #555555);
}
.ak-foot-actions { display: flex; gap: 8px; }

.ak-btn-ghost,
.ak-btn-danger {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  padding: 9px 14px;
  border-radius: 8px;
  font-size: var(--inator-font-control);
  cursor: pointer;
}
.ak-btn-ghost {
  background: transparent;
  color: var(--color-text-strong, #e2e3e5);
  border: 1px solid var(--color-border, #2a2a2e);
  font-weight: 500;
}
.ak-btn-danger {
  background: var(--color-danger, #ff8fa1);
  color: var(--color-danger-fg, #2a0a12);
  border: none;
  font-weight: 700;
}
.ak-btn-danger:hover:not(:disabled) {
  background: color-mix(in oklab, var(--color-danger, #ff8fa1), white 12%);
}
.ak-btn-danger:disabled {
  background: #3b3a36;
  color: #7a7a7a;
  cursor: not-allowed;
}
</style>
