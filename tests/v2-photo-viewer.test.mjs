import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The v2 PhotoViewer's contract with the application: a native dialog named
// by `label`; paging with wrap-around; the keyboard (arrows page, then pan
// once zoomed; + - 0 zoom; keys in a field of the info are the field's);
// actions that ask first in a centred ConfirmDialog and emit only once
// confirmed, never for another photo; busy holds the actions and the
// close; no blink (the old photo stays until the next has decoded, a stale
// one is dropped); the neighbours preloaded, originals only once zoomed in
// (or at once with `originals: 'open'`); the info panel's remembered
// choice; actions that do not fit a 360px phone in a ⋯ ActionMenu whose
// phone sheet runs them. happy-dom has no layout and no Escape-to-cancel,
// so the geometry and the real Escape are the browser test; here Escape is
// the dialog's `cancel` event, as the browser raises it.
const { PhotoViewer } = await loadModule('/dist/v2.js')
const { h, reactive } = await import('vue')
after(closeDom)

const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 360, height: 740 }

const StarGlyph = () => h('svg', { viewBox: '0 0 24 24' }, [h('path', { d: 'M12 3l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L3 10l6-1z' })])

// Every test decodes its own URLs: decoded images are remembered across viewers.
let run = 0
let prefix = ''
const decoding = []
let decodeImage
const realDecode = window.HTMLImageElement.prototype.decode

let mounted
beforeEach(() => {
  run += 1
  prefix = `/api/t${run}`
  decoding.length = 0
  decodeImage = () => Promise.resolve()
  window.HTMLImageElement.prototype.decode = function () {
    decoding.push(this.src.replace('http://localhost', ''))
    return decodeImage(this.src.replace('http://localhost', ''))
  }
  window.happyDOM.setViewport(DESKTOP)
  localStorage.clear()
})
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
  window.HTMLImageElement.prototype.decode = realDecode
})

const item = index => ({
  id: `m${index}`,
  previewUrl: `${prefix}/m${index}/preview`,
  originalUrl: `${prefix}/m${index}/original`,
  title: `Photo number ${index}`,
  meta: [`${index + 1} Jun 1987 · Dibrova`],
  description: `About photo ${index}.`,
})

const confirmDelete = {
  key: 'delete',
  label: 'Delete',
  icon: StarGlyph,
  tone: 'danger',
  confirm: { title: 'Delete this photo?', text: 'It goes for good.', confirmLabel: 'Delete' },
}
const ACTIONS = [
  { key: 'edit', label: 'Edit', icon: StarGlyph },
  { key: 'download', label: 'Download', icon: StarGlyph },
  confirmDelete,
]

/** Mounts the viewer with reactive props; `props` can be changed afterwards. */
async function viewer(initial = {}, slots = {}) {
  const emitted = { action: [], index: [] }
  const props = reactive({
    items: [0, 1, 2, 3].map(item),
    index: 0,
    actions: ACTIONS,
    ...initial,
    'onUpdate:index': (value) => {
      props.index = value
      emitted.index.push(value)
    },
    onAction: (key, shown) => emitted.action.push([key, shown.id]),
  })
  mounted = mount({ render: () => h(PhotoViewer, props, slots) })
  await settle()
  return { props, emitted }
}

const root = () => document.querySelector('.ik-photo-viewer')
const stage = () => document.querySelector('.ik-photo-viewer__stage')
const shownSrc = () => document.querySelector('.ik-photo-viewer__image')?.getAttribute('src') ?? null
const title = () => document.querySelector('.ik-photo-viewer__title')?.textContent ?? null
const counter = () => document.querySelector('.ik-photo-viewer__counter').textContent
const percent = () => document.querySelector('.ik-photo-viewer__percent').textContent
const action = label => root().querySelector(`.ik-photo-viewer__bar [aria-label="${label}"], .ik-photo-viewer__stage [aria-label="${label}"]`)
const confirmDialog = () => document.querySelector('.ik-confirm') ?? undefined

