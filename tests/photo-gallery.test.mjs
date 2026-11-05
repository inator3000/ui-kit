// PhotoGallery's contract with the application: what it emits for files
// picked or dropped (filtered by `accept`, cut to `max`), drags from inside
// the page that it ignores, the progress and errors it shows from `uploads`,
// the viewer's cover change, download and confirmed delete, and read-only mode.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { button, closeDom, dialog, loadModule, mount, settle } from './support/dom.mjs'

// After the document exists: Vue reads it when it is first evaluated.
const { reactive } = await import('vue')

const { default: PhotoGallery } = await loadModule('/src/components/photos/PhotoGallery.vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

const photo = index => ({
  id: `p${index}`,
  thumbnailUrl: `/api/photos/p${index}/thumbnail`,
  originalUrl: `/api/photos/p${index}/original`,
  name: `IMG_${index}.jpg`,
  sizeBytes: 2_400_000,
  width: 1600,
  height: 1200,
})

const jpeg = (name = 'new.jpg') => new File(['jpeg bytes'], name, { type: 'image/jpeg' })
const pdf = (name = 'manual.pdf') => new File(['%PDF'], name, { type: 'application/pdf' })

/** Mounts the gallery with reactive props; `props` can be changed afterwards. */
async function gallery(initial = {}) {
  const emitted = { upload: [], delete: [], cover: [] }
  const props = reactive({
    photos: [0, 1, 2].map(photo),
    label: 'Rack',
    ...initial,
    onUpload: files => emitted.upload.push(files),
    onDelete: item => emitted.delete.push(item.id),
    onSetCover: item => emitted.cover.push(item.id),
  })
  mounted = mount(PhotoGallery, props)
  await settle()
  const card = document.querySelector('.inator-photo-gallery')
  return { card, props, emitted }
}

/** A drag event carrying `files` the way the browser hands them over. */
function drag(type, target, files) {
  const event = new window.Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', {
    value: { types: files.length ? ['Files'] : [], files, dropEffect: 'none' },
  })
  target.dispatchEvent(event)
  return event
}

/** Drops `files` dragged in from outside the page onto `target`. */
async function dropFromOutside(target, files) {
  const over = drag('dragover', target, files)
  drag('drop', target, files)
  await settle()
  return over
}

async function pickFiles(files) {
  const input = document.querySelector('[data-photo-input="picker"]')
  Object.defineProperty(input, 'files', { value: files, configurable: true })
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
  await settle()
}

const problems = () => [...document.querySelectorAll('.inator-photo-gallery__problem')].map(node => node.textContent)

async function openLightbox(index = 0) {
  const targets = [document.querySelector('.inator-photo-gallery__hero'), ...document.querySelectorAll('.inator-photo-thumb')]
  targets[index].click()
  await settle()
  return dialog()
}

/** The viewer's icon action named `label`, or null. */
const action = (label, box = dialog()) => box.querySelector(`.inator-photo-viewer__bar [aria-label="${label}"]`)
const confirmation = () => document.querySelector('.inator-confirm-dialog') ?? undefined

test('the cover comes first and the photos are named by the label and their place', async () => {
  await gallery({ cover: 'p2' })
  const hero = document.querySelector('.inator-photo-gallery__hero img')
  assert.equal(hero.getAttribute('src'), '/api/photos/p2/thumbnail')
  assert.equal(hero.getAttribute('alt'), 'Rack, photo 1')
  const thumbs = [...document.querySelectorAll('.inator-photo-thumb')]
  assert.deepEqual(thumbs.map(node => node.getAttribute('aria-label')), ['Open Rack, photo 2', 'Open Rack, photo 3'])
  assert.ok(!document.body.textContent.includes('IMG_2.jpg'))
})

test('a photo of its own alt text keeps it', async () => {
  await gallery({ photos: [{ ...photo(0), alt: 'The rack from the front' }] })
  assert.equal(document.querySelector('.inator-photo-gallery__hero img').getAttribute('alt'), 'The rack from the front')
})

test('picked files are emitted as one upload', async () => {
  const { emitted } = await gallery()
  const files = [jpeg('a.jpg'), jpeg('b.jpg')]
  await pickFiles(files)
  assert.deepEqual(emitted.upload, [files])
})

