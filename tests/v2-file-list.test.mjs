import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

// The v2 FileList (thinginator's Thing form, Misaka 2026-11-26): a form's
// files, picked a moment ago or saved long since, as one kind of row: a
// square picture of a photo (a picked one's own, a saved one's thumbnail;
// the document glyph for anything else), its name, its type and size (or
// what the application says: an upload going, one that failed), its
// actions at the end. With `reorderable` each row has a handle: a drag on
// it, or Alt+↑ / Alt+↓ (and ↑ / ↓ on the handle), moves the row; the
// application gets `move(from, to)`. FileDropzone lists its own picked
// files with the same rows. Real drags are the browser test.
const { FileDropzone, FileList } = await loadModule('/dist/v2.js')
const { createApp, h, reactive } = await import('vue')
after(closeDom)

let app
let root
afterEach(async () => {
  app?.unmount()
  root?.remove()
  app = undefined
  await settle()
  document.body.innerHTML = ''
})

const file = (name, type = 'image/jpeg', size = 1536) => new File([new Uint8Array(size)], name, { type })

const madeUrls = []
URL.createObjectURL = (blob) => {
  madeUrls.push(blob)
  return `blob:kit.test/${madeUrls.length}`
}
URL.revokeObjectURL = () => {}

async function render(component, props, slots) {
  root = document.createElement('div')
  document.body.append(root)
  app = createApp({ render: () => h(component, props, slots) })
  app.mount(root)
  await settle()
}

async function list(initial = {}, slots) {
  const props = reactive({
    items: [],
    moves: [],
    ...initial,
    onMove: (from, to) => {
      props.moves.push([from, to])
      const items = [...props.items]
      const [moved] = items.splice(from, 1)
      items.splice(to, 0, moved)
      props.items = items
    },
  })
  await render(FileList, props, slots)
  return props
}

const rows = () => [...document.querySelectorAll('.ik-file-list li')]
const names = () => rows().map(row => row.querySelector('strong')?.textContent.trim())
const keydown = (element, key, init = {}) => {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  element.dispatchEvent(event)
  return event
}

test('a picked photo shows its own picture, a saved one its thumbnail, any other file the document glyph', async () => {
  const picked = file('front.jpg')
  await list({
    items: [
      { key: 'new', file: picked },
      { key: 'saved', name: 'IMG_2.jpg', type: 'image/jpeg', size: 365_363, thumbnailUrl: '/photos/2/thumbnail' },
      { key: 'doc', file: file('manual.pdf', 'application/pdf', 5 * 1024 * 1024) },
    ],
  })
  assert.deepEqual(names(), ['front.jpg', 'IMG_2.jpg', 'manual.pdf'])
  const [first, second, third] = rows()
  assert.ok(madeUrls.includes(picked), 'the picked photo is shown from its own bytes')
  assert.match(first.querySelector('img')?.getAttribute('src') ?? '', /^blob:/)
  assert.equal(second.querySelector('img')?.getAttribute('src'), '/photos/2/thumbnail')
  assert.equal(third.querySelector('img'), null, 'no picture of a PDF')
  assert.ok(third.querySelector('svg'), 'the document glyph instead')
  assert.ok(first.textContent.includes('image/jpeg · 1.5 KB'))
  assert.ok(second.textContent.includes('image/jpeg · 356.8 KB'))
  assert.ok(third.textContent.includes('application/pdf · 5.0 MB'))
})

test('an item\'s own meta replaces its type and size: an upload going, one that failed', async () => {
  await list({
    items: [
      { key: 'a', file: file('a.jpg'), meta: 'Uploading…', state: 'busy' },
      { key: 'b', file: file('b.jpg'), meta: 'b.jpg is too large', state: 'error' },
    ],
  })
  const [busy, failed] = rows()
  assert.ok(busy.textContent.includes('Uploading…'))
  assert.ok(!busy.textContent.includes('1.5 KB'))
  assert.equal(busy.getAttribute('aria-busy'), 'true')
  assert.ok(failed.textContent.includes('b.jpg is too large'))
  assert.equal(failed.getAttribute('data-state'), 'error')
})

