<script setup lang="ts">
import { ArrowDownOutline, ArrowUpOutline, DocumentTextOutline, ReorderTwoOutline } from '@vicons/ionicons5'
import { ref } from 'vue'
import { Button, Card, CardContent, CardRows, Row, RowTile, useReorder } from '@inator/ui-kit/v2'

// Two lists in the application's own order: rows dragged by their handle
// (Move up and down beside it, the keyboard's way), tiles dragged whole.
// `onMove` puts the item there at once; an application then saves the
// order, and puts the old one back if that fails.
const docs = ref(['Receipt', 'Manual', 'Warranty card', 'Photo of the label', 'Service log'])
const tiles = ref(['Camera', 'Lens 50mm', 'Tripod', 'Bag', 'Charger', 'Strap'])

function moveIn(list: string[], from: number, to: number) {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

const rowsEl = ref<HTMLElement | null>(null)
const rows = useReorder({
  container: rowsEl,
  handle: '.ik-reorder-handle',
  label: index => docs.value[index],
  onMove: (from, to) => { docs.value = moveIn(docs.value, from, to) },
})

const tilesEl = ref<HTMLElement | null>(null)
const tileOrder = useReorder({
  container: tilesEl,
  label: index => tiles.value[index],
  onMove: (from, to) => { tiles.value = moveIn(tiles.value, from, to) },
})
</script>

<template>
  <div class="ex-reorder">
    <Card>
      <div ref="rowsEl">
        <CardRows>
          <Row v-for="(doc, index) in docs" :key="doc" v-bind="rows.item(index)">
            <template #leading>
              <RowTile><DocumentTextOutline /></RowTile>
            </template>
            <span class="name">{{ doc }}</span>
            <template #trailing>
              <span class="ik-reorder-handle handle" role="img" :aria-label="`Drag ${doc} to move it`"><ReorderTwoOutline /></span>
              <Button icon-only size="small" variant="quiet" :disabled="index === 0" :aria-label="`Move ${doc} up`" @click="rows.move(index, index - 1)">
                <template #icon><ArrowUpOutline /></template>
              </Button>
              <Button icon-only size="small" variant="quiet" :disabled="index === docs.length - 1" :aria-label="`Move ${doc} down`" @click="rows.move(index, index + 1)">
                <template #icon><ArrowDownOutline /></template>
              </Button>
            </template>
          </Row>
        </CardRows>
      </div>
    </Card>
    <Card>
      <CardContent>
        <div ref="tilesEl" class="tiles">
          <a v-for="(tile, index) in tiles" :key="tile" href="#reorder" class="tile" v-bind="tileOrder.item(index)" @click.prevent>
            {{ tile }}
          </a>
        </div>
      </CardContent>
    </Card>
  </div>
</template>

<style scoped>
.ex-reorder { display: grid; gap: 16px; }
.name { color: var(--color-text-strong); font-weight: 600; }
.handle { display: inline-grid; place-items: center; width: 28px; height: 28px; color: var(--color-text-muted); }
.handle svg { width: 18px; height: 18px; }
.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 12px; --ik-reorder-radius: 12px; }
.tile { display: grid; place-items: center; aspect-ratio: 1; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-surface-2); color: var(--color-text-strong); text-decoration: none; font-size: 13px; }
</style>
