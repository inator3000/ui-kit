# Workspace management in the browser

backend-kit 2.16.0 ships the routes (`inator_backend_kit.workspace_management`:
make, rename and delete a workspace, members' roles, removing and leaving,
invite links). These are the browser's half, so an application wires them
instead of copying thinginator's components.

## Routes

`createKitRoutes(api).workspaces` (`KitWorkspaceRoutes`), each sent without the
active workspace (the workspace is in the path):

| call | request |
|---|---|
| `create(name)` | `POST /workspaces` `{name}` |
| `detail<D>(id)` | `GET /workspaces/{id}` (`KitWorkspaceDetail`; `D` adds the application's `detail_extra` fields) |
| `rename(id, name)` | `PATCH /workspaces/{id}` |
| `remove(id, confirmName)` | `DELETE /workspaces/{id}` `{confirm_name}` |
| `setRole(id, userId, role)` | `PATCH /workspaces/{id}/members/{userId}` |
| `removeMember(id, userId)` | `DELETE /workspaces/{id}/members/{userId}` (one's own id: leave) |
| `createInvite(id, {role, note, expires_in_days})` | `POST /workspaces/{id}/invites` → `{…, code}` (shown once) |
| `revokeInvite(id, inviteId)` | `DELETE /workspaces/{id}/invites/{inviteId}` |
| `invite(code)` / `acceptInvite(code)` | `GET /workspace-invites/{code}` / `POST …/accept` |

`rename` and `setRole` need a client with `patch()` (the kit's has it).

## Pieces

- `switchWorkspace(router, setActive, id, to = '/')`: route to `/` first (the
  page's leave question comes first), then `setActive(id)`, then `to`. False
  when a page kept the user. Pages and Settings' screen reload in place
  (`WorkspaceScoped`).
- `NewWorkspaceDialog` (`v-model:show`, `create(name)`, `open(workspace)`,
  `hint`): "Create and switch"; `open` reads `/auth/me` again and switches;
  "<name> created" once it is open. `newWorkspaceDialogOpen` is a shared
  `ref` for the account menu and Settings' switcher.
- `DeleteWorkspaceDialog` (`v-model:show`, `name`, `summary`, `remove(typed)`,
  `exportHint`, `@deleted`): the name typed exactly turns Delete on; a refusal
  (`409 import.in_progress`, …) stays in the dialog.
- `WorkspaceInviteDialog` (`v-model:show`, `workspaceName`, `create(input)`,
  `roleHints`, `linkFor`, `@created`): role, lifetime (1/7/30 days), note; the
  link (`workspaceInviteLink(code)`: `<origin>/join/<code>`) shown once with Copy.
  Someone without an account follows it too: `SignInPage` and `SignUpPage` keep
  `?next=/join/<code>`, say that the account takes a code of its own (unless registration is open), and open
  the invitation after the first sign-in. The account's code and the
  workspace's stay two codes.
- `SettingsMemberInvitesPage` (`routes`, `workspaceId`, `workspaceName`,
  `roleHints`, `linkFor`): an owner's pending links, Revoke after a question,
  "+ Invite member" in the page head.
- `workspaceMemberRoutes(routes, id)`: `SettingsMembersPage`'s `routes` over
  `GET /workspaces/{id}`'s members and the role/remove routes
  (`workspaceSettingsMember` maps one member).
- `JoinWorkspaceRoute` (`code`, `routes`, `workspaces`, `refresh`, `switchTo`,
  `@close`): `JoinWorkspaceDialog` driven by an invite link: reads the invite,
  Accept joins, reads the workspaces again and switches; an unavailable code
  says so; a member already opens it.
- `WORKSPACE_ROLE_LABELS`, `WORKSPACE_ROLE_HINTS` (an application passes its own
  words as `roleHints`), `WORKSPACE_INVITE_ROLES`, `WORKSPACE_INVITE_DAYS`.

## Wiring (sketch)

```vue
<!-- App.vue, inside AppScaffold -->
<NewWorkspaceDialog
  v-model:show="newWorkspaceDialogOpen"
  :create="kit.workspaces.create"
  :open="async ws => { await auth.refreshMe(); return switchWorkspace(router, auth.setActiveWorkspace, ws.id) }"
  hint="You can rename it later. People, places and sources start empty."
/>
<JoinWorkspaceRoute
  :code="route.name === 'join' ? String(route.params.code) : ''"
  :routes="kit.workspaces"
  :workspaces="auth.user?.workspaces ?? []"
  :refresh="auth.refreshMe"
  :switch-to="id => switchWorkspace(router, auth.setActiveWorkspace, id)"
  @close="router.replace('/')"
/>
```

Settings → Workspace: `settingsSections.general` (`SettingsGeneralPage` with
`DeleteWorkspaceDialog` in its `#danger` row), `settingsSections.members`
(`SettingsMembersPage :routes="workspaceMemberRoutes(kit.workspaces, id)"`) and,
for owners, a Member invites section (`SettingsMemberInvitesPage`).
