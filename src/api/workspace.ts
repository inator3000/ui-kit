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
  /** Select one of the workspaces present in the latest bootstrap payload. */
  setActiveWorkspace(id: EntityId | null): EntityId | null
  clear(): void
}

export interface WorkspaceStoreOptions {
  /** Prefix for the tab-local active workspace key. */
  storageNamespace: string
  /** Defaults to sessionStorage, with an in-memory fallback outside browsers. */
  storage?: ApiStorage
}

function memoryStorage(): ApiStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

function defaultWorkspaceStorage(): ApiStorage {
  try {
    if (typeof globalThis.sessionStorage !== 'undefined') return globalThis.sessionStorage
  } catch {
    // Sandboxed browsers may expose sessionStorage while denying access to it.
  }
  return memoryStorage()
}

/**
 * Create framework-independent workspace state. Only the selected ID is
 * persisted, and sessionStorage keeps that choice local to the current tab.
 */
export function createWorkspaceStore(options: WorkspaceStoreOptions): WorkspaceStore {
  const namespace = options.storageNamespace.trim().replace(/_+$/, '')
  if (!namespace) throw new TypeError('storageNamespace is required')

  const storage = options.storage ?? defaultWorkspaceStorage()
  const activeKey = `${namespace}_active_workspace_id`
  let workspaceRows: readonly WorkspaceAccess[] = []
  let defaultWorkspaceId: EntityId | null = null
  let activeWorkspaceId: EntityId | null = null

  const persistActive = (id: EntityId | null): EntityId | null => {
    activeWorkspaceId = id
    if (id) storage.setItem(activeKey, id)
    else storage.removeItem(activeKey)
    return id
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
      workspaceRows = [...payload.workspaces]
      const availableIds = new Set(workspaceRows.map((workspace) => workspace.id))
      defaultWorkspaceId = payload.default_workspace_id && availableIds.has(payload.default_workspace_id)
        ? payload.default_workspace_id
        : null

      const storedWorkspaceId = storage.getItem(activeKey)
      if (storedWorkspaceId && availableIds.has(storedWorkspaceId)) {
        return persistActive(storedWorkspaceId)
      }
      if (defaultWorkspaceId) return persistActive(defaultWorkspaceId)
      if (workspaceRows.length === 1) return persistActive(workspaceRows[0]?.id ?? null)
      return persistActive(null)
    },
    setActiveWorkspace(id) {
      if (id !== null && !workspaceRows.some((workspace) => workspace.id === id)) {
        throw new TypeError('Active workspace must be present in the current workspace list')
      }
      return persistActive(id)
    },
    clear() {
      workspaceRows = []
      defaultWorkspaceId = null
      persistActive(null)
    },
  }

  return store
}
