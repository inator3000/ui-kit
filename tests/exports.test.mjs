import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const read = path => readFile(new URL(path, import.meta.url), 'utf8')

test('new primitives, interaction contracts, composable and breakpoint are public exports', async () => {
  const [components, composables, root, declarations, cursorPagerDeclarations] = await Promise.all([
    read('../src/components/index.ts'),
    read('../src/composables/index.ts'),
    read('../src/index.ts'),
    read('../dist/index.d.ts'),
    read('../dist/composables/useCursorPager.d.ts'),
  ])

  for (const name of [
    'Eyebrow',
    'MetricGrid',
    'MetricCard',
    'EmptyState',
    'ToneChip',
    'CredentialBar',
    'CredentialBarItem',
    'CredentialStrip',
    'CredentialStripItem',
    'EntityAvatar',
    'Sparkline',
    'DateGroupHeader',
    'RankedBarRow',
    'ActionMenu',
    'ResponsiveDrawer',
    'InteractiveRow',
    'FilterDateRange',
    'ResponsivePageAction',
    'LoadingState',
    'ToggleField',
    'FormSelect',
    'FormStack',
    'InlineNotice',
    'NotFoundPage',
    'DashboardHeader',
    'BatchRunnerCore',
    'TokenSettingsPanel',
    'InviteSettingsPanel',
  ]) {
    assert.match(components, new RegExp(`\\b${name}\\b`))
    assert.match(root, new RegExp(`\\b${name}\\b`))
    assert.match(declarations, new RegExp(`\\b${name}\\b`))
  }

  for (const name of [
    'FormSelectOption',
    'FormSelectValue',
    'ActionMenuOption',
    'ActionMenuTrigger',
    'ResponsiveDrawerHeightPreset',
    'ResponsiveDrawerPlacement',
    'BatchActionBarHelper',
    'BatchRunnerActionOption',
    'BatchRunnerProgress',
    'BatchRunnerResultPresentation',
    'AccountBatchResult',
    'CredentialSettingsNoticeTone',
    'TokenSettingsLoadResult',
    'TokenSettingsCreateResult',
    'TokenSettingsRevokeResult',
    'InviteSettingsLoadResult',
    'InviteSettingsCreateResult',
    'InviteSettingsRevokeResult',
  ]) {
    assert.match(components, new RegExp(`\\b${name}\\b`))
    assert.match(root, new RegExp(`\\b${name}\\b`))
    assert.match(declarations, new RegExp(`\\b${name}\\b`))
  }

  for (const name of [
    'useAsyncAction',
    'AsyncActionHandler',
    'AsyncActionRunner',
    'AsyncActionState',
    'useConfirmAction',
    'ConfirmAction',
    'ConfirmActionOptions',
    'ConfirmActionTone',
    'useCursorPager',
    'CountedCursorPage',
    'CursorPage',
    'CursorPager',
    'CursorPagerOptions',
    'CursorPagerPhase',
    'CursorPagerRequestContext',
    'CursorPagerResult',
    'CursorPagerSkipReason',
    'useCredentialManager',
    'useInviteManager',
    'useTokenManager',
    'CredentialManager',
    'CredentialManagerCreated',
    'CredentialManagerMutationResult',
    'CredentialManagerOperation',
    'CredentialManagerOptions',
    'CredentialManagerRequestContext',
    'CredentialManagerResult',
    'CredentialManagerSkipReason',
    'InviteManager',
    'InviteManagerOptions',
    'InviteManagerReveal',
    'TokenManager',
    'TokenManagerOptions',
    'TokenManagerReveal',
  ]) {
    assert.match(composables, new RegExp(`\\b${name}\\b`))
    assert.match(root, new RegExp(`\\b${name}\\b`))
    assert.match(declarations, new RegExp(`\\b${name}\\b`))
  }

  assert.match(
    cursorPagerDeclarations,
    /interface CursorPagerOptions<T, TPage extends CursorPage<T> = CursorPage<T>>/,
  )
  assert.match(
    cursorPagerDeclarations,
    /type CursorPagerResult<T, TPage extends CursorPage<T> = CursorPage<T>>/,
  )
  assert.match(
    cursorPagerDeclarations,
    /interface CursorPager<T, TPage extends CursorPage<T> = CursorPage<T>>/,
  )

  assert.match(root, /export \{ INATOR_MOBILE_BREAKPOINT \} from '\.\/constants'/)
  assert.match(declarations, /INATOR_MOBILE_BREAKPOINT/)
})

