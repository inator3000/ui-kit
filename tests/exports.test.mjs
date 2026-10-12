// What an application can import from each published entry point. The names
// are read from the built modules, so a refactor of the sources that keeps
// these exports needs no change here; the exported types are compiled in
// tests/types/public-exports.ts.
import assert from 'node:assert/strict'
import test from 'node:test'

const [root, api, runtime] = await Promise.all([
  import('../dist/index.js'),
  import('../dist/api.js'),
  import('../dist/runtime.js'),
])

function assertExports(entry, names, label) {
  const missing = names.filter(name => entry[name] === undefined)
  assert.deepEqual(missing, [], `${label} lacks ${missing.join(', ')}`)
}

test('components, composables and the breakpoint are root exports', () => {
  assertExports(root, [
    'Eyebrow', 'MetricGrid', 'MetricCard', 'EmptyState', 'ToneChip', 'CredentialBar', 'CredentialBarItem',
    'CredentialStrip', 'CredentialStripItem', 'EntityAvatar', 'Sparkline', 'DateGroupHeader', 'RankedBarRow',
    'ActionMenu', 'ResponsiveDrawer', 'InteractiveRow', 'FilterDateRange', 'ResponsivePageAction', 'LoadingState',
    'ToggleField', 'FormSelect', 'FormStack', 'InlineNotice', 'NotFoundPage', 'DashboardHeader', 'BatchRunnerCore',
    'TokenSettingsPanel', 'InviteSettingsPanel',
    'useAsyncAction', 'useConfirmAction', 'useCursorPager', 'useCredentialManager', 'useInviteManager',
    'useTokenManager',
  ], 'the root entry')
  assert.equal(root.INATOR_MOBILE_BREAKPOINT, 767)
})

const RUNTIME = [
  'firstQueryValue', 'safeNextPath', 'createLatestRequestGate', 'createAbortableRequestGate',
  'createDurableMutationGate', 'collectCursorItems', 'createSseDecoder', 'consumeSse', 'installInatorRouterLifecycle',
]

test('the application runtime is exported from the root and from /runtime', () => {
  assertExports(runtime, RUNTIME, '/runtime')
  assertExports(root, RUNTIME, 'the root entry')
})

const API = [
  'createAuthSessionController', 'isAuthFailure', 'createInatorApiContext', 'DEFAULT_SESSION_REQUEST_TIMEOUT_MS',
  'createRequestScope', 'requestEndpointPath', 'requestPathMatches', 'requestScope', 'apiErrorCode', 'errorMessage',
  'requestFailureMessage', 'isAuthenticationFailure', 'isAuthorizationFailure', 'isClientFailure', 'isServerFailure',
  'isNotFoundFailure', 'isConflictFailure', 'isTimeoutFailure', 'isAbortFailure',
]

test('the API client is exported from the root and from /api', () => {
  assertExports(api, API, '/api')
  assertExports(root, API, 'the root entry')
})
