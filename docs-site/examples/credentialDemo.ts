import type { InviteListItem, KitAdminSettings, KitAdminUser, TokenListItem } from '@inator/ui-kit/v2'

// A pretend backend for the token, invite and admin examples: the lists in
// memory, each request answered after a moment, as backend-kit's
// `/tokens`, `/invites` and `/admin` routes answer.
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
// One "now" for the whole seed, the page's load: two rows made the same
// day are the same instant, not a millisecond or two apart in whatever
// order the clock gave them (the long lists order by it).
const NOW = Date.now()
const daysAgo = (days: number) => new Date(NOW - days * 86400_000).toISOString()
const daysAhead = (days: number) => new Date(NOW + days * 86400_000).toISOString()

export function tokenServer(seed?: TokenListItem[]) {
  let tokens: TokenListItem[] = seed ?? [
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

export function inviteServer(seed?: InviteListItem[]) {
  let invites: InviteListItem[] = seed ?? [
    { code: 'WI-7HX9-AS', note: 'rei', status: 'unused', created: daysAgo(1), expires: daysAhead(6) },
    { code: 'WI-2KQ4-MS', note: 'misaka', status: 'redeemed', created: daysAgo(20), expires: daysAgo(13), redeemed_as: 'misaka' },
    { code: 'WI-9ZZ1-00', note: '', status: 'expired', created: daysAgo(60), expires: daysAgo(30) },
  ]
  return {
    list: async () => { await wait(300); return invites },
    create: async (payload: { note: string; expiresIn: string }) => {
      await wait(600)
      // The server's INVITE_TTL_DAYS: 7 days; a shorter asked lifetime is kept.
      const days = Math.min(Number.parseInt(payload.expiresIn, 10) || 7, 7)
      const item: InviteListItem = { code: `WI-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`, note: payload.note, status: 'unused', created: new Date().toISOString(), expires: daysAhead(days) }
      invites = [item, ...invites]
      return { item, reveal: { code: item.code, meta: { note: payload.note, expires: item.expires } } }
    },
    revoke: async (target: InviteListItem) => {
      await wait(500)
      invites = invites.map(invite => (invite.code === target.code ? { ...invite, status: 'revoked' } : invite))
    },
  }
}

// backend-kit's `/admin`: in an application `createKitRoutes(api).admin`.
// The last admin cannot lose the role; the settings save as they change.
export function adminServer(seed?: KitAdminUser[]) {
  const users: KitAdminUser[] = seed ?? [
    { id: 'u1', username: 'misaka', created: daysAgo(70), last_seen: daysAgo(0), is_admin: true, disabled: false },
    { id: 'u2', username: 'rei', created: daysAgo(40), last_seen: daysAgo(4), is_admin: false, disabled: false },
    { id: 'u3', username: 'shinji', created: daysAgo(25), last_seen: null, is_admin: false, disabled: true },
  ]
  const find = (id: string) => users.find(user => user.id === id)!
  const change = (id: string, patch: Partial<KitAdminUser>) => ({ ...Object.assign(find(id), patch) })
  const lastAdmin = () => Object.assign(new Error('This is the instance’s last admin; make another account an admin first'), { status: 409 })
  let settings: KitAdminSettings = { registration_mode: 'invite', invite_creators: 'admins', invite_default_expires_in: '7d', invite_max_expires_in: '7d' }
  return {
    users: async () => { await wait(300); return users.map(user => ({ ...user })) },
    setAdmin: async ({ id }: { id: string }, isAdmin: boolean) => {
      await wait(300)
      if (!isAdmin && users.filter(user => user.is_admin && !user.disabled).length === 1) throw lastAdmin()
      return change(id, { is_admin: isAdmin })
    },
    disable: async ({ id }: { id: string }) => { await wait(300); return change(id, { disabled: true }) },
    enable: async ({ id }: { id: string }) => { await wait(300); return change(id, { disabled: false }) },
    passwordReset: async () => ({ code: 'Q7mJ2xR9vLp4Tn8KcW3sYb6H', expires: daysAhead(1) }),
    remove: async ({ id }: { id: string }) => { await wait(300); users.splice(users.indexOf(find(id)), 1) },
    settings: async () => ({ ...settings }),
    updateSettings: async (changes: Partial<KitAdminSettings>) => ({ ...(settings = { ...settings, ...changes }) }),
  }
}


// Long lists for the Settings dialog: about a hundred tokens, invites and
// users each, generated from a seed (the same lists on every load), many
// with long names: phrases of 40 to 90 characters, one long word, a URL,
// Cyrillic.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const words = ['home', 'server', 'backup', 'nightly', 'sync', 'laptop', 'cli', 'deploy', 'garage', 'printer', 'camera', 'ci', 'runner', 'staging', 'office', 'kitchen', 'tablet', 'shared', 'grafana', 'scanner']
const cyrillic = ['домашній', 'сервер', 'резервна', 'копія', 'щоночі', 'ноутбук', 'гараж', 'принтер', 'кухня', 'склад', 'синхронізація', 'майстерня']
const longWords = ['Donaudampfschifffahrtsgesellschaftskapitänsmütze', 'supercalifragilisticexpialidocious-automation-runner', 'автоматизованасинхронізаціяархівуфотографій']
function longName(random: () => number, index: number): string {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!
  const phrase = (pool: readonly string[], min: number, max: number) => {
    const target = min + Math.floor(random() * (max - min))
    let out = pick(pool)
    while (out.length < target) out += ` ${pick(pool)}`
    return out
  }
  switch (index % 6) {
    case 0: return phrase(words, 4, 14)
    case 1: return phrase(words, 40, 90)
    case 2: return pick(longWords)
    case 3: return `https://${pick(words)}.${pick(words)}.example.test/hooks/${Math.floor(random() * 1e9).toString(36)}/${pick(words)}-${pick(words)}`
    case 4: return phrase(cyrillic, 40, 90)
    default: return phrase(words, 15, 30)
  }
}
const hex = (random: () => number) => Math.floor(random() * 0x10000).toString(16).padStart(4, '0')

export function manyTokens(count = 100): TokenListItem[] {
  const random = seeded(1)
  const statuses = ['active', 'active', 'active', 'expired', 'revoked'] as const
  return Array.from({ length: count }, (_, i) => {
    const age = Math.floor(random() * 700)
    const status = statuses[Math.floor(random() * statuses.length)]!
    return { id: `s${i}`, name: longName(random, i), prefix: 'tk_', last4: hex(random), created: daysAgo(age), last_used: random() < 0.2 ? null : daysAgo(random() * age), status }
  })
}

export function manyInvites(count = 100): InviteListItem[] {
  const random = seeded(2)
  const statuses = ['unused', 'unused', 'redeemed', 'expired', 'revoked'] as const
  return Array.from({ length: count }, (_, i) => {
    const age = Math.floor(random() * 300)
    const status = statuses[Math.floor(random() * statuses.length)]!
    const code = `WI-${hex(random).toUpperCase()}-${hex(random).slice(0, 2).toUpperCase()}`
    const note = i % 7 === 6 ? '' : longName(random, i)
    return { code, note, status, created: daysAgo(age), expires: status === 'unused' ? daysAhead(1 + random() * 30) : daysAgo(Math.max(0.5, age - 7)), ...(status === 'redeemed' ? { redeemed_as: longName(random, i + 1).split(' ')[0] } : {}) }
  })
}

export function manyUsers(count = 100): KitAdminUser[] {
  const random = seeded(3)
  return [
    { id: 'u1', username: 'misaka', created: daysAgo(900), last_seen: daysAgo(0), is_admin: true, disabled: false },
    ...Array.from({ length: count - 1 }, (_, i) => {
      const age = Math.floor(random() * 900)
      const name = longName(random, i)
      return { id: `u${i + 2}`, username: i % 6 === 0 ? `${name.replaceAll(' ', '.')}${i}` : name.replaceAll(' ', '_'), created: daysAgo(age), last_seen: random() < 0.15 ? null : daysAgo(random() * age), is_admin: random() < 0.1, disabled: random() < 0.15 }
    }),
  ]
}
