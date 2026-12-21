import type { ApiStorage } from './client'
import type { EntityId } from '../types'

export type WorkspaceRole = 'owner' | 'editor' | 'viewer'

export type WorkspaceKind = 'personal' | 'shared'

/** A workspace together with the current user's membership role. */
export interface WorkspaceAccess {
  id: EntityId
  name: string
  kind: WorkspaceKind
  role: WorkspaceRole
}

/** Workspace context returned by the authenticated user bootstrap endpoint. */
export interface WorkspaceBootstrap {
  /**
   * The signed-in user's id, as `/auth/me` sends it: whose last pick this is.
   * Without it a last pick is forgotten whenever its session ends.
   */
  id?: string | number | null
  workspaces: readonly WorkspaceAccess[]
  default_workspace_id: EntityId | null
}

/** Minimal contract consumed by the shared API client. */
export interface WorkspaceProvider {
  getActiveWorkspaceId(): EntityId | null
}

export interface WorkspaceStore extends WorkspaceProvider {
  readonly workspaces: readonly WorkspaceAccess[]
  readonly defaultWorkspaceId: EntityId | null
  readonly activeWorkspaceId: EntityId | null
  /** Reconcile server memberships with the active workspace for this tab. */
  sync(payload: WorkspaceBootstrap): EntityId | null
  /**
   * Select one of the workspaces present in the latest bootstrap payload: the
   * user's own choice, which tabs opened later start with.
   */
  setActiveWorkspace(id: EntityId | null): EntityId | null
  /** Forget the workspaces, this tab's selection and the last pick, as a sign-out does. */
  clear(options?: WorkspaceClearOptions): void
}

export interface WorkspaceClearOptions {
  /**
   * The session ended without a sign-out (it expired): keep the last pick for
   * when the same user signs in again. Another account never gets it.
   */
  keepLastPicked?: boolean
}

export interface WorkspaceStoreOptions {
  /** Prefix for the store's keys. */
  storageNamespace: string
  /** Defaults to sessionStorage, with an in-memory fallback outside browsers. */
  storage?: ApiStorage
  /**
   * Where the last pick is kept for tabs opened later. Defaults to
   * localStorage, with an in-memory fallback outside browsers.
   */
  lastPickedStorage?: ApiStorage
}

function memoryStorage(): ApiStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

function browserStorage(name: 'sessionStorage' | 'localStorage'): ApiStorage {
  try {
    if (typeof globalThis[name] !== 'undefined') return globalThis[name]
  } catch {
    // Sandboxed browsers may expose a storage while denying access to it.
  }
  return memoryStorage()
}

/**
 * Create framework-independent workspace state. sessionStorage keeps the
 * selected ID local to the current tab; localStorage keeps the user's last
 * pick, which only a tab without a selection of its own reads.
 */
export function createWorkspaceStore(options: WorkspaceStoreOptions): WorkspaceStore {
  const namespace = options.storageNamespace.trim().replace(/_+$/, '')
  if (!namespace) throw new TypeError('storageNamespace is required')

  const storage = options.storage ?? browserStorage('sessionStorage')
  const lastPickedStorage = options.lastPickedStorage ?? browserStorage('localStorage')
  const activeKey = `${namespace}_active_workspace_id`
  const lastPickedKey = `${namespace}_last_workspace_id`
  const lastPickedUserKey = `${namespace}_last_workspace_user_id`
  let workspaceRows: readonly WorkspaceAccess[] = []
  let defaultWorkspaceId: EntityId | null = null
  let activeWorkspaceId: EntityId | null = null
  let userId: string | null = null

  const persistActive = (id: EntityId | null): EntityId | null => {
    activeWorkspaceId = id
    if (id) storage.setItem(activeKey, id)
    else storage.removeItem(activeKey)
    return id
  }

  const persistLastPicked = (id: EntityId | null) => {
    try {
      if (id) lastPickedStorage.setItem(lastPickedKey, id)
      else lastPickedStorage.removeItem(lastPickedKey)
      if (id && userId) lastPickedStorage.setItem(lastPickedUserKey, userId)
      else lastPickedStorage.removeItem(lastPickedUserKey)
    } catch {
      // A full storage must not stop the switch in this tab.
    }
  }

  const store: WorkspaceStore = {
    get workspaces() {
      return workspaceRows
    },
    get defaultWorkspaceId() {
      return defaultWorkspaceId
    },
    get activeWorkspaceId() {
      return activeWorkspaceId
    },
    getActiveWorkspaceId: () => activeWorkspaceId,
    sync(payload) {
      userId = payload.id == null ? null : String(payload.id)
      workspaceRows = [...payload.workspaces]
      const availableIds = new Set(workspaceRows.map((workspace) => workspace.id))
      defaultWorkspaceId = payload.default_workspace_id && availableIds.has(payload.default_workspace_id)
        ? payload.default_workspace_id
        : null

      const storedWorkspaceId = storage.getItem(activeKey)
      if (storedWorkspaceId && availableIds.has(storedWorkspaceId)) {
        return persistActive(storedWorkspaceId)
      }
      const lastPickedId = lastPickedStorage.getItem(lastPickedUserKey) === userId
        ? lastPickedStorage.getItem(lastPickedKey)
        : null
      if (lastPickedId && availableIds.has(lastPickedId)) return persistActive(lastPickedId)
      if (defaultWorkspaceId) return persistActive(defaultWorkspaceId)
      if (workspaceRows.length === 1) return persistActive(workspaceRows[0]?.id ?? null)
      return persistActive(null)
    },
    setActiveWorkspace(id) {
      if (id !== null && !workspaceRows.some((workspace) => workspace.id === id)) {
        throw new TypeError('Active workspace must be present in the current workspace list')
      }
      persistLastPicked(id)
      return persistActive(id)
    },
    clear({ keepLastPicked = false } = {}) {
      if (!keepLastPicked || !lastPickedStorage.getItem(lastPickedUserKey)) persistLastPicked(null)
      userId = null
      workspaceRows = []
      defaultWorkspaceId = null
      persistActive(null)
    },
  }

  return store
}
