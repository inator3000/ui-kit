import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A floating `Field` as a user sees it: the caption inside an empty box
// where the text would be, up at the box's top edge, smaller and clear of
// the text, while the input has the focus or a value, and back once it is
// emptied and left; a press where the caption sits types into the input;
// the input's own placeholder only once the caption is out of its way; the
// browser names the input by the caption alone and describes it by the
// error, which stands under the box; the eye shows the password; a long
// caption stops short of the eye; under reduced motion the caption does not
// travel. Layout, so Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-floating-field-page.mjs', { viewport: { width: 400, height: 600 } })
})
after(closeBrowser)

const near = (a, b, message, slack = 1) => assert.ok(Math.abs(a - b) <= slack, `${message}: ${a} vs ${b}`)
const settle = () => page.waitForTimeout(250)
// The caption, the box and where the input's text starts, in the box's coordinates.
const look = field => page.evaluate((id) => {
  const box = document.querySelector(`#${id} .ik-control`).getBoundingClientRect()
  const caption = document.querySelector(`#${id} .ik-field__label`)
  const c = caption.getBoundingClientRect()
  const input = document.querySelector(`#${id} input`)
  const text = input.getBoundingClientRect().top + parseFloat(getComputedStyle(input).paddingTop) - box.top
  return { top: c.top - box.top, bottom: c.bottom - box.top, left: c.left - box.left, right: c.right - box.left, size: parseFloat(getComputedStyle(caption).fontSize), text, height: box.height, boxRight: box.width }
}, field)
async function ax(selector) {
  const cdp = await page.context().newCDPSession(page)
  const { root } = await cdp.send('DOM.getDocument')
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector })
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
  await cdp.detach()
  const invalid = nodes[0]?.properties?.find(p => p.name === 'invalid')?.value?.value
  return { name: nodes[0]?.name?.value ?? '', description: nodes[0]?.description?.value ?? '', invalid: invalid ?? 'false' }
}

test('the caption sits inside the empty box where the text goes, and moves up on focus and with a value', { skip }, async () => {
  const rest = await look('f-user')
  near(rest.height, 46, 'the box is 46px tall')
  near(rest.top, 15, 'at rest the caption is 15px down')
  near(rest.left, 14, 'and 14px in')
  assert.equal(rest.size, 14, 'as large as the text')
  assert.ok(rest.bottom > rest.text, 'over the text\'s line')

  await page.focus('#f-user input')
  await settle()
  const focused = await look('f-user')
  near(focused.top, 7, 'focused, the caption is 7px down')
  assert.equal(focused.size, 11, 'smaller')
  assert.ok(focused.bottom <= focused.text, `clear of the text: ${focused.bottom} vs ${focused.text}`)

  await page.keyboard.type('alice')
  await page.focus('#f-pass input')
  await settle()
  const filled = await look('f-user')
  near(filled.top, 7, 'with a value, it stays up after the field is left')
  assert.equal(filled.size, 11)

  await page.fill('#f-user input', '')
  await page.focus('#f-invite input')
  await settle()
  const emptied = await look('f-user')
  near(emptied.top, 15, 'emptied and left, it is back inside')
  assert.equal(emptied.size, 14)
})

test('under reduced motion the caption is at its raised place on the next frame', { skip }, async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.fill('#f-user input', '')
  await page.evaluate(() => document.activeElement?.blur())
  await settle()
  const top = await page.evaluate(() => new Promise((resolve) => {
    document.querySelector('#f-user input').focus()
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const box = document.querySelector('#f-user .ik-control').getBoundingClientRect()
      resolve(document.querySelector('#f-user .ik-field__label').getBoundingClientRect().top - box.top)
    }))
  }))
  near(top, 7, 'no travel')
  await page.evaluate(() => document.activeElement?.blur())
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await settle()
})

test('a press where the caption sits puts the cursor in its input', { skip }, async () => {
  await page.evaluate(() => document.activeElement?.blur())
  await settle()
  const caption = await page.$eval('#f-pass .ik-field__label', el => el.getBoundingClientRect().toJSON())
  await page.mouse.click(caption.left + caption.width / 2, caption.top + caption.height / 2)
  await settle()
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('name')), 'password')
  await page.keyboard.type('x')
  assert.equal(await page.evaluate(() => window.values().pass), 'x', 'and what is typed goes into it')
  await page.fill('#f-pass input', '')
})

test('the input\'s own placeholder shows only once the caption has moved up', { skip }, async () => {
  await page.evaluate(() => document.activeElement?.blur())
  await settle()
  const alpha = () => page.$eval('#f-invite input', (el) => {
    const color = getComputedStyle(el, '::placeholder').color
    const match = color.match(/rgba?\(([^)]+)\)/)
    const parts = match ? match[1].split(/[\s,/]+/).filter(Boolean) : []
    return parts.length === 4 ? Number(parts[3]) : 1
  })
  assert.equal(await alpha(), 0, 'hidden under the caption')
  await page.focus('#f-invite input')
  await settle()
  assert.ok(await alpha() > 0, 'shown with the focus')
})

test('the input is named by the caption alone; the error describes it, makes it invalid and stands 5px under the box', { skip }, async () => {
  assert.deepEqual(await ax('#f-pass input'), { name: 'Password', description: '', invalid: 'false' }, 'the eye is not read into the name')
  await page.focus('#f-pass input')
  await settle()
  assert.equal((await ax('#f-pass input')).name, 'Password', 'raised, the caption is drawn in capitals but named as written')
  await page.evaluate(() => window.setError('Wrong password. Try again.'))
  await settle()
  assert.deepEqual(await ax('#f-pass input'), { name: 'Password', description: 'Wrong password. Try again.', invalid: 'true' })
  const box = await page.$eval('#f-pass .ik-control', el => el.getBoundingClientRect().toJSON())
  const error = await page.$eval('#f-pass .ik-field__error', el => el.getBoundingClientRect().toJSON())
  near(error.top - box.bottom, 5, 'the error 5px under the box')
  assert.ok(error.left >= box.left, 'from the box\'s left edge')
  await page.evaluate(() => window.setError(''))
  await settle()
  assert.deepEqual(await ax('#f-pass input'), { name: 'Password', description: '', invalid: 'false' }, 'and no longer once it is gone')
})

test('the eye shows the password and hides it again', { skip }, async () => {
  await page.fill('#f-pass input', 'hunter22')
  const eye = page.locator('#f-pass').getByRole('button', { name: 'Show password' })
  await eye.click()
  assert.equal(await page.$eval('#f-pass input', el => el.type), 'text')
  assert.equal(await eye.getAttribute('aria-pressed'), 'true')
  await eye.click()
  assert.equal(await page.$eval('#f-pass input', el => el.type), 'password')
  await page.fill('#f-pass input', '')
})

test('a caption too long for the box stops short of the eye', { skip }, async () => {
  await page.evaluate(() => document.activeElement?.blur())
  await settle()
  const caption = await look('f-long')
  const eye = await page.$eval('#f-long button', el => el.getBoundingClientRect().toJSON())
  const box = await page.$eval('#f-long .ik-control', el => el.getBoundingClientRect().toJSON())
  assert.ok(caption.right <= eye.left - box.left, `the caption ends before the eye: ${caption.right} vs ${eye.left - box.left}`)
})
