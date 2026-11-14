<template>
  <Modal v-if="reset" :show="true" size="compact" :mask-closable="false" :title="`Password reset for ${reset.username}`" @update:show="emit('close')">
    <FormStack>
      <InlineNotice tone="warning" title="Copy this link now.">
        It's the only time it's shown, and it works once, until {{ formatCredentialTime(reset.expires, 'future') }}. Hand it to {{ reset.username }} privately.
      </InlineNotice>
      <div v-if="link" class="ik-credential-box">
        <code class="ik-credential-box__value" data-reset-link>{{ link }}</code>
        <Button size="small" aria-label="Copy reset link" @click="copyWithToast(link, 'Reset link copied')">Copy</Button>
      </div>
      <div class="ik-credential-box">
        <code class="ik-credential-box__value" data-reset-code>{{ reset.code }}</code>
        <Button size="small" aria-label="Copy reset code" @click="copyWithToast(reset.code, 'Reset code copied')">Copy</Button>
      </div>
    </FormStack>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button size="large" variant="primary" @click="requestClose">Done</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// A one-time password-reset code, shown once (`useAdminUserActions`'s
// `reset`, or AdminUsersPanel's own): a link to `resetPath` on `baseUrl`
// (the sign-in page's origin) and the bare code, each with Copy. Nothing
// is kept: `close` asks the owner to drop it.
import { computed } from 'vue'
import type { AdminPasswordReveal } from '../composables/useAdminUserActions'
import { copyWithToast } from '../credentials/clipboard'
import { formatCredentialTime } from '../credentials/format'
import Button from './Button.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  reset: AdminPasswordReveal | null
  /** The origin of the reset page; empty shows the code alone. */
  baseUrl?: string
  resetPath?: string
}>(), { baseUrl: '', resetPath: '/reset-password' })
const emit = defineEmits<{ close: [] }>()

const link = computed(() => {
  if (!props.reset || !props.baseUrl) return ''
  const url = new URL(props.resetPath, props.baseUrl)
  url.searchParams.set('code', props.reset.code)
  return url.toString()
})
</script>
