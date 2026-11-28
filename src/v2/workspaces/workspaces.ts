import { ref, type Ref } from 'vue'
import { isNavigationFailure, NavigationFailureType, type Router } from 'vue-router'
import type {
  KitWorkspaceInviteRole,
  KitWorkspaceMember,
  KitWorkspaceRole,
  KitWorkspaceRoutes,
} from '../../api/kit-routes'
import type { SettingsMember, SettingsMemberRoutes } from '../settings/types'

// Workspace management in the browser (backend-kit 2.16.0
// `workspace_management`): what every application with more than one
// workspace needs around the kit's Settings pages, the account menu's
// switcher and `JoinWorkspaceDialog`.

export const WORKSPACE_ROLE_LABELS: Readonly<Record<KitWorkspaceRole, string>> = {
  owner: 'Owner',
  editor: 'Editor',
  viewer: 'Viewer',
}

/** What each role may do, for an invite's role picker; an application gives its own words. */
export const WORKSPACE_ROLE_HINTS: Readonly<Record<KitWorkspaceRole, string>> = {
  owner: 'Everything, members and deletion too',
  editor: 'Adds and changes what is in the workspace',
  viewer: 'Only looks',
}

/** An invite brings an editor or a viewer; owners are made from members. */
export const WORKSPACE_INVITE_ROLES: readonly KitWorkspaceInviteRole[] = ['editor', 'viewer']

/** The lifetimes an invite link is offered with, in days (the server allows 1–30). */
export const WORKSPACE_INVITE_DAYS: readonly number[] = [1, 7, 30]

/** The link an invite's code makes: opened signed in, it joins (`/join/<code>`). */
export function workspaceInviteLink(code: string, origin: string = window.location.origin): string {
  return `${origin}/join/${encodeURIComponent(code)}`
}

/**
 * Work in workspace `id`, in place (`WorkspaceScoped`): route first (the open
 * page's leave question comes first, a closing dialog keeps its screen), then
 * set the active workspace, then go on to `to` (Settings switched from its own
 * header opens again on the same page). False when the navigation was refused:
 * nothing switched.
 */
export async function switchWorkspace(
  router: Router,
  setActive: (id: string) => void,
  id: string | number,
  to: string = '/',
): Promise<boolean> {
  const failure = await router.push('/')
  if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) return false
  setActive(String(id))
  if (to !== '/') await router.replace(to).catch(() => undefined)
  return true
}

/** A member of `GET /workspaces/{id}` as `SettingsMembersPage` lists it. */
export function workspaceSettingsMember(member: KitWorkspaceMember): SettingsMember {
  return {
    id: member.user_id,
    username: member.username,
    role: member.role,
    joined: member.joined_at,
    last_seen: member.last_seen,
    avatar: member.avatar,
    you: member.you,
    can_remove: member.can_remove,
    can_change_role: member.can_change_role,
    reasons: {
      ...(member.reasons.remove ? { remove: member.reasons.remove } : {}),
      ...(member.reasons.change_role ? { change_role: member.reasons.change_role } : {}),
    },
  }
}

/** `SettingsMembersPage`'s routes over backend-kit's for workspace `id`. */
export function workspaceMemberRoutes(routes: KitWorkspaceRoutes, id: string): SettingsMemberRoutes {
  return {
    members: async () => (await routes.detail(id)).members.map(workspaceSettingsMember),
    setRole: async (member, role) => workspaceSettingsMember(await routes.setRole(id, member.id, role as KitWorkspaceRole)),
    remove: member => routes.removeMember(id, member.id),
  }
}

/** The "New workspace" dialog's state, shared by the account menu and Settings' switcher. */
export const newWorkspaceDialogOpen: Ref<boolean> = ref(false)
