<script setup lang="ts">
import { AddOutline } from '@vicons/ionicons5'
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  AppScaffold,
  Card,
  CardContent,
  CardHeader,
  PageAction,
  PageHeader,
  PageShell,
  menuGroup,
  menuItem,
  navIcons,
  useToast,
} from '@inator/ui-kit/v2'

// The phone tab bar as a floating glass pill, with Thinginator's nav: four
// tabs and More (Classes,
// the account, the workspaces, Settings, Sign out). The pages are demo
// content; Things is a grid of cards with colourful covers so the bar's
// blur has something to show as they scroll under it.
const tab = { phoneTab: true }
// `#phone-tabs/full?pages=N` adds N more pages to More, to see a long list.
const EXTRA_PAGES = ['Locations', 'Tags', 'Labels', 'Reports', 'Imports', 'Exports', 'Warranties',
  'Receipts', 'Loans', 'Archive', 'Trash', 'Activity', 'Templates', 'Integrations', 'Help']
const readHashNumber = (key: string) => Number(new URLSearchParams(location.hash.split('?')[1] ?? '').get(key)) || 0
const pagesCount = ref(readHashNumber('pages'))
// `?groups=1` adds a group to More, as steaminator's CS2 Farm
// (its key the route of its first page).
const groupsOn = ref(readHashNumber('groups') > 0)
const nav = computed(() => [
  menuItem('Dashboard', '/', navIcons.dashboard, tab),
  menuItem('Things', '/things', navIcons.inventory, tab),
  menuItem('Lists', '/lists', navIcons.lists, tab),
  menuItem('Maintenance', '/maintenance', navIcons.tasks, { badge: '3', ...tab }),
  menuItem('Classes', '/classes', navIcons.categories),
  ...(groupsOn.value ? [menuGroup('CS2 Farm', '/farm', navIcons.farm, [
    menuItem('Farm Stats', '/farm', navIcons.stats),
    menuItem('Servers', '/farm/servers', navIcons.services),
    menuItem('Pools', '/farm/pools', navIcons.buckets),
    menuItem('Proxies', '/farm/proxies', navIcons.proxies),
  ])] : []),
  ...Array.from({ length: Math.min(pagesCount.value, 40) }, (_, i) => {
    const label = EXTRA_PAGES[i] ?? `Page ${i + 1}`
    return menuItem(label, `/classes?p=${i + 1}`, navIcons.categories)
  }),
])
const bottomNav = [
  menuItem('Settings', '/settings', navIcons.settings),
  menuItem('Sign out', '__logout', navIcons.logout),
]
const account = { name: 'misaka', subtitle: 'misaka.eth · owner' }
// `?ws=20` fills the list with that many
// workspaces, to see how a long one scrolls.
const WORKSPACE_NAMES = ['Home', 'Office', "Parents' house", 'Garage', 'Summer cottage', 'Workshop',
  'Storage unit', 'Studio', 'Grandma\'s flat', 'Boat', 'Lab', 'Kyiv flat', 'Lviv flat', 'Camper van',
  'Band rehearsal room', 'Coworking desk', 'School club', 'Allotment shed', 'Rental #1', 'Rental #2',
  'Rental #3', 'Rental #4', 'Rental #5', 'Rental #6', 'Archive']
// Read on every hash change too: editing the link on an open page does not
// reload it, so a count read once would keep the old list.
const readWsCount = () => Number(new URLSearchParams(location.hash.split('?')[1] ?? '').get('ws')) || 3
const wsCount = ref(readWsCount())
const onHash = () => { wsCount.value = readWsCount(); pagesCount.value = readHashNumber('pages'); groupsOn.value = readHashNumber('groups') > 0 }
window.addEventListener('hashchange', onHash)
onBeforeUnmount(() => window.removeEventListener('hashchange', onHash))
const workspaces = computed(() => Array.from({ length: Math.min(Math.max(wsCount.value, 1), 60) }, (_, i) => ({
  id: i + 1,
  name: WORKSPACE_NAMES[i] ?? `Workspace ${i + 1}`,
})))
const activeWorkspace = ref(1)
const workspaceNav = [menuItem('Manage workspaces', '/settings/workspaces', navIcons.workspaces)]

const route = useRoute()
const path = computed(() => route.path)

const hues = [12, 38, 160, 200, 262, 320, 95, 225, 290, 0, 180, 52]
const names = [
  'Drill', 'Camera', 'Bike', 'Tent', 'Kettle', 'Router', 'Guitar', 'Projector', 'Sewing machine',
  'Ladder', 'Vacuum', 'Speaker', 'Monitor', 'Snowboard', 'Toolbox', 'Coffee grinder', 'Lamp', 'Printer',
  'Kayak', 'Drone', 'Telescope', 'Blender', 'Heater', 'Backpack',
]
const places = ['Garage', 'Office', 'Kitchen', 'Hall shelf', 'Attic', 'Basement']
const things = names.map((name, i) => {
  const h = hues[i % hues.length]
  return {
    name,
    place: places[i % places.length],
    cover: `linear-gradient(135deg, hsl(${h} 85% 58%), hsl(${(h + 60) % 360} 80% 45%) 60%, hsl(${(h + 140) % 360} 75% 35%))`,
  }
})
const lists = [
  { name: 'Wanted', count: 7 },
  { name: 'Lent out', count: 3 },
  { name: 'To sell', count: 5 },
  { name: 'Packing: camping', count: 18 },
]
const maintenance = [
  { name: 'Bike: chain and brakes', due: 'Overdue by 4 days', hot: true },
  { name: 'Heater: filter', due: 'Overdue by 2 weeks', hot: true },
  { name: 'Coffee grinder: burrs', due: 'Overdue by 1 day', hot: true },
  { name: 'Kayak: hull check', due: 'In 3 weeks', hot: false },
  { name: 'Printer: heads', due: 'In 2 months', hot: false },
]
const classes = ['Tools', 'Electronics', 'Sport', 'Kitchen', 'Music', 'Outdoor', 'Furniture']

