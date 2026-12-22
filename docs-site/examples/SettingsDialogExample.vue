<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  Button, ComboBox, Select, SettingsAccountPage, SettingsDialog, SettingsGeneralPage, SettingsGroup, SettingsHeadParts, SettingsInvitesPage,
  SettingsMembersPage, SettingsRegistrationPage, SettingsRow, SettingsTokensPage, SettingsUsersPage, ToneChip, navIcons,
  settingsSections, useInviteManager, useModalRoute, usePasswordChange, useTokenManager, useToast,
  type SettingsDialogSection, type SettingsMember, type SettingsMemberRoutes,
} from '@inator3000/ui-kit/v2'
import { adminServer, inviteServer, manyInvites, manyTokens, manyUsers, tokenServer } from './credentialDemo'
import { ssoDemoStates, ssoServer, type SsoDemoState } from './ssoDemo'

// A whole Settings dialog over pretend servers, as an application wires it:
// the route is the dialog (`modalRoute('/settings/:rest(.*)*')`), every page
// one flat URL. The nav is in groups: Account (Account, API tokens,
// Invites), Workspace (the switcher, General, Members and the application's
// own Devices page), Instance (Users, Registration) for an admin. The kit's
// pages take the application's routes (adapters); General has the
// application's Default currency row in its `#rows`.
const toast = useToast()
const modal = useModalRoute()

// The pretend account and its workspaces; the members' flags are the server's (no role rules in the pages).
interface Workspace { id: string; name: string; currency: string; members: SettingsMember[] }
const day = 86_400_000
const at = (days: number) => new Date(Date.now() - days * day).toISOString()
const workspaces = reactive<Workspace[]>([
  { id: 'home', name: 'Home', currency: 'EUR', members: [
    { id: 'm1', username: 'jordan', role: 'owner', joined: at(400), last_seen: at(0), you: true, can_remove: false, reasons: { remove: 'That’s you: leave from General' } },
    { id: 'm2', username: 'sam', role: 'editor', joined: at(120), last_seen: at(3) },
    { id: 'm3', username: 'shinji', role: 'viewer', joined: at(30), last_seen: null },
  ] },
  { id: 'office', name: 'Office', currency: 'USD', members: [
    { id: 'o1', username: 'jordan', role: 'editor', joined: at(90), last_seen: at(0), you: true, can_remove: false, can_change_role: false, reasons: { remove: 'That’s you: leave from General', change_role: 'Only an owner changes roles' } },
    { id: 'o2', username: 'casey', role: 'owner', joined: at(300), last_seen: at(1), can_remove: false, can_change_role: false, reasons: { remove: 'Only an owner removes an owner', change_role: 'Only an owner changes roles' } },
  ] },
])
const activeId = ref('home')
const workspace = computed(() => workspaces.find(one => one.id === activeId.value) ?? workspaces[0]!)
const admin = ref(true)

const sections = computed<SettingsDialogSection[]>(() => [
  settingsSections.account,
  settingsSections.tokens,
  settingsSections.invites,
  settingsSections.general,
  settingsSections.members,
  // The application's own page, in the group it names.
  { key: 'devices', label: 'Devices', group: 'workspace', icon: navIcons.servers, keywords: ['sensors', 'esphome'] },
  // The Instance pages only for an instance admin.
  ...(admin.value ? [settingsSections.users, settingsSections.registration] : []),
])

