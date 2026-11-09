import type { InviteListItem, TokenListItem } from '@inator/ui-kit/v2'

// A pretend backend for the token and invite examples: the lists in
// memory, each request answered after a moment, as backend-kit's
// `/tokens` and `/invites` routes answer.
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const daysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString()
const daysAhead = (days: number) => new Date(Date.now() + days * 86400_000).toISOString()

export function tokenServer() {
  let tokens: TokenListItem[] = [
    { id: 't1', name: 'home-server sync', prefix: 'tk_', last4: '7f2a', created: daysAgo(40), last_used: daysAgo(0.1), status: 'active' },
    { id: 't2', name: 'laptop cli', prefix: 'tk_', last4: '91c0', created: daysAgo(12), last_used: daysAgo(3), status: 'active' },
    { id: 't3', name: 'old deploy script', prefix: 'tk_', last4: '0be4', created: daysAgo(400), last_used: daysAgo(120), status: 'expired' },
  ]
  return {
    list: async () => { await wait(300); return tokens },
    create: async (payload: { name: string; expiresIn: string; currentPassword?: string }) => {
      await wait(600)
      if (payload.currentPassword === 'wrong') throw new Error('The current password is wrong.')
      const item: TokenListItem = { id: `t${Date.now()}`, name: payload.name, prefix: 'tk_', last4: Math.random().toString(16).slice(2, 6), created: new Date().toISOString(), last_used: null, status: 'active' }
      tokens = [item, ...tokens]
      return { item, reveal: { token: `tk_${crypto.randomUUID().replaceAll('-', '')}`, meta: { name: item.name, expires: payload.expiresIn === 'never' ? null : payload.expiresIn } } }
    },
    revoke: async (target: TokenListItem) => {
      await wait(500)
      tokens = tokens.filter(token => token.id !== target.id)
    },
  }
}

export function inviteServer() {
  let invites: InviteListItem[] = [
    { code: 'WI-7HX9-AS', note: 'rei', status: 'unused', created: daysAgo(1), expires: daysAhead(6) },
    { code: 'WI-2KQ4-MS', note: 'misaka', status: 'redeemed', created: daysAgo(20), expires: daysAgo(13), redeemed_as: 'misaka' },
    { code: 'WI-9ZZ1-00', note: '', status: 'expired', created: daysAgo(60), expires: daysAgo(30) },
  ]
  return {
    list: async () => { await wait(300); return invites },
    create: async (payload: { note: string; expiresIn: string }) => {
      await wait(600)
      const days = Number.parseInt(payload.expiresIn, 10) || 7
      const item: InviteListItem = { code: `WI-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`, note: payload.note, status: 'unused', created: new Date().toISOString(), expires: daysAhead(days) }
      invites = [item, ...invites]
      return { item, reveal: { code: item.code, meta: { note: payload.note, expiresIn: payload.expiresIn } } }
    },
    revoke: async (target: InviteListItem) => {
      await wait(500)
      invites = invites.map(invite => (invite.code === target.code ? { ...invite, status: 'revoked' } : invite))
    },
  }
}
