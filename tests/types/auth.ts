import {
  createAuthStoreController,
  useAuthPageController,
  type AuthStoreControllerOptions,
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

const messages = {
  restoreUnavailable: 'restore unavailable',
  retryRejected: 'retry rejected',
  authenticateUnavailable: 'authenticate unavailable',
  authenticateRejected: 'authenticate rejected',
  logoutUnavailable: 'logout unavailable',
}

const baseOptions = {
  loadUser: async (): Promise<User> => ({ id: 'user-1' }),
  hasCredentials: () => true,
  clearCredentials: () => {},
  logoutSession: async () => {},
  workspace,
  messages,
}

const localLogout = createAuthStoreController<User, string>(baseOptions)
const localCapability: false = localLogout.canLogoutEverywhere
const missingGlobalLogout: undefined = localLogout.logoutEverywhere

const globalLogout = createAuthStoreController<User, string>({
  ...baseOptions,
  revokeAllSessions: async () => {},
  messages: { ...messages, revokeUnavailable: 'revoke unavailable' },
})
const globalCapability: true = globalLogout.canLogoutEverywhere
const globalLogoutResult: Promise<void> = globalLogout.logoutEverywhere()

const dynamicOptions: AuthStoreControllerOptions<User, string> = baseOptions
const dynamicLogout = createAuthStoreController(dynamicOptions)
if (dynamicLogout.canLogoutEverywhere) void dynamicLogout.logoutEverywhere()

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
  dynamicLogout,
  loginResult,
  registrationResult,
]
