import type {
  CredentialManagerCreated,
  CredentialManagerMutationResult,
  CredentialManagerResult,
  InviteManagerReveal,
  TokenManagerReveal,
} from '../../composables/useCredentialManager'
import type {
  InviteListItem,
  TokenListItem,
} from '../credentialTypes'

export type CredentialSettingsNoticeTone = 'info' | 'warning' | 'error'

export type TokenSettingsLoadResult = CredentialManagerResult<readonly TokenListItem[]>
export type TokenSettingsCreateResult = CredentialManagerMutationResult<
  CredentialManagerCreated<TokenListItem, TokenManagerReveal>,
  TokenListItem
>
export type TokenSettingsRevokeResult = CredentialManagerMutationResult<
  undefined,
  TokenListItem
>

export type InviteSettingsLoadResult = CredentialManagerResult<readonly InviteListItem[]>
export type InviteSettingsCreateResult = CredentialManagerMutationResult<
  CredentialManagerCreated<InviteListItem, InviteManagerReveal>,
  InviteListItem
>
export type InviteSettingsRevokeResult = CredentialManagerMutationResult<
  undefined,
  InviteListItem
>

interface CredentialSettingsActionManager<
  Item,
  CreatePayload,
  LoadResult,
  CreateResult,
  RevokeResult,
> {
  load: () => Promise<LoadResult>
  openCreate: () => boolean
  closeCreate: () => boolean
  create: (payload: CreatePayload) => Promise<CreateResult>
  closeReveal: () => void
  openRevoke: (item: Item) => boolean
  closeRevoke: () => boolean
  revoke: () => Promise<RevokeResult>
}

interface CredentialSettingsActionOptions<
  Item,
  CreatePayload,
  LoadResult,
  CreateResult,
  RevokeResult,
> {
  manager: () => CredentialSettingsActionManager<
    Item,
    CreatePayload,
    LoadResult,
    CreateResult,
    RevokeResult
  >
  visible: () => boolean
  canCreate: () => boolean
  canRevoke: () => boolean
  onLoaded?: (result: LoadResult) => void
  onCreated?: (result: CreateResult) => void
  onRevoked?: (result: RevokeResult) => void
}

/**
 * Permission-aware operation wiring shared by the token and invite settings
 * composites. This is kept out of the package facade; applications should use
 * TokenSettingsPanel or InviteSettingsPanel rather than coordinating it.
 */
export function createCredentialSettingsActions<
  Item,
  CreatePayload,
  LoadResult,
  CreateResult,
  RevokeResult,
>(
  options: CredentialSettingsActionOptions<
    Item,
    CreatePayload,
    LoadResult,
    CreateResult,
    RevokeResult
  >,
) {
  const creationAllowed = () => options.visible() && options.canCreate()
  const revocationAllowed = () => options.visible() && options.canRevoke()

  async function reload(): Promise<LoadResult | undefined> {
    if (!options.visible()) return undefined
    const result = await options.manager().load()
    options.onLoaded?.(result)
    return result
  }

  function openCreate(): boolean {
    return creationAllowed() && options.manager().openCreate()
  }

  function closeCreate(): boolean {
    return options.manager().closeCreate()
  }

  async function create(payload: CreatePayload): Promise<CreateResult | undefined> {
    const manager = options.manager()
    if (!creationAllowed()) {
      manager.closeCreate()
      manager.closeReveal()
      return undefined
    }
    const result = await manager.create(payload)
    if (manager !== options.manager() || !creationAllowed()) manager.closeReveal()
    options.onCreated?.(result)
    return result
  }

  function closeReveal(): void {
    options.manager().closeReveal()
  }

  function openRevoke(item: Item): boolean {
    return revocationAllowed() && options.manager().openRevoke(item)
  }

  function closeRevoke(): boolean {
    return options.manager().closeRevoke()
  }

  async function revoke(): Promise<RevokeResult | undefined> {
    const manager = options.manager()
    if (!revocationAllowed()) {
      manager.closeRevoke()
      return undefined
    }
    const result = await manager.revoke()
    options.onRevoked?.(result)
    return result
  }

  function dismissForbiddenState(): void {
    const manager = options.manager()
    if (!creationAllowed()) {
      manager.closeCreate()
      manager.closeReveal()
    }
    if (!revocationAllowed()) manager.closeRevoke()
  }

  return {
    reload,
    openCreate,
    closeCreate,
    create,
    closeReveal,
    openRevoke,
    closeRevoke,
    revoke,
    dismissForbiddenState,
  }
}
