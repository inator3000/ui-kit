// The service-worker half of the kits' Web Push (inator-backend-kit
// `inator_backend_kit.push`). `inatorPushServiceWorker()` (`@inator3000/ui-kit/vite`)
// writes `installInatorPushHandlers` into the application's `/sw.js` by its
// source text, so the function must stay self-contained: it refers to nothing
// outside its own body but its two arguments.

/** What the generated service worker does beyond the backend's messages. */
export interface InatorPushWorkerOptions {
  /** Where a click on a notification without a `url` goes. Default `/`. */
  defaultUrl?: string
  /** Icon for a notification whose message names none, e.g. `/icon-192.png`. */
  icon?: string
  /** Monochrome badge for the Android status bar, e.g. `/badge-72.png`. */
  badge?: string
}

/**
 * Handle the backend's push messages on a service worker global `scope`:
 *
 * - `{"type": "show", title, body, tag, …}` shows a notification; one with
 *   the tag of a visible notification replaces it;
 * - `{"type": "withdraw", tag}` closes the visible notifications with exactly
 *   that tag and nothing else;
 * - a click closes the notification and focuses a window of the application
 *   (asking it to go to the message's `url`), or opens one there. A `url` on
 *   another origin is never opened.
 *
 * It also takes control of open pages at once (`skipWaiting`, `claim`); it has
 * no `fetch` handler, so it never stands between a page and the network.
 */
export function installInatorPushHandlers(scope: any, options: InatorPushWorkerOptions = {}): void {
  const origin: string = scope.location.origin
  // The page's listener (usePushNotifications.ts) reads the same type; the
  // round-trip test in tests/v2-push-notifications.test.mjs holds them together.
  const navigateMessage = 'inator-push:navigate'

  function localUrl(candidate: unknown): string {
    const fallback = new URL(options.defaultUrl || '/', origin).href
    if (typeof candidate !== 'string' || !candidate) return fallback
    try {
      const url = new URL(candidate, origin)
      return url.origin === origin ? url.href : fallback
    } catch {
      return fallback
    }
  }

  function read(event: any): any {
    try {
      return event.data ? event.data.json() : null
    } catch {
      return null
    }
  }

  async function show(message: any): Promise<void> {
    const tag = typeof message.tag === 'string' && message.tag ? message.tag : undefined
    const icon = message.icon || options.icon
    const badge = message.badge || options.badge
    await scope.registration.showNotification(message.title, {
      body: typeof message.body === 'string' ? message.body : '',
      tag,
      renotify: Boolean(tag && message.renotify),
      requireInteraction: Boolean(message.requireInteraction),
      silent: Boolean(message.silent),
      timestamp: typeof message.timestamp === 'number' ? message.timestamp : Date.now(),
      ...(icon ? { icon } : {}),
      ...(badge ? { badge } : {}),
      data: { ...(message.data && typeof message.data === 'object' ? message.data : {}), url: localUrl(message.url) },
    })
  }

  async function withdraw(tag: string): Promise<void> {
    const shown = await scope.registration.getNotifications({ tag })
    // getNotifications filters by tag already; the check keeps an engine that
    // ignores the filter from closing someone else's notification.
    for (const notification of shown) {
      if (notification.tag === tag) notification.close()
    }
  }

  scope.addEventListener('install', () => scope.skipWaiting())
  scope.addEventListener('activate', (event: any) => event.waitUntil(scope.clients.claim()))

  scope.addEventListener('push', (event: any) => {
    const message = read(event)
    if (!message || typeof message !== 'object') return
    if (message.type === 'withdraw') {
      if (typeof message.tag === 'string' && message.tag) event.waitUntil(withdraw(message.tag))
      return
    }
    if (typeof message.title === 'string' && message.title) event.waitUntil(show(message))
  })

  scope.addEventListener('notificationclick', (event: any) => {
    event.notification.close()
    const url = localUrl(event.notification.data && event.notification.data.url)
    event.waitUntil((async () => {
      const windows = await scope.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const own = windows.filter((client: any) => new URL(client.url).origin === origin)
      const target = own.find((client: any) => client.url === url) || own[0]
      if (!target) {
        await scope.clients.openWindow(url)
        return
      }
      await target.focus()
      if (target.url !== url) target.postMessage({ type: navigateMessage, url })
    })())
  })
}
