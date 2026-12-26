<template>
  <Modal :show="show" :title="link ? 'Invite link' : `Invite to ${workspaceName}`" size="compact" :busy="busy" :dirty="dirty" @update:show="value => emit('update:show', value)">
    <FormStack v-if="link">
      <p class="ik-workspace-invite__text">
        Send this link to the person you invite. Signed in to their account, they open it to join
        {{ workspaceName }}. Someone without an account may need an account code from this server's
        admin first. The link is shown only now.
      </p>
      <Field label="Link">
        <TextInput :model-value="link" readonly mono aria-label="Invite link" />
      </Field>
    </FormStack>
    <form v-else @submit.prevent="create">
      <FormStack>
        <Field label="Role" :hint="hints[role]">
          <Select v-model="role" :options="roleOptions" aria-label="Role" />
        </Field>
        <Field label="Expires after">
          <Select v-model="days" :options="dayOptions" aria-label="Expires after" />
        </Field>
        <Field label="Note" optional hint="Who it is for: only owners see it.">
          <TextInput v-model="note" :maxlength="128" aria-label="Note" />
        </Field>
        <InlineNotice v-if="failure" tone="error">{{ failure }}</InlineNotice>
      </FormStack>
    </form>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <template v-if="link">
          <Button @click="copy">Copy link</Button>
          <Button variant="primary" @click="requestClose">Done</Button>
        </template>
        <template v-else>
          <Button :disabled="busy" @click="requestClose">Cancel</Button>
          <Button variant="primary" :loading="busy" @click="create">Create link</Button>
        </template>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { KitWorkspaceInviteInput, KitWorkspaceInviteRole, KitWorkspaceRole } from './types'
import { requestFailureMessage } from '../api/errors'
import { useToast } from '../toast'
import Button from '../components/Button.vue'
import Field from '../components/Field.vue'
import FormStack from '../components/FormStack.vue'
import InlineNotice from '../components/InlineNotice.vue'
import Modal from '../components/Modal.vue'
import ModalFooter from '../components/ModalFooter.vue'
import Select from '../components/Select.vue'
import TextInput from '../components/TextInput.vue'
import {
  WORKSPACE_INVITE_DAYS,
  WORKSPACE_INVITE_ROLES,
  WORKSPACE_ROLE_HINTS,
  WORKSPACE_ROLE_LABELS,
  workspaceInviteLink,
} from './workspaces'

// An invite link for one workspace (backend-kit `POST
// /workspaces/{id}/invites`): a role (editor or viewer), how long it lasts
// and a note; the link is shown once, with Copy. `created` lets a list of
// pending invites read itself again.
const props = withDefaults(defineProps<{
  show: boolean
  workspaceName: string
  create: (input: KitWorkspaceInviteInput) => Promise<{ code: string }>
  /** The application's words for what a role may do there. */
  roleHints?: Partial<Record<KitWorkspaceRole, string>>
  /** The link a code makes; `/join/<code>` on this origin by default. */
  linkFor?: (code: string) => string
}>(), { roleHints: () => ({}), linkFor: (code: string) => workspaceInviteLink(code) })
const emit = defineEmits<{ 'update:show': [show: boolean], created: [] }>()
const toast = useToast()

const hints = computed(() => ({ ...WORKSPACE_ROLE_HINTS, ...props.roleHints }))
const roleOptions = WORKSPACE_INVITE_ROLES.map(value => ({ label: WORKSPACE_ROLE_LABELS[value], value }))
const dayOptions = WORKSPACE_INVITE_DAYS.map(value => ({ label: value === 1 ? '1 day' : `${value} days`, value }))

const role = ref<KitWorkspaceInviteRole>('editor')
const days = ref(7)
const note = ref('')
const busy = ref(false)
const failure = ref('')
const link = ref('')
// Once the link is made there is nothing left to lose but the link, which the dialog says.
const dirty = computed(() => !link.value && (role.value !== 'editor' || days.value !== 7 || !!note.value.trim()))
watch(() => props.show, (open) => {
  if (!open) return
  role.value = 'editor'
  days.value = 7
  note.value = ''
  failure.value = ''
  link.value = ''
})

async function create() {
  if (busy.value) return
  busy.value = true
  failure.value = ''
  try {
    const invite = await props.create({ role: role.value, expires_in_days: days.value, note: note.value.trim() || null })
    link.value = props.linkFor(invite.code)
    emit('created')
  } catch (error) {
    failure.value = requestFailureMessage(error, 'The invite could not be made')
  } finally {
    busy.value = false
  }
}

async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
    toast.success('Invite link copied')
  } catch {
    toast.error('Copy the link by hand: the browser did not allow it')
  }
}
</script>

<style>
.ik-workspace-invite__text {
  margin: 0;
  color: var(--color-text-muted);
  line-height: 1.5;
}
</style>
