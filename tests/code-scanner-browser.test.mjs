import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage, until } from './support/browser.mjs'

// CodeScanner (thinginator3000's Scan, 2026-11-22) over a camera the page
// fakes: a canvas stream with a QR code drawn in it, or getUserMedia failing
// the ways a browser fails it. In Chromium, which has no BarcodeDetector of
// its own on Linux: the jsQR fallback reads the picture, and a stand-in
// BarcodeDetector is what a phone's would answer.
after(closeBrowser)

/** Until `read` answers `expected` on the page, which it must within the wait. */
const reach = async (page, read, expected, options) => assert.deepEqual(await until(page, read, expected, options), expected)

const LINK = 'https://things.test/a/000-042?workspace=7'

async function scanner(options = {}) {
  const page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><link rel="stylesheet" href="codes.css"><body style="margin:0"><div id="app"></div>', {
    entry: '../fixtures/code-scanner-page.mjs',
  })
  await page.evaluate(options => window.setup(options), options)
  return page
}
const events = page => page.evaluate(() => window.events)
const codes = async page => (await events(page)).filter(one => 'code' in one).map(one => one.code)
const alert = page => page.locator('[role="alert"]').textContent()

test('without a BarcodeDetector, a QR code in the picture is read by the fallback and its box is where it shows', { skip }, async () => {
  const page = await scanner()
  await page.evaluate(link => window.show(link, { x: 220, y: 140, scale: 5 }), LINK)
  await reach(page, () => window.events.some(one => 'code' in one), true)
  assert.deepEqual(await codes(page), [LINK])
  assert.equal(await page.locator('.ik-scanner').getAttribute('data-detector'), 'fallback')
  // The camera's 640×480 covers the 400×340 frame: scaled by 340/480 and
  // centred, its sides cut off. The code's 41 modules plus the quiet zone,
  // 5px each, were drawn at (220, 140): its dark part starts 20px in.
  const [box] = await page.evaluate(() => window.boxes)
  const scale = 340 / 480
  const offset = (400 - 640 * scale) / 2
  const side = box.width
  assert.ok(Math.abs(box.left - ((220 + 20) * scale + offset)) < 6, `left ${box.left}`)
  assert.ok(Math.abs(box.top - (140 + 20) * scale) < 6, `top ${box.top}`)
  assert.ok(side > 100 && side < 160, `width ${side}`)
  // The overlay slot draws over the picture.
  assert.equal(await page.locator('.fixture-card').textContent(), LINK)
  await page.close()
})

test('a code is reported once while it stays in view, and again once it has left and come back', { skip }, async () => {
  const page = await scanner()
  await page.evaluate(link => window.show(link), LINK)
  await reach(page, () => window.events.filter(one => 'code' in one).length, 1)
  await page.waitForTimeout(600)
  assert.deepEqual(await codes(page), [LINK])
  await page.evaluate(() => window.show(null))
  await page.waitForTimeout(1600)
  await page.evaluate(link => window.show(link), LINK)
  await reach(page, () => window.events.filter(one => 'code' in one).length, 2)
  await page.close()
})

test('a phone’s BarcodeDetector is used where it reads QR codes, and its other kinds come through', { skip }, async () => {
  const corners = [{ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 200, y: 200 }, { x: 100, y: 200 }]
  const page = await scanner({ native: [{ value: '4006381333931', format: 'ean_13', corners }] })
  await reach(page, () => window.events.some(one => 'code' in one), true)
  assert.deepEqual((await events(page)).filter(one => 'code' in one), [{ code: '4006381333931', format: 'ean_13' }])
  assert.equal(await page.locator('.ik-scanner').getAttribute('data-detector'), 'native')
  await page.close()
})

test('a BarcodeDetector that reads no QR code gives way to the fallback', { skip }, async () => {
  const page = await scanner({ native: 'none' })
  await page.evaluate(link => window.show(link), LINK)
  await reach(page, () => window.events.some(one => 'code' in one), true)
  assert.equal(await page.locator('.ik-scanner').getAttribute('data-detector'), 'fallback')
  await page.close()
})

test('a refused camera says how to allow it, and Try again asks again', { skip }, async () => {
  const page = await scanner({ fail: 'NotAllowedError' })
  await reach(page, () => document.querySelector('[role="alert"]') !== null, true)
  assert.match(await alert(page), /Camera access is blocked.*browser’s settings/)
  assert.deepEqual(await events(page), [{ problem: 'denied' }])
  await page.getByRole('button', { name: 'Try again' }).click()
  await reach(page, () => window.asked.length, 2)
  await page.close()
})

test('no camera, and a camera another app holds, each say so', { skip }, async () => {
  for (const [fail, text] of [['NotFoundError', /No camera was found/], ['NotReadableError', /in use by another app/]]) {
    const page = await scanner({ fail })
    await reach(page, () => document.querySelector('[role="alert"]') !== null, true)
    assert.match(await alert(page), text)
    await page.close()
  }
})

