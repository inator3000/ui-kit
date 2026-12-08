import { useInviteManager, useTokenManager } from '../../src/v2'
import { createApiClient, createKitRoutes, type KitApiToken, type KitAuthUser } from '../../src/api'

const api = createApiClient({ storageNamespace: 'types' })

// The managers take the routes as they are.
const kit = createKitRoutes(api)
const tokens = useTokenManager(kit.tokens)
const invites = useInviteManager(kit.invites)

// An application names its own fields on the user and on a token.
interface AppUser extends KitAuthUser { avatar_url: string | null }
interface AppToken extends KitApiToken { workspace_name: string }
const app = createKitRoutes<AppUser, AppToken>(api)
const avatar: Promise<string | null> = app.me().then(user => user.avatar_url)
const workspaces: Promise<string[]> = app.tokens.list().then(list => list.map(token => token.workspace_name))

// An application replaces one call and keeps the rest.
const custom = useTokenManager({
  ...kit.tokens,
  async create(payload, context) {
    const created = await kit.tokens.create(payload, context)
    return { ...created, reveal: { ...created.reveal, meta: { ...created.reveal.meta, name: `${created.item.name} · home` } } }
  },
  errorMessage: (_error, operation) => `Tokens: ${operation} failed`,
})

// @ts-expect-error an application's user carries the kit's fields
createKitRoutes<{ name: string }>(api)

void [tokens, invites, avatar, workspaces, custom]