test('each row has the application\'s actions at its end, given the item and its index', async () => {
  await list({ items: [{ key: 'a', file: file('a.jpg') }, { key: 'b', file: file('b.jpg') }] }, {
    actions: ({ item, index }) => h('button', { type: 'button', 'aria-label': `Cover ${item.key} ${index}` }, '★'),
  })
  assert.ok(rows()[0].querySelector('[aria-label="Cover a 0"]'))
  assert.ok(rows()[1].querySelector('[aria-label="Cover b 1"]'))
})

test('reorderable: each row has a named handle; Alt+↓ / Alt+↑ and the handle\'s ↓ / ↑ move a row, focus going with it', async () => {
  const props = await list({ reorderable: true, items: ['a', 'b', 'c'].map(name => ({ key: name, file: file(`${name}.jpg`) })) })
  const handles = () => rows().map(row => row.querySelector('[data-file-list-handle]'))
  assert.equal(handles().length, 3)
  assert.ok(handles().every(Boolean))
  assert.equal(handles()[0].getAttribute('aria-label'), 'Move a.jpg')
  assert.match(handles()[0].getAttribute('aria-keyshortcuts') ?? '', /Alt\+ArrowUp/)

  handles()[0].focus()
  const down = keydown(handles()[0], 'ArrowDown', { altKey: true })
  await settle()
  assert.equal(down.defaultPrevented, true)
  assert.deepEqual(props.moves, [[0, 1]])
  assert.deepEqual(names(), ['b.jpg', 'a.jpg', 'c.jpg'])
  assert.equal(document.activeElement, handles()[1], 'the moved row\'s handle keeps the focus')

  keydown(handles()[1], 'ArrowDown')
  await settle()
  assert.deepEqual(names(), ['b.jpg', 'c.jpg', 'a.jpg'], 'the handle moves on a bare arrow too')

  // From anywhere in the row: Alt+↑.
  const name = rows()[2].querySelector('strong')
  keydown(name, 'ArrowUp', { altKey: true })
  await settle()
  assert.deepEqual(names(), ['b.jpg', 'a.jpg', 'c.jpg'])

  // Past the ends nothing moves.
  keydown(handles()[0], 'ArrowUp', { altKey: true })
  keydown(handles()[2], 'ArrowDown', { altKey: true })
  await settle()
  assert.equal(props.moves.length, 3)
})

test('without reorderable there is no handle and the arrows move nothing', async () => {
  const props = await list({ items: ['a', 'b'].map(name => ({ key: name, file: file(`${name}.jpg`) })) })
  assert.equal(document.querySelector('[data-file-list-handle]'), null)
  keydown(rows()[0], 'ArrowDown', { altKey: true })
  await settle()
  assert.deepEqual(props.moves, [])
})

test('FileDropzone lists its picked files in the same rows, a photo with its picture', async () => {
  const photo = file('front.jpg')
  const props = reactive({ modelValue: [photo, file('manual.pdf', 'application/pdf')], multiple: true, 'onUpdate:modelValue': (value) => { props.modelValue = value } })
  await render(FileDropzone, props)
  const listed = [...document.querySelectorAll('.ik-dropzone .ik-file-list li')]
  assert.equal(listed.length, 2)
  assert.match(listed[0].querySelector('img')?.getAttribute('src') ?? '', /^blob:/)
  assert.equal(listed[1].querySelector('img'), null)
  listed[0].querySelector('[aria-label="Remove front.jpg"]').click()
  await settle()
  assert.deepEqual(props.modelValue.map(entry => entry.name), ['manual.pdf'])
})

test('FileDropzone without `listed` is the target alone: the application lists the files', async () => {
  await render(FileDropzone, { modelValue: [file('front.jpg')], multiple: true, listed: false })
  assert.ok(document.querySelector('.ik-dropzone__target'))
  assert.equal(document.querySelectorAll('.ik-dropzone li').length, 0)
})

test('a picture is not named again beside its own name: its alt is the item\'s label, or empty', async () => {
  await list({
    items: [
      { key: 'a', name: 'IMG_1.jpg', thumbnailUrl: '/photos/1/thumbnail' },
      { key: 'b', name: 'IMG_2.jpg', thumbnailUrl: '/photos/2/thumbnail', label: 'Lamp, photo 2' },
    ],
  })
  const [plain, labelled] = rows().map(row => row.querySelector('img'))
  assert.equal(plain.getAttribute('alt'), '')
  assert.equal(labelled.getAttribute('alt'), 'Lamp, photo 2')
})
