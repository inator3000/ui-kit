<!--
  GenerateInviteModal.vue — optional "for" note + expiry segmented.

  props:
    presetExpiries: [value, label] tuples. Default 1d / 7d / 30d / never.
    defaultExpiry:  initial expiry value. Default '7d'.
    loading:        boolean — disables submit + shows "Generating…"

  emits:
    close
    submit  ({ note: string, expiresIn: string })
-->
<template>
  <n-modal :show="true" @update:show="onShow" mask-closable :auto-focus="false">
    <div class="ak-modal">
      <header class="ak-modal-head">
        <h2>Generate invite</h2>
        <button class="ak-x" @click="$emit('close')" aria-label="Close">
          <n-icon :component="CloseOutline" :size="14" />
        </button>
      </header>
      <p class="ak-modal-sub">single-use code · self-hosted access</p>

      <div class="ak-field">
        <label for="ak-invite-note">
          For
          <span class="ak-field-optional">optional</span>
        </label>
        <n-input
          id="ak-invite-note"
          v-model:value="note"
          placeholder="e.g. asuka"
          autofocus
        />
        <div class="ak-hint">
          just a note for yourself — the recipient picks their own username on signup.
        </div>
      </div>

      <div class="ak-field">
        <label>Expires in</label>
        <div class="ak-segmented">
          <button
            v-for="opt in presetExpiries"
            :key="opt[0]"
            type="button"
            class="ak-seg"
            :class="{ active: expiry === opt[0] }"
            @click="expiry = opt[0]"
          >{{ opt[1] }}</button>
        </div>
        <div class="ak-hint">after this, the code stops working even if unused.</div>
      </div>

      <footer class="ak-modal-foot">
        <span class="ak-kbd">esc to close</span>
        <div class="ak-foot-actions">
          <button class="ak-btn-ghost" @click="$emit('close')">Cancel</button>
          <button class="ak-btn-primary" :disabled="loading" @click="submit">
            {{ loading ? 'Generating…' : 'Generate invite' }}
          </button>
        </div>
      </footer>
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { NIcon, NInput, NModal } from 'naive-ui'
import { CloseOutline } from '@vicons/ionicons5'

const props = withDefaults(defineProps<{
  presetExpiries?: [string, string][]
  defaultExpiry?: string
  loading?: boolean
}>(), {
  presetExpiries: () => [
    ['1d',    '1 day'],
    ['7d',    '7 days'],
    ['30d',   '30 days'],
    ['never', 'never'],
  ],
  defaultExpiry: '7d',
  loading: false,
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit', payload: { note: string; expiresIn: string }): void
}>()

const note   = ref('')
const expiry = ref(props.defaultExpiry)

function submit() {
  if (props.loading) return
  emit('submit', { note: note.value.trim(), expiresIn: expiry.value })
}
function onShow(show: boolean) {
  if (!show) emit('close')
}
</script>

<style scoped>
.ak-modal {
  width: 520px;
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
.ak-modal-sub {
  margin: 0 0 18px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  color: var(--color-text-dim, #555555);
}
.ak-field { margin-bottom: 14px; display: flex; flex-direction: column; gap: 6px; }
.ak-field label {
  font-size: var(--inator-font-body);
  color: var(--color-text, #cccccc);
  font-weight: 600;
}
.ak-field-optional {
  color: var(--color-text-dim, #555555);
  font-weight: 400;
  margin-left: 6px;
  font-size: var(--inator-font-caption);
}
.ak-hint {
  font-size: var(--inator-font-caption);
  color: var(--color-text-dim, #555555);
  margin-top: 2px;
}
.ak-segmented {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  background: var(--color-input-bg, #222226);
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 8px;
}
.ak-seg {
  flex: 1;
  text-align: center;
  padding: 6px 10px;
  border-radius: 6px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  color: var(--color-text-mute, #888888);
  border: none;
}
.ak-seg.active { background: var(--color-brand-soft, rgba(251,191,36,.12)); color: var(--color-brand, #fbbf24); }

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

.ak-btn-primary,
.ak-btn-ghost {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  padding: 9px 14px;
  border-radius: 8px;
  font-size: var(--inator-font-control);
  cursor: pointer;
  font-weight: 700;
}
.ak-btn-primary {
  background: var(--color-brand, #fbbf24);
  color: var(--color-brand-fg, #1a1207);
  border: none;
}
.ak-btn-primary:hover:not(:disabled) {
  background: color-mix(in oklab, var(--color-brand, #fbbf24), white 15%);
}
.ak-btn-primary:disabled {
  background: #3b3a36;
  color: #7a7a7a;
  cursor: not-allowed;
}
.ak-btn-ghost {
  background: transparent;
  color: var(--color-text-strong, #e2e3e5);
  border: 1px solid var(--color-border, #2a2a2e);
  font-weight: 500;
}
</style>
