<script setup lang="ts">
import { ref } from 'vue'
import { CreateOutline, DownloadOutline, TrashOutline } from '@vicons/ionicons5'
import { ActionMenu, Card, CardHeader, CardRows, PageHeader, Row, type ActionMenuOption } from '@inator/ui-kit/v2'

// Three menus: a ⋮ in a page header (thinginator's Things: Import and
// Export), a quiet small one at each row's end with icons, a submenu
// (thinginator's "Mark as…": Wanted, Gone), a group, a divider, a link and
// a danger row (a Thing's), and a labelled one. What was chosen is written
// under them.
const said = ref('')
function note(key: string | number) {
  said.value = `Chosen: ${String(key)}`
}

const pageMenu: ActionMenuOption[] = [
  { key: 'import', label: 'Import…' },
  { key: 'export', label: 'Export…' },
]

const thingMenu = (name: string): ActionMenuOption[] => [
  { key: 'edit', label: 'Edit', icon: CreateOutline },
  { key: 'move', label: 'Move to…' },
  { key: 'duplicate', label: 'Duplicate', disabled: name === 'Rail kit' },
  {
    key: 'mark',
    label: 'Mark as…',
    children: [
      { key: 'status:wanted', label: 'Wanted' },
      { key: 'status:gone', label: 'Gone' },
    ],
  },
  {
    type: 'group',
    key: 'copy',
    label: 'Copy',
    children: [
      { key: 'copy:name', label: 'Its name' },
      { key: 'copy:link', label: 'A link to it' },
    ],
  },
  { type: 'divider', key: 'd' },
  { key: 'class', label: 'Open its class', to: '/classes/camera' },
  { key: 'delete', label: 'Delete', tone: 'danger', icon: TrashOutline, onSelect: () => { said.value = `${name} would be deleted` } },
]
</script>

<template>
  <div class="ex-menus">
    <PageHeader title="Things" description="Everything you own, in the places it lives.">
      <template #actions>
        <ActionMenu :options="pageMenu" aria-label="More actions" @select="note" />
      </template>
    </PageHeader>

    <Card>
      <CardHeader title="In the office" />
      <CardRows>
        <Row v-for="name in ['Nikon D750', 'Rail kit', 'Label printer']" :key="name">
          {{ name }}
          <template #actions>
            <ActionMenu :options="thingMenu(name)" :aria-label="`${name} actions`" variant="quiet" size="small" @select="note" />
          </template>
        </Row>
      </CardRows>
    </Card>

    <div class="ex-menus__row">
      <ActionMenu :options="pageMenu" label="Export" @select="note">
        <template #icon><DownloadOutline /></template>
      </ActionMenu>
      <span class="ex-menus__said">{{ said || 'Nothing chosen yet.' }}</span>
    </div>
  </div>
</template>

<style scoped>
.ex-menus {
  display: grid;
  gap: 24px;
}
.ex-menus__row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ex-menus__said {
  color: var(--color-text-muted);
  font-size: 13px;
}
</style>