test('files of a type the gallery does not accept are left out and named', async () => {
  const { card, emitted } = await gallery()
  const photoFile = jpeg('a.jpg')
  await dropFromOutside(card, [photoFile, pdf('manual.pdf')])
  assert.deepEqual(emitted.upload, [[photoFile]])
  assert.deepEqual(problems(), ["manual.pdf: this kind of file can't be added."])
})

test('accept decides what is taken', async () => {
  const { card, emitted } = await gallery({ accept: 'application/pdf,.txt' })
  const manual = pdf()
  const notes = new File(['x'], 'notes.TXT', { type: '' })
  await dropFromOutside(card, [jpeg(), manual, notes])
  assert.deepEqual(emitted.upload, [[manual, notes]])
})

test('only as many files as max leaves room for are emitted', async () => {
  const { card, emitted } = await gallery({ max: 4 })
  const files = [jpeg('a.jpg'), jpeg('b.jpg'), jpeg('c.jpg')]
  await dropFromOutside(card, files)
  assert.deepEqual(emitted.upload, [[files[0]]])
  assert.deepEqual(problems(), ['Only 1 more photo fits.'])
})

test('a full gallery takes no more photos', async () => {
  const { card, emitted } = await gallery({ max: 3 })
  const add = card.querySelector('[aria-label="Add photos"]')
  assert.equal(add.disabled, true)
  const over = await dropFromOutside(card, [jpeg()])
  assert.equal(over.defaultPrevented, false)
  assert.deepEqual(emitted.upload, [])
})

test('a file dragged in from outside the page is taken, the page\'s own photo nudged onto it is not', async () => {
  const { card, emitted } = await gallery()
  const hero = card.querySelector('.inator-photo-gallery__hero img')
  const file = jpeg()

  drag('dragstart', hero, [file])
  const inside = drag('dragover', card, [file])
  drag('drop', card, [file])
  drag('dragend', hero, [file])
  await settle()
  assert.equal(inside.defaultPrevented, false)
  assert.ok(!card.classList.contains('inator-photo-gallery--drop'))
  assert.deepEqual(emitted.upload, [])

  const outside = drag('dragover', card, [file])
  await settle()
  assert.equal(outside.defaultPrevented, true)
  assert.ok(card.classList.contains('inator-photo-gallery--drop'))
  drag('drop', card, [file])
  await settle()
  assert.deepEqual(emitted.upload, [[file]])
})

test('the progress and the failures the application reports are shown', async () => {
  const { card, props, emitted } = await gallery({
    uploads: [
      { name: 'a.jpg', state: 'done' },
      { name: 'b.jpg', state: 'uploading' },
      { name: 'c.jpg', state: 'queued' },
    ],
  })
  assert.equal(card.querySelector('.inator-photo-gallery__uploading').textContent, 'Uploading 2 of 3…')
  // Nothing more is added while a batch runs.
  assert.equal(card.querySelector('[aria-label="Add photos"]').disabled, true)
  await dropFromOutside(card, [jpeg()])
  assert.deepEqual(emitted.upload, [])

  props.uploads = [
    { name: 'a.jpg', state: 'done' },
    { name: 'b.jpg', state: 'failed', error: 'The file is larger than 25 MB.' },
    { name: 'c.jpg', state: 'failed' },
  ]
  await settle()
  assert.equal(card.querySelector('.inator-photo-gallery__uploading'), null)
  assert.deepEqual(problems(), ['b.jpg: The file is larger than 25 MB.', 'c.jpg: could not be added'])
})

test('with no photos the card is one line that adds the first', async () => {
  const { card } = await gallery({ photos: [] })
  const add = card.querySelector('.inator-photo-gallery__none-add')
  assert.equal(add.tagName, 'BUTTON')
  assert.equal(add.textContent.replace(/\s+/g, ' ').trim(), 'No photos yet · Add')
  let opened = 0
  card.querySelector('[data-photo-input="picker"]').click = () => { opened += 1 }
  add.click()
  assert.equal(opened, 1)
})

test('the photo opens in the full-screen viewer, on the photo that was tapped', async () => {
  await gallery()
  const box = await openLightbox(2)
  assert.ok(box.classList.contains('inator-photo-viewer'))
  assert.equal(box.getAttribute('aria-modal'), 'true')
  assert.equal(box.querySelector('.inator-photo-viewer__counter').textContent, '3 / 3')
  assert.equal(box.querySelector('.inator-photo-viewer__title').textContent, 'IMG_2.jpg')
})

