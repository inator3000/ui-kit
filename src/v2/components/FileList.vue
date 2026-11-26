<template>
  <ul
    ref="list"
    class="ik-file-list"
    :class="{ 'ik-file-list--reorderable': reorderable }"
    :aria-label="label || undefined"
    @keydown="onKeydown"
  >
    <li
      v-for="(item, index) in items"
      :key="item.key"
      class="ik-file-list__row"
      :data-key="item.key"
      :data-state="item.state || undefined"
      :aria-busy="item.state === 'busy' ? 'true' : undefined"
      v-bind="reorder.item(index)"
    >
      <button
        v-if="reorderable"
        type="button"
        class="ik-file-list__handle"
        data-file-list-handle
        :aria-label="`${moveLabel} ${nameOf(item)}`"
        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
        :title="dragHint"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
      </button>
      <FileListThumb
        :file="item.file"
        :url="item.thumbnailUrl"
        :images="images"
        :label="item.label || nameOf(item)"
        :alt="item.label || ''"
        :openable="item.openable ?? openable"
        :open-label="openLabel"
        @open="emit('open', index)"
      />
      <span class="ik-file-list__copy">
        <strong class="ik-file-list__name">{{ nameOf(item) }}</strong>
        <small class="ik-file-list__meta">{{ metaOf(item) }}</small>
      </span>
      <span v-if="$slots.actions" class="ik-file-list__actions">
        <slot name="actions" :item="item" :index="index" />
      </span>
    </li>
  </ul>
</template>

<script setup lang="ts">
// A form's files as rows, the same row for a file picked a moment ago and
// for one saved long since (thinginator's Thing form, Misaka 2026-11-26):
// a 48px square picture of it (a photo's own, cropped to fill; the
// document glyph for anything else), its name in bold over its type and
// size in the monospace, or the application's word for it (`meta`: an
// upload going, one that failed, in the danger ink), and the application's
// actions at the end (`#actions`). In a 1px frame on a 10px radius, a
// rule between rows.
// With `reorderable` each row starts with a handle (⠿): a mouse drags the
// row by it, a finger at once (no long press; the page does not scroll
// from it), the others making room (`useReorder`); on a touch screen the
// handle is a 44px target. Alt+↑ / Alt+↓ anywhere in a row, or ↑ / ↓ on its
// handle, move it one place, the focus going with it. The order is the
// application's: `move(from, to)`, the list showing `items` as given.
// `openable` makes a picture a button that opens it (`open(index)`).
import { nextTick, ref } from 'vue'
import { useReorder } from '../composables/useReorder'
import type { AuthedImages } from '../composables/useAuthedImage'
import { formatBytes } from '../format'
import FileListThumb from './FileListThumb.vue'
import type { FileListItem } from './fileList'

const props = withDefaults(defineProps<{
  items: readonly FileListItem[]
  /** Rows can be put in another order: a handle on each, the arrows with Alt. */
  reorderable?: boolean
  /** The list's name for a screen reader ("Photos"). */
  label?: string
  /** How saved thumbnails load: `createAuthedImages(transport)`. Without it the URL is used as it is. */
  images?: AuthedImages | null
  /** A picture is a button that opens it (`open`). */
  openable?: boolean
  /** The handle's name, before the file's: "Move IMG_2.jpg". */
  moveLabel?: string
  /** The handle's tooltip. */
  dragHint?: string
  /** The picture's name as a button, before its label: "Open Lamp, photo 2". */
  openLabel?: string
}>(), {
  reorderable: false,
  label: '',
  images: null,
  openable: false,
  moveLabel: 'Move',
  dragHint: 'Drag to reorder, or Alt+↑ / Alt+↓',
  openLabel: 'Open',
})

const emit = defineEmits<{
  move: [from: number, to: number]
  open: [index: number]
}>()

const list = ref<HTMLElement | null>(null)

const nameOf = (item: FileListItem) => item.name ?? item.file?.name ?? ''
function metaOf(item: FileListItem) {
  if (item.meta) return item.meta
  const type = item.type ?? item.file?.type ?? ''
  const size = item.size ?? item.file?.size
  if (size === undefined || size === null) return type
  return `${type || 'file'} · ${formatBytes(size)}`
}

