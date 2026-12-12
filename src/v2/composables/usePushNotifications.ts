import { readonly, ref, type Ref } from 'vue'
import { apiErrorCode } from '../api/errors'

// The page half of the kits' Web Push: registers the service worker that
// `inatorPushServiceWorker()` (`@inator3000/ui-kit/vite`) writes, asks for the
// permission, subscribes the browser with the backend's VAPID key and hands
// the subscription to the backend kit's routes (`inator_backend_kit.push`).

/**
 * The calls it makes; the application's API client (`context.transport`) has
 * them all. `patch` and `delete` are for the device list (`PushDeviceList`):
 * rename and remove.
 */
export interface PushNotificationsApi {
  get<T>(path: string): Promise<T>
  post<T>(path: string, json?: unknown): Promise<T>
  patch?<T>(path: string, json?: unknown): Promise<T>
  delete?<T>(path: string): Promise<T>
}

/** One of the user's devices, as backend-kit's `GET {basePath}/devices` lists it. */
export interface PushDevice {
  id: string
  /** What the browser called itself ("Chrome · Android") or the user's name for it; null for a device from before names. */
  name: string | null
  created_at: string
  last_sent_at: string | null
  /** SHA-256 (hex) of the device's endpoint: the page finds its own row by it. */
  endpoint_sha256: string
}

export interface PushTestReport {
  delivered: number
  failed: number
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
  /**
   * The backend has the device list (backend-kit 2.9.0 and later): a
   * subscribe names the device and says whether the page is re-sending it
   * (`resume`), so a device removed in the list stays off. Needed by
   * `PushDeviceList`. Default false: the body an older backend accepts (it
   * refuses unknown fields with 422).
   */
  devices?: boolean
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
  /** A test notification to this browser only (the backend's `sender` must be configured). */
  sendTest(): Promise<PushTestReport | null>
  /** Made with `devices: true`: the subscribe names the device and resumes, as `PushDeviceList` needs. */
  readonly devices: boolean
  /** SHA-256 (hex) of this browser's endpoint while it is subscribed: its row in `listDevices()`. */
  readonly deviceHash: Readonly<Ref<string | null>>
  /** The user's devices, newest first. Throws what the request threw. */
  listDevices(): Promise<PushDevice[]>
  /** Rename a device; the backend trims the name and refuses a blank one. Throws on failure. */
  renameDevice(id: string, name: string): Promise<PushDevice>
  /**
   * Stop sending to a device, online or not. This browser's own device is
   * turned off as the switch does (`disable()`, false when it failed);
   * another is removed on the backend, and its page does not subscribe it
   * again on its next visit. Throws when the backend refused.
   */
  removeDevice(device: PushDevice): Promise<boolean>
  /** A test notification to one device of the list. Throws on failure. */
  sendTestTo(id: string): Promise<PushTestReport>
}

// backend-kit's `detail.code` for a re-sent subscription of a removed device.
const SUBSCRIPTION_REMOVED = 'push_subscription_removed'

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

function subscriptionBody(subscription: PushSubscription, resume: boolean, devices: boolean) {
  const json = subscription.toJSON()
  const body = {
    endpoint: subscription.endpoint,
    expirationTime: json.expirationTime ?? null,
    keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
  }
  if (!devices) return body
  const name = pushDeviceName()
  return { ...body, ...(name ? { name } : {}), resume }
}

