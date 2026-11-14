import type { Component } from 'vue'

/** One section of a `SettingsDialog`: a row of its nav, a screen of its pane. */
export interface SettingsDialogSection {
  /** Its segment of the URL: `/settings/<key>`. */
  key: string
  label: string
  /** An 18px glyph; looked up by the label when left out (as a nav entry's), none with `null`. */
  icon?: Component | null
  /** More words the search finds it by ("password", "email" for Account). */
  keywords?: readonly string[]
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

// The look of a `SettingsGroup`'s action (`SettingsGroupAction`), one for
// every group of every section: what a group adds ("Create token", "New
// invite") is what its screen is for, a primary button in the brand colour.
export const settingsGroupActionVariant: 'primary' | 'soft' = 'primary'
