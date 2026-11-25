/**
 * The signed-in user at the foot of the v2 `AppScaffold`'s sidebar
 * (`account`): plain data, as the auth store has it. `subtitle` is a line
 * under the name in the account menu's header (a login, a role), and under
 * the name in the block when there are no workspaces.
 */
export interface AppAccount {
  name: string
  subtitle?: string
  /** The user's picture: the API's avatar URL (backend-kit `avatars`); the initial without one. */
  avatar?: string | null
}

/** One of the user's workspaces (`workspaces`): its id, its name and its picture. */
export interface AppWorkspace {
  id: string | number
  name: string
  /** Its picture: the API's workspace avatar URL (backend-kit `workspace_avatars`); the initial without one. */
  avatar?: string | null
}

/** The first letter of a name, in capitals, for a badge or an avatar ("?" for none). */
export function initialOf(name: string): string {
  const first = [...name.trim()][0]
  return first ? first.toLocaleUpperCase() : '?'
}
