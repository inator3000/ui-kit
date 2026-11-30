import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// Settings → Account: the avatar is the button of the photo menu (Upload
// photo, Remove photo), with a pencil on its corner. For a picture single
// sign-on brought, Remove photo is shown off with the reason. Misaka could not tell what the old Change / Remove
// buttons at the row's end acted on.
after(closeBrowser)

const HINT = 'Synced from Authentik. Change it there, or upload your own.'
const TRIGGER = 'button[aria-label="Change photo"]'

let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-account-avatar-menu-page.mjs')
  await page.waitForSelector(TRIGGER)
})

const box = selector => page.locator(selector).first().boundingBox()

test('the pencil sits on the avatar’s lower right corner, inside the button', { skip }, async () => {
  const avatar = await box(`${TRIGGER} .ik-avatar`)
  const badge = await box(`${TRIGGER} .ik-avatar-menu__badge`)
  assert.ok(badge.x > avatar.x + avatar.width / 2 && badge.y > avatar.y + avatar.height / 2, JSON.stringify({ avatar, badge }))
  assert.ok(badge.x < avatar.x + avatar.width && badge.y < avatar.y + avatar.height, 'it overlaps the avatar')
})

test('a click on the avatar or on the pencil opens the menu; Remove photo is off and says why', { skip }, async () => {
  for (const target of [`${TRIGGER} .ik-avatar`, `${TRIGGER} .ik-avatar-menu__badge`]) {
    await page.locator(target).click()
    const menu = page.getByRole('menu', { name: 'Change photo' })
    await menu.waitFor()
    const upload = menu.getByRole('menuitem', { name: 'Upload photo' })
    const remove = menu.getByRole('menuitem', { name: /^Remove photo/ })
    assert.equal(await upload.isEnabled(), true)
    assert.equal(await remove.isDisabled(), true)
    assert.ok(await remove.isVisible(), 'shown, not hidden')
    assert.ok((await remove.textContent()).includes(HINT))
    await page.keyboard.press('Escape')
    await menu.waitFor({ state: 'hidden' })
  }
})

test('the avatar’s button names the reason, which the keyboard cannot reach in the menu; nothing shows it under the e-mail', { skip }, async () => {
  const describedBy = await page.locator(TRIGGER).getAttribute('aria-describedby')
  assert.equal((await page.locator(`[id="${describedBy}"]`).textContent()).trim(), HINT)
  const hidden = await box(`[id="${describedBy}"]`)
  assert.ok(hidden.width <= 1 && hidden.height <= 1, JSON.stringify(hidden))
  const description = page.locator('.ik-settings-row__description').first()
  assert.equal((await description.innerText()).trim(), 'misaka.mikoto@tokiwadai.example.test')
})

test('from the keyboard: Tab reaches the avatar, Enter opens the menu on Upload photo, the arrows skip the row that is off, Escape returns', { skip }, async () => {
  await page.locator('body').click({ position: { x: 1, y: 1 } })
  let reached = false
  for (let i = 0; i < 10 && !reached; i++) {
    await page.keyboard.press('Tab')
    reached = await page.evaluate(selector => document.activeElement?.matches(selector) ?? false, TRIGGER)
  }
  assert.ok(reached, 'the avatar’s button is a tab stop')
  await page.keyboard.press('Enter')
  const menu = page.getByRole('menu', { name: 'Change photo' })
  await menu.waitFor()
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim())
  assert.equal(await focused(), 'Upload photo')
  await page.keyboard.press('ArrowDown')
  assert.equal(await focused(), 'Upload photo', 'Remove photo is off: the arrows pass over it')
  await page.keyboard.press('Escape')
  await menu.waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(selector => document.activeElement?.matches(selector) ?? false, TRIGGER), true)
})

test('on a 390px phone a tap opens the sheet with both rows and the reason; the row fits the screen', { skip }, async () => {
  const phone = await openPage('../fixtures/v2-account-avatar-menu-page.mjs', { viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    await phone.waitForSelector(TRIGGER)
    const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.equal(overflow, 0, 'nothing wider than the screen')
    await phone.locator(TRIGGER).tap()
    const sheet = phone.locator('dialog[open]')
    await sheet.waitFor()
    const rows = (await sheet.getByRole('menuitem').allTextContents()).map(text => text.trim())
    assert.equal(rows[0], 'Upload photo')
    assert.ok(rows[1].startsWith('Remove photo') && rows[1].includes(HINT), rows.join(' | '))
    assert.equal(await sheet.getByRole('menuitem', { name: /^Remove photo/ }).isDisabled(), true)
  } finally {
    await phone.close()
  }
})
