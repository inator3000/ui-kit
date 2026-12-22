import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The v2 FileDropzone's contract: a button that opens the picker; picked
// or dropped files filtered by `accept` (a MIME type, `type/*`, an
// extension; everything without one), one file without `multiple` and
// more added with it; the drag states (the target lit while files from
// outside the page are over it, never for the page's own picture); the
// list of files with sizes and a named remove. Real drags with a real
// DataTransfer are the browser test.
const { FileDropzone } = await loadModule('/dist/v2.js')
const { reactive } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

const file = (name, type = 'image/jpeg', size = 1536) => new File([new Uint8Array(size)], name, { type })

async function dropzone(initial = {}) {
  const props = reactive({
    modelValue: [],
    ...initial,
    'onUpdate:modelValue': (value) => { props.modelValue = value },
  })
  mounted = mount(FileDropzone, props)
  await settle()
  return { props, root: document.querySelector('.ik-dropzone') }
}

const target = () => document.querySelector('.ik-dropzone__target')
const input = () => document.querySelector('.ik-dropzone input[type="file"]')
const rows = () => [...document.querySelectorAll('.ik-dropzone li')]

function drag(type, element, files, { fromPage = false } = {}) {
  const event = new window.Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { types: fromPage || files.length ? ['Files'] : [], files } })
  element.dispatchEvent(event)
  return event
}

async function pick(files) {
  Object.defineProperty(input(), 'files', { value: files, configurable: true })
  input().dispatchEvent(new window.Event('change', { bubbles: true }))
  await settle()
}

test('the target is a button that opens the picker, says its title and hint, and names its input by accept and multiple', async () => {
  await dropzone({ accept: '.zip,application/zip', title: 'Drop the export ZIP', hint: 'up to 1 GB' })
  assert.equal(target().tagName, 'BUTTON')
  assert.equal(target().getAttribute('type'), 'button')
  assert.ok(target().textContent.includes('Drop the export ZIP'))
  assert.ok(target().textContent.includes('up to 1 GB'))
  assert.equal(input().getAttribute('accept'), '.zip,application/zip')
  assert.equal(input().multiple, false)
  assert.equal(input().getAttribute('tabindex'), '-1', 'the button is the one tab stop')
  let opened = 0
  input().click = () => { opened += 1 }
  target().click()
  assert.equal(opened, 1)
})

test('picked files are filtered by accept; one replaces, multiple adds; the input is cleared for the next pick', async () => {
  const { props } = await dropzone({ accept: 'image/*,.pdf' })
  const a = file('a.jpg')
  await pick([a, file('notes.txt', 'text/plain')])
  assert.deepEqual(props.modelValue, [a])
  const b = file('scan.PDF', '')
  await pick([b])
  assert.deepEqual(props.modelValue, [b], 'without multiple the new file replaces the old; the extension matches whatever the type')
  assert.equal(input().value, '')

  mounted.unmount()
  const many = await dropzone({ multiple: true, modelValue: [a] })
  await pick([b])
  assert.deepEqual(many.props.modelValue, [a, b])
  assert.ok(target().textContent.includes('Add more files'))
})

test('without accept every file is taken', async () => {
  const { props } = await dropzone()
  const odd = file('data.bin', '')
  await pick([odd])
  assert.deepEqual(props.modelValue, [odd])
})

test('files dragged in from outside the page light the target and are taken on drop; a drag from inside the page is refused', async () => {
  const { props } = await dropzone({ multiple: true })
  const picture = document.createElement('img')
  document.body.append(picture)
  const scan = file('scan.png', 'image/png')

  const enter = drag('dragenter', target(), [scan])
  await settle()
  assert.equal(enter.defaultPrevented, true)
  assert.ok(target().classList.contains('ik-dropzone__target--dragging'))
  assert.ok(target().textContent.includes('Drop files here'))
  assert.equal(drag('dragover', target(), [scan]).defaultPrevented, true)
  drag('drop', target(), [scan])
  await settle()
  assert.ok(!target().classList.contains('ik-dropzone__target--dragging'))
  assert.deepEqual(props.modelValue, [scan])

  drag('dragstart', picture, [scan], { fromPage: true })
  const inside = drag('dragenter', target(), [scan], { fromPage: true })
  await settle()
  assert.equal(inside.defaultPrevented, false)
  assert.ok(!target().classList.contains('ik-dropzone__target--dragging'))
  assert.equal(drag('dragover', target(), [scan], { fromPage: true }).defaultPrevented, false)
  drag('drop', target(), [scan], { fromPage: true })
  drag('dragend', picture, [], { fromPage: true })
  await settle()
  assert.deepEqual(props.modelValue, [scan], 'the page\'s own picture is no upload')
})

