import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// The v2 settings layer's geometry and its top-layer parts, which only a
// browser can show: a section's title and its rows' text share the card's
// inset and its footer's button ends on it; a row's control sits at the
// row's end on the row's centre line; the account card's actions are
// beside the identity on a desktop and a row of their own on a phone; the
// token list's Create button ends on the inset and its ⋮ shows on hover;
// the create dialog is a modal dialog with focus on the name and Escape
// closes it with focus back on Create token; the reveal dialog does not
// close on a click outside; a copy's toast stands over the open dialog.
let page
let phone
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-settings-page.mjs', { viewport: { width: 1280, height: 900 } })
  phone = await openPage('../fixtures/v2-settings-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  await page.waitForTimeout(300)
  await phone.waitForTimeout(300)
})
after(closeBrowser)

const near = (a, b, message, slack = 1) => assert.ok(Math.abs(a - b) <= slack, `${message}: ${a} vs ${b}`)
const rect = (selector, on = page) => on.evaluate(s => document.querySelector(s)?.getBoundingClientRect().toJSON() ?? null, selector)
const settle = (on = page, ms = 300) => on.waitForTimeout(ms)
// The open dialog's title; the reveal's carries its status chip too, so compare its start.
const openDialog = (on = page) => on.evaluate(() => document.querySelector('dialog.ik-modal[open]')?.querySelector('.ik-modal__title')?.textContent.replace(/\s+/g, ' ').trim() ?? null)
const active = (on = page) => on.evaluate(() => {
  const el = document.activeElement
  return el ? { tag: el.tagName, id: el.id, name: el.getAttribute('name'), text: el.textContent.trim() } : null
})

test('a section\'s title, its rows\' text and the footer\'s button share the card\'s inset; a row\'s control sits at the end on the row\'s centre line', { skip }, async () => {
  const card = await rect('#preferences')
  const title = await rect('#preferences .ik-card__title')
  const label = await rect('#row-week .ik-settings-row__label')
  const save = await rect('#save')
  near(title.left - card.left, 20, 'the title on the inset')
  near(label.left - card.left, 20, 'the row\'s name on the same inset')
  near(card.right - save.right, 20, 'the footer\'s button ends on the inset')
  const row = await rect('#row-sync')
  const toggle = await rect('#sync')
  near(card.right - toggle.right, 20, 'the control ends on the inset')
  near(toggle.top + toggle.height / 2, row.top + row.height / 2, 'on the row\'s centre line', 2)
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#row-week'), '::before').backgroundColor), 'rgba(0, 0, 0, 0)', 'no hover underlay on a row that only shows')
  await page.hover('#row-week')
  await settle(page, 200)
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#row-week'), '::before').backgroundColor), 'rgba(0, 0, 0, 0)', 'nor under the pointer')
})

test('the account card: the actions beside the identity on a desktop, a row of their own under it on a phone', { skip }, async () => {
  const identity = await rect('.ik-account__identity')
  const actions = await rect('.ik-account__actions')
  near(identity.top + identity.height / 2, actions.top + actions.height / 2, 'on one line', 2)
  assert.ok(actions.left > identity.right, 'the actions after the identity')
  const phoneIdentity = await rect('.ik-account__identity', phone)
  const phoneActions = await rect('.ik-account__actions', phone)
  assert.ok(phoneActions.top >= phoneIdentity.bottom, 'under the identity on a phone')
  // The password button renders its dialog beside itself (closed, not laid out): only the buttons count.
  const buttons = await phone.evaluate(() => [...document.querySelectorAll('.ik-account__actions > .ik-button')].map((el) => {
    const label = el.querySelector('.ik-button__label')
    return { width: el.getBoundingClientRect().width, cut: label.scrollWidth > label.clientWidth + 1 }
  }))
  assert.equal(buttons.length, 2)
  assert.deepEqual(buttons.map(b => b.cut), [false, false], 'no label is cut')
  const card = await rect('.ik-account', phone)
  const row = await rect('.ik-account__actions', phone)
  near(row.left - card.left, 16, 'the actions start on the phone inset')
  near(card.right - row.right, 16, 'and end on it')
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= 390), true, 'nothing wider than the phone')
})

