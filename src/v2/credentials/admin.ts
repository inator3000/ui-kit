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

/** An invite lifetime (`'7d'`, `'1y'`, `'never'`) in days; NaN for anything else. */
export function lifetimeDays(value: string): number {
  if (value === 'never') return Number.POSITIVE_INFINITY
  const match = /^(\d+)([dy])$/.exec(value)
  if (!match) return Number.NaN
  return Number(match[1]) * (match[2] === 'y' ? 365 : 1)
}

/** `'7d'` → "7 days", `'1y'` → "1 year", `'never'` → "Never"; anything else as it is. */
export function lifetimeLabel(value: string): string {
  if (value === 'never') return 'Never'
  const match = /^(\d+)([dy])$/.exec(value)
  if (!match) return value
  const count = Number(match[1])
  return `${count} ${match[2] === 'y' ? 'year' : 'day'}${count === 1 ? '' : 's'}`
}

/** The lifetimes the Generate dialog offers unless the application gives its own. */
export const DEFAULT_INVITE_EXPIRY_PRESETS: readonly (readonly [string, string])[] = [
  ['1d', '1 day'],
  ['7d', '7 days'],
  ['30d', '30 days'],
]

/**
 * `presets` within the server's maximum, with the server's default among
 * them: the lifetimes a new invite may be given here.
 */
export function invitePresetsWithin(
  presets: readonly (readonly [string, string])[],
  settings: Pick<KitInviteSettings, 'default_expires_in' | 'max_expires_in'>,
): (readonly [string, string])[] {
  const limit = settings.max_expires_in ? lifetimeDays(settings.max_expires_in) : Number.POSITIVE_INFINITY
  const within = presets.filter(([value]) => lifetimeDays(value) <= limit)
  const current = settings.default_expires_in
  if (current && !within.some(([value]) => value === current)) {
    within.push([current, lifetimeLabel(current)])
    within.sort(([a], [b]) => lifetimeDays(a) - lifetimeDays(b))
  }
  return within
}
