<template>
  <SettingsHeadParts :title="title">
    <template #actions>
      <SettingsGroupAction @click="inviting = true">+ Invite member</SettingsGroupAction>
    </template>
    <template #description>Links that let an account here join {{ workspaceName }}, once each.</template>
  </SettingsHeadParts>
  <InlineNotice v-if="loadError && !invites" tone="error">
    {{ loadError }}
    <template #actions>
      <Button size="small" @click="load">Try again</Button>
    </template>
  </InlineNotice>
  <Loading v-else-if="!invites" label="Loading the invites" />
  <SettingsGroup v-else-if="!invites.length" title="Pending" :count="0">
    <template #empty>No pending invites. A new one is a link you send.</template>
  </SettingsGroup>
  <SettingsGroup v-else title="Pending" :count="invites.length">
    <SettingsRow v-for="invite in invites" :key="invite.id" :label="inviteName(invite)">
      <template #label>
        <AccountIdentity :name="inviteName(invite)" state="pending" :state-chip="false" />
      </template>
      <template #meta>
        {{ WORKSPACE_ROLE_LABELS[invite.role].toLowerCase() }}
        · made {{ ago(invite.created_at) }}
        · expires {{ fullDate(invite.expires_at) }}
      </template>
      <Button size="small" variant="quiet" tone="danger" :loading="busy === invite.id" @click="revoke(invite)">Revoke</Button>
    </SettingsRow>
  </SettingsGroup>
  <WorkspaceInviteDialog
    v-model:show="inviting"
    :workspace-name="workspaceName"
    :create="input => routes.createInvite(workspaceId, input)"
    :role-hints="roleHints"
    :link-for="linkFor"
    @created="load"
  />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import type { KitWorkspaceInvite, KitWorkspaceRole, KitWorkspaceRoutes } from '../../api/kit-routes'
import { requestFailureMessage } from '../api/errors'
import AccountIdentity from '../avatars/AccountIdentity.vue'
import Button from '../components/Button.vue'
import InlineNotice from '../components/InlineNotice.vue'
import Loading from '../components/Loading.vue'
import SettingsGroup from '../components/SettingsGroup.vue'
import SettingsGroupAction from '../components/SettingsGroupAction.vue'
import SettingsHeadParts from '../components/SettingsHeadParts.vue'
import SettingsRow from '../components/SettingsRow.vue'
import { useConfirmAction } from '../confirm'
import { ago, fullDate } from '../settings/when'
import { useToast } from '../toast'
import WorkspaceInviteDialog from './WorkspaceInviteDialog.vue'
import { WORKSPACE_ROLE_LABELS, workspaceInviteLink } from './workspaces'

// Settings → Workspace → Member invites, for an owner: the workspace's pending
// invite links (backend-kit `GET /workspaces/{id}`'s `invites`), each revoked
// after a question, and "+ Invite member" (`WorkspaceInviteDialog`).
const props = withDefaults(defineProps<{
  routes: Pick<KitWorkspaceRoutes, 'detail' | 'createInvite' | 'revokeInvite'>
  workspaceId: string
  workspaceName: string
  title?: string
  roleHints?: Partial<Record<KitWorkspaceRole, string>>
  linkFor?: (code: string) => string
}>(), { title: 'Member invites', roleHints: () => ({}), linkFor: (code: string) => workspaceInviteLink(code) })
const toast = useToast()
const confirmAction = useConfirmAction()

const invites = ref<KitWorkspaceInvite[] | null>(null)
const loadError = ref('')
const inviting = ref(false)
const busy = ref<string | null>(null)
const inviteName = (invite: KitWorkspaceInvite) => invite.note || `${WORKSPACE_ROLE_LABELS[invite.role]} invite`

async function load() {
  const id = props.workspaceId
  loadError.value = ''
  try {
    const detail = await props.routes.detail(id)
    if (id === props.workspaceId) invites.value = detail.invites
  } catch (error) {
    if (id === props.workspaceId) loadError.value = requestFailureMessage(error, 'The invites could not be loaded')
  }
}
watch(() => props.workspaceId, () => {
  invites.value = null
  void load()
}, { immediate: true })

async function revoke(invite: KitWorkspaceInvite) {
  const yes = await confirmAction({
    title: 'Revoke this invite?',
    content: 'Its link stops working. You can invite them again with a new one.',
    confirmLabel: 'Revoke invite',
    tone: 'danger',
  })
  if (!yes) return
  busy.value = invite.id
  try {
    await props.routes.revokeInvite(props.workspaceId, invite.id)
    toast.success('Invite revoked')
    await load()
  } catch (error) {
    toast.error(requestFailureMessage(error, 'The invite could not be revoked'))
  } finally {
    busy.value = null
  }
}
</script>
