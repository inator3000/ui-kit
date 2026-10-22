// A PhotoViewer over a page under naive's dark theme and an app brand, for
// photo-viewer-layout.test.mjs. `window.show({ shapes, index, actions, info, originals })`
// opens it on photos of the given shapes (`[[w, h], …]`) with `actions`
// (a count of icon actions; `edit` opens the page's own drawer over the
// viewer), the info panel `open` or `closed`, with `originals` an original
// twice the preview's size per photo, and with `colour` photos of that one
// colour; it resolves once the photo
// on screen has decoded. `window.state` holds what it emitted.
import { createApp, h, nextTick, reactive } from 'vue'
import { NConfigProvider, NDrawer, NDrawerContent, darkTheme } from 'naive-ui'
import { CreateOutline, DownloadOutline, LinkOutline, PersonCircleOutline, StarOutline, TrashOutline } from '@vicons/ionicons5'
import { PhotoViewer, createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'

const theme = createInatorTheme({ primary: '#8b9ef7', primaryHover: '#a5b4fa', primaryPressed: '#6f82e6' })
const HUES = [30, 200, 140, 280, 340, 60]

/** A JPEG data URL of the given size: a gradient, its number, and a bright corner where a film stamps its date. */
function picture(index, [width, height], longest = 800, colour = null) {
  const canvas = document.createElement('canvas')
  const scale = longest / Math.max(width, height)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height)
  const hue = HUES[index % HUES.length]
  gradient.addColorStop(0, `hsl(${hue} 45% 62%)`)
  gradient.addColorStop(1, `hsl(${hue + 30} 40% 30%)`)
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
  if (colour) {
    context.fillStyle = colour
    context.fillRect(0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  }
  context.fillStyle = '#ff9a3d'
  context.font = `700 ${Math.round(canvas.height / 14)}px monospace`
  context.textAlign = 'right'
  context.textBaseline = 'bottom'
  context.fillText("'87 6 14", canvas.width - 16, canvas.height - 12)
  return canvas.toDataURL('image/jpeg', 0.85)
}

const ICONS = [CreateOutline, LinkOutline, PersonCircleOutline, StarOutline, DownloadOutline]
const KEYS = ['edit', 'link', 'portrait', 'cover', 'download', 'six', 'seven']
function actions(count) {
  const list = KEYS.slice(0, Math.max(count - 1, 0)).map((key, index) => ({
    key,
    label: key[0].toUpperCase() + key.slice(1),
    icon: ICONS[index % ICONS.length],
  }))
  if (count > 0) {
    list.push({
      key: 'delete',
      label: 'Delete',
      icon: TrashOutline,
      tone: 'danger',
      confirm: { title: 'Delete this photo?', text: 'It is linked to 3 people.', confirmLabel: 'Delete' },
    })
  }
  return list
}

const state = reactive({ items: [], index: null, actions: [], emitted: [], drawer: false })
window.state = state

createApp({
  render: () => h(NConfigProvider, { theme: darkTheme, themeOverrides: theme }, () =>
    h('div', { style: { ...inatorBrandCssVars(theme), padding: '16px', minHeight: '100vh', boxSizing: 'border-box', background: 'var(--color-surface-0)' } }, [
      h('button', { id: 'opener', type: 'button', onClick: () => { state.index = 0 } }, 'Open'),
      h(PhotoViewer, {
        items: state.items,
        index: state.index,
        actions: state.actions,
        label: 'Media',
        'onUpdate:index': (value) => { state.index = value },
        onAction: (key, item) => {
          state.emitted.push([key, item.id])
          if (key === 'edit') state.drawer = true
        },
      }, {
        info: ({ item }) => h('p', { class: 'fixture-info' }, item.long ? 'A longer note. '.repeat(60) : 'Linked to 3 people and 1 event.'),
      }),
      h(NDrawer, { show: state.drawer, width: 360, 'onUpdate:show': (value) => { state.drawer = value } }, () =>
        h(NDrawerContent, { title: 'Edit' }, () => h('input', { id: 'drawer-field', 'aria-label': 'Title' }))),
    ]),
  ),
}).mount('#app')

window.show = async ({ shapes = [[1200, 1600], [1600, 1200], [1600, 1200]], index = 0, actionCount = 5, info = 'open', long = false, originals = false, colour = null } = {}) => {
  state.index = null
  await nextTick()
  state.items = shapes.map((shape, place) => {
    const url = picture(place, shape, 800, colour)
    return {
      id: `p${place}`,
      previewUrl: url,
      originalUrl: originals ? picture(place, shape, 1600) : null,
      title: `Photo ${place + 1}`,
      meta: ['14 Jun 1987 · Dibrova'],
      description: 'Fictional sample.',
      long,
    }
  })
  state.actions = actions(actionCount)
  state.index = index
  await nextTick()
  if (index === null) return
  await waitForPhoto()
  // The page has no storage (about:blank): the panel's choice lives in the viewer.
  const toggle = document.querySelector('.inator-photo-viewer [aria-label="Details"]')
  if (toggle && (toggle.getAttribute('aria-pressed') === 'true') !== (info === 'open')) {
    toggle.click()
    await nextTick()
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }
}

/** Resolves once the photo on screen (its preview or original) is the requested one and has painted. */
async function waitForPhoto() {
  for (let frame = 0; frame < 300; frame += 1) {
    const image = document.querySelector('.inator-photo-viewer__image')
    const expected = state.items[state.index]
    const src = image?.getAttribute('src')
    if (src && (src === expected?.previewUrl || src === expected?.originalUrl) && image.complete && image.naturalWidth) {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return
    }
    await new Promise(resolve => requestAnimationFrame(resolve))
  }
  throw new Error('the photo never showed')
}
window.waitForPhoto = waitForPhoto
