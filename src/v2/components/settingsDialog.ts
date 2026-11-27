import type { Component, InjectionKey } from 'vue'

/** One section of a `SettingsDialog`: a row of its nav, a screen of its pane. */
export interface SettingsDialogSection {
  /** Its segment of the URL: `/settings/<key>`. */
  key: string
  label: string
  /** An 18px glyph; looked up by the label when left out (as a nav entry's), none with `null`. */
  icon?: Component | null
  /** More words the search finds it by ("password", "email" for Account). */
  keywords?: readonly string[]
  /**
   * Its settings the search finds by name (`/settings/<key>#<anchor>`): a
   * search that matches one lists it under its section, a link to the
   * field (`SettingsRow`'s `anchor`).
   */
  anchors?: readonly SettingsAnchor[]
  /**
   * The nav's group it is listed under: `account`, `security`, `workspace`, `instance`
   * (labelled by the kit) or an application's own key (labelled through the
   * dialog's `groups`). With no section in a group the nav is one flat list.
   */
  group?: string
}

/** One setting of a section, for a settings link and the search: its `anchor`, its name, more words for it. */
export interface SettingsAnchor {
  /** The `anchor` of its `SettingsRow` (or `SettingsGroup`): `default-search`. */
  key: string
  label: string
  keywords?: readonly string[]
}

/** A group of the nav: its key (a section's `group`) and its heading. */
export interface SettingsDialogGroup {
  key: string
  label: string
}

/** The kit's groups, in their order: the account's own, its security (where it is signed in), the workspace in use, the instance (its admins'). */
export const SETTINGS_DIALOG_GROUPS: readonly SettingsDialogGroup[] = [
  { key: 'account', label: 'Account' },
  { key: 'security', label: 'Security' },
  { key: 'workspace', label: 'Workspace' },
  { key: 'instance', label: 'Instance' },
]

/** One of the account's workspaces, for the Workspace group's switcher. */
export interface SettingsWorkspace {
  id: string | number
  name: string
  /** Its picture: the API's workspace avatar URL (backend-kit `workspace_avatars`); the initials without one. */
  avatar?: string | null
}

/**
 * The date and time settings of `SettingsPreferencesPage` (its
 * `DateTimePreferencesGroup` rows' anchors), so a link and the search reach
 * each: `settingsLink('preferences', 'time-zone')`.
 */
export const PREFERENCES_ANCHORS: readonly SettingsAnchor[] = [
  { key: 'date-format', label: 'Date format', keywords: ['date'] },
  { key: 'time-format', label: 'Time format', keywords: ['clock', '24h', '12h', 'am', 'pm'] },
  { key: 'week-start', label: 'First day of the week', keywords: ['week', 'monday', 'sunday', 'calendar'] },
  { key: 'time-zone', label: 'Time zone', keywords: ['zone', 'timezone'] },
]

/**
 * The kit's settings sections, for an application's `sections` list: its
 * pages, and `notifications`, a page the application draws. Each with its
 * URL key, label, group and search words. List the ones the application
 * uses, in its order, with its own. `preferences` is how this account wants
 * things shown (`SettingsPreferencesPage`: date and time, then the
 * application's own), listed after `account`; an application that lists it
 * passes `:preferences="false"` to `SettingsAccountPage`.
 */
export const settingsSections = {
  account: { key: 'account', label: 'Account', group: 'account', keywords: ['profile', 'password', 'sign in'] },
  preferences: { key: 'preferences', label: 'Preferences', group: 'account', keywords: ['date', 'time', 'format'], anchors: PREFERENCES_ANCHORS },
  notifications: { key: 'notifications', label: 'Notifications', group: 'account', keywords: ['push', 'alerts', 'devices'] },
  tokens: { key: 'tokens', label: 'API tokens', group: 'account', keywords: ['token', 'cli', 'scripts'] },
  invites: { key: 'invites', label: 'Invites', group: 'account', keywords: ['invite', 'code', 'sign up'] },
  sessions: { key: 'sessions', label: 'Sessions', group: 'security', keywords: ['security', 'devices', 'browsers', 'signed in', 'sign out', 'log out'] },
  general: { key: 'general', label: 'General', group: 'workspace', keywords: ['workspace', 'name', 'leave', 'delete'] },
  members: { key: 'members', label: 'Members', group: 'workspace', keywords: ['people', 'roles', 'invite member'] },
  users: { key: 'users', label: 'Users', group: 'instance', keywords: ['admin', 'accounts', 'disable', 'password reset'] },
  registration: { key: 'registration', label: 'Registration', group: 'instance', keywords: ['sign up', 'invite only', 'open'] },
} as const satisfies Record<string, SettingsDialogSection>

/** A group of the nav as drawn: its heading (empty for the ungrouped sections first) and its sections. */
export interface SettingsNavGroup<T extends SettingsDialogSection = SettingsDialogSection> {
  key: string
  label: string
  sections: T[]
}

/**
 * The sections in their groups, in the kit's order then the application's
 * (`groups` names and orders its own, and may relabel the kit's); a group
 * with no section is not drawn. Null when no section has a group: the nav
 * stays one flat list.
 */
