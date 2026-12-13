import type { AuthedImages } from '../composables/useAuthedImage'

// The images `AccountAvatar` and `WorkspaceAvatar` fall back to when no
// `provideAccountAvatars` is above them: those of the API context the
// application made (`createInatorApiContext`), so an application that never
// wires its avatars still shows them. Kept on `globalThis` under a registered
// symbol rather than in this module, so the `api` and `v2` entry points see
// the same images even where a bundler gives each its own copy of the module.
const DEFAULT_IMAGES = Symbol.for('@inator3000/ui-kit:account-avatar-images')

type Registry = { [DEFAULT_IMAGES]?: AuthedImages }

/**
 * Make `images` what avatars load through when nothing is provided. The last
 * call wins: with several API contexts in one page (tests, an admin console
 * beside the app), the most recently made one's; `provideAccountAvatars`
 * always overrides it.
 */
export function setDefaultAccountAvatarImages(images: AuthedImages): void {
  ;(globalThis as Registry)[DEFAULT_IMAGES] = images
}

/** The images an API context registered, or `null` before any was made. */
export function defaultAccountAvatarImages(): AuthedImages | null {
  return (globalThis as Registry)[DEFAULT_IMAGES] ?? null
}
