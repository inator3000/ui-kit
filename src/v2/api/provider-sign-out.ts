/** An absolute `https://` or `http://` URL as given, normalised; anything else is null. */
export function absoluteHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

/**
 * Where the browser goes once a sign-out is confirmed: the single sign-on
 * provider's sign-out page that `ApiClient.logout` answered
 * (`{ providerLogoutUrl }`, through the auth store's `logout`), or null to
 * stay on the application's login page.
 */
export function providerSignOutUrl(outcome: unknown): string | null {
  if (typeof outcome !== 'object' || outcome === null) return null
  return absoluteHttpUrl((outcome as { providerLogoutUrl?: unknown }).providerLogoutUrl)
}