const toast = useToast()
function onSelect(key: string) {
  toast.info(`select: ${key}`)
}
function onSelectWorkspace(id: string | number) {
  activeWorkspace.value = Number(id)
}
</script>

<template>
  <AppScaffold
    authenticated
    brand-name="Thing"
    :nav="nav"
    :bottom-nav="bottomNav"
    :account="account"
    :workspaces="workspaces"
    :active-workspace="activeWorkspace"
    :workspace-nav="workspaceNav"
    :persist-sidebar="false"
    phone-tabs
    phone-tabs-more="always"
    phone-tabs-style="floating"
    @select="onSelect"
    @select-workspace="onSelectWorkspace"
  >
    <PageShell v-if="path === '/things'">
      <PageHeader title="Things" description="128 things in 14 places · 3 wanted">
        <template #actions>
          <PageAction label="Add thing" @click="toast.info('Add thing')">
            <template #icon><AddOutline /></template>
          </PageAction>
        </template>
      </PageHeader>
      <div class="pt-grid">
        <article v-for="t in things" :key="t.name" class="pt-tile">
          <div class="pt-tile__cover" :style="{ background: t.cover }" />
          <div class="pt-tile__body">
            <div class="pt-tile__name">{{ t.name }}</div>
            <div class="pt-tile__meta">{{ t.place }}</div>
          </div>
        </article>
      </div>
    </PageShell>

    <PageShell v-else-if="path === '/lists'">
      <PageHeader title="Lists" description="4 lists">
        <template #actions>
          <PageAction label="New list" @click="toast.info('New list')">
            <template #icon><AddOutline /></template>
          </PageAction>
        </template>
      </PageHeader>
      <Card v-for="l in lists" :key="l.name">
        <CardHeader :title="l.name" :hint="`${l.count} things`" />
        <CardContent>
          <div class="pt-strip">
            <span v-for="t in things.slice(0, Math.min(l.count, 6))" :key="t.name" :style="{ background: t.cover }" />
          </div>
        </CardContent>
      </Card>
    </PageShell>

    <PageShell v-else-if="path === '/maintenance'">
      <PageHeader title="Maintenance" description="3 overdue · 2 upcoming" />
      <Card v-for="m in maintenance" :key="m.name">
        <CardHeader :title="m.name" :hint="m.due" />
        <CardContent>
          <span :class="m.hot ? 'pt-due pt-due--hot' : 'pt-due'">{{ m.hot ? 'Overdue' : 'Scheduled' }}</span>
        </CardContent>
      </Card>
    </PageShell>

    <PageShell v-else-if="path === '/classes'">
      <PageHeader title="Classes" description="7 classes (in More on a phone)" />
      <div class="pt-grid">
        <article v-for="(c, i) in classes" :key="c" class="pt-tile">
          <div class="pt-tile__cover pt-tile__cover--short" :style="{ background: things[i * 3 % things.length].cover }" />
          <div class="pt-tile__body"><div class="pt-tile__name">{{ c }}</div></div>
        </article>
      </div>
    </PageShell>

    <PageShell v-else-if="path.startsWith('/settings')">
      <PageHeader title="Settings" description="Demo page" />
      <Card><CardContent>Settings would open here.</CardContent></Card>
    </PageShell>

    <PageShell v-else>
      <PageHeader title="Dashboard" description="Home · 128 things" />
      <div class="pt-hero" :style="{ background: things[3].cover }">
        <div class="pt-hero__num">128</div>
        <div>things in 14 places</div>
      </div>
      <Card>
        <CardHeader title="Recently added" hint="7 this week" />
        <CardContent>
          <div class="pt-strip">
            <span v-for="t in things.slice(6, 13)" :key="t.name" :style="{ background: t.cover }" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader title="Maintenance" hint="3 overdue" />
        <CardContent>Bike, heater and coffee grinder are overdue. Open the Maintenance tab.</CardContent>
      </Card>
      <div class="pt-grid">
        <article v-for="t in things.slice(12)" :key="t.name" class="pt-tile">
          <div class="pt-tile__cover pt-tile__cover--short" :style="{ background: t.cover }" />
          <div class="pt-tile__body">
            <div class="pt-tile__name">{{ t.name }}</div>
            <div class="pt-tile__meta">{{ t.place }}</div>
          </div>
        </article>
      </div>
    </PageShell>
  </AppScaffold>
</template>

<style scoped>
.pt-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}
.pt-tile {
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface-1, var(--color-surface-2));
}
.pt-tile__cover { aspect-ratio: 4 / 3; }
.pt-tile__cover--short { aspect-ratio: 2 / 1; }
.pt-tile__body { padding: 10px 12px 12px; }
.pt-tile__name { color: var(--color-text-strong); font-weight: 600; font-size: 14px; }
.pt-tile__meta { color: var(--color-text-muted); font-size: 12px; }
.pt-strip { display: flex; gap: 8px; overflow: hidden; }
.pt-strip span { flex: none; width: 52px; height: 52px; border-radius: 10px; }
.pt-hero {
  padding: 22px 20px;
  border-radius: 14px;
  color: #fff;
  font-weight: 600;
  text-shadow: 0 1px 6px rgba(0, 0, 0, .35);
}
.pt-hero__num { font-size: 40px; font-weight: 800; line-height: 1.1; }
.pt-due { font-size: 12px; font-weight: 600; color: var(--color-text-muted); }
.pt-due--hot { color: var(--color-danger, #ff5c5c); }
</style>