test('a drag that leaves the target unlights it', async () => {
  await dropzone()
  drag('dragenter', target(), [file('a.jpg')])
  await settle()
  assert.ok(target().classList.contains('ik-dropzone__target--dragging'))
  target().dispatchEvent(new window.Event('dragleave', { bubbles: true }))
  await settle()
  assert.ok(!target().classList.contains('ik-dropzone__target--dragging'))
})

test('the files are listed with their type and size, and each has a named remove', async () => {
  const { props } = await dropzone({ multiple: true, modelValue: [file('a.jpg', 'image/jpeg', 1536), file('b.pdf', 'application/pdf', 5 * 1024 * 1024)] })
  assert.equal(rows().length, 2)
  assert.ok(rows()[0].textContent.includes('a.jpg'))
  assert.ok(rows()[0].textContent.includes('image/jpeg · 1.5 KB'))
  assert.ok(rows()[1].textContent.includes('application/pdf · 5.0 MB'))
  const remove = rows()[0].querySelector('[aria-label="Remove a.jpg"]')
  assert.ok(remove, 'the remove is named by the file')
  remove.click()
  await settle()
  assert.deepEqual(props.modelValue.map(entry => entry.name), ['b.pdf'])
  assert.equal(rows().length, 1)
})

// A HEIC photo or a .txt left the dialog as it was, with no word of why.
const refusal = () => document.querySelector('.ik-dropzone__refused')
test('files that are not taken are named, with what is; the application is told which and why', async () => {
  const told = []
  const { props } = await dropzone({ multiple: true, accept: 'image/jpeg,image/png,.webp', onRefuse: refused => told.push(refused.map(one => [one.file.name, one.reason])) })
  await pick([file('IMG_1.HEIC', ''), file('a.jpg'), file('notes.txt', 'text/plain')])
  assert.deepEqual(props.modelValue.map(one => one.name), ['a.jpg'], 'the others are added')
  assert.deepEqual(told, [[['IMG_1.HEIC', 'type'], ['notes.txt', 'type']]])
  assert.equal(refusal().getAttribute('role'), 'alert')
  assert.equal(refusal().textContent.trim(), 'IMG_1.HEIC and notes.txt were not added. HEIC photos are not supported: export them as JPEG first.')
  await pick([file('notes.txt', 'text/plain')])
  assert.equal(refusal().textContent.trim(), 'notes.txt was not added. Only JPEG, PNG or WEBP can be added here.')
  await pick([file('b.jpg')])
  assert.equal(refusal(), null, 'the next files taken clear it')
  assert.equal(told.length, 2)
})

test('one file of several is taken without multiple, and the rest are said to be left out', async () => {
  const told = []
  const { props } = await dropzone({ onRefuse: refused => told.push(refused.map(one => [one.file.name, one.reason])) })
  await pick([file('a.jpg'), file('b.jpg'), file('c.jpg')])
  assert.deepEqual(props.modelValue.map(one => one.name), ['a.jpg'])
  assert.deepEqual(told, [[['b.jpg', 'count'], ['c.jpg', 'count']]])
  assert.equal(refusal().textContent.trim(), 'Only one file can be added here: the other 2 were left out.')
})

test('an application says it in its own words, or shows them itself', async () => {
  const { props } = await dropzone({ accept: '.ged', refusedMessage: refused => `Not a GEDCOM: ${refused[0].file.name}` })
  await pick([file('tree.pdf', 'application/pdf')])
  assert.equal(refusal().textContent.trim(), 'Not a GEDCOM: tree.pdf')
  props.refusedMessage = null
  await settle()
  await pick([file('tree.pdf', 'application/pdf')])
  assert.equal(refusal(), null)
})
