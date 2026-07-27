import {
  computed,
  getCurrentScope,
  onScopeDispose,
  readonly,
  shallowRef,
  shallowReadonly,
  type ComputedRef,
  type Ref,
} from 'vue'
import type {
  InviteCreatePayload,
  InviteListItem,
  InviteRevealMeta,
  TokenCreatePayload,
  TokenListItem,
  TokenRevealMeta,
} from '../components/credentialTypes'

export type CredentialManagerOperation = 'load' | 'create' | 'revoke'

export interface CredentialManagerRequestContext {
  readonly operation: CredentialManagerOperation
  readonly signal: AbortSignal
}

export interface CredentialManagerCreated<Item, Reveal> {
  item: Item
  reveal: Reveal
}

export interface CredentialManagerOptions<Item, CreatePayload, Reveal> {
  list: (
    context: CredentialManagerRequestContext,
  ) => PromiseLike<readonly Item[]>
  create: (
    payload: CreatePayload,
    context: CredentialManagerRequestContext,
  ) => PromiseLike<CredentialManagerCreated<Item, Reveal>>
  revoke: (
    item: Item,
    context: CredentialManagerRequestContext,
  ) => PromiseLike<unknown>
  key: (item: Item) => string
  markRevoked: (item: Item) => Item
  errorMessage?: (error: unknown, operation: CredentialManagerOperation) => string
}

export type CredentialManagerSkipReason = 'missing-target'

export type CredentialManagerResult<T> =
  | { status: 'applied'; value: T }
  | { status: 'failed'; error: unknown }
  | { status: 'stale' }
  | { status: 'skipped'; reason: CredentialManagerSkipReason }

export type CredentialManagerMutationResult<Value, Item> =
  | {
      status: 'applied'
      value: Value
      refresh: CredentialManagerResult<readonly Item[]>
    }
  | { status: 'failed'; error: unknown }
  | { status: 'stale' }
  | { status: 'skipped'; reason: CredentialManagerSkipReason }

export interface CredentialManager<Item, CreatePayload, Reveal> {
  items: Readonly<Ref<readonly Item[]>>
  loading: Readonly<Ref<boolean>>
  loadError: Readonly<Ref<string | null>>
  createOpen: Readonly<Ref<boolean>>
  creating: Readonly<Ref<boolean>>
  createError: Readonly<Ref<string | null>>
  reveal: Readonly<Ref<Reveal | null>>
  revokeTarget: Readonly<Ref<Item | null>>
  revoking: Readonly<Ref<boolean>>
  revokeError: Readonly<Ref<string | null>>
  busy: ComputedRef<boolean>
  load: () => Promise<CredentialManagerResult<readonly Item[]>>
  openCreate: () => boolean
  closeCreate: () => boolean
  create: (
    payload: CreatePayload,
  ) => Promise<CredentialManagerMutationResult<CredentialManagerCreated<Item, Reveal>, Item>>
  closeReveal: () => void
  openRevoke: (item: Item) => boolean
  closeRevoke: () => boolean
  revoke: () => Promise<CredentialManagerMutationResult<undefined, Item>>
  clear: () => void
}

export interface TokenManagerReveal {
  token: string
  meta: TokenRevealMeta
}

export interface InviteManagerReveal {
  code: string
  meta: InviteRevealMeta
}

export type TokenManagerOptions = Omit<
  CredentialManagerOptions<TokenListItem, TokenCreatePayload, TokenManagerReveal>,
  'key' | 'markRevoked'
>

export type InviteManagerOptions = Omit<
  CredentialManagerOptions<InviteListItem, InviteCreatePayload, InviteManagerReveal>,
  'key' | 'markRevoked'
>

export type TokenManager = Omit<
  CredentialManager<TokenListItem, TokenCreatePayload, TokenManagerReveal>,
  'items'
> & {
  tokens: Readonly<Ref<readonly TokenListItem[]>>
}

export type InviteManager = Omit<
  CredentialManager<InviteListItem, InviteCreatePayload, InviteManagerReveal>,
  'items'
> & {
  invites: Readonly<Ref<readonly InviteListItem[]>>
}

function defaultErrorMessage(
  error: unknown,
  operation: CredentialManagerOperation,
): string {
  if (error instanceof Error && error.message) return error.message
  if (operation === 'load') return 'Credentials could not be loaded'
  if (operation === 'create') return 'Credential creation failed'
  return 'Credential revocation failed'
}

