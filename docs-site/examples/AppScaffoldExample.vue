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
  menuDivider,
  menuGroup,
  menuItem,
  navIcons,
  useToast,
} from '@inator/ui-kit/v2'

// An application's frame: the nav (a badge on Places, a group of lists, a
// line), the account at the sidebar's foot with three workspaces (New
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
      @select="onSelect"
      @select-workspace="onSelectWorkspace"
    >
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
