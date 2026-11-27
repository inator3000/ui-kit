// Global search: what the shell's "/" dialog (GlobalSearch.vue) asks and shows.
//
// A source answers a text with groups of hits. The kit has two:
// `createApiSearchSource`, the backend kit's `GET /api/search` (one group per
// provider the application registered), and `navSearchSource`, the shell's
// own menu entries matched in the browser (no request). An application passes
// them to `AppScaffold`'s `search` prop, which then shows the trigger and
// installs the shortcut.
import { ApiError } from './api/error'
import { retryAfterSeconds } from './api/auth-errors'
import type { NavEntry, NavItem } from './shell/nav'
import type { Component } from 'vue'

export type GlobalSearchHit = {
  id: string
  title: string
  url: string
  subtitle?: string | null
  /** A `navIcons` key (from the server), or the component itself (the menu's). */
  icon?: string | Component | null
  /** 0..1 (backend kit `title_score`); a lone 1.0 becomes the top hit. */
  score?: number
  meta?: Readonly<Record<string, string | number | null>>
}

export type GlobalSearchGroup = {
  key: string
  label: string
  hits: readonly GlobalSearchHit[]
  total?: number | null
  /** "See all": the application's own full search for the text. */
  moreUrl?: string | null
  notice?: string | null
  error?: 'unavailable' | 'timeout' | null
}

export type GlobalSearchScope = { key: string; label: string }

export type GlobalSearchContext = {
  signal: AbortSignal
  /** The scope chip or `key:` prefix the user chose; null for all. */
  scope: string | null
}

/**
 * A completion for the text at the caret (an application's query language:
 * `cla` → `class:`, `class:` → a class name). Taken, it becomes the field's
 * text with the caret at `caret`; nothing is opened and the field keeps the
 * focus.
 */
export type GlobalSearchSuggestion = {
  label: string
  detail?: string | null
  /** The field's whole text once it is taken, and where the caret goes. */
  text: string
  caret: number
}

export type GlobalSearchHints = {
  /** A quiet row of chips under the field (the empty field's operators). */
  chips?: readonly GlobalSearchSuggestion[]
  /** Rows first in the results, "Suggestions": the arrows reach them, Enter or Tab takes one. */
  completions?: readonly GlobalSearchSuggestion[]
}

export type GlobalSearchHintContext = {
  /** Where the caret is in `text` (the field's text, a scope prefix included). */
  caret: number
  scope: string | null
  signal: AbortSignal
}

/** A coloured stretch of the field's text (`class:` as a key, `server` as its value). */
export type GlobalSearchToken = { start: number; end: number; className: string }

export type GlobalSearchSource = {
  /** The scopes it can narrow to (the chips): its groups' keys. */
  scopes: readonly GlobalSearchScope[]
  /** Answers in the browser, without a request: shown while the others load. */
  local?: boolean
  /** Asked with the empty text too, at once (saved searches); otherwise only a text is searched. */
  empty?: boolean
  search: (text: string, context: GlobalSearchContext) => Promise<readonly GlobalSearchGroup[]>
  /**
   * The field's text in coloured stretches (an application's query
   * language), as the classes the application styles. The first source with
   * it paints the field; without one the field is a plain input.
   */
  highlight?: (text: string) => readonly GlobalSearchToken[]
  /** Completions for the field as typed. A source without it adds none. */
  suggest?: (text: string, context: GlobalSearchHintContext) => GlobalSearchHints | Promise<GlobalSearchHints>
}

/** The server refused for now (429); the dialog says when to try again. */
export class GlobalSearchRateLimited extends Error {
  readonly retryAfter: number | null
  constructor(retryAfter: number | null) {
    super('Searching too fast')
    this.retryAfter = retryAfter
  }
}

type ApiGroup = {
  key: string
  label: string
  hits: GlobalSearchHit[]
  total: number | null
  more_url: string | null
  notice: string | null
  error: 'unavailable' | 'timeout' | null
}

export type ApiSearchSourceOptions = {
  /** The application's API request (it adds the session and the workspace). */
  request: <T>(path: string, init: { query: Record<string, string>; signal: AbortSignal }) => Promise<T>
  /** The providers the backend registered, in its order (the chips). */
  scopes: readonly GlobalSearchScope[]
  path?: string
  limit?: number
}

