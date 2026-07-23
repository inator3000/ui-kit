export interface AuthExpiryOptions {
  clearTokens: () => void
  loginPath?: string
  preserveLocation?: boolean
}

let redirectInFlight: Promise<never> | null = null

/**
 * Clear the local session and perform a hard redirect after both access and
 * refresh credentials have expired. A hard redirect also resets app-local
 * Pinia state, so every inator app gets identical behavior without coupling
 * the API client to its router or auth store.
 *
 * Calls made from the login route resolve normally so public session probes
 * can handle their 401 response. Once a hard redirect starts elsewhere, all
 * callers remain pending on the same promise until navigation resets the app.
 */
export function handleAuthExpiry({
  clearTokens,
  loginPath = '/login',
  preserveLocation = true,
}: AuthExpiryOptions): Promise<void> {
  clearTokens()

  if (redirectInFlight) return redirectInFlight

  if (typeof window === 'undefined' || window.location.pathname === loginPath) {
    return Promise.resolve()
  }

  const currentLocation = `${window.location.pathname}${window.location.search}${window.location.hash}`
  const next = preserveLocation ? `?next=${encodeURIComponent(currentLocation)}` : ''
  redirectInFlight = new Promise<never>(() => {})
  try {
    window.location.replace(`${loginPath}${next}`)
  } catch (error) {
    redirectInFlight = null
    throw error
  }

  // Navigation is in progress. Keeping callers pending prevents a flash of
  // stale-page error toasts before the login page replaces the application.
  return redirectInFlight
}