test('application runtime has root and dedicated subpath exports', async () => {
  const [root, runtime, rootDeclarations, runtimeDeclarations] = await Promise.all([
    read('../src/index.ts'),
    read('../src/runtime/index.ts'),
    read('../dist/index.d.ts'),
    read('../dist/runtime/index.d.ts'),
  ])

  for (const name of [
    'firstQueryValue',
    'safeNextPath',
    'createLatestRequestGate',
    'createAbortableRequestGate',
    'createDurableMutationGate',
    'collectCursorItems',
    'createSseDecoder',
    'consumeSse',
    'installInatorRouterLifecycle',
  ]) {
    assert.match(runtime, new RegExp(`\\b${name}\\b`))
    assert.match(rootDeclarations, new RegExp(`\\b${name}\\b`))
    assert.match(runtimeDeclarations, new RegExp(`\\b${name}\\b`))
  }
  assert.match(root, /from '\.\/runtime\/index'/)
})

test('session controller contracts are exported from root and API entry points', async () => {
  const [root, api, rootDeclarations, apiDeclarations] = await Promise.all([
    read('../src/index.ts'),
    read('../src/api/index.ts'),
    read('../dist/index.d.ts'),
    read('../dist/api/index.d.ts'),
  ])

  for (const name of [
    'createAuthSessionController',
    'isAuthFailure',
    'AuthSessionController',
    'AuthSessionControllerOptions',
    'AuthSessionLoadResult',
  ]) {
    assert.match(root, new RegExp(`\\b${name}\\b`))
    assert.match(api, new RegExp(`\\b${name}\\b`))
    assert.match(rootDeclarations, new RegExp(`\\b${name}\\b`))
    assert.match(apiDeclarations, new RegExp(`\\b${name}\\b`))
  }
})

test('canonical API context is exported from root and API entry points', async () => {
  const [rootDeclarations, apiDeclarations] = await Promise.all([
    read('../dist/index.d.ts'),
    read('../dist/api/index.d.ts'),
  ])
  for (const name of [
    'createInatorApiContext',
    'InatorApiContext',
    'InatorApiContextOptions',
  ]) {
    assert.match(apiDeclarations, new RegExp(`\\b${name}\\b`))
  }
  assert.match(rootDeclarations, /export \* from '\.\/api\/index'/)
})

test('transport foundations are exported from root and API entry points', async () => {
  const [rootDeclarations, apiDeclarations] = await Promise.all([
    read('../dist/index.d.ts'),
    read('../dist/api/index.d.ts'),
  ])

  for (const name of [
    'DEFAULT_SESSION_REQUEST_TIMEOUT_MS',
    'ApiAccessToken',
    'ApiBrowserSessionOptions',
    'ApiCredentialState',
    'ApiSessionOptions',
    'ApiTokenSet',
    'createRequestScope',
    'requestEndpointPath',
    'requestPathMatches',
    'requestScope',
    'RequestPathMatcher',
    'RequestScope',
    'RequestScopeOptions',
    'RequestScopeResolver',
    'apiErrorCode',
    'errorMessage',
    'requestFailureMessage',
    'isAuthenticationFailure',
    'isAuthorizationFailure',
    'isClientFailure',
    'isServerFailure',
    'isNotFoundFailure',
    'isConflictFailure',
    'isTimeoutFailure',
    'isAbortFailure',
  ]) {
    assert.match(apiDeclarations, new RegExp(`\\b${name}\\b`))
  }
  assert.match(rootDeclarations, /export \* from '\.\/api\/index'/)
})

test('credential list contracts are public without generic Token or Invite collisions', async () => {
  const [components, root, declarations] = await Promise.all([
    read('../src/components/index.ts'),
    read('../src/index.ts'),
    read('../dist/index.d.ts'),
  ])

  for (const name of [
    'CredentialExpiryPreset',
    'InviteCreatePayload',
    'InviteListItem',
    'InviteRevealMeta',
    'InviteStatus',
    'TokenCreatePayload',
    'TokenListItem',
    'TokenRevealMeta',
    'TokenStatus',
  ]) {
    assert.match(components, new RegExp(`\\b${name}\\b`))
    assert.match(root, new RegExp(`\\b${name}\\b`))
    assert.match(declarations, new RegExp(`\\b${name}\\b`))
  }
})
