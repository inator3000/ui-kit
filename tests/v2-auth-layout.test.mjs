import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 auth page where only a browser can tell: Enter in a field sends
// the form (and does not while the create-account password is too short),
// and a refusal describes the field it is about;
// a click on a caption (inside its box) puts the cursor in its input, and
// the browser names each input by its caption; the form has the root's
// geometry (46px boxes 14px apart, a 40px button: 160px); the backdrop's art is a tilted faint field
// past the page's edges, or untilted line art over exactly the page, and
// switches between them; the card is 340px in the middle of a desktop and
// 32px from each side of a phone, nothing wider than the screen.
let page
let phone
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-auth-page.mjs', { viewport: { width: 1280, height: 900 } })
  phone = await openPage('../fixtures/v2-auth-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.waitForTimeout(200)
  await phone.waitForTimeout(200)
})
after(closeBrowser)

const near = (a, b, message, slack = 1) => assert.ok(Math.abs(a - b) <= slack, `${message}: ${a} vs ${b}`)
const rect = (selector, on = page) => on.evaluate(s => document.querySelector(s)?.getBoundingClientRect().toJSON() ?? null, selector)
const settle = (on = page, ms = 150) => on.waitForTimeout(ms)
// What Chromium's accessibility tree says of the element: its name and description.
async function ax(selector, on = page) {
  const cdp = await on.context().newCDPSession(on)
  const { root } = await cdp.send('DOM.getDocument')
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector })
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })
  await cdp.detach()
  return { name: nodes[0]?.name?.value ?? '', description: nodes[0]?.description?.value ?? '' }
}

test('Enter in the password field signs in with what was typed; a refusal stays with the field as its description', { skip }, async () => {
  const password = page.getByLabel('Password', { exact: true })
  await page.getByLabel('Username').fill('alice')
  await password.fill('wrong')
  await password.press('Enter')
  await settle()
  assert.deepEqual(await page.evaluate(() => window.sent.splice(0)), [{ username: 'alice', password: 'wrong' }])
  assert.deepEqual(await ax('input[name="password"]'), { name: 'Password', description: 'Wrong password. Try again.' }, 'the reason, heard again on return to the field')
  await password.fill('hunter22')
  await password.press('Enter')
  await settle()
  assert.deepEqual(await page.evaluate(() => window.sent.splice(0)), [{ username: 'alice', password: 'hunter22' }])
  assert.equal(await page.evaluate(() => window.route()), '/', 'signed in: home')
})

// A press in the middle of the caption: it lies over the input and lets the press through.
async function pressCaption(text) {
  const caption = await page.locator('.ik-field__label', { hasText: text }).first().boundingBox()
  await page.mouse.click(caption.x + caption.width / 2, caption.y + caption.height / 2)
}

test('a click on a caption focuses its input; each input is named by its caption alone', { skip }, async () => {
  await page.evaluate(() => document.activeElement?.blur())
  await pressCaption('Password')
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('autocomplete')), 'current-password')
  await page.evaluate(() => document.activeElement?.blur())
  await page.fill('input[name="username"]', '')
  await settle()
  await pressCaption('Username')
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('autocomplete')), 'username')
  const card = page.getByRole('region', { name: 'Welcome back' })
  assert.equal(await card.getByRole('textbox', { name: 'Username', exact: true }).count(), 1)
  assert.equal(await card.getByRole('button', { name: 'Show password' }).count(), 1)
  assert.equal((await ax('input[name="username"]')).name, 'Username')
  assert.equal((await ax('input[name="password"]')).name, 'Password', 'the eye inside the field is not read into its name')
})

