<!-- Reveal a freshly generated invite and its optional share link. -->
<template>
  <ModalCard
    :show="true"
    title="Invite generated"
    :subtitle="subtitleLine"
    size="compact"
    :auto-focus="false"
    @update:show="onShow"
  >
    <div class="ak-eyebrow">code</div>
    <div class="ak-code-block">
      <code class="ak-code-text">{{ code }}</code>
      <ActionButton size="small" @click="copyValue(code, 'code')">
        <template #icon>
          <n-icon aria-hidden="true" :component="copied === 'code' ? CheckmarkOutline : CopyOutline" :size="14" />
        </template>
        {{ copied === 'code' ? 'Copied' : 'Copy' }}
      </ActionButton>
    </div>

    <template v-if="shareUrl">
      <div class="ak-eyebrow ak-eyebrow-mt">or send a link</div>
      <div class="ak-link-block">
        <code class="ak-link-text">{{ shareUrl }}</code>
        <SoftButton size="tiny" @click="copyValue(shareUrl, 'link')">
          <template #icon>
            <n-icon aria-hidden="true" :component="copied === 'link' ? CheckmarkOutline : CopyOutline" :size="13" />
          </template>
          {{ copied === 'link' ? 'Copied' : 'Copy link' }}
        </SoftButton>
      </div>
    </template>

    <div class="ak-soft-hint">
      Share this however you like — Signal, paper note, carrier pigeon.
      It works exactly once.
    </div>

    <template #footer>
      <ModalFooter>
        <ActionButton @click="$emit('close')">Done</ActionButton>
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
import type { InviteRevealMeta } from '../credentialTypes'
import { buildInviteShareUrl, useCredentialClipboard } from '../credentials/credentialUtils'

const props = defineProps<{
  code: string
  meta: InviteRevealMeta
  baseUrl?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { copied, copy } = useCredentialClipboard<'code' | 'link'>()
const shareUrl = computed(() => buildInviteShareUrl(props.baseUrl ?? '', props.code))
const subtitleLine = computed(() => {
  const bits: string[] = []
  if (props.meta.note) bits.push(`for ${props.meta.note}`)
  if (props.meta.expires !== undefined) {
    // The created invite's own expiry, as whole days from now.
    const at = props.meta.expires ? Date.parse(props.meta.expires) : Number.NaN
    if (!props.meta.expires) bits.push('never expires')
    else if (Number.isFinite(at)) bits.push(`expires in ${expiryHuman(`${Math.max(1, Math.round((at - Date.now()) / 86_400_000))}d`)}`)
  } else if (props.meta.expiresIn) {
    bits.push(props.meta.expiresIn === 'never'
      ? 'never expires'
      : `expires in ${expiryHuman(props.meta.expiresIn)}`)
  }
  return bits.join(' · ')
})

function expiryHuman(value: string) {
  if (value.endsWith('d')) {
    const days = Number.parseInt(value, 10)
    return days === 1 ? '1 day' : `${days} days`
  }
  if (value.endsWith('y')) return value.replace('y', ' year')
  return value
}

function copyValue(value: string, key: 'code' | 'link') {
  void copy(value, key)
}

function onShow(show: boolean) {
  if (!show) emit('close')
}
</script>

<style scoped>
.ak-eyebrow {
  margin-bottom: 8px;
  color: var(--color-text-dim, #90909a);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  font-weight: 600;
  letter-spacing: 1.4px;
  text-transform: uppercase;
}

.ak-eyebrow-mt { margin-top: 18px; }

.ak-code-block {
  padding: 14px 16px;
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--color-surface-0, #131316);
}

.ak-code-text {
  flex: 1;
  background: transparent;
  color: var(--color-text-strong, #e2e3e5);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-heading);
  font-weight: 700;
  letter-spacing: 2px;
  user-select: all;
}

.ak-link-block {
  padding: 12px 14px;
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--color-surface-0, #131316);
}

.ak-link-text {
  flex: 1;
  background: transparent;
  color: var(--color-text, #cccccc);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  user-select: all;
  word-break: break-all;
}

.ak-soft-hint {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid var(--ak-info-ring);
  border-radius: 8px;
  background: var(--ak-info-soft);
  color: var(--color-text, #cccccc);
  font-size: var(--inator-font-body);
  line-height: 1.55;
}
</style>
