<template>
  <Modal :show="show" size="compact" :mask-closable="false" @update:show="onShow">
    <template #title>
      <span class="ik-token-reveal__title">
        <span>Token created</span>
        <TokenStatusChip status="active" />
      </span>
    </template>
    <template #subtitle>
      {{ meta.name }}<template v-if="meta.expires"> · expires {{ meta.expires }}</template>
    </template>

    <FormStack>
      <InlineNotice tone="warning" title="Copy this token now.">
        It's the only time we'll show it. If you lose it, revoke it and create a new one.
      </InlineNotice>

      <div class="ik-credential-box">
        <code class="ik-credential-box__value" data-token>{{ token }}</code>
        <Button size="small" :aria-label="`${copyLabel} token`" @click="copyToken">{{ copyLabel }}</Button>
      </div>

      <div class="ik-credential-snippet">
        <p class="ik-credential-eyebrow">quick start</p>
        <slot name="quickStart">
          <pre class="ik-credential-code">{{ quickStartSnippet }}</pre>
        </slot>
      </div>
    </FormStack>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button size="large" variant="primary" @click="requestClose">{{ doneLabel }}</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// The one time a new token is shown, in a v2 `Modal` that a click outside
// does not close (Escape and the × do): a warning `InlineNotice`, the token
// in the monospace beside Copy (the clipboard, and "Token copied" as a
// toast; a refused write says so), and a quick-start snippet (`#quickStart`
// for the application's own). Done closes it; the owner clears the reveal
// on `close`, as the root's did.
import { computed, ref } from 'vue'
import { copyWithToast } from '../credentials/clipboard'
import { normalizeCredentialBaseUrl } from '../credentials/format'
import type { TokenRevealMeta } from '../credentials/types'
import Button from './Button.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import TokenStatusChip from './TokenStatusChip.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  token: string
  meta: TokenRevealMeta
  /** The API's origin for the quick-start line; the page's own without it. */
  baseUrl?: string
  copyLabel?: string
  copiedText?: string
  doneLabel?: string
}>(), {
  baseUrl: '',
  copyLabel: 'Copy',
  copiedText: 'Token copied',
  doneLabel: 'I’ve saved it — done',
})

const emit = defineEmits<{ close: [] }>()

defineSlots<{
  /** The snippet under "quick start", instead of the curl line. */
  quickStart?(): unknown
}>()

const show = ref(true)
const resolvedBaseUrl = computed(() => {
  const override = props.baseUrl.trim()
  if (override) return normalizeCredentialBaseUrl(override)
  if (typeof window !== 'undefined' && window.location.origin) return normalizeCredentialBaseUrl(window.location.origin)
  return ''
})
const quickStartSnippet = computed(() => `curl ${resolvedBaseUrl.value}/api/example \\\n  -H "X-API-Token: ${props.token}"`)

function copyToken() {
  void copyWithToast(props.token, props.copiedText)
}

function onShow(value: boolean) {
  if (value) return
  show.value = false
  emit('close')
}
</script>

<style>
.ik-token-reveal__title {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
</style>
