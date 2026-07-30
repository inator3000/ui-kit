import {
  createApiClient,
  type ApiClient,
  type ApiClientOptions,
  type ApiRefreshOptions,
  type ApiTokenPair,
} from '../../dist/api/index.js'

const legacyParser = (payload: unknown): ApiTokenPair => {
  void payload
  return {
    accessToken: 'access',
    refreshToken: 'refresh',
  }
}

const legacyRefresh: ApiRefreshOptions = {
  path: '/auth/refresh',
  createBody: refreshToken => ({ refresh_token: refreshToken }),
  parseTokens: legacyParser,
}
const parsedLegacyPair: ApiTokenPair = legacyRefresh.parseTokens?.({}) ?? {
  accessToken: 'access',
  refreshToken: 'refresh',
}

const legacyOptions: ApiClientOptions = {
  storageNamespace: 'legacy',
  refresh: legacyRefresh,
  fetch: async () => new Response(),
}

const legacyClient: ApiClient = createApiClient(legacyOptions)
legacyClient.setTokens('access', 'refresh')

const cookieClient: ApiClient = createApiClient({
  ...legacyOptions,
  browserSession: true,
})
cookieClient.setTokensFromResponse({ access_token: 'access' })
void cookieClient.revokeAll()
// @ts-expect-error setTokens retains its legacy two-argument public signature.
cookieClient.setTokens('access')

void legacyClient
void cookieClient
void parsedLegacyPair
