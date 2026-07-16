<!--
  InviteRevealModal.vue — reveal a freshly-generated invite.

  Big code block + copy button. If `baseUrl` is provided, also renders a
  copyable share-link (`<baseUrl>/register?invite=<code>`).

  props:
    code:    string                                — e.g. 'WI-9K4M-XQ'
    meta:    { note?: string; expiresIn?: string } — shown in the subtitle
    baseUrl: string | undefined                    — enables share-link section

  emits:
    close
-->
<template>
  <n-modal :show="true" @update:show="onShow" :auto-focus="false" :mask-closable="true">
    <div class="ak-modal">
      <header class="ak-modal-head">
        <h2>Invite generated</h2>
        <button class="ak-x" @click="$emit('close')">
          <n-icon :component="CloseOutline" :size="14" />
        </button>
      </header>
      <p class="ak-modal-sub">{{ subtitleLine }}</p>

      <div class="ak-eyebrow">code</div>
      <div class="ak-code-block">
        <code class="ak-code-text">{{ code }}</code>
        <button class="ak-btn-primary ak-copy-btn" @click="copy(code, 'code')">
          <n-icon :component="copied === 'code' ? CheckmarkOutline : CopyOutline" :size="14" />
          {{ copied === 'code' ? 'Copied' : 'Copy' }}
        </button>
      </div>

      <template v-if="baseUrl">
        <div class="ak-eyebrow ak-eyebrow-mt">or send a link</div>
        <div class="ak-link-block">
          <code class="ak-link-text">{{ shareUrl }}</code>
          <button class="ak-btn-ghost ak-copy-btn-sm" @click="copy(shareUrl, 'link')">
            <n-icon :component="copied === 'link' ? CheckmarkOutline : CopyOutline" :size="13" />
            {{ copied === 'link' ? 'Copied' : 'Copy link' }}
          </button>
        </div>
      </template>

      <div class="ak-soft-hint">
        Share this however you like — Signal, paper note, carrier pigeon.
        It works exactly once.
      </div>

      <footer class="ak-modal-foot ak-foot-end">
        <button class="ak-btn-primary" @click="$emit('close')">Done</button>
      </footer>
    </div>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { NIcon, NModal } from 'naive-ui'
import { CloseOutline, CopyOutline, CheckmarkOutline } from '@vicons/ionicons5'

const props = defineProps<{
  code: string
  meta: { note?: string; expiresIn?: string }
  baseUrl?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const copied = ref<'code' | 'link' | null>(null)

const shareUrl = computed(() =>
  props.baseUrl ? `${props.baseUrl.replace(/\/$/, '')}/register?invite=${props.code}` : ''
)

const subtitleLine = computed(() => {
  const bits: string[] = []
  if (props.meta.note)      bits.push(`for ${props.meta.note}`)
  if (props.meta.expiresIn) bits.push(
    props.meta.expiresIn === 'never' ? 'never expires' : `expires in ${expiryHuman(props.meta.expiresIn)}`
  )
  return bits.join(' · ')
})

function expiryHuman(v: string) {
  if (v.endsWith('d')) {
    const n = parseInt(v, 10)
    return n === 1 ? '1 day' : `${n} days`
  }
  if (v.endsWith('y')) return v.replace('y', ' year')
  return v
}

async function copy(text: string, which: 'code' | 'link') {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = which
    setTimeout(() => (copied.value = null), 2000)
  } catch { /* clipboard blocked — handle in your toast layer */ }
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

.ak-eyebrow {
  margin-bottom: 8px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  letter-spacing: 1.4px;
  text-transform: uppercase;
  color: var(--color-text-dim, #555555);
  font-weight: 600;
}
.ak-eyebrow-mt { margin-top: 18px; }

.ak-code-block {
  padding: 14px 16px;
  border-radius: 10px;
  background: var(--color-surface-0, #131316);
  border: 1px solid var(--color-border, #2a2a2e);
  display: flex;
  align-items: center;
  gap: 12px;
}
.ak-code-text {
  flex: 1;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-heading);
  font-weight: 700;
  color: var(--color-text-strong, #e2e3e5);
  letter-spacing: 2px;
  user-select: all;
  background: transparent;
}
.ak-copy-btn {
  padding: 8px 12px !important;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--inator-font-body) !important;
}

.ak-link-block {
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--color-surface-0, #131316);
  border: 1px solid var(--color-border, #2a2a2e);
  display: flex;
  align-items: center;
  gap: 10px;
}
.ak-link-text {
  flex: 1;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  color: var(--color-text, #cccccc);
  word-break: break-all;
  user-select: all;
  background: transparent;
}
.ak-copy-btn-sm {
  padding: 6px 10px !important;
  font-size: var(--inator-font-body) !important;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ak-soft-hint {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--ak-info-soft);
  border: 1px solid var(--ak-info-ring);
  font-size: var(--inator-font-body);
  color: var(--color-text, #cccccc);
  line-height: 1.55;
}

.ak-modal-foot {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid var(--color-divider, #1f1f23);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ak-modal-foot.ak-foot-end { justify-content: flex-end; gap: 8px; }

.ak-btn-primary,
.ak-btn-ghost {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  padding: 9px 14px;
  border-radius: 8px;
  font-size: var(--inator-font-control);
  cursor: pointer;
}
.ak-btn-primary {
  background: var(--color-brand, #fbbf24);
  color: var(--color-brand-fg, #1a1207);
  border: none;
  font-weight: 700;
}
.ak-btn-primary:hover {
  background: color-mix(in oklab, var(--color-brand, #fbbf24), white 15%);
}
.ak-btn-ghost {
  background: transparent;
  color: var(--color-text-strong, #e2e3e5);
  border: 1px solid var(--color-border, #2a2a2e);
  font-weight: 500;
}
</style>
