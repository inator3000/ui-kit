<template>
  <Card class="ik-admin-users" :aria-busy="loading || undefined">
    <CardHeader :title="title" :hint="users.length ? String(users.length) : ''" :description="subtitle" />
    <Loading v-if="loading && !users.length" compact :label="loadingLabel" />
    <CardEmpty v-else-if="loadError && !users.length">
      {{ loadError }}
      <Button size="small" @click="reload">{{ retryLabel }}</Button>
    </CardEmpty>
    <CardRows v-else>
      <Row v-for="user in users" :key="user.id" :interactive="false" class="ik-admin-user" :data-admin-user="user.username">
        <div class="ik-credential-row__main">
          <span class="ik-admin-user__name" :class="{ 'ik-admin-user__name--disabled': user.disabled }">{{ user.username }}</span>
          <span v-if="user.id === String(currentUserId)" class="ik-admin-user__you">you</span>
        </div>
        <div class="ik-credential-row__meta">
          joined {{ formatCredentialTime(user.created) }} · last seen {{ user.last_seen ? formatCredentialTime(user.last_seen) : 'never' }}
        </div>
        <template #trailing>
          <span class="ik-admin-user__chips">
            <ToneChip v-if="user.is_admin" tone="brand" compact>admin</ToneChip>
            <ToneChip v-if="user.disabled" tone="danger" compact dot>disabled</ToneChip>
          </span>
        </template>
        <template v-if="rowOptions(user).length" #actions>
          <ActionMenu
            :options="rowOptions(user)"
            variant="quiet"
            size="small"
            :aria-label="`Actions for ${user.username}`"
            :disabled="busy === user.id"
            @select="key => onRowAction(key, user)"
          />
        </template>
      </Row>
    </CardRows>
  </Card>

  <Modal v-if="reset" :show="true" size="compact" :mask-closable="false" :title="`Password reset for ${reset.username}`" @update:show="reset = null">
    <FormStack>
      <InlineNotice tone="warning" title="Copy this link now.">
        It's the only time it's shown, and it works once, until {{ formatCredentialTime(reset.expires, 'future') }}. Hand it to {{ reset.username }} privately.
      </InlineNotice>
      <div v-if="resetLink" class="ik-credential-box">
        <code class="ik-credential-box__value" data-reset-link>{{ resetLink }}</code>
        <Button size="small" aria-label="Copy reset link" @click="copyWithToast(resetLink, 'Reset link copied')">Copy</Button>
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
// Settings → Admin → Users, over backend-kit's `/admin` routes
// (`createKitRoutes(...).admin`): a row per account with its name ("you"
// beside the caller's), "joined · last seen" in the monospace, the admin
// and disabled chips at the end, and a ⋮ `ActionMenu`: Make admin / Remove
// admin, Reset password, Disable / Enable, and Delete (red, with
// `canDelete`, which the application turns on only with a deletion policy).
// Disabling, deleting and removing your own admin role ask first. A reset answers a one-time code: the
// dialog shows it once, as a link to `resetPath` on `baseUrl` (the sign-in
// page's origin) and as the bare code, never kept. The server's refusals
// (the last admin, an account that owns data) come back as a toast with
// its message. `changed` carries the account after a change.
import { computed, onMounted, ref } from 'vue'
import type { AdminUserRoutes, KitAdminUser, KitPasswordReset } from '../credentials/admin'
import { requestFailureMessage } from '../api/errors'
import { useConfirmAction } from '../confirm'
import { copyWithToast } from '../credentials/clipboard'
import { formatCredentialTime } from '../credentials/format'
import { useToast } from '../toast'
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import Button from './Button.vue'
import Card from './Card.vue'
import CardEmpty from './CardEmpty.vue'
import CardHeader from './CardHeader.vue'
import CardRows from './CardRows.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Loading from './Loading.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import Row from './Row.vue'
import ToneChip from './ToneChip.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  routes: AdminUserRoutes
  /** The signed-in admin: their row says "you" and offers no disable or delete. */
  currentUserId?: string | number | null
  /** Offer Delete: only when the application has a deletion policy. */
  canDelete?: boolean
  /** The origin of the reset page; empty shows the code alone. */
  baseUrl?: string
  resetPath?: string
  title?: string
  subtitle?: string
  loadingLabel?: string
  retryLabel?: string
}>(), {
  currentUserId: null,
  canDelete: false,
  baseUrl: '',
  resetPath: '/reset-password',
  title: 'Users',
  subtitle: 'Everyone with an account on this instance.',
  loadingLabel: 'Loading users',
  retryLabel: 'Try again',
})