test('the backdrop: a faint tilted field past the page\'s edges, or line art over exactly the page', { skip }, async () => {
  const stage = await rect('.ik-auth')
  const look = () => page.evaluate(() => {
    const art = document.querySelector('.ik-auth-backdrop__art')
    const style = getComputedStyle(art)
    return { opacity: style.opacity, transform: style.transform, box: { width: art.offsetWidth, height: art.offsetHeight } }
  })
  const field = await look()
  assert.equal(field.opacity, '0.075')
  assert.notEqual(field.transform, 'none', 'tilted')
  near(field.box.width, stage.width * 1.12, 'the field is 6% past each side', 2)
  assert.equal(await page.$eval('#backdrop', el => el.getAttribute('aria-hidden')), 'true')
  assert.equal(await page.$eval('#backdrop', el => getComputedStyle(el).pointerEvents), 'none')

  await page.evaluate(() => window.setArt('lines'))
  await settle()
  const lines = await look()
  assert.equal(lines.opacity, '0.11')
  assert.equal(lines.transform, 'none', 'untilted')
  near(lines.box.width, stage.width, 'over the page', 1)
  near(lines.box.height, stage.height, 'its whole height', 1)

  await page.evaluate(() => window.setArt('trace'))
  await settle()
  assert.equal((await look()).opacity, '0.13')
  await page.evaluate(() => window.setArt('field'))
  await settle()
  assert.equal((await look()).opacity, '0.075', 'and back')
  const art = await rect('#art')
  const box = await rect('.ik-auth-backdrop__art')
  assert.ok(art.width >= box.width - 1, 'the art\'s one element fills its box')
})

test('the card: 340px in the middle of a desktop, 32px from a phone\'s sides, the credits under it', { skip }, async () => {
  const card = await rect('.ik-auth__card')
  near(card.width, 340, 'desktop width')
  near(card.left + card.width / 2, 640, 'centred')
  const credits = await rect('.ik-auth__credits')
  assert.ok(credits.top >= card.bottom, 'the credits under the card')
  near(credits.bottom, 900, 'at the bottom of the screen', 1)

  const phoneCard = await rect('.ik-auth__card', phone)
  near(phoneCard.left, 32, 'phone: 32px in')
  near(390 - phoneCard.right, 32, 'and 32px from the right')
  const submit = await rect('.ik-auth__card button[type="submit"]', phone)
  near(submit.width, phoneCard.width - 54, 'the button as wide as the form (the card\'s 26px padding and 1px frame)')
  const form = await rect('.ik-auth__card form', phone)
  const boxes = await phone.evaluate(() => [...document.querySelectorAll('.ik-auth__card .ik-control')].map(el => el.getBoundingClientRect().toJSON()))
  assert.deepEqual(boxes.map(box => Math.round(box.height)), [46, 46], 'two 46px boxes')
  near(boxes[1].top - boxes[0].bottom, 14, '14px apart')
  near(submit.height, 40, 'a 40px button')
  near(form.height, 160, 'the root\'s form')
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= 390), true, 'nothing wider than the phone')
})

test('create account: Enter does nothing while the password is short and sends the form once it is long enough', { skip }, async () => {
  await page.evaluate(() => window.showForm('up'))
  await settle()
  await page.getByLabel('Invite code').fill('WI-AAAA')
  await page.getByLabel('Username').fill('sam')
  const password = page.getByLabel('Password', { exact: true })
  await password.fill('abc')
  await password.press('Enter')
  await settle()
  assert.deepEqual(await page.evaluate(() => window.sent.splice(0)), [], 'nothing sent')
  assert.equal(await page.getByRole('meter', { name: 'Password strength' }).getAttribute('aria-valuetext'), 'too short')
  assert.deepEqual(await ax('input[name="new-password"]'), { name: 'Password', description: 'At least 6 characters.' })
  assert.deepEqual(await ax('input[name="email"]'), { name: 'Email', description: 'Optional.' })
  const bar = () => page.$eval('.ik-strength__bar', el => el.getBoundingClientRect().width)
  assert.equal(await bar(), 0)
  await password.fill('Abcdefgh-12')
  await settle(page, 300)
  assert.ok(await bar() > 0, 'the bar grows')
  await password.press('Enter')
  await settle()
  assert.deepEqual(await page.evaluate(() => window.sent.splice(0)), [{ invite: 'WI-AAAA', username: 'sam', email: '', password: 'Abcdefgh-12' }])
})

test('on touch screens the sign-in link stands out from its sentence without colour or hover', { skip }, async () => {
  await phone.evaluate(() => window.showForm('up'))
  const link = phone.getByRole('link', { name: 'sign in', exact: true })
  assert.match(await link.evaluate(a => getComputedStyle(a).textDecorationLine), /underline/)
})
