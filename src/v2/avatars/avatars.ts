import { inject, provide, readonly, shallowRef, toValue, type InjectionKey, type MaybeRefOrGetter, type Ref } from 'vue'
import { requestFailureMessage } from '../api/errors'
import { useAuthedImage, type AuthedImages } from '../composables/useAuthedImage'
import { PHOTO_ACCEPT } from '../photos/files'
import { defaultAccountAvatarImages } from './defaultImages'

/** The backend kit's avatar route (`inator_backend_kit.avatars`), relative to the API base URL. */
export const AVATAR_PATH = '/auth/avatar'
/** Backend-kit's workspace picture route (`inator_backend_kit.workspace_avatars`) for `useAvatarUpload`'s `path`. */
export function workspaceAvatarPath(workspaceId: string | number): string {
  return `/workspaces/${encodeURIComponent(String(workspaceId))}/avatar`
}
/** What the picker offers: the photo types the backend decodes. */
export const AVATAR_ACCEPT = PHOTO_ACCEPT
/** The largest file the backend takes (10 MiB); a larger one is refused before it is sent. */
export const AVATAR_MAX_BYTES = 10 * 1024 * 1024
// The backend caps the whole request (the form's framing and the crop fields
// too), so the file itself keeps some room under it.
const AVATAR_MAX_FILE_BYTES = AVATAR_MAX_BYTES - 64 * 1024
/** The smallest crop side the backend takes, in pixels of the upright picture. */
export const AVATAR_MIN_SIDE = 32

// -- where the pictures come from -------------------------------------------------

const avatarImagesKey: InjectionKey<AuthedImages | null> = Symbol('ik-account-avatars')

/**
 * Where every `AccountAvatar` and `WorkspaceAvatar` under this component
 * loads its picture from (the avatars are served only with the API's
 * credentials, which an `<img>` cannot send).
 *
 * Not needed by an application that makes its transport with
 * `createInatorApiContext`: the context's own `images` are the default. Call
 * it to use other images (in the root component's setup), or with `null` to
 * load none: then an API picture shows the initials.
 */
export function provideAccountAvatars(images: AuthedImages | null) {
  provide(avatarImagesKey, images)
}

/**
 * The images avatars load through: those `provideAccountAvatars` gave, else
 * those of the most recently made `createInatorApiContext`, else `null`.
 */
export function useAccountAvatarImages(): AuthedImages | null {
  const provided = inject(avatarImagesKey, undefined)
  return provided === undefined ? defaultAccountAvatarImages() : provided
}

// Whether this page runs a development build or tests. Bundlers replace
// `process.env.NODE_ENV` in dependencies ("production" in a production
// build); where nothing replaced it and there is no `process`, it is
// neither.
declare const process: { env: Record<string, string | undefined> }
function inDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== 'production'
  } catch {
    return false
  }
}

/** An address under the page's own `/api/`: a picture backend-kit serves only with the API's credentials. */
function isApiPicture(url: string): boolean {
  const base = typeof location === 'undefined' ? undefined : location.href
  try {
    const parsed = new URL(url, base)
    if (base && parsed.origin !== new URL(base).origin) return false
    return parsed.pathname.startsWith('/api/')
  } catch {
    return url.startsWith('/api/')
  }
}

let reportedMissingImages = false
function reportMissingImages(url: string) {
  if (reportedMissingImages || !inDevelopment()) return
  reportedMissingImages = true
  console.error(
    `[inator-ui-kit] An avatar has nothing to load ${url} through, so it shows the initials: `
    + 'make the API transport with createInatorApiContext (its images are the default), '
    + 'or call provideAccountAvatars(createAuthedImages(transport)) in the root component.',
  )
}

/**
 * `AccountAvatar`'s and `WorkspaceAvatar`'s `src` for a picture URL: loaded
 * through `useAccountAvatarImages()`. With no images, an API picture would
 * only answer 401 to an `<img>`, so it is left out (the initials stand); any
 * other URL is used as it is.
 */
export function useAvatarSource(url: MaybeRefOrGetter<string | null | undefined>): Ref<string> {
  const images = useAccountAvatarImages()
  return useAuthedImage(images, () => {
    const next = toValue(url)
    if (images || !next || !isApiPicture(next)) return next
    reportMissingImages(next)
    return null
  })
}

// -- the crop square ---------------------------------------------------------------

/** A square on the upright picture, in its pixels. */
export interface AvatarSquare {
  x: number
  y: number
  side: number
}

/** What the backend takes: the crop in fractions of the upright picture's width and height. */
export interface AvatarCrop {
  x: number
  y: number
  w: number
  h: number
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)

/** The largest centred square, a little inset: where the crop starts. */
export function initialSquare(width: number, height: number): AvatarSquare {
  const side = Math.round(Math.min(width, height) * 0.8)
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side }
}

/** A square kept inside the picture and at least `minSide` pixels (the picture's short side at most). */
export function fitSquare(square: AvatarSquare, width: number, height: number, minSide = AVATAR_MIN_SIDE): AvatarSquare {
  const side = clamp(Math.round(square.side), Math.min(minSide, width, height), Math.min(width, height))
  return {
    side,
    x: clamp(Math.round(square.x), 0, width - side),
    y: clamp(Math.round(square.y), 0, height - side),
  }
}

/** Grown (or shrunk, `delta` < 0) around its centre, kept inside. */
export function resizeSquare(square: AvatarSquare, delta: number, width: number, height: number): AvatarSquare {
  const centreX = square.x + square.side / 2
  const centreY = square.y + square.side / 2
  const side = square.side + delta
  return fitSquare({ x: centreX - side / 2, y: centreY - side / 2, side }, width, height)
}