// The adapters: the kit's managers and routes over the pretend servers.
const password = usePasswordChange({ api: { post: async () => { await new Promise(resolve => setTimeout(resolve, 400)); return {} } } })
const tokens = useTokenManager(tokenServer(manyTokens()))
const invites = useInviteManager(inviteServer(manyInvites()))
const instance = adminServer(manyUsers())
// Registration's Single sign-on section, in the state picked beside Open settings.
const ssoState = ref<SsoDemoState | 'none'>('untested')
const ssoOptions = [{ value: 'none', label: 'No single sign-on' }, ...ssoDemoStates]
const sso = computed(() => (ssoState.value === 'none' ? undefined : ssoServer(ssoState.value)))
// Members: a new routes object for another workspace, so the page reads it again.
const memberRoutes = computed<SettingsMemberRoutes>(() => {
  const ws = workspace.value
  return {
    members: async () => ws.members.map(one => ({ ...one })),
    setRole: async (member, role) => Object.assign(ws.members.find(one => one.id === member.id)!, { role }),
    remove: async (member) => { ws.members.splice(ws.members.findIndex(one => one.id === member.id), 1) },
    invite: async (username, role) => {
      const added = { id: `n${Date.now()}`, username, role, joined: new Date().toISOString(), last_seen: null }
      ws.members.unshift(added)
      return added
    },
  }
})
const currencies = [
  { value: 'EUR', label: 'EUR · € · Euro', group: 'Common' },
  { value: 'USD', label: 'USD · $ · US Dollar', group: 'Common' },
  { value: 'UAH', label: 'UAH · ₴ · Ukrainian Hryvnia', group: 'Common' },
  { value: 'GBP', label: 'GBP · £ · British Pound', group: 'All currencies' },
]
</script>

<template>
  <div class="settings-demo">
    <Button variant="primary" @click="modal.push('/settings')">Open settings</Button>
    <Button @click="admin = !admin">{{ admin ? 'Signed in as an admin' : 'Signed in as a member' }}</Button>
    <Select v-model="ssoState" :options="ssoOptions" aria-label="Single sign-on" class="settings-demo__sso" />
  </div>

  <SettingsDialog
    :sections="sections"
    searchable
    :workspaces="workspaces"
    :active-workspace="activeId"
    :workspace-actions="[{ key: 'new', label: 'New workspace', icon: navIcons.add, onSelect: () => toast.info('New workspace (pretend)') }]"
    @select-workspace="id => (activeId = String(id))"
  >
    <template #default="{ section }">
      <SettingsAccountPage v-if="section === 'account'" :user="{ name: 'jordan', email: 'jordan@example.test' }" :password="password" />
      <SettingsTokensPage v-else-if="section === 'tokens'" :manager="tokens" base-url="https://things.example.test" />
      <SettingsInvitesPage v-else-if="section === 'invites'" :manager="invites" base-url="https://things.example.test" />
      <SettingsGeneralPage
        v-else-if="section === 'general'"
        :workspace="workspace"
        :rename="async name => { workspace.name = name }"
        :leave="async () => toast.info('Left (pretend)')"
        :remove="async () => toast.info('Deleted (pretend)')"
        :can-delete="workspace.members.find(one => one.you)?.role === 'owner'"
        :reasons="{ delete: 'Only an owner deletes the workspace' }"
      >
        <!-- The application's own row, after Name. -->
        <template #rows>
          <SettingsRow label="Default currency" description="New things use it when no currency is given.">
            <ComboBox v-model="workspace.currency" :options="currencies" aria-label="Default currency" />
          </SettingsRow>
        </template>
      </SettingsGeneralPage>
      <SettingsMembersPage v-else-if="section === 'members'" :routes="memberRoutes" :workspace-name="workspace.name" />
      <!-- The application's own page: its header parts, then its content. -->
      <template v-else-if="section === 'devices'">
        <SettingsHeadParts><template #description>The sensors and devices of {{ workspace.name }}.</template></SettingsHeadParts>
        <SettingsGroup :title="workspace.name">
          <SettingsRow label="Kitchen thermometer" description="ESPHome · last seen today"><ToneChip tone="success" compact>Online</ToneChip></SettingsRow>
          <SettingsRow label="Garage door" description="ESPHome · last seen 3 d ago"><ToneChip compact>Offline</ToneChip></SettingsRow>
        </SettingsGroup>
      </template>
      <SettingsUsersPage v-else-if="section === 'users'" :routes="instance" current-user-id="u1" can-delete offer-token-revocation base-url="https://things.example.test" />
      <SettingsRegistrationPage v-else-if="section === 'registration'" :key="ssoState" :routes="instance" :sso="sso" />
    </template>
  </SettingsDialog>
</template>

<style>
.settings-demo { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
</style>
