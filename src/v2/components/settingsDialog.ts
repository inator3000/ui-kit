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
   * The nav's group it is listed under: `account`, `workspace`, `instance`
   * (labelled by the kit) or an application's own key (labelled through the
   * dialog's `groups`). With no section in a group the nav is one flat list.
   */
  group?: string
  /** Old URLs of this section (`admin` for Users): `/settings/<alias>[/<sub>]` is replaced by its own. */
  aliases?: readonly string[]
}

/** A group of the nav: its key (a section's `group`) and its heading. */
export interface SettingsDialogGroup {
  key: string
  label: string
}

/** The kit's groups, in their order: the account's own, the workspace in use, the instance (its admins'). */
export const SETTINGS_DIALOG_GROUPS: readonly SettingsDialogGroup[] = [
  { key: 'account', label: 'Account' },
  { key: 'workspace', label: 'Workspace' },
  { key: 'instance', label: 'Instance' },
]

/** One of the account's workspaces, for the Workspace group's switcher. */
export interface SettingsWorkspace {
  id: string | number
  name: string
}

/**
 * The kit's settings pages as sections, for an application's `sections`
 * list: each with its URL key, label, group, search words and the old URLs
 * it answers (`/settings/admin` → Users, `/settings/workspaces[/id]` →
 * General). List the ones the application uses, in its order, with its own.
 */
export const settingsSections = {
  account: { key: 'account', label: 'Account', group: 'account', keywords: ['profile', 'password', 'sign in'] },
  tokens: { key: 'tokens', label: 'API tokens', group: 'account', keywords: ['token', 'cli', 'scripts'] },
  invites: { key: 'invites', label: 'Invites', group: 'account', keywords: ['invite', 'code', 'sign up'] },
  general: { key: 'general', label: 'General', group: 'workspace', aliases: ['workspaces'], keywords: ['workspace', 'name', 'leave', 'delete'] },
  members: { key: 'members', label: 'Members', group: 'workspace', keywords: ['people', 'roles', 'invite member'] },
  users: { key: 'users', label: 'Users', group: 'instance', aliases: ['admin'], keywords: ['admin', 'accounts', 'disable', 'password reset'] },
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

/** The section an old URL's first part names (`admin` → the Users section), or undefined. */
export function settingsSectionByAlias<T extends SettingsDialogSection>(sections: readonly T[], key: string | null): T | undefined {
  if (!key || sections.some(section => section.key === key)) return undefined
  return sections.find(section => section.aliases?.includes(key))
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

/** The sections whose label or keywords hold every word of `query`, in their order. */
export function filterSettingsSections<T extends SettingsDialogSection>(sections: readonly T[], query: string): T[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return [...sections]
  return sections.filter((section) => {
    const text = [section.label, ...(section.keywords ?? [])].join(' ').toLocaleLowerCase()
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
