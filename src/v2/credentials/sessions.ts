// backend-kit's `/auth/sessions` (2.10.0+) as Settings → Security → Sessions
// takes it: `createKitRoutes().sessions` is one.

/**
 * One live browser session of the signed-in account as backend-kit 2.10+
 * lists it (`BrowserSessionOut`). `current` is the session the request came
 * from ("This device"); `last_active_at` its last sign-in or refresh. The
 * browser, system, device and address are `null` for a session the server
 * could not describe (an application without `BrowserSessionClientMixin`, or
 * a session from before it, until its next refresh).
 *
 * `auth_method` (backend-kit 2.11+, `BrowserSessionSignInMixin`) is how the
 * session signed in: `password` or `sso` (single sign-on), with
 * `auth_provider` the provider's name ("Authentik"). Both are absent or
 * `null` for a server without it and for a session from before it.
 */
export interface KitBrowserSession {
  id: string
  current: boolean
  created_at: string
  last_active_at: string
  expires_at?: string
  ip_address?: string | null
  user_agent?: string | null
  browser?: string | null
  os?: string | null
  device?: 'desktop' | 'mobile' | 'tablet' | null
  auth_method?: 'password' | 'sso' | null
  auth_provider?: string | null
}

/** backend-kit's `/auth/sessions` (2.10.0+), in the shape `SettingsSessionsPage` takes. */
export interface KitSessionRoutes {
  list: (context?: { signal?: AbortSignal }) => Promise<KitBrowserSession[]>
  /** Signs one session out; the calling one's id signs this browser out. */
  revoke: (session: Pick<KitBrowserSession, 'id'>, context?: { signal?: AbortSignal }) => Promise<unknown>
  /** Signs out every session but the calling one. */
  revokeOthers: (context?: { signal?: AbortSignal }) => Promise<{ ok: boolean, revoked: number }>
}
