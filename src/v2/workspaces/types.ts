// The browser's types of backend-kit's workspace management (2.16.0); the
// API layer's `createKitRoutes().workspaces` implements `KitWorkspaceRoutes`.

/** A request's abort signal (the API layer's `KitRouteContext`). */
export interface KitWorkspaceRouteContext {
  signal?: AbortSignal
}

/** A workspace member's role (backend-kit `workspaces`). */
export type KitWorkspaceRole = 'owner' | 'editor' | 'viewer'
/** The roles an invite link gives: owners are made from members. */
export type KitWorkspaceInviteRole = Exclude<KitWorkspaceRole, 'owner'>

/** A workspace as backend-kit's management routes answer it (made, renamed, joined). */
export interface KitWorkspaceSummary {
  id: string
  name: string
  kind: 'personal' | 'shared'
  role: KitWorkspaceRole
}

/** A member on `GET /workspaces/{id}`; the flags and reasons are the server's. */
export interface KitWorkspaceMember {
  user_id: string
  username: string
  role: KitWorkspaceRole
  joined_at: string | null
  last_seen: string | null
  avatar: string | null
  you: boolean
  personal_owner: boolean
  can_remove: boolean
  can_change_role: boolean
  reasons: { remove?: string | null, change_role?: string | null }
}

/** A pending invite link (its code is shown once, when it is made). */
export interface KitWorkspaceInvite {
  id: string
  role: KitWorkspaceInviteRole
  note: string | null
  created_at: string | null
  expires_at: string
  created_by: string | null
}

/** `GET /workspaces/{id}`: an application's `detail_extra` adds its own fields. */
export interface KitWorkspaceDetail extends KitWorkspaceSummary {
  avatar: string | null
  created_at: string | null
  members: KitWorkspaceMember[]
  /** An owner's pending invites; empty for everyone else. */
  invites: KitWorkspaceInvite[]
  leave_blocked: 'personal' | 'last_owner' | null
  delete_blocked: 'personal' | 'not_owner' | null
}

/** What an invite link offers, read before joining. */
export interface KitWorkspaceInvitePreview {
  workspace_name: string
  role: KitWorkspaceInviteRole
  invited_by: string | null
  expires_at: string
  already_member: boolean
}

export interface KitWorkspaceInviteInput {
  role?: KitWorkspaceInviteRole
  note?: string | null
  /** 1–30 days; the server's default is 7. */
  expires_in_days?: number
}

/**
 * backend-kit's workspace management (`create_workspace_management_router`,
 * 2.16.0): every route names its workspace in the path and is sent without
 * the active workspace's context.
 */
export interface KitWorkspaceRoutes {
  create: (name: string, context?: KitWorkspaceRouteContext) => Promise<KitWorkspaceSummary>
  detail: <Detail extends KitWorkspaceDetail = KitWorkspaceDetail>(id: string, context?: KitWorkspaceRouteContext) => Promise<Detail>
  rename: (id: string, name: string, context?: KitWorkspaceRouteContext) => Promise<KitWorkspaceSummary>
  /** Deletes it for every member; `confirmName` is its name, typed. */
  remove: (id: string, confirmName: string, context?: KitWorkspaceRouteContext) => Promise<unknown>
  setRole: (id: string, userId: string, role: KitWorkspaceRole, context?: KitWorkspaceRouteContext) => Promise<KitWorkspaceMember>
  /** An owner removes a member; a member passing their own id leaves. */
  removeMember: (id: string, userId: string, context?: KitWorkspaceRouteContext) => Promise<unknown>
  createInvite: (id: string, input: KitWorkspaceInviteInput, context?: KitWorkspaceRouteContext) => Promise<KitWorkspaceInvite & { code: string }>
  revokeInvite: (id: string, inviteId: string, context?: KitWorkspaceRouteContext) => Promise<unknown>
  invite: (code: string, context?: KitWorkspaceRouteContext) => Promise<KitWorkspaceInvitePreview>
  acceptInvite: (code: string, context?: KitWorkspaceRouteContext) => Promise<KitWorkspaceSummary>
}