function browserName(agent: string): string | null {
  if (/\bEdg(e|A|iOS)?\//.test(agent)) return 'Edge'
  if (/\b(OPR|OPT)\//.test(agent)) return 'Opera'
  if (/\bSamsungBrowser\//.test(agent)) return 'Samsung Internet'
  if (/\b(Firefox|FxiOS)\//.test(agent)) return 'Firefox'
  if (/\b(Chrome|CriOS|Chromium)\//.test(agent)) return 'Chrome'
  if (/\bVersion\/[\d.]+.*\bSafari\//.test(agent) || /\b(iPhone|iPad|iPod)\b/.test(agent)) return 'Safari'
  return null
}

function systemName(agent: string, touchPoints: number): string | null {
  if (/\bAndroid\b/.test(agent)) return 'Android'
  if (/\biPad\b/.test(agent) || (/\bMacintosh\b/.test(agent) && touchPoints > 1)) return 'iPadOS'
  if (/\b(iPhone|iPod)\b/.test(agent)) return 'iOS'
  if (/\bCrOS\b/.test(agent)) return 'ChromeOS'
  if (/\bWindows\b/.test(agent)) return 'Windows'
  if (/\bMac OS X\b|\bMacintosh\b/.test(agent)) return 'macOS'
  if (/\bLinux\b/.test(agent)) return 'Linux'
  return null
}

/**
 * A device's name as its browser and system: "Chrome · Android", "Safari ·
 * iOS", "Firefox · Windows"; one of them when the other is unknown, null when
 * both are. The backend keeps it as the device's name until the user renames
 * it. Defaults to this browser's user agent.
 */
export function pushDeviceName(
  userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  touchPoints: number = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints ?? 0,
): string | null {
  const parts = [browserName(userAgent), systemName(userAgent, touchPoints)].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

async function endpointHash(endpoint: string): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) return null
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(endpoint))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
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
  const deviceHash = ref<string | null>(null)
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

  function forget() {
    subscribed.value = false
    deviceHash.value = null
  }

  // `resume`: the page re-sending what the browser holds, which the backend
  // refuses for a device the user removed from another one.
  async function subscribe(worker: ServiceWorkerRegistration, resume: boolean): Promise<void> {
    const applicationServerKey = await key()
    let subscription = await worker.pushManager.getSubscription()
    if (subscription && !sameKey(subscription, applicationServerKey)) {
      await subscription.unsubscribe()
      subscription = null
    }
    subscription ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })
    try {
      await options.api.post(`${base}/subscribe`, subscriptionBody(subscription, resume, options.devices === true))
    } catch (failure) {
      if (!resume || apiErrorCode(failure) !== SUBSCRIPTION_REMOVED) throw failure
      // Removed in the device list: off here too, and nothing left to resend.
      await subscription.unsubscribe()
      forget()
      return
    }
    subscribed.value = true
    deviceHash.value = await endpointHash(subscription.endpoint)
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
      await subscribe(worker, false)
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
      forget()
      return true
    }, false)
  }

  async function sync(): Promise<void> {
    if (support !== 'supported') return
    permission.value = Notification.permission
    if (permission.value !== 'granted') {
      forget()
      return
    }
    try {
      const worker = await registerPushServiceWorker(options)
      if (!worker || !(await worker.pushManager.getSubscription())) {
        forget()
        return
      }
      await subscribe(worker, true)
    } catch (failure) {
      forget()
      error.value = describe(failure)
    }
  }

  function sendTest() {
    return run(async () => {
      const subscription = await current()
      if (!subscription) {
        forget()
        throw new Error('This device does not get notifications')
      }
      // This browser's endpoint: the backend sends to it alone.
      return options.api.post<PushTestReport>(`${base}/test`, { endpoint: subscription.endpoint })
    }, null)
  }

  const devicePath = (id: string) => `${base}/devices/${encodeURIComponent(id)}`

  function listDevices() {
    return options.api.get<PushDevice[]>(`${base}/devices`)
  }

  function renameDevice(id: string, name: string) {
    if (!options.api.patch) return Promise.reject(new Error('The API client cannot rename a device'))
    return options.api.patch<PushDevice>(devicePath(id), { name })
  }

  async function removeDevice(device: PushDevice): Promise<boolean> {
    if (deviceHash.value && device.endpoint_sha256 === deviceHash.value) return disable()
    if (!options.api.delete) throw new Error('The API client cannot remove a device')
    await options.api.delete(devicePath(device.id))
    return true
  }

  function sendTestTo(id: string) {
    return options.api.post<PushTestReport>(`${devicePath(id)}/test`)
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
    devices: options.devices === true,
    deviceHash: readonly(deviceHash),
    listDevices,
    renameDevice,
    removeDevice,
    sendTestTo,
  }
}
