import {
  createAuthStoreController,
  useAuthPageController,
  type AuthStoreController,
  type AuthStoreControllerCapability,
  type AuthStoreControllerCapabilityOptions,
  type AuthStoreControllerOptions,
  type AuthStoreControllerWithoutRevoke,
  type AuthStoreControllerWithoutRevokeOptions,
  type AuthStoreMessages,
  type AuthWorkspaceAdapter,
} from '../../src/api'

interface User {
  id: string
}

const workspace: AuthWorkspaceAdapter<User, string> = {
  sync: user => user.id,
  clear: () => {},
  setActiveWorkspace: id => id,
}

const messagesWithoutRevoke = {
  restoreUnavailable: 'restore unavailable',
  retryRejected: 'retry rejected',
  authenticateUnavailable: 'authenticate unavailable',
  authenticateRejected: 'authenticate rejected',
  logoutUnavailable: 'logout unavailable',
}

const messages: AuthStoreMessages = {
  ...messagesWithoutRevoke,
  revokeUnavailable: 'revoke unavailable',
}

const sharedOptions = {
  loadUser: async (): Promise<User> => ({ id: 'user-1' }),
  hasCredentials: () => true,
  clearCredentials: () => {},
  logoutSession: async () => {},
  workspace,
}

const legacyOptions: AuthStoreControllerOptions<User, string> = {
  ...sharedOptions,
  revokeAllSessions: async () => {},
  messages,
}
createAuthStoreController({
  ...sharedOptions,
  revokeAllSessions: async () => {},
})
const globalLogout = createAuthStoreController(legacyOptions)
const legacyController: AuthStoreController<User, string> = globalLogout
const globalCapability: true = globalLogout.canLogoutEverywhere
const globalLogoutResult: Promise<void> = globalLogout.logoutEverywhere()
const legacyLogoutResult: Promise<void> = legacyController.logoutEverywhere()
createAuthStoreController({
  ...legacyOptions,
  onUserApplied: (user, context) => {
    user satisfies User | null
    context.previousUser satisfies User | null
    context.previousWorkspaceId satisfies string | null
    context.activeWorkspaceId satisfies string | null
  },
  onWorkspaceSwitched: (context) => {
    context.user satisfies User | null
    context.previousWorkspaceId satisfies string | null
    context.activeWorkspaceId satisfies string | null
  },
  beforeLogout: async () => {},
})

const localOptions: AuthStoreControllerWithoutRevokeOptions<User, string> = {
  ...sharedOptions,
  messages: messagesWithoutRevoke,
}
const localLogout: AuthStoreControllerWithoutRevoke<User, string> =
  createAuthStoreController(localOptions)
createAuthStoreController(sharedOptions).authenticate(
  async () => 'credentials',
  () => {},
  { authenticateUnavailable: 'custom unavailable' },
)
const localCapability: false = localLogout.canLogoutEverywhere
const missingGlobalLogout: undefined = localLogout.logoutEverywhere

function createCapability(
  options: AuthStoreControllerCapabilityOptions<User, string>,
): AuthStoreControllerCapability<User, string> {
  const controller = createAuthStoreController(options)
  if (controller.canLogoutEverywhere) void controller.logoutEverywhere()
  return controller
}

const page = useAuthPageController({ inviteQuery: () => ['INVITE-1', 'INVITE-2'] })
const loginResult = page.authenticate(async () => true, {
  onAuthenticated: async () => ({ navigationFailure: false }),
})
const registrationResult = page.register(async () => false)

void [
  localCapability,
  missingGlobalLogout,
  globalCapability,
  globalLogoutResult,
  legacyLogoutResult,
  createCapability,
  loginResult,
  registrationResult,
]
