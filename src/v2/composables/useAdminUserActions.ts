import { nextTick, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { ActionMenuOption } from '../components/actionMenu'
import type { AdminUserRoutes, KitAdminUser, KitPasswordReset } from '../credentials/admin'
import { requestFailureMessage } from '../api/errors'
import { lastInputModality, returnFocus, returnsQuietly } from '../modality'
import { useConfirmAction } from '../confirm'
import { useToast } from '../toast'
import type { SettingsRowReasons, SettingsUserFlags } from '../settings/types'

export interface AdminUserActionsOptions {
  routes: MaybeRefOrGetter<AdminUserRoutes>
  /** The signed-in admin: their row offers no disable, delete or reset code. */
  currentUserId?: MaybeRefOrGetter<string | number | null | undefined>
  /** Offer Delete: only when the application has a deletion policy. */
  canDelete?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Ask before a reset code is made, with the "Also revoke all API tokens"
   * switch (off): the account is in `resetFor` for `PasswordResetAskModal`,
   * whose `create` goes to `createReset`. Needs backend-kit 2.34.0 or newer
   * and an application with API tokens. Off by default: the code is made at once.
   */
  offerTokenRevocation?: MaybeRefOrGetter<boolean | undefined>
  /** After a change, with the account as the server answered it. */
  changed?: (user: KitAdminUser) => void
  /** After a delete. */
  removed?: (user: KitAdminUser) => void
}

/** A reset code to show once, with whose it is. */
export type AdminPasswordReveal = KitPasswordReset & { username: string }

/** Why your own row's Disable, Enable and Delete are off: backend-kit's words (`OWN_ACCOUNT_REASON`). */
const OWN_ACCOUNT_REASON = 'That’s you: another admin can do this'
/** Why your own row has no reset code: backend-kit's words (`OWN_PASSWORD_RESET_REASON`). */
const OWN_PASSWORD_RESET_REASON = 'Your own password: change it under Account → Change password'
/** The kit's rule for a disabled account's Make admin and reset code when the row sends no flags (backend-kit's `DISABLED_REASON` words; it refuses only the reset code). */
const DISABLED_ACCOUNT_REASON = 'Enable the account first'

/**
 * An account row's ⋮ over backend-kit's `/admin` routes, as
 * `AdminUsersPanel` has it, for a list the application draws itself (a
 * table with search and paging): `menu(user)` is Make admin / Remove
 * admin, Reset password, Disable / Enable and Delete (with `canDelete`),
 * every one always there, as Members' ⋮ is: one that cannot be done is
 * off with its reason under it. The reason is the row's flag's
 * (`can_disable: false` and `reasons.disable`); without flags (a backend
 * before 2.3.0) the kit's own, in backend-kit's words: on your own row no
 * reset code (your password changes under Account → Change password, so a
 * code cannot lock you out) and no disable or delete; a disabled account
 * gets no reset code and is not made an admin. `act(key, user)` runs one,
 * asking first before disabling, deleting or removing your own admin role,
 * and runs none of those your own row has off. A refusal is a toast with
 * the server's words. A reset's code lands in `reset` for
 * `PasswordResetRevealModal` to show once (with `offerTokenRevocation`,
 * `PasswordResetAskModal` asks first); `busy` is the id of the account
 * a request is out for. The ⋮ `act` was called from gets the focus back
 * once the request is answered or the code's dialog is closed, unless
 * something else has it; it must be on again when `busy` clears.
 */
export function useAdminUserActions(options: AdminUserActionsOptions) {
  const toast = useToast()
  const confirm = useConfirmAction()
  const busy = ref<string | null>(null)
  const reset = ref<AdminPasswordReveal | null>(null)
  const resetFor = ref<KitAdminUser | null>(null)

  // The row's ⋮ is off while its request is out, and lets go of the focus. Once
  // the request is answered the ⋮ has it again, or once the dialog showing a
  // reset's code is closed: that one opened over nothing and has nowhere to
  // give it back to. Unless something else has the focus by then.
  let afterReset: (() => void) | null = null
  watch(reset, (shown) => {
    if (shown) return
    afterReset?.()
    afterReset = null
  }, { flush: 'post' })

  /** What gives the focus back to what has it now (the ⋮ just chosen from), ringed or not as `returnsQuietly` has it. */
  function focusReturner(): () => void {
    const from = document.activeElement
    if (!(from instanceof HTMLElement) || from === document.body) return () => {}
    const quiet = returnsQuietly(lastInputModality(), from)
    return () => {
      const active = document.activeElement
      if ((active && active !== document.body) || !from.isConnected) return
      returnFocus(from, quiet && lastInputModality() !== 'keyboard')
    }
  }

  function isSelf(user: Pick<KitAdminUser, 'id'>): boolean {
    const id = toValue(options.currentUserId)
    return id != null && user.id === String(id)
  }

  // Off with its reason. `guard` (your own row) holds whatever the server says: an older backend leaves those
  // flags on. Otherwise the row's flag decides (`can_disable: false` off, `true` on), and `fallback` is the
  // kit's own rule for a row that sends no flag.
  const off = (user: KitAdminUser & SettingsUserFlags, flag: keyof SettingsUserFlags, why: keyof SettingsRowReasons, guard?: string | false, fallback?: string | false) => {
    if (user[flag] === false) return { disabled: true, reason: user.reasons?.[why] || guard || fallback || 'Not allowed' }
    if (guard) return { disabled: true, reason: guard }
    if (user[flag] === true) return {}
    return fallback ? { disabled: true, reason: fallback } : {}
  }

  function menu(user: KitAdminUser & SettingsUserFlags): ActionMenuOption[] {
    const self = isSelf(user)
    const items: ActionMenuOption[] = [
      user.is_admin
        ? { key: 'revoke-admin', label: 'Remove admin', ...off(user, 'can_change_admin', 'change_admin') }
        : { key: 'grant-admin', label: 'Make admin', ...off(user, 'can_change_admin', 'change_admin', false, user.disabled && DISABLED_ACCOUNT_REASON) },
      { key: 'reset', label: 'Reset password', ...off(user, 'can_reset_password', 'reset_password', self && OWN_PASSWORD_RESET_REASON, user.disabled && DISABLED_ACCOUNT_REASON) },
      { type: 'divider', key: 'd1' },
      user.disabled
        ? { key: 'enable', label: 'Enable', ...off(user, 'can_disable', 'disable', self && OWN_ACCOUNT_REASON) }
        : { key: 'disable', label: 'Disable', tone: 'danger', ...off(user, 'can_disable', 'disable', self && OWN_ACCOUNT_REASON) },
    ]
    if (toValue(options.canDelete)) items.push({ key: 'delete', label: 'Delete', tone: 'danger', ...off(user, 'can_delete', 'delete', self && OWN_ACCOUNT_REASON) })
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

  async function makeReset(user: KitAdminUser, revokeApiTokens = false) {
    await run(user, 'Couldn’t create a reset code', async () => {
      const routes = toValue(options.routes)
      const made = await (revokeApiTokens ? routes.passwordReset(user, { revokeApiTokens }) : routes.passwordReset(user))
      resetFor.value = null
      reset.value = { ...made, username: user.username }
    })
  }

  /** Makes the code asked about in `resetFor`; refused, the question stays. */
  async function createReset(revokeApiTokens: boolean) {
    if (resetFor.value) await makeReset(resetFor.value, revokeApiTokens)
  }

  async function act(key: string | number, user: KitAdminUser) {
    const giveBack = focusReturner()
    await perform(key, user)
    if (key === 'reset' && (reset.value || resetFor.value)) {
      afterReset = giveBack
      return
    }
    // The ⋮ is on again with the next render.
    await nextTick()
    giveBack()
  }

  async function perform(key: string | number, user: KitAdminUser) {
    const routes = toValue(options.routes)
    // Off on your own row (the menu says why); an app's own list that asks anyway is told the same.
    if (isSelf(user) && (key === 'disable' || key === 'enable' || key === 'delete')) {
      toast.error(OWN_ACCOUNT_REASON)
      return
    }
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
      // backend-kit ≥ 2.3.0 refuses it too (409 own_password_reset); an older
      // one would issue it, so the page must not ask. Say where to go instead.
      if (isSelf(user)) {
        toast.error(OWN_PASSWORD_RESET_REASON)
        return
      }
      if (toValue(options.offerTokenRevocation)) resetFor.value = user
      else await makeReset(user)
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

  return { busy, reset, resetFor, createReset, isSelf, menu, act }
}

export type AdminUserActions = ReturnType<typeof useAdminUserActions>
