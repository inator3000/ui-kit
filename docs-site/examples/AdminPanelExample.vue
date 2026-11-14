<script setup lang="ts">
import { AdminInviteSettings, AdminUsersPanel, InviteList } from '@inator/ui-kit/v2'
import type { KitAdminSettings, KitAdminUser } from '@inator/ui-kit/v2'

// Settings → Instance over a pretend backend-kit `/admin`: in an application
// the routes are `createKitRoutes(api).admin`. The ⋮ makes or removes an
// admin, resets a password (the code shown once, as a link), disables,
// enables or deletes; the last admin is refused with the server's words.
// The settings save on change. The invite below is kept only as a hash:
// its masked code, no Copy, revoked by id.
const users: KitAdminUser[] = [
  { id: 'u1', username: 'misaka', created: '2026-09-01T10:00:00Z', last_seen: new Date().toISOString(), is_admin: true, disabled: false },
  { id: 'u2', username: 'rei', created: '2026-10-02T10:00:00Z', last_seen: '2026-11-10T08:00:00Z', is_admin: false, disabled: false },
  { id: 'u3', username: 'shinji', created: '2026-10-20T10:00:00Z', last_seen: null, is_admin: false, disabled: true },
]
const find = (id: string) => users.find(user => user.id === id)!
const change = (id: string, patch: Partial<KitAdminUser>) => ({ ...Object.assign(find(id), patch) })
const lastAdmin = () => Object.assign(new Error('This is the instance’s last admin; make another account an admin first'), { status: 409 })

const userRoutes = {
  users: async () => users.map(user => ({ ...user })),
  setAdmin: async ({ id }: { id: string }, isAdmin: boolean) => {
    if (!isAdmin && users.filter(user => user.is_admin && !user.disabled).length === 1) throw lastAdmin()
    return change(id, { is_admin: isAdmin })
  },
  disable: async ({ id }: { id: string }) => change(id, { disabled: true }),
  enable: async ({ id }: { id: string }) => change(id, { disabled: false }),
  passwordReset: async () => ({ code: 'Q7mJ2xR9vLp4Tn8KcW3sYb6H', expires: new Date(Date.now() + 86_400_000).toISOString() }),
  remove: async ({ id }: { id: string }) => { users.splice(users.indexOf(find(id)), 1) },
}

let settings: KitAdminSettings = { registration_mode: 'invite', invite_creators: 'admins', invite_default_expires_in: '7d', invite_max_expires_in: '30d' }
const settingsRoutes = {
  settings: async () => ({ ...settings }),
  updateSettings: async (changes: Partial<KitAdminSettings>) => ({ ...(settings = { ...settings, ...changes }) }),
}

const invites = [
  { id: 'i1', code: '', hint: 'K7Q2', note: 'for Asuka', status: 'unused' as const, created: '2026-11-12T09:00:00Z', expires: '2026-11-19T09:00:00Z', redeemed_at: null, redeemed_as: null },
]
</script>

<template>
  <div style="display: grid; gap: 16px">
    <AdminUsersPanel :routes="userRoutes" current-user-id="u1" can-delete base-url="https://things.example.test" />
    <AdminInviteSettings :routes="settingsRoutes" />
    <InviteList :invites="invites" code-prefix="THING" base-url="https://things.example.test" />
  </div>
</template>
