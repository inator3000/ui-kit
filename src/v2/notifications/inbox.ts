import { computed, readonly, ref, shallowRef, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { usePolling } from '../composables/usePolling'

/** The calls the inbox makes; the application's API client (`context.transport`) has them. */
export interface NotificationInboxApi {
  get<T>(path: string): Promise<T>
  post<T>(path: string, json?: unknown): Promise<T>
}

/** One notification as backend-kit's `/notifications` routes give it. */
export interface InboxNotification {
  id: string
  event: string
  title: string
  body: string
  url: string | null
  workspace_id: string | null
  created_at: string
  read_at: string | null
  /** When the application took it back (an alarm that cleared; backend-kit 2.13.0); absent or null while it stands. */
  withdrawn_at?: string | null
}

interface InboxPage {
  items: InboxNotification[]
  next_cursor: string | null
}

/** `load`: the first page; `more`: an older one; `newest`: the newest page's new rows (`refreshNewest`). */
export type NotificationInboxError = 'load' | 'more' | 'newest'

export interface UseNotificationInboxOptions {
  api: NotificationInboxApi
  /** Where backend-kit's notifications router is mounted, relative to the API client. Default `/notifications`. */
  basePath?: string
  /** How often the unread count is asked for while the tab is visible. Default 60 s. */
  pollMs?: MaybeRefOrGetter<number>
  /** Rows per page. Default 20. */
  pageSize?: number
  /** Go to a notification's path, e.g. `path => router.push(path)`. Default: a full navigation. */
  navigate?: (path: string) => void
  /** Without `navigate`: how the page leaves for the path. Default `location.assign`. */
  fullNavigation?: (path: string) => void
}

export interface NotificationInbox {
  /** Unread notifications; 0 until the first answer. */
  readonly unread: Readonly<Ref<number>>
  /** The rows loaded so far, newest first. */
  readonly items: Readonly<Ref<readonly InboxNotification[]>>
  readonly loading: Readonly<Ref<boolean>>
  /** More rows than are loaded. */
  readonly hasMore: Readonly<Ref<boolean>>
  /** Which load failed last (`load`: the first page, `more`: an older one, `newest`: the newest page's new rows); null after a success. */
  readonly error: Readonly<Ref<NotificationInboxError | null>>
  /** The first page again (the panel opened). */
  load(): Promise<void>
  /**
   * The newest page's rows not loaded yet, put on top: the older pages and
   * the cursor stay. When that page shares no row with what is loaded (more
   * arrived than a page holds), the first page again (`load`). Optional for
   * an inbox of the application's own; NotificationList calls `load` then.
   */
  refreshNewest?(): Promise<void>
  loadMore(): Promise<void>
  refreshCount(): Promise<void>
  setRead(item: InboxNotification, read: boolean): Promise<void>
  /** Everything up to the newest row loaded; one arriving meanwhile stays unread. */
  markAllRead(): Promise<void>
  /** Mark it read and go to its link. */
  open(item: InboxNotification): Promise<void>
}

/**
 * The signed-in user's notifications: the unread count the bell shows
 * (polled, and asked again when the tab comes back), the list behind it,
 * and read state. Changes show at once and are undone when the server says no.
 */
export function useNotificationInbox(options: UseNotificationInboxOptions): NotificationInbox {
  const base = options.basePath ?? '/notifications'
  const size = options.pageSize ?? 20
  const unread = ref(0)
  const items = shallowRef<InboxNotification[]>([])
  const cursor = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<NotificationInboxError | null>(null)
  let generation = 0

  async function refreshCount() {
    try {
      unread.value = (await options.api.get<{ unread: number }>(`${base}/unread-count`)).unread
    } catch {
      // The bell keeps its last count; the next poll asks again.
    }
  }

  usePolling(refreshCount, { intervalMs: () => toValue(options.pollMs ?? 60_000) })

  async function fetchPage(after: string | null): Promise<InboxPage> {
    const query = new URLSearchParams({ limit: String(size) })
    if (after) query.set('cursor', after)
    return options.api.get<InboxPage>(`${base}?${query}`)
  }

  async function load() {
    const mine = ++generation
    loading.value = true
    error.value = null
    try {
      const page = await fetchPage(null)
      if (mine !== generation) return
      items.value = page.items
      cursor.value = page.next_cursor
    } catch {
      if (mine === generation) error.value = 'load'
    } finally {
      if (mine === generation) loading.value = false
    }
    void refreshCount()
  }

  async function loadMore() {
    if (!cursor.value || loading.value) return
    const mine = generation
    loading.value = true
    // The newest rows still missing stay said.
    if (error.value !== 'newest') error.value = null
    try {
      const page = await fetchPage(cursor.value)
      if (mine !== generation) return
      const seen = new Set(items.value.map(item => item.id))
      items.value = [...items.value, ...page.items.filter(item => !seen.has(item.id))]
      cursor.value = page.next_cursor
    } catch {
      // A missing newest page is still said (its Try again is the one that
      // fetches it); the older page stays behind Show older meanwhile.
      if (mine === generation && error.value !== 'newest') error.value = 'more'
    } finally {
      if (mine === generation) loading.value = false
    }
  }

  // A call while one is on its way runs once more after it, so a row that
  // arrived meanwhile is fetched too; a failure is `error = 'newest'`.
  let freshening: Promise<void> | null = null
  let again = false
  async function refreshNewest(): Promise<void> {
    if (!items.value.length) return load()
    if (freshening) {
      again = true
      return freshening
    }
    const run = async () => {
      do {
        again = false
        const mine = generation
        if (error.value === 'newest') error.value = null
        let gap = false
        try {
          const page = await fetchPage(null)
          if (mine !== generation) return
          const seen = new Set(items.value.map(item => item.id))
          const at = page.items.findIndex(item => seen.has(item.id))
          if (at > 0) items.value = [...page.items.slice(0, at), ...items.value]
          gap = at === -1 && page.items.length > 0
        } catch {
          if (mine === generation) error.value = 'newest'
          return
        }
        if (gap) return load()
      } while (again)
    }
    freshening = run().finally(() => { freshening = null })
    return freshening
  }

  function replace(id: string, readAt: string | null) {
    items.value = items.value.map(item => item.id === id ? { ...item, read_at: readAt } : item)
  }

  async function setRead(item: InboxNotification, read: boolean) {
    const was = item.read_at
    if (read === (was !== null)) return
    replace(item.id, read ? new Date().toISOString() : null)
    unread.value = Math.max(0, unread.value + (read ? -1 : 1))
    try {
      await options.api.post(`${base}/${encodeURIComponent(item.id)}/${read ? 'read' : 'unread'}`)
    } catch {
      replace(item.id, was)
      unread.value = Math.max(0, unread.value + (read ? 1 : -1))
    }
  }

  async function markAllRead() {
    const newest = items.value[0]
    if (!newest) return
    const before = items.value
    const count = unread.value
    const now = new Date().toISOString()
    items.value = items.value.map(item => item.read_at ? item : { ...item, read_at: now })
    // The server marks everything up to the newest row, the older pages too.
    unread.value = 0
    try {
      await options.api.post(`${base}/read-all`, { up_to: newest.id })
    } catch {
      items.value = before
      unread.value = count
    }
    await refreshCount()
  }

  async function open(item: InboxNotification) {
    const reading = setRead(item, true)
    if (!item.url) return
    if (options.navigate) {
      options.navigate(item.url)
      return
    }
    // Leaving the page would abort the read in flight: wait for its answer.
    await reading
    const leave = options.fullNavigation ?? (typeof window !== 'undefined' ? (path: string) => window.location.assign(path) : undefined)
    leave?.(item.url)
  }

  return {
    unread: readonly(unread),
    items: computed(() => items.value),
    loading: readonly(loading),
    hasMore: computed(() => cursor.value !== null),
    error: readonly(error),
    load,
    refreshNewest,
    loadMore,
    refreshCount,
    setRead,
    markAllRead,
    open,
  }
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86_400],
  ['month', 30 * 86_400],
  ['week', 7 * 86_400],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
]

/**
 * "5 minutes ago", "yesterday", "just now": when a notification came, in the page's language.
 * `narrow` says it in the fewest letters the language has ("5m ago", "2h ago").
 */
export function notificationAge(
  iso: string,
  now: Date = new Date(),
  locale?: string,
  style: 'long' | 'narrow' = 'long',
): string {
  const seconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000)
  if (!Number.isFinite(seconds) || Math.abs(seconds) < 60) return 'just now'
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style })
  for (const [unit, length] of UNITS) {
    if (Math.abs(seconds) >= length) return format.format(Math.round(seconds / length), unit)
  }
  return 'just now'
}

/** What the bell's badge says: nothing at 0, `9+` past nine. */
export function unreadBadge(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return ''
  return count > 9 ? '9+' : String(Math.floor(count))
}