/**
 * The square after its `grip` corner was dragged by `dx`, `dy` picture pixels:
 * the opposite corner stays where it was, the side between the smallest one
 * and the room the picture leaves from that corner.
 */
export function dragCorner(
  from: AvatarSquare,
  grip: 'nw' | 'ne' | 'sw' | 'se',
  dx: number,
  dy: number,
  width: number,
  height: number,
): AvatarSquare {
  const west = grip.endsWith('w')
  const north = grip.startsWith('n')
  const anchorX = west ? from.x + from.side : from.x
  const anchorY = north ? from.y + from.side : from.y
  const pull = Math.max(west ? -dx : dx, north ? -dy : dy)
  const room = Math.min(west ? anchorX : width - anchorX, north ? anchorY : height - anchorY)
  const side = Math.round(Math.min(Math.max(from.side + pull, Math.min(AVATAR_MIN_SIDE, room)), room))
  return fitSquare({ x: west ? anchorX - side : anchorX, y: north ? anchorY - side : anchorY, side }, width, height)
}

/** The square as the backend takes it. */
export function squareToCrop(square: AvatarSquare, width: number, height: number): AvatarCrop {
  return {
    x: square.x / width,
    y: square.y / height,
    w: Math.min(square.side / width, 1 - square.x / width),
    h: Math.min(square.side / height, 1 - square.y / height),
  }
}

/** Why `file` cannot be a picture before it is sent (its type, its size), or `null`. */
export function avatarFileProblem(file: Pick<File, 'type' | 'size'>): string | null {
  if (!AVATAR_ACCEPT.split(',').includes(file.type.toLowerCase())) {
    return 'Choose a JPEG, PNG, WebP or AVIF picture.'
  }
  if (file.size > AVATAR_MAX_FILE_BYTES) return 'The picture is larger than about 10 MB.'
  return null
}

// -- upload and remove -------------------------------------------------------------

/**
 * What the avatar is sent through: the kit's `ApiClient`
 * (`createInatorApiContext(...).transport`) fits as it is. Structural, as
 * `ImageTransport` is.
 */
export interface AvatarTransport {
  request<T>(path: string, options: { method: string; body?: FormData; workspace?: boolean }): Promise<T>
}

export interface AvatarUploadOptions {
  api: AvatarTransport
  /**
   * Route relative to the client's base URL. Defaults to `/auth/avatar`. A
   * ref or a getter is read when each request is made: a workspace's picture
   * set up once beside a `SettingsDialog` follows the workspace in use
   * (`() => workspaceAvatarPath(current.value.id)`).
   */
  path?: MaybeRefOrGetter<string>
  /** Turns a failed request into copy. Defaults to `requestFailureMessage`. */
  errorMessage?: (error: unknown, fallback: string) => string
  /** After a change: the new URL, or `null` once removed (update the signed-in user with it). */
  onChange?: (avatar: string | null) => void
}

export interface AvatarUpload {
  busy: Readonly<Ref<boolean>>
  /** The last refusal as copy; cleared by the next request. */
  error: Readonly<Ref<string | null>>
  /** Send `file` cut to `crop`; the new URL, or `null` when it was refused (see `error`). */
  upload: (file: Blob, crop: AvatarCrop) => Promise<string | null>
  /** Remove the picture; whether it went. */
  remove: () => Promise<boolean>
  clearError: () => void
}

/**
 * Upload and remove the signed-in account's picture (backend-kit
 * `create_avatar_router`), or with `path: () => workspaceAvatarPath(id)` (a getter, read at each request) a
 * workspace's (`create_workspace_avatar_router`). The backend crops, re-encodes and strips the
 * file; the URL it answers changes with every picture.
 */
export function useAvatarUpload(options: AvatarUploadOptions): AvatarUpload {
  const path = () => toValue(options.path) ?? AVATAR_PATH
  const message = options.errorMessage ?? requestFailureMessage
  const busy = shallowRef(false)
  const error = shallowRef<string | null>(null)

  async function run<T>(work: () => Promise<T>, fallback: string): Promise<T | null> {
    if (busy.value) return null
    busy.value = true
    error.value = null
    try {
      return await work()
    } catch (failure) {
      error.value = message(failure, fallback)
      return null
    } finally {
      busy.value = false
    }
  }

  return {
    busy: readonly(busy),
    error: readonly(error),
    async upload(file, crop) {
      const problem = 'size' in file ? avatarFileProblem({ type: file.type, size: file.size }) : null
      if (problem) {
        error.value = problem
        return null
      }
      const answer = await run(async () => {
        const body = new FormData()
        body.append('file', file)
        body.append('crop_x', String(crop.x))
        body.append('crop_y', String(crop.y))
        body.append('crop_w', String(crop.w))
        body.append('crop_h', String(crop.h))
        return options.api.request<{ avatar: string }>(path(), { method: 'PUT', body, workspace: false })
      }, 'The picture could not be saved.')
      if (!answer) return null
      options.onChange?.(answer.avatar)
      return answer.avatar
    },
    async remove() {
      const done = await run(async () => {
        await options.api.request<unknown>(path(), { method: 'DELETE', workspace: false })
        return true
      }, 'The picture could not be removed.')
      if (!done) return false
      options.onChange?.(null)
      return true
    },
    clearError() {
      error.value = null
    },
  }
}

/** `AccountIdentity`'s `state`: an account in use, a disabled one, or someone invited without one yet. */
export type AccountIdentityState = 'active' | 'disabled' | 'pending'