test('on a page that is not HTTPS it says so and never asks for the camera', { skip }, async () => {
  const page = await scanner({ insecure: true })
  await reach(page, () => document.querySelector('[role="alert"]') !== null, true)
  assert.match(await alert(page), /secure page only.*https:\/\//)
  assert.equal(await page.getByRole('button', { name: 'Try again' }).count(), 0)
  assert.deepEqual(await page.evaluate(() => window.asked), [])
  await page.close()
})

test('the back camera is asked for first; a camera chosen is opened, and opened again next time', { skip }, async () => {
  const page = await scanner({ cameras: [{ id: 'cam-back', label: 'Back camera' }, { id: 'cam-front', label: 'Front camera' }] })
  await reach(page, () => document.querySelector('.ik-scanner select') !== null, true)
  const first = (await page.evaluate(() => window.asked))[0]
  assert.deepEqual(first.facingMode, { ideal: 'environment' })
  await page.locator('.ik-scanner select').selectOption({ label: 'Front camera' })
  await reach(page, () => window.asked.length, 2)
  assert.deepEqual((await page.evaluate(() => window.asked))[1].deviceId, { exact: 'cam-front' })
  await page.evaluate(() => window.remount())
  await reach(page, () => window.asked.length, 3)
  assert.deepEqual((await page.evaluate(() => window.asked))[2].deviceId, { exact: 'cam-front' })
  assert.equal(await page.locator('.ik-scanner select').inputValue(), await page.locator('.ik-scanner select option', { hasText: 'Front camera' }).getAttribute('value'))
  await page.close()
})

test('a remembered camera that is gone gives way to the back one', { skip }, async () => {
  const page = await scanner({ cameras: [{ id: 'cam-back', label: 'Back camera' }, { id: 'cam-front', label: 'Front camera' }] })
  await reach(page, () => document.querySelector('.ik-scanner select') !== null, true)
  await page.evaluate(() => localStorage.setItem('inator.scanner.camera', 'cam-unplugged'))
  await page.evaluate(() => window.remount())
  await reach(page, () => window.asked.length, 3)
  const asked = await page.evaluate(() => window.asked)
  assert.deepEqual(asked[1].deviceId, { exact: 'cam-unplugged' })
  assert.deepEqual(asked[2].facingMode, { ideal: 'environment' })
  await reach(page, () => document.querySelector('.ik-scanner')?.dataset.state, 'live')
  await page.close()
})

test('inactive, it lets go of the camera; active again, it takes it again', { skip }, async () => {
  const page = await scanner()
  await reach(page, () => document.querySelector('.ik-scanner')?.dataset.state, 'live')
  await page.evaluate(() => { window.state.active = false })
  await reach(page, () => [document.querySelector('.ik-scanner').dataset.state, document.querySelector('video').srcObject], ['idle', null])
  await page.evaluate(() => { window.state.active = true })
  await reach(page, () => document.querySelector('.ik-scanner')?.dataset.state, 'live')
  assert.equal((await page.evaluate(() => window.asked)).length, 2)
  await page.close()
})

const ended = (page, at) => page.evaluate(at => window.streams[at].getTracks().map(track => track.readyState), at)

test('unmounted, it lets go of the camera and looks no more', { skip }, async () => {
  // A detector that sees nothing but counts how often it is asked: once unmounted, nothing asks it.
  const page = await scanner({ native: [] })
  await reach(page, () => document.querySelector('.ik-scanner')?.dataset.state, 'live')
  await reach(page, () => window.looks > 0, true)
  await page.evaluate(() => window.unmount())
  assert.deepEqual(await ended(page, 0), ['ended'])
  const looks = await page.evaluate(() => window.looks)
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => window.looks), looks)
  await page.close()
})

test('a look still waiting for the detector when it is unmounted is its last', { skip }, async () => {
  const page = await scanner({ native: [] })
  await reach(page, () => document.querySelector('.ik-scanner')?.dataset.state, 'live')
  await page.evaluate(() => window.hold())
  await reach(page, () => window.waiting > 0, true)
  await page.evaluate(() => window.unmount())
  const looks = await page.evaluate(() => window.looks)
  await page.evaluate(() => window.release())
  await page.waitForTimeout(400)
  assert.equal(await page.evaluate(() => window.looks), looks)
  await page.close()
})

test('a remount lets go of the old camera before taking it again', { skip }, async () => {
  const page = await scanner()
  await reach(page, () => document.querySelector('.ik-scanner')?.dataset.state, 'live')
  await page.evaluate(() => window.remount())
  await reach(page, () => window.streams.length, 2)
  assert.deepEqual(await ended(page, 0), ['ended'])
  assert.deepEqual(await ended(page, 1), ['live'])
  await page.close()
})

test('in a background tab it lets go of the camera, and takes it again in front', { skip }, async () => {
  const page = await scanner()
  await reach(page, () => document.querySelector('.ik-scanner')?.dataset.state, 'live')
  await page.evaluate(() => window.hide(true))
  await reach(page, () => document.querySelector('.ik-scanner').dataset.state, 'idle')
  assert.deepEqual(await ended(page, 0), ['ended'])
  await page.evaluate(() => window.hide(false))
  await reach(page, () => document.querySelector('.ik-scanner')?.dataset.state, 'live')
  assert.equal((await page.evaluate(() => window.asked)).length, 2)
  assert.deepEqual(await ended(page, 1), ['live'])
  await page.close()
})

test('QrCode with no value draws nothing', { skip }, async () => {
  const page = await scanner()
  assert.equal(await page.evaluate(() => window.drawsQr('')), 0)
  assert.equal(await page.evaluate(() => window.drawsQr('000-042')), 1)
  await page.close()
})

test('QrCode and qrPng draw a code that a decoder reads back as its value', { skip }, async () => {
  const page = await scanner()
  assert.deepEqual(await page.evaluate(link => window.readBack(link), LINK), { svg: [LINK], png: [LINK] })
  await page.close()
})
