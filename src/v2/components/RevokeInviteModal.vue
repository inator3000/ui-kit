<template>
  <Modal :show="show" title="Revoke invite?" size="narrow" :busy="loading" @update:show="onShow">
    <FormStack>
      <p class="ik-credential-copy">
        <template v-if="invite.code">The code <code>{{ invite.code }}</code></template><template v-else>The code ending in <code>{{ invite.hint || '••••' }}</code></template> will stop working immediately. If someone is mid-signup with it, they'll get an error.
      </p>
      <div class="ik-credential-summary">
        <div class="ik-credential-summary__name">{{ invite.note || 'unassigned' }}</div>
        <div class="ik-credential-summary__info">
          created {{ formatCredentialTime(invite.created) }}<template v-if="invite.expires"> · expires {{ formatCredentialTime(invite.expires, 'future') }}</template>
        </div>
      </div>
    </FormStack>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <template #meta>
          <template v-if="loading">revoking…</template>
          <template v-else>esc to cancel</template>
        </template>
        <Button size="large" :disabled="loading" @click="requestClose">Cancel</Button>
        <Button size="large" variant="primary" tone="danger" :loading="loading" @click="emit('confirm')">Revoke invite</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// Revoke a still-unused invite, in a narrow v2 `Modal`: what stops working
// and for whom, then Cancel and the red Revoke invite. A `Modal`, not a
// `ConfirmDialog`: the request runs with the dialog open (`loading` holds
// it and spins the button) and a refusal leaves it where it was. Cancel,
// Escape, the × and a click outside emit `close`; the button `confirm`.
import { ref } from 'vue'
import { formatCredentialTime } from '../credentials/format'
import type { InviteListItem } from '../credentials/types'
import Button from './Button.vue'
import FormStack from './FormStack.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import '../styles/credential-form.css'

withDefaults(defineProps<{
  invite: InviteListItem
  loading?: boolean
}>(), { loading: false })

const emit = defineEmits<{
  close: []
  confirm: []
}>()

const show = ref(true)

function onShow(value: boolean) {
  if (value) return
  show.value = false
  emit('close')
}
</script>
