import { safeNextPath } from '../runtime/navigation'

/** `/join/<code>`: where `workspaceInviteLink` points. */
const JOIN_PATH = /^\/join\/([^/?#]+)/
/** What backend-kit makes a workspace invite's code of: 24 random bytes, base64url. An account's reads `PREFIX-XXXX-XXXX-XXXX`. */
const WORKSPACE_CODE = /^[A-Za-z0-9_-]{32}$/

/** The page's `?next=` if it is one to go to (this origin only), or null. */
export function nextPathOf(value: unknown): string | null {
  return safeNextPath(value, { fallback: '' }) || null
}

/** The code of the workspace invitation `next` leads to, or null. */
export function invitationCode(next: string | null): string | null {
  return next?.match(JOIN_PATH)?.[1] ?? null
}

/**
 * Whether what was typed as an account's code is a workspace's: `sure` for its
 * link or the very invitation the visitor came with, `likely` for a code of
 * its shape. Told by its looks, so the server is not asked and nothing is said
 * about which codes exist.
 */
export function workspaceCodeIn(typed: string, invitation: string | null = null): 'sure' | 'likely' | null {
  const text = typed.trim()
  if (text && (text.includes('/join/') || text === invitation)) return 'sure'
  return WORKSPACE_CODE.test(text) ? 'likely' : null
}
