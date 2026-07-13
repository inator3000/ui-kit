export interface AuthExpiryOptions {
  clearTokens: () => void
  loginPath?: string
  preserveLocation?: boolean
}

/**
 * Clear the local session and perform a hard redirect after both access and
 * refresh credentials have expired. A hard redirect also resets app-local
 * Pinia state, so every inator app gets identical behavior without coupling
 * the API client to its router or auth store.
 */
export function handleAuthExpiry({
  clearTokens,
  loginPath = '/login',
  preserveLocation = true,
}: AuthExpiryOptions): Promise<never> {
  clearTokens()

  if (typeof window !== 'undefined' && window.location.pathname !== loginPath) {
    const currentLocation = `${window.location.pathname}${window.location.search}${window.location.hash}`
    const next = preserveLocation ? `?next=${encodeURIComponent(currentLocation)}` : ''
    window.location.replace(`${loginPath}${next}`)
  }

  // Navigation is in progress. Keeping callers pending prevents a flash of
  // stale-page error toasts before the login page replaces the application.
  return new Promise<never>(() => {})
}
