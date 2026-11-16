<template>
  <Modal :show="show" :title="title" size="narrow" :busy="busy" class="ik-join-workspace" @update:show="onShow">
    <Loading v-if="status === 'loading'" label="Reading the invite" />
    <FormStack v-else>
      <p v-if="status === 'open'" class="ik-join-workspace__text">
        <template v-if="invitedBy">{{ invitedBy }} invited you to <strong>{{ workspace }}</strong>.</template>
        <template v-else>You are invited to <strong>{{ workspace }}</strong>.</template>
        Joining switches you to it.
      </p>
      <p v-else-if="status === 'member'" class="ik-join-workspace__text">
        You are a member of <strong>{{ workspace }}</strong> already.
      </p>
      <p v-else class="ik-join-workspace__text">{{ message || 'It has expired, was revoked or has been used. Ask for a new one.' }}</p>
      <InlineNotice v-if="error && status !== 'unavailable'" tone="error">{{ error }}</InlineNotice>
    </FormStack>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <template v-if="status === 'open'">
          <Button size="large" :disabled="busy" @click="requestClose">Decline</Button>
          <Button size="large" variant="primary" :loading="busy" @click="emit('accept')">Accept</Button>
        </template>
        <template v-else-if="status === 'member'">
          <Button size="large" @click="requestClose">Close</Button>
          <Button size="large" variant="primary" @click="emit('open')">Open {{ workspace }}</Button>
        </template>
        <Button v-else size="large" @click="requestClose">Close</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// A workspace invite's link opened signed in: a narrow `Modal` over the
// page the user is on (the link is a `modalRoute`). `status`:
// - `loading` while the invite is read: "Workspace invite", a spinner, Close;
// - `open`: "Join <workspace> as <role>?", who invited, Decline and Accept;
// - `member`: the user is in it already: Close and "Open <workspace>"
//   (`open`: switch to it, there is nothing to join);
// - `unavailable`: an invite expired, revoked or used (`message` instead of
//   the default words), a single Close.
// Accept emits `accept`: the application joins, routes (closing this), then
// makes the workspace the AppScaffold's `activeWorkspace` (in place, no
// reload) and says so in a toast; `busy` holds the dialog while it does, `error` is a
// refusal. Decline, Close, Escape, the × and a click outside emit `decline`
// and `update:show` false.
import { computed } from 'vue'
import Button from './Button.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Loading from './Loading.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'

export type JoinWorkspaceStatus = 'loading' | 'open' | 'member' | 'unavailable'

const props = withDefaults(defineProps<{
  show: boolean
  status?: JoinWorkspaceStatus
  /** The workspace's name. */
  workspace?: string
  /** The role the invite gives, as the user reads it ("editor"). */
  role?: string
  /** Who made the invite. */
  invitedBy?: string
  /** An unavailable invite's words, instead of the default. */
  message?: string
  /** Joining: the buttons wait, nothing closes it. */
  busy?: boolean
  /** Why joining failed. */
  error?: string
}>(), { status: 'open', workspace: '', role: '', invitedBy: '', message: '', busy: false, error: '' })

const emit = defineEmits<{
  'update:show': [value: boolean]
  accept: []
  open: []
  decline: []
}>()

const title = computed(() => {
  if (props.status === 'open') return props.role ? `Join ${props.workspace} as ${props.role}?` : `Join ${props.workspace}?`
  if (props.status === 'member') return `Already in ${props.workspace}`
  if (props.status === 'unavailable') return 'This invite can’t be used'
  return 'Workspace invite'
})

function onShow(value: boolean) {
  if (value) return
  emit('update:show', false)
  emit('decline')
}
</script>

<style>
.ik-join-workspace__text {
  margin: 0;
  line-height: 1.5;
}
</style>
