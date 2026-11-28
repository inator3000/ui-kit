<template>
  <JoinWorkspaceDialog
    :show="!!code"
    :status="status"
    :workspace="invite?.workspace_name"
    :role="invite ? WORKSPACE_ROLE_LABELS[invite.role].toLowerCase() : ''"
    :invited-by="invite?.invited_by ?? ''"
    :message="message"
    :busy="joining"
    :error="joinError"
    @accept="accept"
    @open="open"
    @decline="emit('close')"
  />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { ApiError } from '../api/error'
import type { KitWorkspaceInvitePreview, KitWorkspaceRoutes } from './types'
import { requestFailureMessage } from '../api/errors'
import JoinWorkspaceDialog, { type JoinWorkspaceStatus } from '../components/JoinWorkspaceDialog.vue'
import { useToast } from '../toast'
import { WORKSPACE_ROLE_LABELS } from './workspaces'

// A workspace invite's link (`/join/<code>`) opened signed in: reads what the
// invite offers (backend-kit `GET /workspace-invites/{code}`), joins on Accept
// (`POST …/accept`), reads the account's workspaces again (`refresh`) and
// switches to it (`switchTo`, `switchWorkspace`). An invite to a workspace the
// account is in already offers to open it. Decline, Close and a switch that
// did not happen leave it to the application to close (`close`).
const props = defineProps<{
  /** The invite's code; empty: closed. */
  code: string
  routes: Pick<KitWorkspaceRoutes, 'invite' | 'acceptInvite'>
  /** The account's workspaces as the application knows them now. */
  workspaces: readonly { id: string | number, name: string }[]
  /** Reads the account's workspaces again (`/auth/me`). */
  refresh: () => Promise<unknown>
  /** Works in the workspace; false: it did not switch (a page kept the user). */
  switchTo: (id: string) => Promise<boolean>
}>()
const emit = defineEmits<{ close: [] }>()
const toast = useToast()

const invite = ref<KitWorkspaceInvitePreview | null>(null)
const status = ref<JoinWorkspaceStatus>('loading')
const message = ref('')
const joining = ref(false)
const joined = ref<string | null>(null)
const joinError = ref('')

watch(() => props.code, async (next) => {
  if (!next) return
  invite.value = null
  joined.value = null
  joining.value = false
  status.value = 'loading'
  message.value = ''
  joinError.value = ''
  try {
    const preview = await props.routes.invite(next)
    if (props.code !== next) return
    invite.value = preview
    status.value = preview.already_member ? 'member' : 'open'
  } catch (error) {
    if (props.code !== next) return
    status.value = 'unavailable'
    message.value = error instanceof ApiError && error.status === 404
      ? ''
      : requestFailureMessage(error, 'This invite could not be read. Try again later.')
  }
}, { immediate: true })

const known = (id: string) => props.workspaces.some(one => String(one.id) === id)

async function open() {
  joinError.value = ''
  let id = joined.value
  if (id && !known(id)) {
    await props.refresh().catch(() => undefined)
    if (!known(id)) {
      joinError.value = 'Your workspaces could not be loaded. Try again.'
      return
    }
  }
  if (!id) {
    // Already a member: the preview names the workspace, not its id. Names are not
    // unique and the list may be stale (joined in another tab): read it again once.
    id = sameName()
    if (!id) {
      await props.refresh().catch(() => undefined)
      id = sameName()
    }
    if (!id) {
      joinError.value = `Open ${invite.value?.workspace_name ?? 'it'} from the workspace switcher.`
      return
    }
  }
  if (!(await props.switchTo(id))) emit('close')
}

function sameName(): string | null {
  const same = props.workspaces.filter(one => one.name === invite.value?.workspace_name)
  return same.length === 1 && same[0] ? String(same[0].id) : null
}

async function accept() {
  const code = props.code
  if (!invite.value || joining.value || !code) return
  joining.value = true
  let staysOpen = true
  joinError.value = ''
  try {
    let workspace: { id: string, name: string }
    try {
      workspace = await props.routes.acceptInvite(code)
    } catch (error) {
      joinError.value = requestFailureMessage(error, 'You could not join the workspace')
      return
    }
    joined.value = String(workspace.id)
    try {
      await props.refresh()
    } catch {
      status.value = 'member'
      joinError.value = `You joined ${workspace.name}, but your workspaces could not be loaded. Open it to try again.`
      return
    }
    toast.success(`You joined ${workspace.name}`)
    if (await props.switchTo(String(workspace.id))) staysOpen = false
    else status.value = 'member'
  } finally {
    if (staysOpen) joining.value = false
  }
}
</script>