function searchBoxId(): string {
  const random = globalThis.crypto?.randomUUID?.()
  return random ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

/** The backend kit's search route as a source. */
export function createApiSearchSource(options: ApiSearchSourceOptions): GlobalSearchSource {
  const path = options.path ?? '/search'
  // The search box's id: the backend cancels this box's older search still
  // running when a newer one comes, and leaves other tabs' searches alone.
  const client = searchBoxId()
  return {
    scopes: options.scopes,
    async search(text, { signal, scope }) {
      // Another source's scope (`pages:`): nothing of ours to ask for.
      if (scope && !options.scopes.some(one => one.key === scope)) return []
      const query: Record<string, string> = { q: text, limit: String(options.limit ?? 5), client }
      if (scope) query.providers = scope
      try {
        const body = await options.request<{ groups: ApiGroup[] }>(path, { query, signal })
        return body.groups.map(group => ({
          key: group.key,
          label: group.label,
          hits: group.hits,
          total: group.total,
          moreUrl: group.more_url,
          notice: group.notice,
          error: group.error,
        }))
      } catch (error) {
        if (error instanceof ApiError && error.status === 429) throw new GlobalSearchRateLimited(retryAfterSeconds(error))
        throw error
      }
    },
  }
}

// Close to the backend's `casefold()` and the same in every browser locale
// (`toLocaleLowerCase` reads a Turkish `I` its own way): lower case, `ß` as
// `ss`, accents dropped.
function folded(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss')
}

/**
 * Whether `url` is a path of this application, as the backend kit's
 * `app_path_problem` reads it: it starts with `/`, and has no second `/` at
 * the start, no `\` and no control character, any of which a browser can
 * read as another origin (`/\host`, `/<TAB>/host`).
 */
export function isAppPath(url: unknown): url is string {
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//') || url.includes('\\')) return false
  for (let at = 0; at < url.length; at += 1) {
    const code = url.charCodeAt(at)
    // Unicode's Cc: C0 controls, DEL and C1 controls.
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return false
  }
  return true
}

/** The steps of the backend kit's `title_score`, for the sources in the browser. */
export function titleScore(text: string, title: string): number {
  const needle = folded(text).trim()
  const hay = folded(title).trim()
  if (!needle) return 0
  if (hay === needle) return 1
  if (hay.startsWith(needle)) return 0.8
  if (hay.split(/[^\p{L}\p{N}]+/u).some(word => word.startsWith(needle))) return 0.6
  if (hay.includes(needle)) return 0.4
  return 0
}

function navItems(entries: readonly NavEntry[]): NavItem[] {
  return entries.flatMap(entry => (entry.type === 'divider' ? [] : entry.children ? navItems(entry.children) : [entry]))
}

export type NavSearchSourceOptions = {
  key?: string
  label?: string
  /**
   * The empty text: 'scope' (the default) lists the pages only in their own
   * scope, so All opens on recents and the like; 'all' lists every page in
   * All too. A typed name finds its page either way.
   */
  empty?: 'all' | 'scope'
  /**
   * The part of the text a page name is matched by: an application with a
   * query language passes its free words (`class:server nas` → `nas`).
   */
  words?: (text: string) => string
}

/** The shell's own pages (its menu's route entries), matched by name. */
export function navSearchSource(entries: readonly NavEntry[], options: NavSearchSourceOptions = {}): GlobalSearchSource {
  const key = options.key ?? 'pages'
  const label = options.label ?? 'Pages'
  const pages = () => navItems(entries).filter(item => item.key.startsWith('/'))
  return {
    scopes: [{ key, label }],
    local: true,
    async search(typed, { scope }) {
      if (scope && scope !== key) return []
      if (!typed && !scope && options.empty !== 'all') return []
      const text = typed && options.words ? options.words(typed).trim() : typed
      // A text with no words for a page name (only `class:server`): no page.
      if (typed && !text) return []
      const hits = pages()
        .map(item => ({
          id: item.key,
          title: item.label,
          url: item.key,
          icon: item.icon,
          score: text ? titleScore(text, item.label) : 0,
        }))
        .filter(hit => !text || hit.score > 0)
        .sort((a, b) => b.score - a.score)
      return [{ key, label, hits, total: hits.length }]
    },
  }
}

/**
 * Read a leading `key:` (one of `keys`, any case) as the scope: `lists: gifts`
 * searches the lists for "gifts". A key the sources do not have stays text
 * (`class:server` is the things language's).
 */
export function parseScope(text: string, keys: readonly string[]): { scope: string | null; text: string } {
  const match = /^\s*([a-z][a-z0-9_]*):\s+(.*)$/is.exec(text)
  if (match && keys.includes(match[1]!.toLowerCase())) return { scope: match[1]!.toLowerCase(), text: match[2]!.trim() }
  return { scope: null, text: text.trim() }
}

/** The title cut where the text matches (any case, accents kept as typed). */
export function highlightParts(title: string, text: string): { text: string; match: boolean }[] {
  const needle = folded(text).trim()
  if (!needle) return [{ text: title, match: false }]
  // Fold one character at a time so the indexes stay the title's own.
  const map: number[] = []
  let hay = ''
  for (let index = 0; index < title.length; index += 1) {
    const one = folded(title[index]!)
    for (let char = 0; char < one.length; char += 1) map.push(index)
    hay += one
  }
  const at = hay.indexOf(needle)
  if (at < 0) return [{ text: title, match: false }]
  const start = map[at]!
  const end = (map[at + needle.length - 1] ?? title.length - 1) + 1
  return [
    { text: title.slice(0, start), match: false },
    { text: title.slice(start, end), match: true },
    { text: title.slice(end), match: false },
  ].filter(part => part.text)
}

function editable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  if (target instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'reset', 'submit', 'color', 'file', 'image'].includes(target.type)
  }
  return false
}

const onMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

/**
 * Whether a keydown opens the search: `/` outside every field, menu and
 * dialog, with no modifier and no IME composing; `Ctrl K` / `⌘ K` anywhere.
 *
 * Both are also read by the key's place (`event.code`), for the layouts
 * where they type something else: on a Ukrainian or Russian layout that key
 * types `.` and K types `л`. Only there: K's place counts when it types no
 * Latin letter (on Bépo it is S, and Ctrl S stays the page's), and the
 * slash's place when it types `.` (German `-`, AZERTY `!` stay text).
 * On a Mac, `Ctrl K` in a text field is the system's "delete to the end of
 * the line" and stays so; `⌘ K` opens it there.
 */
export function searchShortcut(event: KeyboardEvent, overlayOpen: boolean, mac = onMac()): 'slash' | 'mod-k' | null {
  if (event.isComposing || event.defaultPrevented) return null
  const k = event.key.toLowerCase() === 'k' || (event.code === 'KeyK' && !/^[a-z]$/i.test(event.key))
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && k) {
    if (mac && event.ctrlKey && !event.metaKey && editable(event.target)) return null
    return 'mod-k'
  }
  const slash = event.key === '/' || (event.code === 'Slash' && event.key === '.' && !event.shiftKey)
  if (!slash || event.ctrlKey || event.metaKey || event.altKey) return null
  if (overlayOpen || editable(event.target)) return null
  if (event.target instanceof Element && event.target.closest('[role="menu"],[role="listbox"],[role="dialog"],dialog[open]')) return null
  return 'slash'
}

const RECENT_MAX = 8

/** The last picks, per application and workspace, in this browser only. */
export function recentSearches(namespace: string, workspace: () => string | number | null | undefined) {
  const key = () => `inator:search:recent:${namespace}:${workspace() ?? 'none'}`
  function read(): GlobalSearchHit[] {
    try {
      const raw = JSON.parse(localStorage.getItem(key()) ?? '[]')
      return Array.isArray(raw) ? raw.filter(item => item && isAppPath(item.url)).slice(0, RECENT_MAX) : []
    } catch {
      return []
    }
  }
  function add(hit: GlobalSearchHit) {
    const { id, title, url, subtitle, icon } = hit
    // A component is no JSON: the menu's pages are found again by name anyway.
    const next = [{ id, title, url, subtitle: subtitle ?? null, icon: typeof icon === 'string' ? icon : null }, ...read().filter(one => one.url !== url)].slice(0, RECENT_MAX)
    try {
      localStorage.setItem(key(), JSON.stringify(next))
    } catch {
      // Storage full or off: recents are a convenience.
    }
  }
  /** Every workspace's recents of this application (sign-out). */
  function clearAll() {
    const prefix = `inator:search:recent:${namespace}:`
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const one = localStorage.key(index)
      if (one?.startsWith(prefix)) localStorage.removeItem(one)
    }
  }
  return { read, add, clearAll }
}
