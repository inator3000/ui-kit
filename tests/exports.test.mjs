// What an application can import from each published entry point. The names
// are read from the built modules, so a refactor of the sources that keeps
// these exports needs no change here; the exported types are compiled in
// tests/types/public-exports.ts.
import assert from './support/assert.mjs'
import test from 'node:test'

const [api, runtime, vite, v2] = await Promise.all([
  import('../dist/api.js'),
  import('../dist/runtime.js'),
  import('../dist/vite.js'),
  import('../dist/v2.js'),
])

function assertExports(entry, names, label) {
  const missing = names.filter(name => entry[name] === undefined)
  assert.deepEqual(missing, [], `${label} lacks ${missing.join(', ')}`)
}

// 3.0.0 removed the root entry (the v1 components, naive-ui's theme) and its
// stylesheets: an application imports `@inator3000/ui-kit/v2` and the subpaths.
// The package resolves itself by name, as an application resolves it.
test('the package has no root entry and no style.css: importing them fails as an unexported path', async () => {
  await assert.rejects(import('@inator3000/ui-kit'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' })
  for (const sheet of ['@inator3000/ui-kit/style.css', '@inator3000/ui-kit/style/measurements.css']) {
    assert.throws(() => import.meta.resolve(sheet), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' }, sheet)
  }
  assert.match(import.meta.resolve('@inator3000/ui-kit/v2'), /\/dist\/v2\.js$/)
  assert.match(import.meta.resolve('@inator3000/ui-kit/style/core.css'), /\/dist\/core\.css$/)
})

const RUNTIME = [
  'firstQueryValue', 'safeNextPath', 'createLatestRequestGate', 'createAbortableRequestGate',
  'createDurableMutationGate', 'collectCursorItems', 'collectCursorPages', 'createSseDecoder', 'consumeSse',
  'installInatorRouterLifecycle', 'formatBytes', 'formatCount', 'formatDuration', 'downloadBlob', 'localDateKey',
  'parseLocalDate', 'addLocalDays', 'addLocalYears', 'localDayRange', 'parseDecimalInput', 'readStoredChoice', 'writeStoredChoice',
  'installScrollRestoration', 'INATOR_SCROLL_ROOT_SELECTOR',
]

test('the application runtime is exported from /runtime', () => {
  assertExports(runtime, RUNTIME, '/runtime')
})

// An application on v2 loads, pages, polls and remembers through /v2.
const DATA_HELPERS = [
  'useScopedLoader', 'useRequestGate', 'useCursorPager', 'usePolling', 'useStoredChoice', 'readStoredChoice',
  'writeStoredChoice', 'localDateKey', 'parseLocalDate', 'addLocalDays', 'addLocalYears', 'localDayRange', 'createLatestRequestGate',
  'createAbortableRequestGate',
]

test('the data helpers are exported from /v2', () => {
  assertExports(v2, [...DATA_HELPERS, 'Card', 'CardContent', 'SectionHeader'], '/v2')
})

const API = [
  'createAuthSessionController', 'isAuthFailure', 'createInatorApiContext', 'DEFAULT_SESSION_REQUEST_TIMEOUT_MS',
  'createRequestScope', 'requestEndpointPath', 'requestPathMatches', 'requestScope', 'apiErrorCode', 'errorMessage',
  'requestFailureMessage', 'isAuthenticationFailure', 'isAuthorizationFailure', 'isClientFailure', 'isServerFailure',
  'isNotFoundFailure', 'isConflictFailure', 'isNetworkFailure', 'isTimeoutFailure', 'isAbortFailure', 'isWorkspaceRoleRefusal', 'ROLE_REFUSAL_MESSAGE', 'signInError', 'registrationError',
  'retryAfterSeconds',
]

test('the API client is exported from /api', () => {
  assertExports(api, API, '/api')
})

test('the Vite build plugin is exported from /vite', () => {
  assertExports(vite, ['inatorBundleBudget', 'inatorPushServiceWorker', 'inatorPushServiceWorkerSource'], '/vite')
})

test('the admin panel and the reset page are exported from /v2', () => {
  assertExports(v2, ['AdminUsersPanel', 'AdminInviteSettings', 'ResetPasswordPage'], '/v2')
})
