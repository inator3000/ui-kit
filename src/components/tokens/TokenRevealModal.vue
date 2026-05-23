<!--
  TokenRevealModal.vue — show-once token reveal.

  The plaintext token is rendered ONCE here and is the only place the user can
  see it. Closing the modal clears it from memory — never persist it client-side.

  props:
    token: string                                  — plaintext bearer (e.g. 'mn_8s2K…')
    meta:  { name: string; expires?: string|null }

  Optional slot:
    quickStart                                     — your own code snippet block;
                                                     defaults to a curl example

  emits:
    close
-->
<template>
  <n-modal :show="true" @update:show="onShow" :auto-focus="false" :mask-closable="false">
    <div class="ak-modal">
      <header class="ak-modal-head">
        <div class="ak-modal-title-group">
          <h2>Token created</h2>
          <StatusChip status="active" />
        </div>
        <button class="ak-x" @click="$emit('close')">
          <n-icon :component="CloseOutline" :size="14" />
        </button>
      </header>
      <p class="ak-modal-sub">
        {{ meta.name }}<template v-if="meta.expires"> · expires {{ meta.expires }}</template>
      </p>

      <div class="ak-warn">
        <span class="ak-warn-icon">!</span>
        <div class="ak-warn-text">
          <b>Copy this token now.</b> It's the only time we'll show it.
          If you lose it, you'll need to revoke and create a new one.
        </div>
      </div>

      <div class="ak-token-box">
        <code class="ak-token-text">{{ token }}</code>
        <button class="ak-btn-primary ak-copy-btn" @click="copy">
          <n-icon :component="copied ? CheckmarkOutline : CopyOutline" :size="14" />
          {{ copied ? 'Copied' : 'Copy' }}
        </button>
      </div>

      <div class="ak-quickstart">
        <div class="ak-eyebrow">quick start</div>
        <slot name="quickStart">
          <pre class="ak-code">curl https://your.host/api/example \
  -H "Authorization: Bearer {{ tokenSnippet }}"</pre>
        </slot>
      </div>

      <footer class="ak-modal-foot ak-foot-end">
        <button class="ak-btn-primary" @click="$emit('close')">I've saved it — done</button>
      </footer>
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { NIcon, NModal } from 'naive-ui'
import { CloseOutline, CopyOutline, CheckmarkOutline } from '@vicons/ionicons5'
import StatusChip from './StatusChip.vue'

const props = defineProps<{
  token: string
  meta: { name: string; expires?: string | null }
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const copied = ref(false)
const tokenSnippet = computed(() => props.token.slice(0, 8) + '…')

async function copy() {
  try {
    await navigator.clipboard.writeText(props.token)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch (e) {
    /* clipboard blocked — handle silently or surface via a toast */
  }
}
function onShow(show: boolean) {
  if (!show) emit('close')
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
.ak-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.ak-modal-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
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
.ak-modal-sub {
  margin: 0 0 18px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 11px;
  color: var(--color-text-dim, #555555);
}

.ak-warn {
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--color-warn-soft, rgba(255,182,72,.08));
  border: 1px solid var(--color-warn-ring, rgba(255,182,72,.22));
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 14px;
}
.ak-warn-icon {
  color: var(--color-warn, #ffb648);
  font-size: 14px;
  font-weight: 700;
  margin-top: 1px;
}
.ak-warn-text {
  font-size: 12px;
  color: var(--color-text, #cccccc);
  line-height: 1.55;
}
.ak-warn-text b { color: var(--color-text-strong, #e2e3e5); }

.ak-token-box {
  padding: 16px 14px;
  border-radius: 10px;
  background: var(--color-surface-0, #131316);
  border: 1px solid var(--color-border, #2a2a2e);
  display: flex;
  align-items: center;
  gap: 12px;
}
.ak-token-text {
  flex: 1;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 13px;
  color: var(--color-text-strong, #e2e3e5);
  word-break: break-all;
  user-select: all;
  letter-spacing: .3px;
  background: transparent;
}
.ak-copy-btn {
  padding: 8px 12px !important;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px !important;
}

.ak-quickstart { margin-top: 14px; }
.ak-eyebrow {
  margin-bottom: 8px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 10px;
  letter-spacing: 1.4px;
  text-transform: uppercase;
  color: var(--color-text-dim, #555555);
  font-weight: 600;
}
.ak-code {
  margin: 0;
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--color-surface-0, #131316);
  border: 1px solid var(--color-border, #2a2a2e);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 11.5px;
  color: var(--color-text, #cccccc);
  white-space: pre;
  overflow-x: auto;
}

.ak-modal-foot {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid var(--color-divider, #1f1f23);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ak-modal-foot.ak-foot-end {
  justify-content: flex-end;
  gap: 8px;
}
.ak-btn-primary {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  background: var(--color-brand, #fbbf24);
  color: var(--color-brand-fg, #1a1207);
  border: none;
  padding: 9px 14px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}
.ak-btn-primary:hover {
  background: color-mix(in oklab, var(--color-brand, #fbbf24), white 15%);
}
</style>
