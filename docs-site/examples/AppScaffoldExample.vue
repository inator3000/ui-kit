<script setup lang="ts">
import { AddOutline } from '@vicons/ionicons5'
import { ref } from 'vue'
import {
  AppScaffold,
  Card,
  CardContent,
  CardHeader,
  PageAction,
  PageHeader,
  PageShell,
  NotificationBell,
  menuDivider,
  menuGroup,
  menuItem,
  navIcons,
  navSearchSource,
  useNotificationInbox,
  useToast,
} from '@inator/ui-kit/v2'

// An application's frame: Search and the notification bell at the sidebar's
// top (four unread, one of them from the Office workspace), the nav (a badge
// on Places, a group of lists, a line), the account at the sidebar's foot with three workspaces (New
// workspace and Manage workspaces under them), and a page on the v2
// frame. Settings and Sign out are in the account's menu; the links go
// somewhere (the docs' router keeps them in memory); Sign out is an action
// reported as `select`, a workspace chosen `selectWorkspace`.
// Narrow the window to a phone's width: the sidebar becomes a bar with a ☰
// and the nav a drawer.
const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard),
  menuItem('Things', '/things', navIcons.inventory),
  menuItem('Places', '/places', navIcons.home, { badge: '3' }),
  menuItem('Classes', '/classes', navIcons.categories),
  menuDivider(),
  menuGroup('Lists', 'lists', navIcons.tasks, [
    menuItem('Wanted', '/lists/wanted', null),
    menuItem('Lent out', '/lists/lent', null),
  ]),
]
const bottomNav = [
  menuItem('Settings', '/settings', navIcons.settings),
  menuItem('Sign out', '__logout', navIcons.logout),
]

// Plain data, as an auth store and a workspace store hold it.
const account = { name: 'misaka', subtitle: 'misaka.eth · owner' }
// The bell's notifications, served from memory as backend-kit's routes would.
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const rows = [
  { id: 'n1', event: 'loan.due', title: 'Drill is due back today', body: 'Lent to Kuroko on 10 November.', url: '/lists/lent', workspace_id: '1', created_at: ago(12), read_at: null },
  { id: 'n2', event: 'place.moved', title: '4 things moved to Garage', body: 'Moved by Rei from the hall shelf.', url: '/places', workspace_id: '1', created_at: ago(95), read_at: null },
  { id: 'n3', event: 'wanted.found', title: 'Bosch GSR 18V-55 cordless drill driver with two batteries and the charging case was added to Wanted', body: 'Label printer, in Office, on the second shelf from the window.', url: '/lists/wanted', workspace_id: '1', created_at: ago(60 * 3), read_at: null },
  { id: 'n4', event: 'loan.due', title: 'Ladder is a week overdue', body: 'Lent to Kuroko on 2 November.', url: '/lists/lent', workspace_id: '2', created_at: ago(60 * 5), read_at: null },
  { id: 'n5', event: 'invite.accepted', title: 'Rei joined Home', body: '', url: null, workspace_id: '1', created_at: ago(60 * 30), read_at: ago(60 * 29) },
  { id: 'n6', event: 'place.moved', title: 'Camping box moved to Attic', body: 'Moved by you.', url: '/places', workspace_id: '1', created_at: ago(60 * 50), read_at: ago(60 * 49) },
]
const inbox = useNotificationInbox({
  api: {
    get: async <T,>(path: string) => (path.includes('/unread-count')
      ? { unread: rows.filter(row => !row.read_at).length }
      : { items: rows, next_cursor: null }) as T,
    post: async <T,>() => undefined as T,
  },
  pollMs: 3_600_000,
})
const eventIcons = { loan: 'date', place: 'places', wanted: 'favourite', invite: 'members' } as const
const search = [navSearchSource(nav)]

const workspaces = [
  { id: 1, name: 'Home' },
  { id: 2, name: 'Office' },
  { id: 3, name: "Parents' house" },
]
const activeWorkspace = ref(1)
const workspaceNav = [
  menuItem('New workspace', 'new-workspace', navIcons.newWorkspace),
  menuItem('Manage workspaces', '/settings/workspaces', navIcons.workspaces),
]

const toast = useToast()
function onSelect(key: string) {
  toast.info(`select: ${key}`)
}
function onSelectWorkspace(id: string | number) {
  activeWorkspace.value = Number(id)
  toast.info(`selectWorkspace: ${id}`)
}
</script>

<template>
  <div class="ex-app">
    <AppScaffold
      authenticated
      brand-name="Thing"
      :nav="nav"
      :bottom-nav="bottomNav"
      :account="account"
      :workspaces="workspaces"
      :active-workspace="activeWorkspace"
      :workspace-nav="workspaceNav"
      :expanded="['lists']"
      :persist-sidebar="false"
      :search="search"
      @select="onSelect"
      @select-workspace="onSelectWorkspace"
    >
      <template #actions>
        <NotificationBell
          :inbox="inbox"
          :workspaces="{ '1': 'Home', '2': 'Office' }"
          :current-workspace="String(activeWorkspace)"
          :event-icons="eventIcons"
          @settings="toast.info('settings: the notification settings would open')"
        />
      </template>
      <PageShell>
        <PageHeader title="Things" description="128 things in 14 places · 3 wanted">
          <template #actions>
            <PageAction label="Add thing">
              <template #icon><AddOutline /></template>
            </PageAction>
          </template>
        </PageHeader>
        <Card>
          <CardHeader title="Recently added" hint="7 this week" />
          <CardContent>The page is the application's: the scaffold draws the frame around it.</CardContent>
        </Card>
        <Card>
          <CardHeader title="Places" />
          <CardContent>Garage, Office, Kitchen, the shelf in the hall.</CardContent>
        </Card>
      </PageShell>
    </AppScaffold>
  </div>
</template>

<style scoped>
/* The frame fills the window in an application; here a box 560px tall. */
.ex-app {
  --ik-app-height: 560px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}
</style>
