export interface RequestScope {
  auth: boolean
  workspace: boolean
}

export type RequestPathMatcher =
  | string
  | RegExp
  | ((endpointPath: string) => boolean)

export interface RequestScopeOptions {
  /**
   * Additional unauthenticated endpoints. String matchers are exact unless
   * they end in `/*`, which matches both the collection and its descendants.
   */
  publicPaths?: readonly RequestPathMatcher[]
  /** Additional authenticated endpoints that must not carry workspace state. */
  workspaceFreePaths?: readonly RequestPathMatcher[]
  /** Set false to replace the canonical Inator auth/workspace paths. */
  includeDefaults?: boolean
}

export type RequestScopeResolver = (path: string) => RequestScope

const DEFAULT_PUBLIC_PATHS: readonly RequestPathMatcher[] = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
]

const DEFAULT_WORKSPACE_FREE_PATHS: readonly RequestPathMatcher[] = [
  '/auth/me',
  '/auth/revoke-all',
  '/workspaces/*',
  '/invites/*',
]

/** Strip query/hash state and normalize a request target for path matching. */
export function requestEndpointPath(path: string): string {
  const source = path.trim()
  if (!source) return '/'

  let endpoint = source.split(/[?#]/, 1)[0] ?? source
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(endpoint)) {
    try {
      endpoint = new URL(source).pathname
    } catch {
      // Keep the source path so malformed absolute URLs fail in fetch itself.
    }
  }

  if (!endpoint.startsWith('/')) endpoint = `/${endpoint}`
  return endpoint.length > 1 ? endpoint.replace(/\/+$/, '') : endpoint
}

/** Match an endpoint against an exact, subtree, regular-expression, or callback rule. */
export function requestPathMatches(path: string, matcher: RequestPathMatcher): boolean {
  const endpoint = requestEndpointPath(path)
  if (typeof matcher === 'function') return matcher(endpoint)
  if (matcher instanceof RegExp) {
    matcher.lastIndex = 0
    const matched = matcher.test(endpoint)
    matcher.lastIndex = 0
    return matched
  }

  const normalizedMatcher = requestEndpointPath(matcher)
  if (!matcher.trim().endsWith('/*')) return endpoint === normalizedMatcher
  const root = normalizedMatcher.slice(0, -2)
  return endpoint === root || endpoint.startsWith(`${root}/`)
}

function matchesAny(path: string, matchers: readonly RequestPathMatcher[]): boolean {
  return matchers.some((matcher) => requestPathMatches(path, matcher))
}

/**
 * Build the canonical request-scope resolver used by Inator API wrappers.
 * Explicit per-request `auth` and `workspace` values still take precedence
 * when the resolver is installed on `createApiClient`.
 */
export function createRequestScope(options: RequestScopeOptions = {}): RequestScopeResolver {
  const includeDefaults = options.includeDefaults ?? true
  const publicPaths = [
    ...(includeDefaults ? DEFAULT_PUBLIC_PATHS : []),
    ...(options.publicPaths ?? []),
  ]
  const workspaceFreePaths = [
    ...(includeDefaults ? DEFAULT_WORKSPACE_FREE_PATHS : []),
    ...(options.workspaceFreePaths ?? []),
  ]

  return (path) => {
    const publicRequest = matchesAny(path, publicPaths)
    return {
      auth: !publicRequest,
      workspace: !publicRequest && !matchesAny(path, workspaceFreePaths),
    }
  }
}

/** Canonical Inator scope without application-specific path additions. */
export const requestScope: RequestScopeResolver = createRequestScope()
