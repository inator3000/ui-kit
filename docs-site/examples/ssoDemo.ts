import type { SsoAdminSettings, SsoAdminTest, SsoRoutes } from '@inator/ui-kit/v2'

// A pretend backend-kit `/admin/sso` in one of the states an admin meets:
// nothing configured, configured but not tested, a provider that answers
// with RS256 or only with HS256, and PASSWORD_LOGIN off while three
// accounts have no linked identity.
export type SsoDemoState = 'unconfigured' | 'untested' | 'connected' | 'hs256' | 'password-off'

export const ssoDemoStates: { value: SsoDemoState, label: string }[] = [
  { value: 'unconfigured', label: 'Not configured' },
  { value: 'untested', label: 'Configured, not tested' },
  { value: 'connected', label: 'Connected' },
  { value: 'hs256', label: 'Signs with HS256' },
  { value: 'password-off', label: 'PASSWORD_LOGIN=off, 3 unlinked' },
]

const configured: SsoAdminSettings = {
  configured: true,
  enabled: true,
  label: 'Authentik',
  issuer: 'https://auth.example.org/application/o/thinginator/',
  client_id: 'thinginator',
  client_secret_set: true,
  redirect_uri: 'https://things.example.test/api/auth/oidc/sso/callback',
  registration: false,
  password_login: true,
  password_login_effective: true,
  password_login_lockout: null,
  accounts_without_sso: 0,
  break_glass: false,
  admin_linked: true,
}

const settings: Record<SsoDemoState, SsoAdminSettings> = {
  unconfigured: {
    ...configured, configured: false, enabled: false, label: null, issuer: null, client_id: null,
    client_secret_set: false, admin_linked: undefined,
  },
  untested: configured,
  connected: configured,
  hs256: configured,
  'password-off': { ...configured, password_login: false, password_login_effective: false, accounts_without_sso: 3 },
}

export function ssoServer(state: SsoDemoState): Pick<SsoRoutes, 'admin'> {
  const algorithms = state === 'hs256' ? ['HS256'] : ['RS256']
  return {
    admin: {
      settings: async () => settings[state],
      test: async (): Promise<SsoAdminTest> => ({ ok: true, issuer: configured.issuer!, algorithms, error: null }),
    },
  }
}