const reorder = useReorder({
  container: list,
  handle: '[data-file-list-handle]',
  enabled: () => props.reorderable,
  onMove: (from, to) => emit('move', from, to),
  label: index => nameOf(props.items[index] ?? { key: '' }),
})

function onKeydown(event: KeyboardEvent) {
  if (!props.reorderable || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
  const from = event.target as Element | null
  const row = from?.closest<HTMLElement>('.ik-file-list__row')
  if (!row || !list.value?.contains(row)) return
  const onHandle = !!from?.closest('[data-file-list-handle]')
  if (!event.altKey && !onHandle) return
  const index = props.items.findIndex(item => item.key === row.dataset.key)
  if (index < 0) return
  event.preventDefault()
  const to = index + (event.key === 'ArrowUp' ? -1 : 1)
  if (to < 0 || to >= props.items.length) return
  const key = row.dataset.key ?? ''
  reorder.move(index, to)
  // The moved row's handle keeps the focus, wherever the row went.
  void nextTick(() => {
    const moved = list.value?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"] [data-file-list-handle]`)
    moved?.focus({ preventScroll: false })
  })
}
</script>

<style>
.ik-file-list {
  --ik-file-list-thumb: 48px;
  --ik-reorder-radius: 10px;
  display: grid;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  list-style: none;
}

.ik-file-list__row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 8px 10px;
  border-bottom: 1px solid var(--color-border);
  background: var(--ik-card-background, transparent);
}

.ik-file-list__row:first-child {
  border-top-left-radius: 9px;
  border-top-right-radius: 9px;
}

.ik-file-list__row:last-child {
  border-bottom: 0;
  border-bottom-left-radius: 9px;
  border-bottom-right-radius: 9px;
}

.ik-file-list--reorderable .ik-file-list__row {
  padding-left: 2px;
}

/* The handle: a press here drags the row, a finger's at once (no scroll). */
.ik-file-list__handle {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 36px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-dim, var(--color-text-muted));
  cursor: grab;
  touch-action: none;
}

.ik-file-list__handle svg {
  width: 14px;
  height: 14px;
}

@media (hover: hover) and (pointer: fine) {
  .ik-file-list__handle:hover {
    color: var(--color-text-strong);
  }
}

.ik-file-list__handle:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 60%, transparent);
  outline-offset: 0;
}

@media (pointer: coarse) {
  .ik-file-list__handle {
    width: 44px;
    height: 44px;
    margin-right: -8px;
  }
}

.ik-file-list__thumb {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  width: var(--ik-file-list-thumb);
  height: var(--ik-file-list-thumb);
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: color-mix(in srgb, var(--color-text-muted) 8%, transparent);
  color: var(--color-text-muted);
}

.ik-file-list__thumb img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ik-file-list__thumb--open {
  cursor: zoom-in;
}

@media (hover: hover) and (pointer: fine) {
  .ik-file-list__thumb--open:hover {
    border-color: var(--color-brand, var(--color-text-muted));
  }
}

.ik-file-list__thumb--open:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 60%, transparent);
  outline-offset: 1px;
}

.ik-file-list__glyph {
  width: 20px;
  height: 20px;
}

.ik-file-list__copy {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.ik-file-list__name {
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 13.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-file-list__meta {
  overflow: hidden;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-file-list__row[data-state="error"] .ik-file-list__meta {
  color: var(--color-danger, var(--color-error, #ff6b81));
  white-space: normal;
}

.ik-file-list__row[data-state="busy"] .ik-file-list__thumb {
  opacity: .6;
}

/* Taken off until saved: faded, its actions (an Undo) as they were. */
.ik-file-list__row[data-state="removed"] .ik-file-list__thumb,
.ik-file-list__row[data-state="removed"] .ik-file-list__copy {
  opacity: .4;
}

.ik-file-list__row[data-state="removed"] .ik-file-list__name {
  text-decoration: line-through;
}

.ik-file-list__actions {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
}
</style>