test('Delete asks in a centred dialog and emits only once confirmed', async () => {
  const { emitted } = await gallery()
  const box = await openLightbox(1)
  action('Delete', box).click()
  await settle()
  assert.ok(confirmation(), 'a confirmation opens')
  assert.ok(!confirmation().classList.contains('inator-confirm-dialog--sheet'), 'centred')
  assert.deepEqual(emitted.delete, [])
  button('Cancel', confirmation()).click()
  await settle()
  assert.deepEqual(emitted.delete, [])

  action('Delete', box).click()
  await settle()
  button('Delete', confirmation()).click()
  await settle()
  assert.deepEqual(emitted.delete, ['p1'])
})

test('the lightbox closes when its photo is gone', async () => {
  const { props } = await gallery()
  await openLightbox(1)
  props.photos = props.photos.filter(item => item.id !== 'p1')
  await settle()
  assert.equal(dialog(), undefined)
})

test('Set as cover emits and the viewer stays on the photo as it becomes the cover', async () => {
  const { props, emitted } = await gallery()
  const box = await openLightbox(2)
  assert.ok(box.textContent.includes('IMG_2.jpg'))
  action('Set as cover', box).click()
  await settle()
  assert.deepEqual(emitted.cover, ['p2'])

  props.cover = 'p2'
  await settle()
  assert.ok(dialog().textContent.includes('IMG_2.jpg'))
  assert.equal(action('Set as cover'), null)
  assert.ok(dialog().querySelector('.inator-photo-viewer__info').textContent.includes('Cover'))
})

test('the lightbox shows the size and an action error until it moves on', async () => {
  const { props } = await gallery()
  const box = await openLightbox(0)
  assert.ok(box.textContent.includes('1600×1200 · 2.3 MB'))
  props.actionError = 'The photo could not be deleted'
  await settle()
  assert.ok(box.textContent.includes('The photo could not be deleted'))
  box.querySelector('[aria-label="Next photo"]').click()
  await settle()
  assert.ok(!dialog().textContent.includes('The photo could not be deleted'))
})

test('Download saves the original through the image source, and says so when it fails', async () => {
  const requested = []
  let fail = false
  const images = {
    blob: async (url) => {
      requested.push(url)
      if (fail) throw new Error('offline')
      return new Blob(['jpeg bytes'], { type: 'image/jpeg' })
    },
    objectUrl: async url => url,
    clear() {},
  }
  const clicked = []
  const click = window.HTMLAnchorElement.prototype.click
  window.HTMLAnchorElement.prototype.click = function () { clicked.push(this.download) }
  URL.createObjectURL ??= () => 'blob:download'
  URL.revokeObjectURL ??= () => {}
  // downloadBlob revokes its URL a minute later; that timer must not hold the run open.
  const schedule = globalThis.setTimeout
  globalThis.setTimeout = (...args) => {
    const timer = schedule(...args)
    if (args[1] >= 60_000) timer.unref?.()
    return timer
  }
  try {
    await gallery({ images })
    const box = await openLightbox(1)
    action('Download', box).click()
    await settle()
    assert.deepEqual(requested.at(-1), '/api/photos/p1/original')
    assert.deepEqual(clicked, ['IMG_1.jpg'])
    assert.ok(!box.textContent.includes('could not be downloaded'))

    fail = true
    action('Download', box).click()
    await settle()
    assert.ok(box.textContent.includes('The photo could not be downloaded.'))
  } finally {
    window.HTMLAnchorElement.prototype.click = click
    globalThis.setTimeout = schedule
  }
})

test('read-only shows the photos without adding, cover changes or deleting', async () => {
  const { card, emitted } = await gallery({ readonly: true })
  assert.equal(card.querySelector('input[type="file"]'), null)
  assert.equal(card.querySelector('[aria-label="Add photos"]'), null)
  const over = await dropFromOutside(card, [jpeg()])
  assert.equal(over.defaultPrevented, false)
  assert.deepEqual(emitted.upload, [])

  const box = await openLightbox(1)
  assert.ok(action('Download', box))
  assert.equal(action('Set as cover', box), null)
  assert.equal(action('Delete', box), null)
})

test('read-only with no photos says so and offers nothing', async () => {
  const { card } = await gallery({ photos: [], readonly: true })
  const none = card.querySelector('.inator-photo-gallery__none-add')
  assert.notEqual(none.tagName, 'BUTTON')
  assert.equal(none.textContent.replace(/\s+/g, ' ').trim(), 'No photos yet')
  assert.equal(card.querySelector('button'), null)
})