test('the token list: Create token ends on the inset, the count beside the title, a row\'s ⋮ shows on hover and always on a touch screen', { skip }, async () => {
  const card = await rect('.ik-credential-list')
  const create = await rect('.ik-credential-list__action')
  near(card.right - create.right, 20, 'the button ends on the inset')
  assert.equal(await page.$eval('.ik-credential-list .ik-card__hint', el => el.textContent.trim()), '1 active')
  const menu = '[data-token-id="1"] .ik-action-menu__trigger'
  assert.equal(await page.$eval(menu, el => getComputedStyle(el.closest('.ik-row__actions')).opacity), '0', 'hidden at rest')
  await page.hover('[data-token-id="1"]')
  await settle(page, 250)
  assert.equal(await page.$eval(menu, el => getComputedStyle(el.closest('.ik-row__actions')).opacity), '1', 'shown under the pointer')
  assert.equal(await phone.$eval(menu, el => getComputedStyle(el.closest('.ik-row__actions')).opacity), '1', 'always on a touch screen')
  const trigger = await rect(menu)
  near(card.right - trigger.right, 20, 'the ⋮ ends on the inset')
  const chip = await rect('[data-token-id="1"] .ik-chip')
  assert.ok(chip.right < trigger.left, 'the status chip before the ⋮')
})

test('the create dialog is a modal dialog with focus on the name; Escape closes it and focus is back on Create token; the reveal does not close on a click outside and a copy\'s toast stands over it', { skip }, async () => {
  await page.click('.ik-credential-list__action')
  await settle()
  assert.equal(await openDialog(), 'New API token')
  assert.equal(await page.evaluate(() => document.querySelector('dialog.ik-modal[open]').matches(':modal')), true, 'on the top layer')
  assert.deepEqual((await active()).name, 'token-name', 'focus on the name')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await openDialog(), null, 'closed')
  assert.equal((await active()).text, 'Create token', 'focus back on the button that opened it')

  await page.click('.ik-credential-list__action')
  await settle()
  await page.fill('dialog[open] input[name="token-name"]', 'cli')
  await page.keyboard.press('Enter')
  await settle()
  assert.match(await openDialog(), /^Token created/)
  await page.mouse.click(10, 10)
  await settle()
  assert.match(await openDialog(), /^Token created/, 'a click outside does not close the one-time reveal')
  await page.click('dialog[open] .ik-credential-box .ik-button')
  await settle()
  assert.deepEqual(await page.evaluate(() => window.fixture.copied), ['tok_secret_0001'], 'the token went to the clipboard')
  const toast = await page.evaluate(() => {
    const el = document.querySelector('.ik-toast')
    return el ? { text: el.textContent.replace(/\s+/g, ' ').trim(), inDialog: Boolean(el.closest('dialog[open]')), visible: el.checkVisibility() } : null
  })
  assert.ok(toast, 'a toast')
  assert.match(toast.text, /Token copied/)
  assert.equal(toast.inDialog && toast.visible, true, 'inside the open dialog, where it is not inert')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await openDialog(), null)
  assert.equal(await page.evaluate(() => window.fixture.tokens.reveal.value), null, 'the show-once token is cleared')
})

test('on a phone the create dialog is a sheet whose primary action is nearest the thumb', { skip }, async () => {
  await phone.tap('.ik-credential-list__action')
  await settle(phone)
  assert.equal(await openDialog(phone), 'New API token')
  assert.equal(await phone.evaluate(() => document.querySelector('dialog.ik-modal[open]').classList.contains('ik-modal--sheet')), true)
  const [cancel, create] = await phone.evaluate(() => [...document.querySelectorAll('dialog[open] .ik-modal-footer__actions .ik-button')].map(el => el.getBoundingClientRect().toJSON()))
  assert.ok(create && cancel, 'both buttons')
  near(create.height, 44, 'a 44px button on the sheet')
  await phone.tap('dialog[open] .ik-modal__close')
  await settle(phone)
  assert.equal(await openDialog(phone), null)
})