export function useCredentialManager<Item, CreatePayload, Reveal>(
  options: CredentialManagerOptions<Item, CreatePayload, Reveal>,
): CredentialManager<Item, CreatePayload, Reveal> {
  const items = shallowRef<readonly Item[]>([])
  const loading = shallowRef(false)
  const loadError = shallowRef<string | null>(null)
  const createOpen = shallowRef(false)
  const creating = shallowRef(false)
  const createError = shallowRef<string | null>(null)
  const reveal = shallowRef<Reveal | null>(null)
  const revokeTarget = shallowRef<Item | null>(null)
  const revoking = shallowRef(false)
  const revokeError = shallowRef<string | null>(null)
  const busy = computed(() => loading.value || creating.value || revoking.value)
  const formatError = options.errorMessage ?? defaultErrorMessage

  let lifecycle = 0
  let loadGeneration = 0
  let loadController: AbortController | null = null
  let createController: AbortController | null = null
  let revokeController: AbortController | null = null
  let createExecution:
    Promise<CredentialManagerMutationResult<CredentialManagerCreated<Item, Reveal>, Item>>
    | null = null
  let revokeExecution:
    Promise<CredentialManagerMutationResult<undefined, Item>>
    | null = null

  function errorText(error: unknown, operation: CredentialManagerOperation): string {
    try {
      return formatError(error, operation)
    } catch {
      return defaultErrorMessage(error, operation)
    }
  }

  function upsertFirst(item: Item): void {
    const itemKey = options.key(item)
    items.value = [
      item,
      ...items.value.filter(current => options.key(current) !== itemKey),
    ]
  }

  function load(): Promise<CredentialManagerResult<readonly Item[]>> {
    const requestLifecycle = lifecycle
    const requestGeneration = ++loadGeneration
    loadController?.abort()
    const controller = new AbortController()
    loadController = controller
    loading.value = true
    loadError.value = null

    return Promise.resolve()
      .then(() => options.list({ operation: 'load', signal: controller.signal }))
      .then((loadedItems): CredentialManagerResult<readonly Item[]> => {
        if (requestLifecycle !== lifecycle || requestGeneration !== loadGeneration) {
          return { status: 'stale' }
        }
        items.value = [...loadedItems]
        return { status: 'applied', value: items.value }
      })
      .catch((error): CredentialManagerResult<readonly Item[]> => {
        if (requestLifecycle !== lifecycle || requestGeneration !== loadGeneration) {
          return { status: 'stale' }
        }
        loadError.value = errorText(error, 'load')
        return { status: 'failed', error }
      })
      .finally(() => {
        if (requestLifecycle === lifecycle && requestGeneration === loadGeneration) {
          loading.value = false
          if (loadController === controller) loadController = null
        }
      })
  }

  function openCreate(): boolean {
    if (creating.value) return false
    createError.value = null
    reveal.value = null
    createOpen.value = true
    return true
  }

  function closeCreate(): boolean {
    if (creating.value) return false
    createOpen.value = false
    createError.value = null
    return true
  }

  function create(
    payload: CreatePayload,
  ): Promise<CredentialManagerMutationResult<CredentialManagerCreated<Item, Reveal>, Item>> {
    if (createExecution) return createExecution

    const requestLifecycle = lifecycle
    const controller = new AbortController()
    createController = controller
    creating.value = true
    createError.value = null

    const execution: Promise<
      CredentialManagerMutationResult<CredentialManagerCreated<Item, Reveal>, Item>
    > = Promise.resolve()
      .then(() => options.create(payload, { operation: 'create', signal: controller.signal }))
      .then(async (created): Promise<
        CredentialManagerMutationResult<CredentialManagerCreated<Item, Reveal>, Item>
      > => {
        if (requestLifecycle !== lifecycle) return { status: 'stale' }

        upsertFirst(created.item)
        reveal.value = created.reveal
        createOpen.value = false
        const refresh = await load()
        if (requestLifecycle !== lifecycle) return { status: 'stale' }
        return { status: 'applied', value: created, refresh }
      })
      .catch((error): CredentialManagerMutationResult<
        CredentialManagerCreated<Item, Reveal>,
        Item
      > => {
        if (requestLifecycle !== lifecycle) return { status: 'stale' }
        createError.value = errorText(error, 'create')
        return { status: 'failed', error }
      })
      .finally(() => {
        if (requestLifecycle === lifecycle) {
          creating.value = false
          if (createController === controller) createController = null
        }
        if (createExecution === execution) createExecution = null
      })

    createExecution = execution
    return execution
  }

  function closeReveal(): void {
    reveal.value = null
  }

  function openRevoke(item: Item): boolean {
    if (revoking.value) return false
    revokeError.value = null
    revokeTarget.value = item
    return true
  }

  function closeRevoke(): boolean {
    if (revoking.value) return false
    revokeTarget.value = null
    revokeError.value = null
    return true
  }

  function revoke(): Promise<CredentialManagerMutationResult<undefined, Item>> {
    if (revokeExecution) return revokeExecution

    const target = revokeTarget.value
    if (!target) {
      return Promise.resolve({ status: 'skipped', reason: 'missing-target' })
    }

    const requestLifecycle = lifecycle
    const controller = new AbortController()
    revokeController = controller
    revoking.value = true
    revokeError.value = null

    const execution: Promise<CredentialManagerMutationResult<undefined, Item>> = Promise.resolve()
      .then(() => options.revoke(target, { operation: 'revoke', signal: controller.signal }))
      .then(async (): Promise<CredentialManagerMutationResult<undefined, Item>> => {
        if (requestLifecycle !== lifecycle) return { status: 'stale' }

        const targetKey = options.key(target)
        items.value = items.value.map(item =>
          options.key(item) === targetKey ? options.markRevoked(item) : item,
        )
        revokeTarget.value = null
        const refresh = await load()
        if (requestLifecycle !== lifecycle) return { status: 'stale' }
        return { status: 'applied', value: undefined, refresh }
      })
      .catch((error): CredentialManagerMutationResult<undefined, Item> => {
        if (requestLifecycle !== lifecycle) return { status: 'stale' }
        revokeError.value = errorText(error, 'revoke')
        return { status: 'failed', error }
      })
      .finally(() => {
        if (requestLifecycle === lifecycle) {
          revoking.value = false
          if (revokeController === controller) revokeController = null
        }
        if (revokeExecution === execution) revokeExecution = null
      })

    revokeExecution = execution
    return execution
  }

  function clear(): void {
    lifecycle += 1
    loadGeneration += 1
    loadController?.abort()
    createController?.abort()
    revokeController?.abort()
    loadController = null
    createController = null
    revokeController = null
    createExecution = null
    revokeExecution = null
    items.value = []
    loading.value = false
    loadError.value = null
    createOpen.value = false
    creating.value = false
    createError.value = null
    reveal.value = null
    revokeTarget.value = null
    revoking.value = false
    revokeError.value = null
  }

  if (getCurrentScope()) onScopeDispose(clear)

  return {
    items: shallowReadonly(items),
    loading: readonly(loading),
    loadError: readonly(loadError),
    createOpen: readonly(createOpen),
    creating: readonly(creating),
    createError: readonly(createError),
    reveal: shallowReadonly(reveal),
    revokeTarget: shallowReadonly(revokeTarget),
    revoking: readonly(revoking),
    revokeError: readonly(revokeError),
    busy,
    load,
    openCreate,
    closeCreate,
    create,
    closeReveal,
    openRevoke,
    closeRevoke,
    revoke,
    clear,
  }
}

export function useTokenManager(options: TokenManagerOptions): TokenManager {
  const { items, ...manager } = useCredentialManager<
    TokenListItem,
    TokenCreatePayload,
    TokenManagerReveal
  >({
    ...options,
    key: token => token.id,
    markRevoked: (token): TokenListItem => ({ ...token, status: 'revoked' }),
  })
  return { ...manager, tokens: items }
}

export function useInviteManager(options: InviteManagerOptions): InviteManager {
  const { items, ...manager } = useCredentialManager<
    InviteListItem,
    InviteCreatePayload,
    InviteManagerReveal
  >({
    ...options,
    key: invite => invite.code,
    markRevoked: (invite): InviteListItem => ({ ...invite, status: 'revoked' }),
  })
  return { ...manager, invites: items }
}
