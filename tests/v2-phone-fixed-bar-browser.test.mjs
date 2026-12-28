import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A page of a phone may hold a bar of its own that stays in view (an editor's
// Save, `position: fixed`). The pull to refresh around the page holds it to the
// page, at the end of a long one; with `pageFixedToScreen` it does not.
after(closeBrowser)

const PHONE = { width: 390, height: 800 }

async function open(props = {}) {
  const page = await openPage('../fixtures/v2-app-scaffold-resize-page.mjs', { viewport: PHONE, hasTouch: true })
  await page.evaluate(() => window.ready)
  await page.evaluate(props => window.show({ dialog: false, pageFixedToScreen: true, ...props }), props)
  await page.evaluate(() => {
    const bar = document.createElement('div')
    bar.id = 'save-bar'
    bar.style.cssText = 'position: fixed; inset: auto 0 0; height: 60px'
    document.querySelector('#page').append(bar)
  })
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 300, y }] })
  return { page, touch }
}

const read = page => page.evaluate(() => {
  const bar = document.querySelector('#save-bar').getBoundingClientRect()
  return {
    bar: { left: bar.left, right: bar.right, bottom: bar.bottom },
    field: Math.round(document.querySelector('#page-field').getBoundingClientRect().top),
    scrolled: document.querySelector('.ik-app__scroll').scrollTop,
  }
})
const inView = { left: 0, right: PHONE.width, bottom: PHONE.height }

test('a page\'s fixed bar stays at the foot of a phone\'s screen, at the top of a long page and at its end', { skip }, async () => {
  const { page } = await open()
  assert.deepEqual((await read(page)).bar, inView)
  await page.evaluate(() => { document.querySelector('.ik-app__scroll').scrollTop = 1e6 })
  const end = await read(page)
  assert.ok(end.scrolled > 400, 'the page is longer than the screen')
  assert.deepEqual(end.bar, inView)
  await page.close()
})

test('a pull moves the page and not its fixed bar, and one let go too early puts the page back', { skip }, async () => {
  const { page, touch } = await open()
  const rest = await read(page)
  await touch('touchStart', 200)
  for (let y = 210; y <= 260; y += 10) await touch('touchMove', y)
  const pulled = await read(page)
  assert.ok(pulled.field - rest.field > 40, `the page follows the finger (${pulled.field - rest.field}px)`)
  assert.deepEqual(pulled.bar, inView)
  await touch('touchEnd')
  await page.waitForTimeout(300)
  assert.deepEqual(await read(page), rest)
  await page.close()
})

test('a full pull holds the page 88px down and reloads it', { skip }, async () => {
  const { page, touch } = await open()
  const rest = await read(page)
  await touch('touchStart', 200)
  for (let y = 210; y <= 360; y += 10) await touch('touchMove', y)
  const reloaded = page.waitForEvent('framenavigated', { timeout: 5000 })
  const held = page.waitForFunction(
    down => Math.round(document.querySelector('#page-field').getBoundingClientRect().top) === down,
    rest.field + 88,
    { timeout: 5000, polling: 'raf' },
  )
  await touch('touchEnd')
  await held
  await reloaded
  await page.close()
})
