import { ref, toValue, type MaybeRefOrGetter } from 'vue'
import type { ActionMenuOption } from '../components/actionMenu'
import type { AdminUserRoutes, KitAdminUser, KitPasswordReset } from '../credentials/admin'
import { requestFailureMessage } from '../api/errors'
import { useConfirmAction } from '../confirm'
import { useToast } from '../toast'
import type { SettingsRowReasons, SettingsUserFlags } from '../settings/types'

export interface AdminUserActionsOptions {
  routes: MaybeRefOrGetter<AdminUserRoutes>
  /** The signed-in admin: their row offers no disable, delete or reset code. */
  currentUserId?: MaybeRefOrGetter<string | number | null | undefined>
  /** Offer Delete: only when the application has a deletion policy. */
  canDelete?: MaybeRefOrGetter<boolean | undefined>
  /** After a change, with the account as the server answered it. */
  changed?: (user: KitAdminUser) => void
  /** After a delete. */
  removed?: (user: KitAdminUser) => void
}

/** A reset code to show once, with whose it is. */
export type AdminPasswordReveal = KitPasswordReset & { username: string }

/**
 * An account row's ⋮ over backend-kit's `/admin` routes, as
 * `AdminUsersPanel` has it, for a list the application draws itself (a
 * table with search and paging): `menu(user)` is Make admin / Remove
 * admin, Reset password, Disable / Enable and Delete (with `canDelete`),
 * none but the first on your own row (your own password changes under
 * Account → Change password, so a reset code cannot lock you out), and any
 * the row's flags switch off
 * (`can_disable: false`, its reason under it); `act(key, user)` runs one, asking
 * first before disabling, deleting or removing your own admin role. A
 * refusal is a toast with the server's words. A reset's code lands in
 * `reset` for `PasswordResetRevealModal` to show once; `busy` is the id of
 * the account a request is out for.
 */
export function useAdminUserActions(options: AdminUserActionsOptions) {
  const toast = useToast()
  const confirm = useConfirmAction()
  const busy = ref<string | null>(null)
  const reset = ref<AdminPasswordReveal | null>(null)

  function isSelf(user: Pick<KitAdminUser, 'id'>): boolean {
    const id = toValue(options.currentUserId)
    return id != null && user.id === String(id)
  }

  // A row's flag from the server (`can_disable: false`): its action is off, with its reason.
  const off = (user: KitAdminUser & SettingsUserFlags, flag: keyof SettingsUserFlags, why: keyof SettingsRowReasons) =>
    (user[flag] === false ? { disabled: true, reason: user.reasons?.[why] ?? 'Not allowed' } : {})

  function menu(user: KitAdminUser & SettingsUserFlags): ActionMenuOption[] {
    const items: ActionMenuOption[] = [
      user.is_admin
        ? { key: 'revoke-admin', label: 'Remove admin', ...off(user, 'can_change_admin', 'change_admin') }
        : { key: 'grant-admin', label: 'Make admin', disabled: user.disabled, ...off(user, 'can_change_admin', 'change_admin') },
    ]
    if (!user.disabled && !isSelf(user)) items.push({ key: 'reset', label: 'Reset password', ...off(user, 'can_reset_password', 'reset_password') })
    if (!isSelf(user)) {
      items.push({ type: 'divider', key: 'd1' })
      items.push(user.disabled
        ? { key: 'enable', label: 'Enable', ...off(user, 'can_disable', 'disable') }
        : { key: 'disable', label: 'Disable', tone: 'danger', ...off(user, 'can_disable', 'disable') })
      if (toValue(options.canDelete)) items.push({ key: 'delete', label: 'Delete', tone: 'danger', ...off(user, 'can_delete', 'delete') })
    }
    return items
  }

  function replace(updated: KitAdminUser) {
    options.changed?.(updated)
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

  async function act(key: string | number, user: KitAdminUser) {
    const routes = toValue(options.routes)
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
        replace(await routes.setAdmin(user, key === 'grant-admin'))
        toast.success(key === 'grant-admin' ? `${user.username} is an admin` : `${user.username} is no longer an admin`)
      })
    } else if (key === 'reset') {
      // backend-kit ≥ 2.2.1 refuses it too (409 own_password_reset); an older
      // one would issue it, so the page must not ask. Say where to go instead.
      if (isSelf(user)) {
        toast.error('Change your own password under Account → Change password')
        return
      }
      await run(user, 'Couldn’t create a reset code', async () => {
        reset.value = { ...(await routes.passwordReset(user)), username: user.username }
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
        replace(await routes.disable(user))
        toast.success(`${user.username} is disabled`)
      })
    } else if (key === 'enable') {
      await run(user, 'Couldn’t enable the account', async () => {
        replace(await routes.enable(user))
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
        await routes.remove(user)
        options.removed?.(user)
        toast.success(`${user.username} is deleted`)
      })
    }
  }

  return { busy, reset, isSelf, menu, act }
}

export type AdminUserActions = ReturnType<typeof useAdminUserActions>
