import { readonly, ref, type Ref } from 'vue'

// The page half of the kits' Web Push: registers the service worker that
// `inatorPushServiceWorker()` (`@inator/ui-kit/vite`) writes, asks for the
// permission, subscribes the browser with the backend's VAPID key and hands
// the subscription to the backend kit's routes (`inator_backend_kit.push`).

/** The two calls it makes; the application's API client (`context.transport`) has both. */
export interface PushNotificationsApi {
  get<T>(path: string): Promise<T>
  post<T>(path: string, json?: unknown): Promise<T>
}

/**
 * - `supported`: this browser can receive Web Push;
 * - `needs-home-screen`: iOS / iPadOS in a Safari tab: Web Push works only
 *   for the app added to the Home Screen (16.4 and later);
 * - `unsupported`: no Web Push here (an older iOS, a browser without it).
 */
export type PushSupport = 'supported' | 'needs-home-screen' | 'unsupported'
export type PushPermission = 'default' | 'granted' | 'denied' | 'unsupported'

export interface RegisterPushServiceWorkerOptions {
  /** The script `inatorPushServiceWorker` writes. Default `/sw.js`. */
  url?: string
  /**
   * Go to a path a notification click asks for, e.g. `path => router.push(path)`.
   * Default: a full navigation when the path differs from the current one.
   */
  navigate?: (path: string) => void
}

export interface UsePushNotificationsOptions extends RegisterPushServiceWorkerOptions {
  api: PushNotificationsApi
  /** Where the backend kit's push router is mounted, relative to the API client. Default `/push`. */
  basePath?: string
  /** Bring the backend up to date with this browser at once. Default true. */
  immediate?: boolean
}

export interface PushNotifications {
  readonly support: PushSupport
  readonly permission: Readonly<Ref<PushPermission>>
  /** This browser has a subscription the backend was given. */
  readonly subscribed: Readonly<Ref<boolean>>
  readonly busy: Readonly<Ref<boolean>>
  /** Why the last enable, disable or test failed; null after a success. */
  readonly error: Readonly<Ref<string | null>>
  /** Ask for the permission and subscribe. Call it from a click: iOS asks only then. */
  enable(): Promise<boolean>
  disable(): Promise<boolean>
  /** Re-send this browser's subscription; subscribes again when the server key changed. */
  sync(): Promise<void>
  /** Ask the backend for a test notification (its `sender` must be configured). */
  sendTest(): Promise<{ delivered: number, failed: number } | null>
}

// The type the service worker posts (src/push/worker.ts); the round-trip test
// in tests/v2-push-notifications.test.mjs holds the two together.
const NAVIGATE = 'inator-push:navigate'
let registration: Promise<ServiceWorkerRegistration> | null = null
let listening = false
let navigateTo: ((path: string) => void) | undefined

/** Where this browser stands on Web Push. */
export function pushSupport(): PushSupport {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unsupported'
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'supported'
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  const standalone = Boolean((navigator as { standalone?: boolean }).standalone)
    || Boolean(window.matchMedia?.('(display-mode: standalone)').matches)
  return ios && !standalone ? 'needs-home-screen' : 'unsupported'
}

function sameOriginPath(url: unknown): string | null {
  if (typeof url !== 'string') return null
  try {
    const target = new URL(url, window.location.href)
    return target.origin === window.location.origin ? `${target.pathname}${target.search}${target.hash}` : null
  } catch {
    return null
  }
}

/**
 * Register the push service worker once and follow notification clicks.
 * Call it at start-up (`main.ts`) so a click finds the router whatever page
 * is open; `usePushNotifications` calls it too. Resolves to null where
 * there is no Web Push.
 */
export function registerPushServiceWorker(options: RegisterPushServiceWorkerOptions = {}): Promise<ServiceWorkerRegistration | null> {
  if (pushSupport() !== 'supported') return Promise.resolve(null)
  if (options.navigate) navigateTo = options.navigate
  if (!listening) {
    listening = true
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      if (event.data?.type !== NAVIGATE) return
      const path = sameOriginPath(event.data.url)
      if (!path) return
      if (navigateTo) navigateTo(path)
      else if (path !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.location.assign(path)
    })
  }
  registration ??= navigator.serviceWorker.register(options.url ?? '/sw.js', { scope: '/' })
    .then(() => navigator.serviceWorker.ready)
    .catch((failure: unknown) => {
      registration = null
      throw failure
    })
  return registration
}

