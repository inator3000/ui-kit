// What an application can import from each published entry point. The names
// are read from the built modules, so a refactor of the sources that keeps
// these exports needs no change here; the exported types are compiled in
// tests/types/public-exports.ts.
import assert from './support/assert.mjs'
import test from 'node:test'

const [root, api, runtime, vite, v2] = await Promise.all([
  import('../dist/index.js'),
  import('../dist/api.js'),
  import('../dist/runtime.js'),
  import('../dist/vite.js'),
  import('../dist/v2.js'),
])

function assertExports(entry, names, label) {
  const missing = names.filter(name => entry[name] === undefined)
  assert.deepEqual(missing, [], `${label} lacks ${missing.join(', ')}`)
}

test('components, composables and the breakpoint are root exports', () => {
  assertExports(root, [
    'Eyebrow', 'MetricGrid', 'MetricCard', 'EmptyState', 'ToneChip', 'CredentialBar', 'CredentialBarItem',
    'CredentialStrip', 'CredentialStripItem', 'EntityAvatar', 'Sparkline', 'DateGroupHeader', 'RankedBarRow',
    'ActionMenu', 'ResponsiveDrawer', 'FloatingPanel', 'InteractiveRow', 'FilterDateRange', 'ResponsivePageAction', 'LoadingState',
    'ToggleField', 'FormSelect', 'FormStack', 'NumberStepper', 'CardAction', 'PhotoGallery', 'PhotoViewer', 'PhotoBackdrop', 'PHOTO_ACCEPT', 'InlineNotice', 'LoadFailure', 'NotFoundPage', 'DashboardHeader', 'SelectChip', 'RangePicker', 'BatchRunnerCore',
    'TokenSettingsPanel', 'InviteSettingsPanel', 'DateTimeFormatSettings',
    'useDateTimeFormat', 'formatDate', 'formatTime', 'formatDateTime', 'formatMonth', 'formatDayHeading',
    'useAsyncAction', 'useConfirmAction', 'useCursorPager', 'useCredentialManager', 'useInviteManager',
    'useTokenManager', 'usePolling', 'createAuthedImages', 'useAuthedImage', 'useOwnedObjectUrl', 'useStoredChoice', 'useRangePicker', 'activeMenuKey', 'inatorBrandCssVars', 'createInatorTheme',
    'SignInPage', 'SignUpPage', 'SignInForm', 'SignUpForm', 'AuthPageTemplate',
  ], 'the root entry')
  assert.equal(root.INATOR_MOBILE_BREAKPOINT, 767)
})

const RUNTIME = [
  'firstQueryValue', 'safeNextPath', 'createLatestRequestGate', 'createAbortableRequestGate',
  'createDurableMutationGate', 'collectCursorItems', 'collectCursorPages', 'createSseDecoder', 'consumeSse',
  'installInatorRouterLifecycle', 'formatBytes', 'formatCount', 'formatDuration', 'downloadBlob', 'localDateKey',
  'parseLocalDate', 'addLocalDays', 'addLocalYears', 'localDayRange', 'parseDecimalInput', 'readStoredChoice', 'writeStoredChoice',
  'installScrollRestoration', 'INATOR_SCROLL_ROOT_SELECTOR',
]

test('the application runtime is exported from the root and from /runtime', () => {
  assertExports(runtime, RUNTIME, '/runtime')
  assertExports(root, RUNTIME, 'the root entry')
})

// An application on v2 alone (no root import, so no naive-ui) loads, pages,
// polls and remembers through /v2; the root keeps exporting the same helpers.
const DATA_HELPERS = [
  'useScopedLoader', 'useRequestGate', 'useCursorPager', 'usePolling', 'useStoredChoice', 'readStoredChoice',
  'writeStoredChoice', 'localDateKey', 'parseLocalDate', 'addLocalDays', 'addLocalYears', 'localDayRange', 'createLatestRequestGate',
  'createAbortableRequestGate',
]

test('the data helpers are exported from /v2 and from the root', () => {
  assertExports(v2, [...DATA_HELPERS, 'Card', 'CardContent', 'SectionHeader'], '/v2')
  assertExports(root, DATA_HELPERS, 'the root entry')
})

const API = [
  'createAuthSessionController', 'isAuthFailure', 'createInatorApiContext', 'DEFAULT_SESSION_REQUEST_TIMEOUT_MS',
  'createRequestScope', 'requestEndpointPath', 'requestPathMatches', 'requestScope', 'apiErrorCode', 'errorMessage',
  'requestFailureMessage', 'isAuthenticationFailure', 'isAuthorizationFailure', 'isClientFailure', 'isServerFailure',
  'isNotFoundFailure', 'isConflictFailure', 'isNetworkFailure', 'isTimeoutFailure', 'isAbortFailure', 'isWorkspaceRoleRefusal', 'ROLE_REFUSAL_MESSAGE', 'signInError', 'registrationError',
  'retryAfterSeconds',
]

test('the API client is exported from the root and from /api', () => {
  assertExports(api, API, '/api')
  assertExports(root, API, 'the root entry')
})

test('the Vite build plugin is exported from /vite', () => {
  assertExports(vite, ['inatorBundleBudget', 'inatorPushServiceWorker', 'inatorPushServiceWorkerSource'], '/vite')
})

test('the admin panel and the reset page are exported from /v2', () => {
  assertExports(v2, ['AdminUsersPanel', 'AdminInviteSettings', 'ResetPasswordPage'], '/v2')
})
