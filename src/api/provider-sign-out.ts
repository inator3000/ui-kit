/**
 * Where the browser goes once a sign-out is confirmed: the single sign-on
 * provider's sign-out page that `ApiClient.logout` answered
 * (`{ providerLogoutUrl }`, through the auth store's `logout`), or null to
 * stay on the application's login page. Anything but an absolute
 * `https://` or `http://` URL is null.
 */
export function providerSignOutUrl(outcome: unknown): string | null {
  if (typeof outcome !== 'object' || outcome === null) return null
  const value = (outcome as { providerLogoutUrl?: unknown }).providerLogoutUrl
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}
