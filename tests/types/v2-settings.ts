// The settings layer's types from the v2 entry: the panels' props and
// events, the password change over the kit's own API client (a
// `PasswordTransport` is structural, so the client must satisfy it), and
// the moved types under the names the root exported.
import { h } from 'vue'
import { createApiClient } from '../../src/api'
import {
  AccountSettingsCard,
  InviteSettingsPanel,
  PasswordChangeButton,
  SettingsRow,
  SettingsSection,
  TokenList,
  TokenSettingsPanel,
  requestFailureMessage,
  useInviteManager,
  usePasswordChange,
  useTokenManager,
  type ActionMenuOption,
  type CredentialSettingsNoticeTone,
  type InviteListItem,
  type InviteSettingsCreateResult,
  type PasswordChanged,
  type PasswordTransport,
  type TokenListItem,
  type TokenScopeOption,
  type TokenSettingsRevokeResult,
} from '../../src/v2'

const tokens = useTokenManager({
  list: async () => [] as TokenListItem[],
  create: async payload => ({
    item: { id: 'token-1', name: payload.name, prefix: 'tok', last4: '0001', created: null, last_used: null, status: 'active' } satisfies TokenListItem,
    reveal: { token: 'secret', meta: { name: payload.name } },
  }),
  revoke: async () => {},
  errorMessage: (error, operation) => requestFailureMessage(error, `Token ${operation} failed`),
})

const invites = useInviteManager({
  list: async () => [] as InviteListItem[],
  create: async payload => ({
    item: { code: 'INV-1', note: payload.note, status: 'unused', created: null, expires: null } satisfies InviteListItem,
    reveal: { code: 'INV-1', meta: { note: payload.note } },
  }),
  revoke: async () => {},
})

const tone: CredentialSettingsNoticeTone = 'error'

const tokenPanel = h(TokenSettingsPanel, {
  manager: tokens,
  canCreate: false,
  noticeTone: tone,
  requireCurrentPassword: true,
  scopeOptions: [['all', 'Everything'], ['read', 'Read only', 'lists and exports']] satisfies TokenScopeOption[],
  onRevoked: (result: TokenSettingsRevokeResult) => result.status,
})

const invitePanel = h(InviteSettingsPanel, {
  manager: invites,
  baseUrl: 'https://example.test',
  onCreated: (result: InviteSettingsCreateResult) => result.status,
  onCopyCode: (code: string) => code,
})

const narrow: ActionMenuOption = { key: 'narrow', label: 'Restrict' }
const list = h(TokenList, {
  tokens: [],
  rowActions: (token: TokenListItem) => (token.status === 'active' ? [narrow] : []),
  onRowAction: (key: string | number, token: TokenListItem) => [key, token.id],
})

// The kit's own client is a PasswordTransport.
const client = createApiClient({ storageNamespace: 'types', browserSession: true })
const transport: PasswordTransport = client
const password = usePasswordChange({ api: client })
const button = h(PasswordChangeButton, {
  manager: password,
  username: 'asuka',
  offerTokenRevocation: true,
  onChanged: (change: PasswordChanged) => change.revokedApiTokens satisfies boolean,
})

const section = h(SettingsSection, { title: 'Preferences', description: 'Display.', padded: true, busy: false }, () => h(SettingsRow, { label: 'Week', controlId: 'week', layout: 'stacked' }))
const account = h(AccountSettingsCard, { username: 'asuka', secondary: 'a@example.test', avatarSrc: '' })

void [tokenPanel, invitePanel, list, transport, button, section, account]