function press(key, target = stage()) {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

/** Escape on a modal dialog: the browser raises `cancel` on the topmost one. */
function escape(dialog = root()) {
  const event = new window.Event('cancel', { cancelable: true })
  dialog.dispatchEvent(event)
  return event
}

function deferred() {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

test('the viewer is a native modal dialog named by `label`, open while an item is requested', async () => {
  const { props } = await viewer({ label: 'Media' })
  assert.equal(root().tagName, 'DIALOG')
  assert.equal(root().open, true)
  assert.equal(root().getAttribute('aria-label'), 'Media')
  assert.ok(document.querySelector('.ik-photo-viewer__panel'), 'its content is rendered')
  props.index = null
  await settle()
  await new Promise(resolve => setTimeout(resolve, 300))
  assert.equal(root().open, false, 'closed once the leave transition is over')
  assert.equal(document.querySelector('.ik-photo-viewer__panel'), null, 'and its content is gone')
})

test('the arrows page through the items and wrap around at both ends', async () => {
  const { props, emitted } = await viewer({ index: 3 })
  assert.equal(counter(), '4 / 4')
  assert.equal(title(), 'Photo number 3')
  action('Next photo').click()
  await settle()
  assert.deepEqual(emitted.index, [0])
  assert.equal(counter(), '1 / 4')
  assert.equal(title(), 'Photo number 0')
  action('Previous photo').click()
  await settle()
  assert.equal(props.index, 3)
  assert.equal(title(), 'Photo number 3')
})

test('one item has no arrows and no filmstrip', async () => {
  await viewer({ items: [item(0)] })
  assert.equal(counter(), '1 / 1')
  assert.equal(action('Next photo'), null)
  assert.equal(action('Previous photo'), null)
  assert.equal(document.querySelector('.ik-photo-viewer__strip'), null)
})

test('the filmstrip opens the photo it shows and marks the current one', async () => {
  const { props } = await viewer({ index: 1 })
  const thumbs = () => [...document.querySelectorAll('.ik-photo-viewer__strip button')]
  assert.deepEqual(thumbs().map(thumb => thumb.getAttribute('aria-current')), [null, 'true', null, null])
  assert.equal(thumbs()[2].getAttribute('aria-label'), 'Photo number 2')
  thumbs()[3].click()
  await settle()
  assert.equal(props.index, 3)
  assert.equal(title(), 'Photo number 3')
})

test('the keyboard pages, zooms, pans once zoomed; Escape closes', async () => {
  const { props, emitted } = await viewer({ index: 0 })
  assert.equal(press('ArrowLeft').defaultPrevented, true)
  await settle()
  assert.equal(props.index, 3, '← from the first wraps to the last')
  press('ArrowRight')
  await settle()
  assert.equal(props.index, 0)

  assert.equal(press('+').defaultPrevented, true)
  await settle()
  assert.equal(percent(), '140 %')
  press('ArrowRight')
  await settle()
  assert.equal(props.index, 0, 'zoomed in, → pans instead of paging')
  press('0')
  await settle()
  assert.equal(percent(), '100 %')
  press('ArrowRight')
  await settle()
  assert.equal(props.index, 1)

  assert.equal(escape().defaultPrevented, true, 'the browser\'s close is prevented: the viewer closes itself')
  await settle()
  assert.equal(props.index, null)
  assert.deepEqual(emitted.index.at(-1), null)
})

test('keys typed into a field of the viewer neither page nor zoom', async () => {
  const input = () => document.querySelector('.ik-photo-viewer input')
  const { props } = await viewer({}, { info: () => h('input', { 'aria-label': 'Caption' }) })
  assert.equal(press('ArrowRight', input()).defaultPrevented, false)
  press('+', input())
  await settle()
  assert.equal(props.index, 0)
  assert.equal(percent(), '100 %')
})

test('an action without a confirmation emits at once for the photo on screen, and carries its label as the tooltip', async () => {
  const { emitted } = await viewer({ index: 2 })
  assert.equal(action('Download').getAttribute('title'), 'Download')
  action('Download').click()
  await settle()
  assert.deepEqual(emitted.action, [['download', 'm2']])
})

test('an action that asks first emits once, after the centred confirmation; Cancel emits nothing', async () => {
  const { emitted } = await viewer({ index: 1 })
  action('Delete').click()
  await settle()
  const dialog = confirmDialog()
  assert.ok(dialog, 'the confirmation opens')
  assert.equal(dialog.open, true)
  assert.ok(root().contains(dialog), 'inside the viewer\'s dialog, so it is not inert under it')
  assert.ok(!dialog.classList.contains('ik-confirm--sheet'), 'centred, never a sheet')
  assert.ok(dialog.classList.contains('ik-confirm--danger'))
  assert.ok(dialog.textContent.includes('Delete this photo?') && dialog.textContent.includes('It goes for good.'))
  assert.deepEqual(emitted.action, [])
  button('Cancel', dialog).click()
  await settle()
  assert.deepEqual(emitted.action, [])
  await new Promise(resolve => setTimeout(resolve, 300))

  action('Delete').click()
  await settle()
  // Asked again: the question takes its answer once it is in (ConfirmDialog, from the transition's end).
  await new Promise(resolve => setTimeout(resolve, 300))
  button('Delete', confirmDialog()).click()
  await settle()
  assert.deepEqual(emitted.action, [['delete', 'm1']])
})

test('the confirmation is also centred on a phone', async () => {
  window.happyDOM.setViewport(PHONE)
  await viewer({ actions: [confirmDelete] })
  action('Delete').click()
  await settle()
  assert.equal(confirmDialog().open, true)
  assert.ok(!confirmDialog().classList.contains('ik-confirm--sheet'))
})

test('Escape with a confirmation open closes the confirmation, not the viewer; arrows in it do not page', async () => {
  const { props, emitted } = await viewer()
  action('Delete').click()
  await settle()
  press('ArrowRight', confirmDialog().querySelector('button'))
  await settle()
  assert.equal(props.index, 0, 'the arrow was the question\'s')
  escape(confirmDialog())
  await settle()
  assert.equal(props.index, 0, 'the viewer stays')
  assert.deepEqual(emitted.action, [])
  await new Promise(resolve => setTimeout(resolve, 300))
  assert.equal(confirmDialog().open, false)
})

test('busy holds the actions and the close; hidden and disabled actions are honoured', async () => {
  const { props, emitted } = await viewer({
    busy: true,
    actions: [...ACTIONS, { key: 'secret', label: 'Secret', icon: StarGlyph, hidden: true }, { key: 'off', label: 'Off', icon: StarGlyph, disabled: true }],
  })
  assert.equal(root().getAttribute('aria-busy'), 'true')
  assert.equal(action('Secret'), null)
  for (const label of ['Edit', 'Download', 'Delete', 'Off', 'Close']) assert.equal(action(label).disabled, true, label)
  escape()
  await settle()
  assert.equal(props.index, 0, 'Escape does not close a busy viewer')
  props.busy = false
  await settle()
  assert.equal(action('Off').disabled, true)
  action('Download').click()
  await settle()
  assert.deepEqual(emitted.action, [['download', 'm0']])
})

test('an action error shows until the viewer moves to another photo', async () => {
  const { props } = await viewer()
  props.actionError = 'The photo could not be deleted'
  await settle()
  const notice = root().querySelector('.ik-notice')
  assert.ok(notice?.textContent.includes('The photo could not be deleted'))
  assert.equal(notice.getAttribute('role'), 'alert')
  press('ArrowRight')
  await settle()
  assert.ok(!root().textContent.includes('The photo could not be deleted'))
})

test('paging keeps the photo on screen until the next has decoded, and drops a stale one', async () => {
  await viewer({ index: 0, items: [0, 1, 2, 3, 4, 5].map(item) })
  const pending = new Map()
  decodeImage = (src) => {
    const wait = deferred()
    pending.set(src, wait)
    return wait.promise
  }
  // Photo 1 was preloaded with the viewer: it is on screen at once.
  press('ArrowRight')
  await settle()
  assert.equal(shownSrc(), `${prefix}/m1/preview`)
  assert.equal(title(), 'Photo number 1')

  // Photo 2 is still decoding: photo 1 stays, image and info.
  press('ArrowRight')
  await settle()
  assert.equal(counter(), '3 / 6', 'the counter follows at once')
  assert.equal(shownSrc(), `${prefix}/m1/preview`, 'the old photo stays while the next decodes')
  assert.equal(title(), 'Photo number 1', 'and so does its info')

  press('ArrowRight')
  await settle()
  pending.get(`${prefix}/m3/preview`).resolve()
  await settle()
  assert.equal(shownSrc(), `${prefix}/m3/preview`)
  assert.equal(title(), 'Photo number 3')

  pending.get(`${prefix}/m2/preview`).resolve()
  await settle()
  assert.equal(shownSrc(), `${prefix}/m3/preview`, 'a photo that decodes late never replaces a newer one')
  assert.equal(title(), 'Photo number 3')
})

test('while the next photo decodes the actions wait, then act on it', async () => {
  const { emitted } = await viewer({ index: 0, items: [0, 1, 2, 3, 4, 5].map(item) })
  const pending = new Map()
  decodeImage = (src) => {
    const wait = deferred()
    pending.set(src, wait)
    return wait.promise
  }
  press('ArrowRight')
  await settle()
  press('ArrowRight')
  await settle()
  assert.equal(counter(), '3 / 6')
  assert.equal(title(), 'Photo number 1', 'photo 2 is still decoding')
  for (const label of ['Edit', 'Download', 'Delete']) assert.equal(action(label).disabled, true, `${label} waits`)
  action('Download').click()
  await settle()
  assert.deepEqual(emitted.action, [])

  pending.get(`${prefix}/m2/preview`).resolve()
  await settle()
  assert.equal(title(), 'Photo number 2')
  assert.equal(action('Delete').disabled, false)
  action('Delete').click()
  await settle()
  button('Delete', confirmDialog()).click()
  await settle()
  assert.deepEqual(emitted.action, [['delete', 'm2']])
})

test('a confirmation is not acted on once another photo is on screen', async () => {
  const { props, emitted } = await viewer({ index: 1 })
  action('Delete').click()
  await settle()
  assert.equal(confirmDialog().open, true)
  props.index = 2
  await settle()
  assert.equal(title(), 'Photo number 2')
  button('Delete', confirmDialog()).click()
  await settle()
  assert.deepEqual(emitted.action, [], 'it named photo 1; photo 2 is not deleted')
})

test('the previous and the next photo are preloaded, not their originals', async () => {
  await viewer({ index: 1 })
  for (const index of [0, 1, 2]) assert.ok(decoding.includes(`${prefix}/m${index}/preview`), `m${index} decoded`)
  assert.ok(!decoding.includes(`${prefix}/m3/preview`))
  assert.ok(!decoding.some(src => src.endsWith('/original')))
})

test('through an image source the neighbours are decoded from its cached object URLs', async () => {
  const images = {
    objectUrl: async url => `blob:${url}`,
    blob: async () => new Blob(['x']),
    clear() {},
  }
  await viewer({ index: 0, images })
  assert.equal(shownSrc(), `blob:${prefix}/m0/preview`)
  for (const index of [1, 3]) assert.ok(decoding.includes(`blob:${prefix}/m${index}/preview`), `m${index} decoded`)
  assert.ok(!decoding.includes(`blob:${prefix}/m2/preview`))
})

test('the original is requested only once the photo is zoomed in', async () => {
  const requested = []
  URL.createObjectURL ??= () => 'blob:original'
  URL.revokeObjectURL ??= () => {}
  const images = {
    objectUrl: async url => `blob:${url}`,
    blob: async (url) => {
      requested.push(url)
      return new Blob(['jpeg'])
    },
    clear() {},
  }
  await viewer({ index: 0, images })
  press('ArrowRight')
  await settle()
  assert.deepEqual(requested, [], 'paging and preloading never fetch an original')
  press('+')
  await settle()
  assert.deepEqual(requested, [`${prefix}/m1/original`])
})

test('originals: open loads the original of the photo on screen at once', async () => {
  const requested = []
  const images = {
    objectUrl: async url => `blob:${url}`,
    blob: async (url) => {
      requested.push(url)
      return new Blob(['jpeg'])
    },
    clear() {},
  }
  await viewer({ index: 2, images, originals: 'open' })
  assert.deepEqual(requested, [`${prefix}/m2/original`])
})

test('the info panel is open by default and its choice is remembered between viewers', async () => {
  await viewer()
  const toggle = () => action('Details')
  assert.equal(toggle().getAttribute('aria-pressed'), 'true')
  assert.ok(document.querySelector('.ik-photo-viewer__info'))
  toggle().click()
  await settle()
  assert.equal(toggle().getAttribute('aria-pressed'), 'false')
  assert.equal(document.querySelector('.ik-photo-viewer__info'), null)

  mounted.unmount()
  await viewer()
  assert.equal(toggle().getAttribute('aria-pressed'), 'false', 'closed again on the next open')
  assert.equal(document.querySelector('.ik-photo-viewer__info'), null)
})

test('the info shows the item\'s title, meta lines and description, then the application\'s slot', async () => {
  await viewer({}, { info: ({ item: shown, index }) => h('p', { class: 'app-info' }, `Linked to ${shown.id} at ${index}`) })
  const info = document.querySelector('.ik-photo-viewer__info')
  assert.equal(info.querySelector('h2').textContent, 'Photo number 0')
  assert.equal(info.getAttribute('aria-labelledby'), info.querySelector('h2').id)
  assert.equal(info.querySelector('.ik-photo-viewer__meta').textContent, '1 Jun 1987 · Dibrova')
  assert.equal(info.querySelector('.ik-photo-viewer__description').textContent, 'About photo 0.')
  assert.equal(info.querySelector('.app-info').textContent, 'Linked to m0 at 0')
})

test('an item without an image shows a placeholder in the same frame; a failed image says so', async () => {
  await viewer({ items: [{ id: 'doc', title: 'Birth record.pdf', placeholder: 'PDF' }, item(1)] })
  assert.equal(shownSrc(), null)
  const placeholder = document.querySelector('.ik-photo-viewer__placeholder')
  assert.ok(placeholder.textContent.includes('Birth record.pdf'))
  assert.ok(placeholder.textContent.includes('PDF'))
  assert.equal(action('Zoom in').disabled, true, 'nothing to zoom')

  mounted.unmount()
  decodeImage = () => Promise.reject(new Error('broken'))
  await viewer({ items: [item(0)] })
  assert.equal(shownSrc(), null)
  assert.ok(document.querySelector('.ik-photo-viewer__placeholder').textContent.includes('The image could not be loaded.'))
})

test('at 360px the actions that do not fit go into ⋯, whose sheet runs them; a desktop bar holds all eight', async () => {
  const many = Array.from({ length: 8 }, (_, index) => ({ key: `a${index}`, label: `Action ${index}`, icon: StarGlyph }))
  window.happyDOM.setViewport(PHONE)
  const { emitted } = await viewer({ actions: many })
  const row = [...document.querySelectorAll('.ik-photo-viewer__actions .ik-button')]
  const more = action('More actions')
  assert.ok(more, 'a ⋯ menu')
  assert.equal(row.at(-1), more, '⋯ ends the actions')
  const inRow = row.slice(0, -1).map(node => node.getAttribute('aria-label'))
  assert.ok(inRow.length < 8 && inRow.length >= 4, `${inRow.length} in the row`)
  assert.deepEqual(inRow, many.slice(0, inRow.length).map(entry => entry.label))
  assert.equal(action('Zoom in'), null, 'no zoom buttons on a phone')
  assert.equal(document.querySelector('.ik-photo-viewer__strip'), null, 'no filmstrip on a phone')

  more.click()
  await settle()
  const sheet = document.querySelector('.ik-action-menu__sheet')
  assert.ok(sheet?.open, 'the ⋯ opens the kit\'s action sheet')
  assert.equal(sheet.querySelectorAll('[role="menuitem"]').length, 8 - inRow.length, 'the rest of the actions')
  button('Action 7', sheet).click()
  await settle()
  await settle()
  assert.deepEqual(emitted.action, [['a7', 'm0']])

  mounted.unmount()
  window.happyDOM.setViewport(DESKTOP)
  await viewer({ actions: many })
  assert.equal(action('More actions'), null, 'a desktop bar has room for all eight')
})
