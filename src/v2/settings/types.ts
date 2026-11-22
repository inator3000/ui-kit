// The kit's settings pages take their data and actions through small
// adapters, so an application with its own API can use them: what each page
// reads and calls, and the per-row permission flags a server sends (a row's
// action is off, with its reason, when its flag is false; the pages apply no
// role rules of their own).

/** A role a member can have, in order, the first the strongest. */
export interface SettingsRole {
  value: string
  label: string
  /** Its Members filter's label: "Owners" (the label and an "s" when not given). */
  plural?: string
  /** Its chip in the brand colour (owners, editors); else neutral. */
  elevated?: boolean
}

/** backend-kit's workspace roles (`WorkspaceRole`), Thinginator's too: Owner, Editor, Viewer. */
export const DEFAULT_SETTINGS_ROLES: readonly SettingsRole[] = [
  { value: 'owner', label: 'Owner', plural: 'Owners', elevated: true },
  { value: 'editor', label: 'Editor', plural: 'Editors', elevated: true },
  { value: 'viewer', label: 'Viewer', plural: 'Viewers' },
]

/** Why a row's action is off, by action. */
export type SettingsRowReasons = Partial<Record<'remove' | 'change_role' | 'disable' | 'delete' | 'change_admin' | 'reset_password', string>>

/** One member of a workspace on the Members page. */
export interface SettingsMember {
  id: string
  username: string
  role: string
  joined: string | null
  last_seen: string | null
  /** The signed-in account: "you" beside the name. */
  you?: boolean
  /** False: Remove from workspace is off (and the row cannot be picked). */
  can_remove?: boolean
  /** False: Change role is off. */
  can_change_role?: boolean
  reasons?: SettingsRowReasons
  /** Their picture: the API's avatar URL (backend-kit `avatars`); the initials without one. */
  avatar?: string | null
}

/** What the Members page calls: the application's own workspace routes. */
export interface SettingsMemberRoutes {
  members: () => Promise<SettingsMember[]>
  setRole: (member: SettingsMember, role: string) => Promise<SettingsMember>
  remove: (member: SettingsMember) => Promise<unknown>
  /** Offered as "+ Invite member" when there. */
  invite?: (username: string, role: string) => Promise<SettingsMember>
}

/** Per-row flags on an account of the Users page (`KitAdminUser` and these). */
export interface SettingsUserFlags {
  can_disable?: boolean
  can_delete?: boolean
  can_change_admin?: boolean
  can_reset_password?: boolean
  reasons?: SettingsRowReasons
}
