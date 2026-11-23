<template>
  <Modal :show="show" title="Invite generated" :subtitle="subtitleLine" size="compact" @update:show="onShow">
    <FormStack>
      <InlineNotice v-if="shownOnce" tone="warning" title="Copy this code now.">
        It's the only time we'll show it. If you lose it, revoke the invite and make a new one.
      </InlineNotice>

      <div>
        <p class="ik-credential-eyebrow">code</p>
        <div class="ik-credential-box">
          <code class="ik-credential-box__value ik-credential-box__value--code" data-invite-code>{{ code }}</code>
          <Button size="small" variant="primary" :aria-label="`${copyLabel} code`" @click="copyValue(code, copiedCodeText)">{{ copyLabel }}</Button>
        </div>
      </div>

      <div v-if="shareUrl">
        <p class="ik-credential-eyebrow">or send a link</p>
        <div class="ik-credential-box">
          <code class="ik-credential-box__value ik-credential-box__value--link" data-invite-link>{{ shareUrl }}</code>
          <Button size="small" @click="copyValue(shareUrl, copiedLinkText)">{{ copyLinkLabel }}</Button>
        </div>
      </div>

      <InlineNotice tone="info">
        Share this however you like — Signal, paper note, carrier pigeon. It works exactly once.
      </InlineNotice>
    </FormStack>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button size="large" variant="primary" @click="requestClose">{{ doneLabel }}</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// A freshly generated invite in a v2 `Modal`: the code large in the
// monospace beside Copy, the share link (`baseUrl` + `/register?invite=`)
// beside Copy link when there is a base, and an info `InlineNotice`. A copy
// writes the clipboard and says "Invite code copied" / "Invite link copied"
// as a toast. Done, Escape, the × and a click outside emit `close`.
// `shownOnce` (a server that keeps only the code's hash, backend-kit's
// `code_hint`): a warning before the code, as the token's reveal has, that
// this is the only time it is shown.
import { computed, ref } from 'vue'
import { copyWithToast } from '../credentials/clipboard'
import { buildInviteShareUrl, humanExpiry } from '../credentials/format'
import type { InviteRevealMeta } from '../credentials/types'
import Button from './Button.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  code: string
  meta: InviteRevealMeta
  baseUrl?: string
  copyLabel?: string
  copyLinkLabel?: string
  copiedCodeText?: string
  copiedLinkText?: string
  doneLabel?: string
  /** The server keeps no plaintext: warn that the code is not shown again. */
  shownOnce?: boolean
}>(), {
  baseUrl: '',
  copyLabel: 'Copy',
  copyLinkLabel: 'Copy link',
  copiedCodeText: 'Invite code copied',
  copiedLinkText: 'Invite link copied',
  doneLabel: 'Done',
  shownOnce: false,
})

const emit = defineEmits<{ close: [] }>()

const show = ref(true)
const shareUrl = computed(() => buildInviteShareUrl(props.baseUrl, props.code))
const subtitleLine = computed(() => {
  const bits: string[] = []
  if (props.meta.note) bits.push(`for ${props.meta.note}`)
  if (props.meta.expires !== undefined) {
    // The created invite's own expiry, as whole days from now.
    const at = props.meta.expires ? Date.parse(props.meta.expires) : Number.NaN
    if (!props.meta.expires) bits.push('never expires')
    else if (Number.isFinite(at)) bits.push(`expires in ${humanExpiry(`${Math.max(1, Math.round((at - Date.now()) / 86_400_000))}d`)}`)
  } else if (props.meta.expiresIn) {
    bits.push(props.meta.expiresIn === 'never' ? 'never expires' : `expires in ${humanExpiry(props.meta.expiresIn)}`)
  }
  return bits.join(' · ')
})

function copyValue(value: string, copiedText: string) {
  void copyWithToast(value, copiedText)
}

function onShow(value: boolean) {
  if (value) return
  show.value = false
  emit('close')
}
</script>