const emit = defineEmits<{ changed: [user: KitAdminUser] }>()

const toast = useToast()
const confirm = useConfirmAction()
const users = ref<KitAdminUser[]>([])
const loading = ref(false)
const loadError = ref('')
const busy = ref<string | null>(null)
const reset = ref<(KitPasswordReset & { username: string }) | null>(null)

const resetLink = computed(() => {
  if (!reset.value || !props.baseUrl) return ''
  const url = new URL(props.resetPath, props.baseUrl)
  url.searchParams.set('code', reset.value.code)
  return url.toString()
})

async function reload() {
  loading.value = true
  loadError.value = ''
  try {
    users.value = await props.routes.users()
  } catch (error) {
    loadError.value = requestFailureMessage(error, 'Couldn’t load users')
  } finally {
    loading.value = false
  }
}

onMounted(reload)

function isSelf(user: KitAdminUser): boolean {
  return props.currentUserId != null && user.id === String(props.currentUserId)
}

function rowOptions(user: KitAdminUser): ActionMenuOption[] {
  const items: ActionMenuOption[] = [
    user.is_admin
      ? { key: 'revoke-admin', label: 'Remove admin' }
      : { key: 'grant-admin', label: 'Make admin', disabled: user.disabled },
  ]
  if (!user.disabled) items.push({ key: 'reset', label: 'Reset password' })
  if (!isSelf(user)) {
    items.push({ type: 'divider', key: 'd1' })
    items.push(user.disabled
      ? { key: 'enable', label: 'Enable' }
      : { key: 'disable', label: 'Disable', tone: 'danger' })
    if (props.canDelete) items.push({ key: 'delete', label: 'Delete', tone: 'danger' })
  }
  return items
}

function replace(updated: KitAdminUser) {
  users.value = users.value.map(user => user.id === updated.id ? updated : user)
  emit('changed', updated)
}

async function run(user: KitAdminUser, failure: string, action: () => Promise<void>) {
  busy.value = user.id
  try {
    await action()
  } catch (error) {
    toast.error(requestFailureMessage(error, failure))
  } finally {
    busy.value = null
  }
}

async function onRowAction(key: string | number, user: KitAdminUser) {
  if (key === 'grant-admin' || key === 'revoke-admin') {
    if (key === 'revoke-admin' && isSelf(user)) {
      const ok = await confirm({
        title: 'Remove your own admin role?',
        content: 'You can no longer manage accounts or registration; another admin has to give the role back.',
        confirmLabel: 'Remove admin',
        tone: 'danger',
      })
      if (!ok) return
    }
    await run(user, 'Couldn’t change the admin role', async () => {
      replace(await props.routes.setAdmin(user, key === 'grant-admin'))
      toast.success(key === 'grant-admin' ? `${user.username} is an admin` : `${user.username} is no longer an admin`)
    })
  } else if (key === 'reset') {
    await run(user, 'Couldn’t create a reset code', async () => {
      reset.value = { ...(await props.routes.passwordReset(user)), username: user.username }
    })
  } else if (key === 'disable') {
    const ok = await confirm({
      title: `Disable ${user.username}?`,
      content: 'They are signed out everywhere, their API tokens stop working and are deleted, and they can’t sign in until you enable the account again.',
      confirmLabel: 'Disable',
      tone: 'danger',
    })
    if (!ok) return
    await run(user, 'Couldn’t disable the account', async () => {
      replace(await props.routes.disable(user))
      toast.success(`${user.username} is disabled`)
    })
  } else if (key === 'enable') {
    await run(user, 'Couldn’t enable the account', async () => {
      replace(await props.routes.enable(user))
      toast.success(`${user.username} can sign in again`)
    })
  } else if (key === 'delete') {
    const ok = await confirm({
      title: `Delete ${user.username}?`,
      content: 'The account is deleted for good. The application refuses while it still owns data.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await run(user, 'Couldn’t delete the account', async () => {
      await props.routes.remove(user)
      users.value = users.value.filter(one => one.id !== user.id)
      toast.success(`${user.username} is deleted`)
    })
  }
}

defineExpose({ reload })
</script>

<style>
.ik-admin-user__name {
  color: var(--color-text-strong);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-admin-user__name--disabled {
  color: var(--color-text-dim);
  text-decoration: line-through;
}

.ik-admin-user__you {
  color: var(--color-text-dim);
  font-family: var(--ik-font-mono);
  font-size: 12px;
}

.ik-admin-user__chips {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
</style>
