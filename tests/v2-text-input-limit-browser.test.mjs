import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openDistPage } from './support/browser.mjs'

// A TextInput with `maxlength` says where its limit is instead of only
// swallowing what goes past it, and the form never changes size for it:
// "n / max" at the right end of its Field's caption line from 80% of it,
// amber at the limit, a pulse when a key is refused there, "Cut to N
// characters" in the same place for a moment after a paste was cut. A bare
// input keeps it in its own end padding. Real keys and a real paste, in
// Chromium: the browser does the cutting.
after(closeBrowser)

async function open(options = {}) {
  const page = await openDistPage('<!doctype html><link rel="stylesheet" href="index.css"><body>', { entry: '../fixtures/text-input-limit-page.mjs', ...options })
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://kit.test' })
  await page.waitForSelector('#name')
  return page
}
const state = page => page.evaluate(() => {
  const field = document.querySelector('#field')
  const counter = field.querySelector('.ik-limit-counter')
  const caption = field.querySelector('.ik-field__label')
  const input = document.querySelector('#name')
  const c = counter?.getBoundingClientRect(), l = caption.getBoundingClientRect(), f = field.getBoundingClientRect(), i = input.getBoundingClientRect()
  return {
    value: window.value(),
    counter: counter ? counter.firstChild.textContent : null,
    limit: counter?.dataset.state === 'limit',
    pulseClass: counter ? /--pulse/.test(counter.className) : false,
    animated: counter ? counter.getAnimations().length > 0 : false,
    inCaptionLine: counter ? c.top >= l.top - 0.5 && c.bottom <= l.bottom + 0.5 && c.right <= f.right + 0.5 && c.left > l.left : null,
    describedBy: (input.getAttribute('aria-describedby') ?? '').split(' ').some(id => id && document.getElementById(id) === counter),
    said: [...field.querySelectorAll('[role="status"]')].map(e => e.textContent.trim()).filter(Boolean),
    fieldHeight: Math.round(f.height * 100) / 100,
    inputWidth: Math.round(i.width * 100) / 100,
    siblings: field.children.length,
  }
})

test('the counter is hidden under 80% of maxlength, then on the caption line, describing the input; the field keeps its size', { skip }, async () => {
  const page = await open()
  const rest = await state(page)
  await page.click('#name')
  await page.keyboard.type('abcdefg')
  const at7 = await state(page)
  assert.equal(at7.counter, null, '7 of 10: no counter')
  await page.keyboard.type('h')
  const at8 = await state(page)
  assert.equal(at8.counter, '8 / 10', '8 of 10: the counter')
  assert.equal(at8.inCaptionLine, true, 'on the caption\'s line, at its end')
  assert.ok(at8.describedBy, 'the input is described by it')
  assert.equal(await page.getByRole('textbox', { name: 'Name', exact: true }).count(), 1, 'the input\'s name is still the caption alone')
  assert.deepEqual([at7.fieldHeight, at8.fieldHeight, at8.siblings], [rest.fieldHeight, rest.fieldHeight, rest.siblings], 'the field the same size, nothing added under it')
  await page.close()
})

test('typing past maxlength keeps the value at it, marks the counter at the limit and pulses it once; the field keeps its size', { skip }, async () => {
  const page = await open()
  const rest = await state(page)
  await page.click('#name')
  await page.keyboard.type('abcdefghij')
  const full = await state(page)
  assert.deepEqual([full.value, full.counter, full.limit], ['abcdefghij', '10 / 10', true])
  assert.ok(full.said.some(text => /10 of 10 characters/.test(text)), 'the limit said once to a screen reader')
  await page.keyboard.type('k')
  await page.waitForTimeout(60)
  const past = await state(page)
  assert.equal(past.value, 'abcdefghij', 'the extra letter is refused')
  assert.equal(past.pulseClass, true, 'the counter pulses')
  assert.equal(past.animated, true, 'an animation runs on it')
  assert.equal(past.fieldHeight, rest.fieldHeight)
  await page.waitForTimeout(400)
  assert.equal((await state(page)).pulseClass, false, 'once')
  await page.close()
})

test('a paste longer than the room is cut by the browser; the counter\'s place says so, then the counter returns; the field keeps its size', { skip }, async () => {
  const page = await open()
  const rest = await state(page)
  await page.click('#name')
  await page.keyboard.type('abc')
  await page.evaluate(() => navigator.clipboard.writeText('0123456789XYZ'))
  await page.keyboard.press('ControlOrMeta+V')
  await page.waitForTimeout(60)
  const pasted = await state(page)
  assert.equal(pasted.value, 'abc0123456', 'what fits')
  assert.equal(pasted.counter, 'Cut to 10 characters', 'the notice in the counter\'s place')
  assert.equal(pasted.inCaptionLine, true)
  assert.ok(pasted.said.includes('Cut to 10 characters'), `said politely: ${JSON.stringify(pasted.said)}`)
  assert.equal(pasted.fieldHeight, rest.fieldHeight)
  await page.waitForTimeout(2300)
  const later = await state(page)
  assert.equal(later.counter, '10 / 10', 'the counter is back')
  assert.equal(later.fieldHeight, rest.fieldHeight)
  await page.close()
})

test('a bare input keeps its counter in its own end padding: as tall as before, nothing beside it moves down', { skip }, async () => {
  const page = await open()
  const bare = () => page.evaluate(() => {
    const control = document.querySelector('#bare').closest('.ik-control'), box = document.querySelector('#bare-box')
    const counter = control.querySelector('.ik-limit-counter')
    return { counter: counter?.firstChild.textContent ?? null, inside: Boolean(counter) && control.contains(counter), height: Math.round(control.getBoundingClientRect().height * 100) / 100, boxChildren: box.children.length, boxHeight: Math.round(box.getBoundingClientRect().height * 100) / 100 }
  })
  const rest = await bare()
  await page.click('#bare')
  await page.keyboard.type('abcdefghi')
  const near = await bare()
  assert.deepEqual([near.counter, near.inside], ['9 / 10', true])
  assert.deepEqual([near.height, near.boxChildren, near.boxHeight], [rest.height, rest.boxChildren, rest.boxHeight])
  await page.close()
})

test('under reduced motion the refused key flashes the counter\'s colour, nothing moves', { skip }, async () => {
  const page = await open({ reducedMotion: 'reduce' })
  await page.click('#name')
  await page.keyboard.type('abcdefghijk')
  await page.waitForTimeout(60)
  const seen = await page.evaluate(() => {
    const counter = document.querySelector('#field .ik-limit-counter')
    return { pulse: /--pulse/.test(counter.className), transforms: counter.getAnimations().some(a => a.effect.getKeyframes().some(k => k.transform && k.transform !== 'none')) }
  })
  assert.deepEqual(seen, { pulse: false, transforms: false })
  await page.close()
})
