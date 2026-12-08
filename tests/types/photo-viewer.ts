import { defineComponent, h } from 'vue'
import {
  PhotoBackdrop,
  PhotoViewer,
  type PhotoViewerAction,
  type PhotoViewerConfirm,
  type PhotoViewerItem,
} from '../../src/v2'

// An application's own SVG icon components.
const DownloadOutline = defineComponent({ name: 'DownloadOutline', render: () => h('svg', { viewBox: '0 0 512 512' }) })
const TrashOutline = defineComponent({ name: 'TrashOutline', render: () => h('svg', { viewBox: '0 0 512 512' }) })

// An application maps its media onto the viewer's items and hands in its
// actions; the viewer emits the chosen action for the item on screen.
const items: PhotoViewerItem[] = [
  {
    id: '019f0000-0000-7000-8000-000000000201',
    previewUrl: '/api/media/a/preview',
    thumbnailUrl: '/api/media/a/thumbnail',
    originalUrl: '/api/media/a/file',
    title: 'Wedding in Dibrova',
    meta: ['Photo · 14 Jun 1987 · Dibrova', 'now Dibrova'],
    description: 'In front of the house.',
    alt: null,
  },
  // A document without a preview: a placeholder in the same frame.
  { id: 'b', title: 'Birth record.pdf', placeholder: 'PDF' },
]
const confirm: PhotoViewerConfirm = { title: 'Delete this photo?', text: 'It is linked to 3 people.', confirmLabel: 'Delete' }
const actions: PhotoViewerAction[] = [
  { key: 'download', label: 'Download', icon: DownloadOutline },
  { key: 'delete', label: 'Delete', icon: TrashOutline, tone: 'danger', disabled: false, hidden: false, confirm },
]

const viewer = h(PhotoViewer, {
  items,
  index: 0,
  'onUpdate:index': (index: number | null) => index,
  images: null,
  actions,
  busy: false,
  actionError: '',
  originals: 'zoom',
  label: 'Media',
  infoKey: 'familyinator.media.info',
  onAction: (key: string, item: PhotoViewerItem) => [key, item.id],
})

// Closed: no index.
const closed = h(PhotoViewer, { items, index: null })

// @ts-expect-error originals load on zoom or on open, nothing else
const badOriginals = h(PhotoViewer, { items, index: 0, originals: 'never' })

// @ts-expect-error an action needs its icon
const noIcon: PhotoViewerAction = { key: 'edit', label: 'Edit' }

const backdrop = h(PhotoBackdrop, { src: 'blob:photo' })

void [viewer, closed, badOriginals, noIcon, backdrop]
