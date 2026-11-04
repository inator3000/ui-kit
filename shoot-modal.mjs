import { chromium } from 'playwright-core'
const out = '/home/asuka/.openclaw/workspace/tmp/ui-kit-v2-modal/shots'
const browser = await chromium.launch({ channel: 'chromium' })
async function shot(name, { width, height, hasTouch = false }, steps) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('http://127.0.0.1:9278/#modal')
  await page.waitForTimeout(800)
  await steps(page)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/${name}.png` })
  console.log(name, errors.length ? `ERRORS: ${errors.join(' | ')}` : 'ok')
  await page.close()
}
await shot('modal-form-desktop', { width: 1280, height: 800 }, async (page) => {
  await page.getByRole('button', { name: 'Add thing' }).click()
  await page.waitForTimeout(400)
  await page.fill('.ik-modal .demo-input', 'Sony A7 III')
})
await shot('modal-form-dirty-desktop', { width: 1280, height: 800 }, async (page) => {
  await page.getByRole('button', { name: 'Add thing' }).click()
  await page.waitForTimeout(400)
  await page.fill('.ik-modal .demo-input', 'Sony A7 III')
  await page.keyboard.press('Escape')
})
await shot('modal-rows-desktop', { width: 1280, height: 800 }, async (page) => {
  await page.getByRole('button', { name: 'Move to…' }).click()
})
await shot('confirm-desktop', { width: 1280, height: 800 }, async (page) => {
  await page.getByRole('button', { name: 'Delete' }).first().click()
})
await shot('modal-form-phone', { width: 390, height: 844, hasTouch: true }, async (page) => {
  await page.getByRole('button', { name: 'Add thing' }).click()
  await page.waitForTimeout(400)
  await page.fill('.ik-modal .demo-input', 'Sony A7 III')
})
await shot('confirm-phone', { width: 390, height: 844, hasTouch: true }, async (page) => {
  await page.getByRole('button', { name: 'Delete' }).first().click()
})
await browser.close()
