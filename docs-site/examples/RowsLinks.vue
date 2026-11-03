<script setup lang="ts">
import { AddOutline, ChevronForwardOutline } from '@vicons/ionicons5'
import { Card, CardHeader, CardRows, Row, RowTile } from '@inator/ui-kit/v2'

// Rows as links open in a new tab on a modified or middle click; the last
// row adds something, with a dashed tile.
const things = [
  { id: '7', name: 'Rail kit MCP-290', meta: '000-008 · Supermicro', initials: 'RM' },
  { id: '8', name: 'Power cable C13', meta: '000-007 · Garage › Rack', initials: 'PC' },
]
</script>

<template>
  <Card>
    <CardHeader title="Inside" hint="2" />
    <CardRows>
      <Row v-for="thing in things" :key="thing.id" :to="`/things/${thing.id}`">
        <template #leading>
          <RowTile><span class="initials">{{ thing.initials }}</span></RowTile>
        </template>
        <span class="name">{{ thing.name }}</span>
        <span class="meta">{{ thing.meta }}</span>
        <template #trailing>
          <span class="chevron"><ChevronForwardOutline /></span>
        </template>
      </Row>
      <Row>
        <template #leading>
          <RowTile dashed><AddOutline /></RowTile>
        </template>
        <span class="add">Add inside</span>
      </Row>
    </CardRows>
  </Card>
</template>

<style scoped>
.initials { font-family: var(--ik-font-mono); font-size: 11px; font-weight: 700; }
.name { display: block; overflow: hidden; color: var(--color-text-strong); font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
.meta { display: block; margin-top: 2px; color: var(--color-text-muted); font-size: 12.5px; }
.chevron { display: inline-flex; width: 16px; height: 16px; color: var(--color-text-dim); }
.chevron :deep(svg) { width: 100%; height: 100%; }
.add { color: var(--color-brand); font-weight: 600; }
</style>
