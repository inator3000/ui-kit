<!--
  RevokeTokenModal.vue — destructive confirmation with type-to-confirm gate.

  Requires the user to type 'revoke' (case-insensitive) before the
  confirm button is enabled. Prevents accidental clicks.

  props:
    token:        Token        — token being revoked (id, name, prefix, last4, …)
    loading:      boolean
    confirmWord:  string       — defaults to 'revoke'

  emits:
    close
    confirm                    — user typed the word + clicked confirm
-->
<template>
  <n-modal :show="true" @update:show="onShow" mask-closable :auto-focus="false">
    <div class="ak-modal ak-modal-narrow">
      <header class="ak-modal-head">
        <h2>Revoke token?</h2>
        <button class="ak-x" @click="$emit('close')">
          <n-icon :component="CloseOutline" :size="14" />
        </button>
      </header>

      <p class="ak-revoke-copy">
        <b>{{ token.name }}</b> will stop working immediately. Anything using it
        will start failing with <code class="ak-code-inline">401 Unauthorized</code>.
      </p>

      <div class="ak-token-summary">
        <div class="ak-token-row">
          <n-icon :component="KeyOutline" :size="16" class="ak-key-icon" />
          <div class="ak-token-meta">
            <div class="ak-token-name">{{ token.name }}</div>
            <MaskedToken :prefix="token.prefix" :last4="token.last4" :mask="12" />
          </div>
        </div>
        <div class="ak-token-info">
          last used {{ relTime(token.last_used) }} · created {{ token.created }}
        </div>
      </div>

      <div class="ak-field">
        <label>
          Type <code class="ak-confirm-word">{{ confirmWord }}</code> to confirm
        </label>
        <n-input
          v-model:value="typed"
          :placeholder="confirmWord"
          :input-props="{ style: `font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; letter-spacing: .4px` }"
        />
      </div>

      <footer class="ak-modal-foot">
        <span class="ak-kbd">esc to cancel</span>
        <div class="ak-foot-actions">
          <button class="ak-btn-ghost" @click="$emit('close')">Cancel</button>
          <button
            class="ak-btn-danger"
            :disabled="!canSubmit || loading"
            @click="$emit('confirm')"
          >
            {{ loading ? 'Revoking…' : 'Revoke token' }}
          </button>
        </div>
      </footer>
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { NIcon, NInput, NModal } from 'naive-ui'
import { CloseOutline, KeyOutline } from '@vicons/ionicons5'
import MaskedToken from './MaskedToken.vue'
import type { Token } from './TokenList.vue'

const props = withDefaults(defineProps<{
  token: Token
  loading?: boolean
  confirmWord?: string
}>(), {
  loading: false,
  confirmWord: 'revoke',
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'confirm'): void
}>()

const typed = ref('')
const canSubmit = computed(() => typed.value.trim().toLowerCase() === props.confirmWord.toLowerCase())

function onShow(show: boolean) {
  if (!show) emit('close')
}

function relTime(iso: string | null): string {
  if (!iso) return 'never'
  const now = Date.now()
  const then = new Date(iso.replace(' ', 'T') + (iso.includes('T') || iso.includes(' ') ? '' : 'T00:00:00') + (iso.endsWith('Z') ? '' : 'Z')).getTime()
  const diff = (now - then) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return Math.round(diff / 60) + 'm ago'
  if (diff < 86400) return Math.round(diff / 3600) + 'h ago'
  if (diff < 86400 * 30) return Math.round(diff / 86400) + 'd ago'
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
  font-size: 16px;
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
  font-size: 13px;
  color: var(--color-text, #cccccc);
  line-height: 1.55;
}
.ak-revoke-copy b { color: var(--color-text-strong, #e2e3e5); }
.ak-code-inline {
  background: rgba(255,255,255,.04);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 11.5px;
}

.ak-token-summary {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 8px;
  background: rgba(255,255,255,.025);
  border: 1px solid var(--color-divider, #1f1f23);
}
.ak-token-row {
  display: flex;
  gap: 10px;
  align-items: center;
}
.ak-key-icon { color: var(--color-text-dim, #555555); }
.ak-token-meta { flex: 1; }
.ak-token-name { font-size: 13px; font-weight: 500; color: var(--color-text-strong, #e2e3e5); }
.ak-token-info {
  margin-top: 10px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 11.5px;
  color: var(--color-text-mute, #888888);
}

.ak-field {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ak-field label {
  font-size: 12px;
  color: var(--color-text, #cccccc);
  font-weight: 600;
}
.ak-confirm-word {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  color: var(--color-danger, #ff8fa1);
}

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
  font-size: 10.5px;
  color: var(--color-text-dim, #555555);
}
.ak-foot-actions { display: flex; gap: 8px; }

.ak-btn-ghost,
.ak-btn-danger {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  padding: 9px 14px;
  border-radius: 8px;
  font-size: 13px;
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
