<!--
  CreateTokenModal.vue — name + expiry segmented control.

  props:
    presetExpiries: array of [value, label] tuples. Default 7d / 30d / 90d / 1y / never.
    defaultExpiry:  initial expiry value. Default '90d'.
    loading:        boolean — disables submit + shows "Creating…"

  emits:
    close
    submit  ({ name: string, expiresIn: string })
-->
<template>
  <n-modal :show="true" @update:show="onShow" mask-closable :auto-focus="false">
    <div class="ak-modal">
      <header class="ak-modal-head">
        <h2>New API token</h2>
        <SoftButton icon-only size="tiny" aria-label="Close" @click="$emit('close')">
          <template #icon><n-icon :component="CloseOutline" :size="14" /></template>
        </SoftButton>
      </header>
      <p class="ak-modal-sub">long-lived bearer credential</p>

      <div class="ak-field">
        <label for="ak-token-name">Name</label>
        <n-input
          id="ak-token-name"
          v-model:value="name"
          placeholder="e.g. home-server sync"
          autofocus
        />
        <div class="ak-hint">you'll see this in the list — pick something memorable.</div>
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
          >
            {{ opt[1] }}
          </button>
        </div>
        <div class="ak-hint">shorter expiries are safer. you can always rotate later.</div>
      </div>

      <footer class="ak-modal-foot">
        <span class="ak-kbd">esc to close</span>
        <div class="ak-foot-actions">
          <SoftButton @click="$emit('close')">Cancel</SoftButton>
          <ActionButton
            :disabled="!canSubmit"
            :loading="loading"
            @click="submit"
          >
            Create token
          </ActionButton>
        </div>
      </footer>
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { NIcon, NInput, NModal } from 'naive-ui'
import { CloseOutline } from '@vicons/ionicons5'
import ActionButton from '../ActionButton.vue'
import SoftButton from '../SoftButton.vue'

const props = withDefaults(defineProps<{
  presetExpiries?: [string, string][]
  defaultExpiry?: string
  loading?: boolean
}>(), {
  presetExpiries: () => [
    ['7d',   '7 days'],
    ['30d',  '30 days'],
    ['90d',  '90 days'],
    ['1y',   '1 year'],
    ['never','never'],
  ],
  defaultExpiry: '90d',
  loading: false,
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit', payload: { name: string; expiresIn: string }): void
}>()

const name   = ref('')
const expiry = ref(props.defaultExpiry)

const canSubmit = computed(() => !!name.value.trim())

function submit() {
  if (!canSubmit.value || props.loading) return
  emit('submit', { name: name.value.trim(), expiresIn: expiry.value })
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
.ak-modal-head h2 {
  margin: 0;
  font-size: var(--inator-font-section);
  font-weight: 600;
  letter-spacing: -0.3px;
}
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
.ak-seg.active {
  background: var(--color-brand-soft, rgba(251,191,36,.12));
  color: var(--color-brand, #fbbf24);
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
  font-size: var(--inator-font-caption);
  color: var(--color-text-dim, #555555);
}
.ak-foot-actions {
  display: flex;
  gap: 8px;
}
</style>
