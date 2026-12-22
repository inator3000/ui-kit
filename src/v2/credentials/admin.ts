// backend-kit's registration and admin answers, typed once for the v2
// components and re-exported by the root `createKitRoutes`.

/** `GET /auth/registration`: what the sign-up page asks for. */
export interface KitRegistration {
  mode: 'invite' | 'open' | 'closed' | 'bootstrap'
  invite_code_prefix: string
}

/** `GET /invites/settings`: what the caller's invite panel may do. */
export interface KitInviteSettings {
  can_create: boolean
}

/** One account as `GET /admin/users` lists it. */
export interface KitAdminUser {
  id: string
  username: string
  created: string | null
  last_seen: string | null
  is_admin: boolean
  disabled: boolean
  /** Their picture: the API's avatar URL (backend-kit `avatars`), where the server sends it; the initials without one. */
  avatar?: string | null
}

/** Registration and invite settings (`/admin/settings`). */
export interface KitAdminSettings {
  registration_mode: 'invite' | 'open' | 'closed'
  invite_creators: 'admins' | 'all'
}

/** A one-time password-reset code: shown to the admin once, stored hashed. */
export interface KitPasswordReset {
  code: string
  expires: string
}

/** The `/admin` account routes `AdminUsersPanel` calls (`createKitRoutes(...).admin`). */
export interface AdminUserRoutes {
  users: () => Promise<KitAdminUser[]>
  disable: (user: Pick<KitAdminUser, 'id'>) => Promise<KitAdminUser>
  enable: (user: Pick<KitAdminUser, 'id'>) => Promise<KitAdminUser>
  setAdmin: (user: Pick<KitAdminUser, 'id'>, isAdmin: boolean) => Promise<KitAdminUser>
  /** With `revokeApiTokens` the account's API tokens go too once the code is used. */
  passwordReset: (user: Pick<KitAdminUser, 'id'>, options?: { revokeApiTokens?: boolean }) => Promise<KitPasswordReset>
  remove: (user: Pick<KitAdminUser, 'id'>) => Promise<unknown>
}

/** The `/admin/settings` routes `AdminInviteSettings` calls. */
export interface AdminSettingsRoutes {
  settings: () => Promise<KitAdminSettings>
  updateSettings: (changes: Partial<KitAdminSettings>) => Promise<KitAdminSettings>
}
