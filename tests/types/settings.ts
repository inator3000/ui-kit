import { h } from 'vue'
import {
  InviteSettingsPanel,
  PasswordChangeButton,
  TokenSettingsPanel,
  useInviteManager,
  usePasswordChange,
  useTokenManager,
  type CredentialSettingsNoticeTone,
  type InviteSettingsCreateResult,
  type InviteSettingsLoadResult,
  type InviteSettingsRevokeResult,
  type PasswordChanged,
  type PasswordChangeResult,
  type TokenSettingsCreateResult,
  type TokenSettingsLoadResult,
  type TokenSettingsRevokeResult,
  type TokenScopeOption,
} from '../../src/v2'
import { createApiClient } from '../../src/api'

const tokenManager = useTokenManager({
  list: async () => [],
  create: async payload => ({
    item: {
      id: 'token-1',
      name: payload.name,
      prefix: 'tok',
      last4: '0001',
      created: '2026-09-02T00:00:00Z',
      last_used: null,
      status: 'active',
    },
    reveal: { token: 'secret', meta: { name: payload.name } },
  }),
  revoke: async () => {},
})

const inviteManager = useInviteManager({
  list: async () => [],
  create: async payload => ({
    item: {
      code: 'INVITE-1',
      note: payload.note,
      status: 'unused',
      created: '2026-09-02T00:00:00Z',
      expires: null,
    },
    reveal: { code: 'INVITE-1', meta: { note: payload.note } },
  }),
  revoke: async () => {},
})

const tone: CredentialSettingsNoticeTone = 'error'

const tokenPanel = h(TokenSettingsPanel, {
  manager: tokenManager,
  visible: true,
  canCreate: false,
  canRevoke: false,
  unavailable: 'auto',
  noticeTone: tone,
  defaultExpiry: '30d',
  requireCurrentPassword: true,
  currentPasswordLabel: 'Password',
  scopeOptions: [
    ['all', 'Everything'],
    ['measurements', 'Measurements', 'only the measurement sync'],
  ] satisfies TokenScopeOption[],
  onLoaded: (result: TokenSettingsLoadResult) => result.status,
  onCreated: (result: TokenSettingsCreateResult) => result.status,
  onRevoked: (result: TokenSettingsRevokeResult) => result.status,
})

const invitePanel = h(InviteSettingsPanel, {
  manager: inviteManager,
  visible: true,
  canGenerate: false,
  canRevoke: false,
  baseUrl: 'https://example.test',
  defaultExpiry: '30d',
  onLoaded: (result: InviteSettingsLoadResult) => result.status,
  onCreated: (result: InviteSettingsCreateResult) => result.status,
  onRevoked: (result: InviteSettingsRevokeResult) => result.status,
  onCopyCode: (code: string) => code,
  onCopyLink: (url: string) => url,
})

type TokenPanelSlots = InstanceType<typeof TokenSettingsPanel>['$slots']
const quickStart: NonNullable<TokenPanelSlots['quickStart']> = ({ token, meta }) => (
  h('pre', `${meta.name}: ${token}`)
)

const passwordChange = usePasswordChange({
  api: createApiClient({ storageNamespace: 'types', browserSession: true }),
})

passwordChange.revokeApiTokens.value = true

const passwordButton = h(PasswordChangeButton, {
  manager: passwordChange,
  username: 'casey',
  description: 'Other devices will be signed out.',
  revokesTokens: true,
  offerTokenRevocation: true,
  revokeTokensLabel: 'Also revoke all API tokens',
  onChanged: () => undefined,
  onFailed: (result: Extract<PasswordChangeResult, { status: 'failed' }>) => result.error,
})

// A listener may also read what the change did.
const passwordButtonWithOutcome = h(PasswordChangeButton, {
  manager: passwordChange,
  username: 'casey',
  onChanged: (change: PasswordChanged) => change.revokedApiTokens satisfies boolean,
})

void [tokenPanel, invitePanel, quickStart, passwordButton, passwordButtonWithOutcome]
