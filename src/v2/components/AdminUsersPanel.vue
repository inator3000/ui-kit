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
          <AccountIdentity :name="user.username" :url="user.avatar" :state="user.disabled ? 'disabled' : 'active'" :you="user.id === String(currentUserId)" disabled-label="disabled" />
        </div>
        <div class="ik-credential-row__meta">
          joined {{ formatCredentialTime(user.created) }} · last seen {{ user.last_seen ? formatCredentialTime(user.last_seen) : 'never' }}
        </div>
        <template #trailing>
          <span class="ik-admin-user__chips">
            <ToneChip v-if="user.is_admin" tone="brand" compact>admin</ToneChip>
          </span>
        </template>
        <template v-if="menu(user).length" #actions>
          <ActionMenu
            :options="menu(user)"
            variant="quiet"
            size="small"
            :aria-label="`Actions for ${user.username}`"
            :disabled="busy === user.id"
            @select="key => act(key, user)"
          />
        </template>
      </Row>
    </CardRows>
  </Card>

  <PasswordResetAskModal :user="resetFor" :busy="busy !== null" @close="resetFor = null" @create="createReset" />
  <PasswordResetRevealModal :reset="reset" :base-url="baseUrl" :reset-path="resetPath" @close="reset = null" />
</template>

<script setup lang="ts">
// Settings → Instance → Users, over backend-kit's `/admin` routes
// (`createKitRoutes(...).admin`): a row per account as an `AccountIdentity`
// (its avatar and name, "you" beside the caller's, a disabled one greyed with
// its Disabled chip), "joined · last seen" in the monospace, the admin
// chip at the end, and a ⋮ `ActionMenu`: Make admin / Remove
// admin, Reset password, Disable / Enable, and Delete (red, with
// `canDelete`, which the application turns on only with a deletion policy);
// your own row has only the admin role (your password changes under Account).
// Disabling, deleting and removing your own admin role ask first. A reset answers a one-time code: the
// dialog shows it once, as a link to `resetPath` on `baseUrl` (the sign-in
// page's origin) and as the bare code, never kept. The server's refusals
// (the last admin, an account that owns data) come back as a toast with
// its message. `changed` carries the account after a change.
import { onMounted, ref } from 'vue'
import type { AdminUserRoutes, KitAdminUser } from '../credentials/admin'
import { requestFailureMessage } from '../api/errors'
import { useAdminUserActions } from '../composables/useAdminUserActions'
import AccountIdentity from '../avatars/AccountIdentity.vue'
import { formatCredentialTime } from '../credentials/format'
import ActionMenu from './ActionMenu.vue'
import Button from './Button.vue'
import Card from './Card.vue'
import CardEmpty from './CardEmpty.vue'
import CardHeader from './CardHeader.vue'
import CardRows from './CardRows.vue'
import Loading from './Loading.vue'
import PasswordResetAskModal from './PasswordResetAskModal.vue'
import PasswordResetRevealModal from './PasswordResetRevealModal.vue'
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
  /**
   * A reset asks first, with an "Also revoke all API tokens" switch, off by
   * default. Needs backend-kit 2.34.0 or newer and an application with API
   * tokens.
   */
  offerTokenRevocation?: boolean
  title?: string
  subtitle?: string
  loadingLabel?: string
  retryLabel?: string
}>(), {
  currentUserId: null,
  canDelete: false,
  baseUrl: '',
  resetPath: '/reset-password',
  offerTokenRevocation: false,
  title: 'Users',
  subtitle: 'Everyone with an account on this instance.',
  loadingLabel: 'Loading users',
  retryLabel: 'Try again',
})

const emit = defineEmits<{ changed: [user: KitAdminUser] }>()

const users = ref<KitAdminUser[]>([])
const loading = ref(false)
const loadError = ref('')
// The row menu and what it runs, shared with an application's own users list.
const { busy, reset, resetFor, createReset, menu, act } = useAdminUserActions({
  routes: () => props.routes,
  currentUserId: () => props.currentUserId,
  canDelete: () => props.canDelete,
  offerTokenRevocation: () => props.offerTokenRevocation,
  changed: (updated) => {
    users.value = users.value.map(user => user.id === updated.id ? updated : user)
    emit('changed', updated)
  },
  removed: (gone) => { users.value = users.value.filter(one => one.id !== gone.id) },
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

defineExpose({ reload })
</script>

<style>
.ik-admin-user .ik-credential-row__main .ik-account-identity { color: var(--color-text-strong); font-weight: 600; }

.ik-admin-user__chips {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
</style>
