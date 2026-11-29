import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A window resized across the phone breakpoint (768px) changes how the v2
// AppScaffold is drawn (sidebar ↔ bar, a dialog's centred card ↔ bottom
// sheet) and nothing a user has done on the page: what they typed on it and
// in an open dialog stays, the dialog stays open, the focus stays in its
// field and that field in view. The page is set up once.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-app-scaffold-resize-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const DESKTOP = { width: 1280, height: 720 }
const PHONE = { width: 600, height: 720 }

const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))

async function start(viewport, props) {
  await page.setViewportSize(viewport)
  await page.evaluate(props => window.show(props), props)
  // Behind the open dialog the page is inert: its field is filled by hand.
  await page.evaluate(() => { document.querySelector('#page-field').value = 'kept on the page' })
  await page.fill('#dialog-field', 'Cordless drill')
  // The notes are far down the dialog: typing in them scrolls it there.
  await page.fill('#dialog-notes', 'Battery in the box')
  await settle()
}

const read = () => page.evaluate(() => ({
  mounts: window.state.mounts,
  open: !!document.querySelector('dialog.ik-modal[open]'),
  pageField: document.querySelector('#page-field')?.value,
  dialogField: document.querySelector('#dialog-field')?.value,
  notes: document.querySelector('#dialog-notes')?.value,
  focused: document.activeElement?.id,
  // The field being typed in is still where the dialog shows it.
  inView: (() => {
    const body = document.querySelector('.ik-modal__body')?.getBoundingClientRect()
    const field = document.activeElement?.getBoundingClientRect()
    return !!body && !!field && field.bottom > body.top && field.top < body.bottom
  })(),
}))

// The dialog's scroll follows the focused field (the kit keeps it clear of
// an on-screen keyboard, which also resizes the window): it may move, the
// field stays in view.
async function readSettled() {
  await page.waitForTimeout(400)
  return read()
}

const kept = { mounts: 1, open: true, pageField: 'kept on the page', dialogField: 'Cordless drill', notes: 'Battery in the box', focused: 'dialog-notes', inView: true }

const cases = [
  ['the app', {}],
  ['an app whose pages fill the pane', { contentMode: 'surface' }],
  ['an app in focus mode (immersive on a phone)', { focusMode: true }],
]

for (const [name, props] of cases) {
  test(`${name}: a window resized desktop → phone → desktop keeps the page, the open dialog and what was typed`, { skip }, async () => {
    await start(DESKTOP, props)
    assert.deepEqual(await readSettled(), kept, 'before the resize')
    await page.setViewportSize(PHONE)
    assert.deepEqual(await readSettled(), kept, 'at 600px')
    assert.equal(await page.evaluate(() => document.querySelector('dialog.ik-modal').classList.contains('ik-modal--sheet')), true, 'a sheet on the phone')
    await page.setViewportSize(DESKTOP)
    assert.deepEqual(await readSettled(), kept, 'back at 1280px')
  })

  test(`${name}: a window resized phone → desktop keeps them too`, { skip }, async () => {
    await start(PHONE, props)
    await page.setViewportSize(DESKTOP)
    assert.deepEqual(await readSettled(), kept)
  })
}

// The phone's pull to refresh listens to the document's touches, its
// `touchmove` not passive (a touch scroll waits on it). It is around the page
// on every layout now, and listens only where a pull can happen: on a phone.
test('only a phone\'s pane listens to touches for a pull to refresh, and a resize moves the listener with it', { skip }, async () => {
  const blocking = () => page.evaluate(() => window.blockingTouchListeners())
  await page.setViewportSize(DESKTOP)
  await page.evaluate(() => window.show())
  assert.equal(await blocking(), 0, 'a desktop')
  await page.setViewportSize(PHONE)
  await settle()
  assert.equal(await blocking(), 1, 'a phone')
  await page.setViewportSize(DESKTOP)
  await settle()
  assert.equal(await blocking(), 0, 'a desktop again')

  await page.setViewportSize(PHONE)
  for (const props of [{ contentMode: 'surface' }, { focusMode: true }, { pullToRefresh: false }]) {
    await page.evaluate(props => window.show(props), props)
    assert.equal(await blocking(), 0, `a phone, ${JSON.stringify(props)}`)
  }
})

// Where the page's storage is out of reach (an opaque origin, storage
// blocked), reading it throws: the pull to refresh listens all the same.
test('a phone\'s pull to refresh listens where the page\'s storage throws', { skip }, async () => {
  const phone = await openPage('../fixtures/v2-app-scaffold-resize-page.mjs', { viewport: PHONE })
  await phone.evaluate(() => window.ready)
  await phone.evaluate(() => Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() { throw new DOMException('The page has no storage', 'SecurityError') },
  }))
  await phone.evaluate(() => window.show())
  assert.equal(await phone.evaluate(() => window.blockingTouchListeners()), 1)
  await phone.close()
})

// A pull to refresh turned off while a finger pulls the page down lets the
// page go back up: no touch to come would.
test('a pull to refresh turned off mid-pull puts the page back', { skip }, async () => {
  const phone = await openPage('../fixtures/v2-app-scaffold-resize-page.mjs', { viewport: PHONE, hasTouch: true })
  await phone.evaluate(() => window.ready)
  await phone.evaluate(() => window.show({ dialog: false }))
  const shift = () => phone.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.ik-pull-refresh__content')).transform).m42)
  const cdp = await phone.context().newCDPSession(phone)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 200 }] })
  for (let step = 1; step <= 10; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300, y: 200 + step * 20 }] })
  }
  await phone.waitForTimeout(250)
  assert.ok(await shift() > 0, 'the page is pulled down')
  await phone.evaluate(() => { window.state.pullToRefresh = false })
  await phone.waitForTimeout(250)
  assert.equal(await shift(), 0, 'and back up once the pull is off')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  await phone.close()
})
