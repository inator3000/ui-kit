import { onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'

/**
 * The part of an API transport the images need: the kit's `ApiClient`
 * (`createInatorApiContext().transport`) fits as it is.
 */
export interface ImageTransport {
  request<T>(path: string, options: { responseType: 'blob' }): Promise<T>
}

/**
 * Images an API serves only with its credentials, which an `<img src>` cannot
 * send. `blob` fetches one through the application's transport; `objectUrl`
 * keeps small ones (thumbnails) as cached object URLs.
 */
export interface AuthedImages {
  /** The bytes of an image URL the API handed out, fetched with the API's credentials. */
  blob(url: string): Promise<Blob>
  /**
   * A cached object URL for an image URL; the oldest are released past
   * `maxCached`. An image on another site (an SSO account's picture) is
   * answered with its URL as it is: the API's credentials never go there.
   */
  objectUrl(url: string): Promise<string>
  /** Forget and release every cached image (sign-out, another workspace). */
  clear(): void
}

export interface AuthedImagesOptions {
  /**
   * The transport's `baseUrl`. URLs the API hands out under it (`/api/things/…`)
   * are requested relative to it, so the prefix is not doubled. Default `/api`.
   */
  baseUrl?: string
  /** Object URLs kept in the cache before the least recently used is released. Default 240. */
  maxCached?: number
}

/**
 * Load an API's images through its transport: pass the result to
 * `PhotoGallery` and `PhotoViewer` `images`, `useAuthedImage` and
 * `useOwnedObjectUrl`. A file never changes under its URL, so the URL is the
 * cache key. Call `clear()` when the credentials go.
 */
export function createAuthedImages(
  transport: ImageTransport,
  { baseUrl = '/api', maxCached = 240 }: AuthedImagesOptions = {},
): AuthedImages {
  const prefix = baseUrl.replace(/\/+$/, '')
  const cache = new Map<string, Promise<string>>()
  const page = typeof location === 'undefined' ? undefined : location.href
  const apiOrigin = originOf(prefix || '/', page)

  // An absolute URL on another origin than the API's: an <img> shows it
  // without credentials, and the transport would refuse to send them there.
  function offSite(url: string) {
    if (!/^([a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return false
    const origin = originOf(url, page)
    return origin === null || origin !== apiOrigin
  }

  function release(url: string) {
    const entry = cache.get(url)
    cache.delete(url)
    void entry?.then((objectUrl) => URL.revokeObjectURL(objectUrl)).catch(() => {})
  }

  function blob(url: string) {
    const path = prefix && url.startsWith(`${prefix}/`) ? url.slice(prefix.length) : url
    return transport.request<Blob>(path, { responseType: 'blob' })
  }

  function objectUrl(url: string) {
    if (offSite(url)) return Promise.resolve(url)
    const cached = cache.get(url)
    if (cached) {
      // Most recently used goes last.
      cache.delete(url)
      cache.set(url, cached)
      return cached
    }
    const loading = blob(url).then((loaded) => URL.createObjectURL(loaded))
    cache.set(url, loading)
    loading.catch(() => {
      if (cache.get(url) === loading) cache.delete(url)
    })
    while (cache.size > maxCached) {
      const oldest = cache.keys().next().value
      if (oldest === undefined) break
      release(oldest)
    }
    return loading
  }

  return {
    blob,
    objectUrl,
    clear() {
      for (const url of [...cache.keys()]) release(url)
    },
  }
}

function originOf(url: string, base: string | undefined): string | null {
  try {
    return new URL(url, base).origin
  } catch {
    return null
  }
}

type ImageUrl = MaybeRefOrGetter<string | null | undefined>
type ImageSource = MaybeRefOrGetter<AuthedImages | null | undefined>

/**
 * A displayable `src` for an image URL: a cached object URL loaded through
 * `images`, or `''` until it has loaded (and when it fails). Without `images`
 * the URL is used as it is.
 */
export function useAuthedImage(source: ImageSource, url: ImageUrl): Ref<string> {
  const src = ref('')
  let current = 0
  watch(
    () => [toValue(source), toValue(url)] as const,
    ([images, next]) => {
      const ticket = ++current
      src.value = ''
      if (!next) return
      if (!images) {
        src.value = next
        return
      }
      images.objectUrl(next).then(
        (objectUrl) => {
          if (ticket === current) src.value = objectUrl
        },
        () => {},
      )
    },
    { immediate: true },
  )
  onScopeDispose(() => {
    current += 1
  })
  return src
}

/**
 * An object URL for one large image (a photo's original), owned by the
 * caller's scope instead of the cache: released as soon as the URL changes or
 * the scope ends, so paging through originals never piles them up in the tab.
 * Without `images` the URL is used as it is.
 */
export function useOwnedObjectUrl(source: ImageSource, url: ImageUrl): Ref<string> {
  const src = ref('')
  let current = 0
  let owned = ''
  const releaseCurrent = () => {
    if (owned) URL.revokeObjectURL(owned)
    owned = ''
    src.value = ''
  }
  watch(
    () => [toValue(source), toValue(url)] as const,
    ([images, next]) => {
      const ticket = ++current
      releaseCurrent()
      if (!next) return
      if (!images) {
        src.value = next
        return
      }
      images.blob(next).then(
        (loaded) => {
          if (ticket !== current) return
          owned = URL.createObjectURL(loaded)
          src.value = owned
        },
        () => {},
      )
    },
    { immediate: true },
  )
  onScopeDispose(() => {
    current += 1
    releaseCurrent()
  })
  return src
}