export function groupSettingsSections<T extends SettingsDialogSection>(sections: readonly T[], groups: readonly SettingsDialogGroup[] = []): SettingsNavGroup<T>[] | null {
  if (!sections.some(section => section.group)) return null
  const order: SettingsDialogGroup[] = [...SETTINGS_DIALOG_GROUPS]
  for (const group of groups) {
    const at = order.findIndex(one => one.key === group.key)
    if (at >= 0) order[at] = group
    else order.push(group)
  }
  const drawn: SettingsNavGroup<T>[] = []
  const loose = sections.filter(section => !section.group)
  if (loose.length) drawn.push({ key: '', label: '', sections: loose })
  for (const group of order) {
    const own = sections.filter(section => section.group === group.key)
    if (own.length) drawn.push({ key: group.key, label: group.label, sections: own })
  }
  // A section in a group nobody named: under its key.
  for (const key of new Set(sections.map(section => section.group).filter((key): key is string => Boolean(key) && !order.some(group => group.key === key)))) {
    drawn.push({ key, label: key, sections: sections.filter(section => section.group === key) })
  }
  return drawn
}

/** The section and the screen under it that a settings path names. */
export interface SettingsLocation {
  section: string | null
  /** The rest of the path after the section (`home` in `/settings/workspaces/home`), or null. */
  sub: string | null
}

function trimSlashes(path: string): string {
  return path.replace(/^\/+|\/+$/g, '')
}

/** Reads `path` under `basePath`: `/settings/workspaces/7` → `{ section: 'workspaces', sub: '7' }`. */
export function settingsLocation(path: string, basePath: string): SettingsLocation {
  const base = trimSlashes(basePath)
  const rest = trimSlashes(path)
  if (rest !== base && !rest.startsWith(`${base}/`)) return { section: null, sub: null }
  const parts = rest.slice(base.length).split('/').filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part)
    } catch {
      return part
    }
  })
  return { section: parts[0] ?? null, sub: parts.length > 1 ? parts.slice(1).join('/') : null }
}

/** The path of a section, or of a screen under it, under `basePath`. */
export function settingsPath(basePath: string, section?: string | null, sub?: string | null): string {
  const parts = [trimSlashes(basePath)]
  if (section) parts.push(encodeURIComponent(section))
  if (section && sub) parts.push(...sub.split('/').filter(Boolean).map(encodeURIComponent))
  return `/${parts.filter(Boolean).join('/')}`
}

/**
 * A link to a setting: its section's path under `basePath` and the field's
 * `anchor` after a `#` (`/settings/general#default-search`). Followed, the
 * `SettingsDialog` opens on that section, scrolls to the field, marks it a
 * moment and focuses its control. The anchors are stable: a link in a
 * message, a hint or a document keeps working.
 */
export function settingsLink(section: string, anchor?: string | null, basePath = '/settings'): string {
  const path = settingsPath(basePath, section)
  return anchor ? `${path}#${encodeURIComponent(anchor)}` : path
}

/** A setting the search found: its section and the setting (`anchors`). */
export interface SettingsAnchorMatch<T extends SettingsDialogSection = SettingsDialogSection> {
  section: T
  anchor: SettingsAnchor
}

/** The settings (`anchors`) whose label or keywords hold every word of `query`, section by section; none for an empty query. */
export function filterSettingsAnchors<T extends SettingsDialogSection>(sections: readonly T[], query: string): SettingsAnchorMatch<T>[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const found: SettingsAnchorMatch<T>[] = []
  for (const section of sections) {
    for (const anchor of section.anchors ?? []) {
      const text = [anchor.label, ...(anchor.keywords ?? [])].join(' ').toLocaleLowerCase()
      if (words.every(word => text.includes(word))) found.push({ section, anchor })
    }
  }
  return found
}

/** The sections whose label or keywords hold every word of `query`, in their order. */
export function filterSettingsSections<T extends SettingsDialogSection>(sections: readonly T[], query: string): T[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return [...sections]
  return sections.filter((section) => {
    const text = [section.label, ...(section.keywords ?? []), ...(section.anchors ?? []).flatMap(anchor => [anchor.label, ...(anchor.keywords ?? [])])].join(' ').toLocaleLowerCase()
    return words.every(word => text.includes(word))
  })
}

/** What a `SettingsDialog`'s slots are given. */
export interface SettingsSlotProps {
  /** The section on screen. */
  section: string
  /** The screen under it (the rest of the path), or null. */
  sub: string | null
  /** Goes to a section, or to a screen under it. */
  open: (section: string, sub?: string | null) => void
  /** Closes the dialog. */
  close: () => void
}

/**
 * Where a page of the dialog sends its action and its description
 * (`SettingsHeadParts`): selectors of the header's two places, the phone's
 * in its body. Provided by a `SettingsDialog`, or by anything drawing one.
 */
export const IK_SETTINGS_PAGE_HEAD: InjectionKey<{ readonly actions: string; readonly description: string }> = Symbol('ik-settings-page-head')

// The look of a `SettingsGroup`'s action (`SettingsGroupAction`), one for
// every group of every section: what a group adds ("Create token", "New
// invite") is what its screen is for, a primary button in the brand colour.
export const settingsGroupActionVariant: 'primary' | 'soft' = 'primary'
