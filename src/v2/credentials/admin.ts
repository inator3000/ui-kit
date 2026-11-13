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
  default_expires_in: string
  max_expires_in: string | null
}

/** One account as `GET /admin/users` lists it. */
export interface KitAdminUser {
  id: string
  username: string
  created: string | null
  last_seen: string | null
  is_admin: boolean
  disabled: boolean
}

/** Registration and invite settings (`/admin/settings`). */
export interface KitAdminSettings {
  registration_mode: 'invite' | 'open' | 'closed'
  invite_creators: 'admins' | 'all'
  invite_default_expires_in: string
  invite_max_expires_in: string | null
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
  passwordReset: (user: Pick<KitAdminUser, 'id'>) => Promise<KitPasswordReset>
  remove: (user: Pick<KitAdminUser, 'id'>) => Promise<unknown>
}

/** The `/admin/settings` routes `AdminInviteSettings` calls. */
export interface AdminSettingsRoutes {
  settings: () => Promise<KitAdminSettings>
  updateSettings: (changes: Partial<Omit<KitAdminSettings, 'invite_max_expires_in'>>) => Promise<KitAdminSettings>
}
