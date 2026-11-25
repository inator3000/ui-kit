<template>
  <div class="ik-settings-general">
    <SettingsHeadParts :title="title">
      <template #description>How {{ workspace.name }} is set up, and leaving it.</template>
    </SettingsHeadParts>
    <SettingsGroup :title="workspace.name">
      <SettingsRow v-if="avatar" label="Picture" :description="canChangeAvatar ? 'A square picture in place of the initials, in the switcher and the account menu.' : reasons.avatar ?? 'Owners and editors can change it.'">
        <template #icon><WorkspaceAvatar :name="workspace.name" :url="avatarUrl" :size="34" tone="brand" /></template>
        <AvatarField v-if="canChangeAvatar" :upload="avatar" :url="avatarUrl" kind="workspace" @changed="url => emit('avatarChanged', url)" />
      </SettingsRow>
      <SettingsRow label="Name" :description="canRename ? 'Shown in the switcher, the account menu and to every member.' : reasons.rename ?? 'You can’t rename it.'" :control-id="`${uid}-name`">
        <form class="ik-settings-general__inline" @submit.prevent="saveName">
          <TextInput :id="`${uid}-name`" v-model="draft" :maxlength="80" :disabled="!canRename" :title="canRename ? undefined : reasons.rename" />
          <Button v-if="canRename && draft.trim() !== workspace.name" type="submit" size="small" variant="primary" :disabled="!draft.trim() || saving">Save</Button>
        </form>
      </SettingsRow>
      <!-- The application's own rows (a default currency, the contents): after Name, in the same group. -->
      <slot name="rows" :workspace="workspace" />
    </SettingsGroup>
    <!-- The application's own groups (`SettingsGroup`s, each framed under its heading), before the danger zone. -->
    <slot name="groups" :workspace="workspace" />
    <SettingsDangerZone v-if="leave || remove || $slots.danger">
      <SettingsRow v-if="leave" label="Leave workspace" :description="canLeave ? 'You lose access until an owner invites you again.' : reasons.leave ?? 'You can’t leave it.'">
        <Button size="small" variant="quiet" tone="danger" :disabled="!canLeave" :title="canLeave ? undefined : reasons.leave" @click="drop('leave')">Leave workspace</Button>
      </SettingsRow>
      <SettingsRow v-if="remove" label="Delete workspace" :description="canDelete ? 'Its contents are deleted for good.' : reasons.delete ?? 'You can’t delete it.'">
        <Button size="small" variant="quiet" tone="danger" :disabled="!canDelete" :title="canDelete ? undefined : reasons.delete" @click="drop('delete')">Delete workspace</Button>
      </SettingsRow>
      <slot name="danger" :workspace="workspace" />
    </SettingsDangerZone>
  </div>
</template>

<script setup lang="ts">
// Settings → Workspace → General for the workspace in use: its picture
// with `avatar` (a `useAvatarUpload({ path: () => workspaceAvatarPath(id) })`;
// `avatarUrl` the workspace's `avatar`, a rounded square, initials without
// one; upload, change and remove only with `canChangeAvatar`, otherwise the
// picture and `reasons.avatar`; `avatarChanged` says the new URL or `null`),
// its name (Save when it changed), then the application's own rows (`#rows`: a default
// currency), then its own groups (`#groups`: `SettingsGroup`s, each in a
// frame under its heading), then the danger zone: Leave and Delete when the
// application passes `leave` / `remove`, each off with its reason by
// `canLeave` / `canDelete`, and its own (`#danger`). The page asks before
// leaving or deleting and says what happened; what is allowed is the
// server's (`canRename`, `canLeave`, `canDelete`, `reasons`). The Leave
// question says what else leaving ends after its own sentence
// (`leaveConsequences`: the application's API tokens that act there).
import { ref, useId, watch } from 'vue'
import { requestFailureMessage } from '../api/errors'
import { useConfirmAction } from '../confirm'
import type { SettingsWorkspace } from './settingsDialog'
import { useToast } from '../toast'
import AvatarField from '../avatars/AvatarField.vue'
import WorkspaceAvatar from '../avatars/WorkspaceAvatar.vue'
import type { AvatarUpload } from '../avatars/avatars'
import Button from './Button.vue'
import SettingsDangerZone from './SettingsDangerZone.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsHeadParts from './SettingsHeadParts.vue'
import SettingsRow from './SettingsRow.vue'
import TextInput from './TextInput.vue'
import '../styles/settings-list.css'

const props = withDefaults(defineProps<{
  workspace: SettingsWorkspace
  rename: (name: string) => Promise<unknown>
  leave?: () => Promise<unknown>
  remove?: () => Promise<unknown>
  canRename?: boolean
  canLeave?: boolean
  canDelete?: boolean
  reasons?: Partial<Record<'rename' | 'leave' | 'delete' | 'avatar', string>>
  /** What else leaving ends, each a sentence the Leave question says after its own ("API tokens that act in Home stop working."). */
  leaveConsequences?: readonly string[]
  title?: string
  /** Upload and remove the workspace's picture (`useAvatarUpload({ path: () => workspaceAvatarPath(id) })`, a getter: the workspace in use); without it there is no Picture row. */
  avatar?: AvatarUpload
  /** The workspace's picture URL (its `avatar` in `/auth/me` or `/workspaces`); `null` without one. */
  avatarUrl?: string | null
  /** Whether the caller may change it (owners and editors); otherwise the row shows it and `reasons.avatar`. */
  canChangeAvatar?: boolean
}>(), { leave: undefined, remove: undefined, canRename: true, canLeave: true, canDelete: true, reasons: () => ({}), leaveConsequences: () => [], title: 'General', avatar: undefined, avatarUrl: null, canChangeAvatar: true })
const emit = defineEmits<{ avatarChanged: [url: string | null] }>()

const uid = useId()
const toast = useToast()
const confirm = useConfirmAction()
const draft = ref(props.workspace.name)
const saving = ref(false)
watch(() => [props.workspace.id, props.workspace.name], () => { draft.value = props.workspace.name })

async function saveName() {
  const name = draft.value.trim()
  if (!name || name === props.workspace.name) return
  saving.value = true
  try {
    await props.rename(name)
    toast.success('Workspace renamed')
  } catch (error) {
    toast.error(requestFailureMessage(error, 'Couldn’t rename the workspace'))
  } finally {
    saving.value = false
  }
}

async function drop(kind: 'leave' | 'delete') {
  const name = props.workspace.name
  const ok = await confirm(kind === 'delete'
    ? { title: `Delete ${name}?`, content: 'Everything in it is deleted for good.', confirmLabel: 'Delete workspace', tone: 'danger' }
    : { title: `Leave ${name}?`, content: ['You lose access until an owner invites you again.', ...props.leaveConsequences].join(' '), confirmLabel: 'Leave', tone: 'danger' })
  if (!ok) return
  try {
    await (kind === 'delete' ? props.remove : props.leave)?.()
    toast.success(kind === 'delete' ? `${name} deleted` : `You left ${name}`)
  } catch (error) {
    toast.error(requestFailureMessage(error, kind === 'delete' ? 'Couldn’t delete the workspace' : 'Couldn’t leave the workspace'))
  }
}
</script>