function decodeKey(key: string): Uint8Array<ArrayBuffer> {
  const base64 = key.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(key.length / 4) * 4, '=')
  const binary = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(binary.length))
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

function sameKey(subscription: PushSubscription, key: Uint8Array): boolean {
  const current = subscription.options?.applicationServerKey
  // A browser that does not report the key cannot be told apart; keep it.
  if (!current) return true
  const bytes = new Uint8Array(current)
  return bytes.length === key.length && bytes.every((byte, index) => byte === key[index])
}

function subscriptionBody(subscription: PushSubscription) {
  const json = subscription.toJSON()
  return {
    endpoint: subscription.endpoint,
    expirationTime: json.expirationTime ?? null,
    keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
  }
}

function describe(failure: unknown): string {
  if (failure instanceof Error && failure.message) return failure.message
  return 'Notifications could not be changed'
}

/** Permission, subscription and the calls a settings row needs. */
export function usePushNotifications(options: UsePushNotificationsOptions): PushNotifications {
  const base = (options.basePath ?? '/push').replace(/\/+$/, '')
  const support = pushSupport()
  const permission = ref<PushPermission>(support === 'supported' ? Notification.permission : 'unsupported')
  const subscribed = ref(false)
  const busy = ref(false)
  const error = ref<string | null>(null)
  let serverKey: Promise<Uint8Array<ArrayBuffer>> | null = null

  function key(): Promise<Uint8Array<ArrayBuffer>> {
    serverKey ??= options.api.get<{ public_key: string }>(`${base}/vapid-public-key`)
      .then(body => decodeKey(body.public_key))
      .catch((failure: unknown) => {
        serverKey = null
        throw failure
      })
    return serverKey
  }

  async function current(): Promise<PushSubscription | null> {
    const worker = await registerPushServiceWorker(options)
    return worker ? worker.pushManager.getSubscription() : null
  }

  async function subscribe(worker: ServiceWorkerRegistration): Promise<void> {
    const applicationServerKey = await key()
    let subscription = await worker.pushManager.getSubscription()
    if (subscription && !sameKey(subscription, applicationServerKey)) {
      await subscription.unsubscribe()
      subscription = null
    }
    subscription ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })
    await options.api.post(`${base}/subscribe`, subscriptionBody(subscription))
    subscribed.value = true
  }

  async function run<T>(work: () => Promise<T>, failed: T): Promise<T> {
    busy.value = true
    error.value = null
    try {
      return await work()
    } catch (failure) {
      error.value = describe(failure)
      return failed
    } finally {
      busy.value = false
    }
  }

  async function enable(): Promise<boolean> {
    if (support !== 'supported') return false
    busy.value = true
    error.value = null
    // The permission prompt first, before anything awaits: Safari shows it
    // only inside the click that asked.
    const asked = Notification.requestPermission()
    return run(async () => {
      permission.value = await asked
      if (permission.value !== 'granted') return false
      const worker = await registerPushServiceWorker(options)
      if (!worker) return false
      await subscribe(worker)
      return true
    }, false)
  }

  async function disable(): Promise<boolean> {
    return run(async () => {
      const subscription = await current()
      if (subscription) {
        // The backend first: once it forgets the endpoint nothing is sent.
        await options.api.post(`${base}/unsubscribe`, { endpoint: subscription.endpoint })
        await subscription.unsubscribe()
      }
      subscribed.value = false
      return true
    }, false)
  }

  async function sync(): Promise<void> {
    if (support !== 'supported') return
    permission.value = Notification.permission
    if (permission.value !== 'granted') {
      subscribed.value = false
      return
    }
    try {
      const worker = await registerPushServiceWorker(options)
      if (!worker || !(await worker.pushManager.getSubscription())) {
        subscribed.value = false
        return
      }
      await subscribe(worker)
    } catch (failure) {
      subscribed.value = false
      error.value = describe(failure)
    }
  }

  function sendTest() {
    return run(() => options.api.post<{ delivered: number, failed: number }>(`${base}/test`), null)
  }

  if (options.immediate !== false) void sync()

  return {
    support,
    permission: readonly(permission),
    subscribed: readonly(subscribed),
    busy: readonly(busy),
    error: readonly(error),
    enable,
    disable,
    sync,
    sendTest,
  }
}
