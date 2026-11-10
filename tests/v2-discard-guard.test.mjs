import assert from './support/assert.mjs'
import test, { after, before } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openPage } from './support/browser.mjs'

// A full-page editor on the v2 shell asks before its unsaved changes are
// left behind, as the root's did: thinginator's class editors on the v2
// AppScaffold (which mounts no naive provider) asked through the browser's
// own confirm() instead of the kit's dialog. Under the v2 AppScaffold, with
// confirm() made to throw, leaving a dirty page shows the kit's
// ConfirmDialog: Keep editing (or Escape) stays, the confirm answer goes,
// a clean page goes without a word. Real keys and the top layer: Chromium.
let page
before(async () => {
  if (skip) return
  page = await openPage('../fixtures/v2-discard-guard-page.mjs')
  await page.evaluate(() => window.ready)
})
after(closeBrowser)

const LEAVE_PROMPT = {
  title: 'Leave without saving?',
  content: 'The changes to this class are not saved yet.',
  confirmLabel: 'Leave',
  cancelLabel: 'Keep editing',
}

const settle = () => page.waitForTimeout(450)
const where = () => page.evaluate(() => window.router.currentRoute.value.fullPath)

async function go(path) {
  await page.evaluate((path) => { void window.router.push(path) }, path)
  await settle()
}

// Each test starts on `path` with the browser's confirm() not asked yet (and
// throwing again), so a count is the test's own.
async function edit(path, { dirty = true, prompt = LEAVE_PROMPT } = {}) {
  await page.evaluate(() => { window.state.dirty = false })
  await go(path)
  assert.equal(await where(), path)
  await page.evaluate(([dirty, prompt]) => Object.assign(window.state, { dirty, prompt, nativeAsked: 0, nativeAnswer: null }), [dirty, prompt])
}

/** The open kit question: its title, words and buttons in the order shown; null when none is open. */
const question = () => page.evaluate(() => {
  const dialog = document.querySelector('dialog.ik-confirm[open]')
  if (!dialog) return null
  return {
    title: dialog.querySelector('.ik-confirm__title').textContent.trim(),
    content: dialog.querySelector('.ik-confirm__content').textContent.trim(),
    buttons: [...dialog.querySelectorAll('.ik-confirm__actions button')].map(button => button.textContent.trim()),
    danger: dialog.classList.contains('ik-confirm--danger'),
    focused: document.activeElement?.textContent.trim() ?? null,
  }
})

async function answer(label) {
  await page.locator('dialog.ik-confirm[open]').getByRole('button', { name: label, exact: true }).click()
  await settle()
}

const nativeAsked = () => page.evaluate(() => window.state.nativeAsked)

test('leaving a dirty page on the v2 shell asks with the kit dialog; Keep editing stays, Leave goes', { skip }, async () => {
  await edit('/classes/a')
  await go('/things')
  assert.deepEqual(await question(), {
    title: 'Leave without saving?',
    content: 'The changes to this class are not saved yet.',
    buttons: ['Keep editing', 'Leave'],
    danger: true,
    focused: 'Keep editing',
  })
  assert.equal(await where(), '/classes/a', 'nothing left while the question is open')

  await answer('Keep editing')
  assert.equal(await question(), null)
  assert.equal(await where(), '/classes/a', 'Keep editing stays')

  await go('/things')
  await answer('Leave')
  assert.equal(await question(), null)
  assert.equal(await where(), '/things', 'Leave goes')
  assert.equal(await nativeAsked(), 0, 'the browser\'s confirm() was never used')
})

test('a nav link of the scaffold asks too', { skip }, async () => {
  await edit('/classes/a')
  await page.locator('.ik-app').getByRole('link', { name: 'Things' }).first().click()
  await settle()
  assert.equal((await question())?.title, 'Leave without saving?')
  await answer('Keep editing')
  assert.equal(await where(), '/classes/a')
  assert.equal(await nativeAsked(), 0)
})

test('Escape on the question stays on the page', { skip }, async () => {
  await edit('/classes/a')
  await go('/things')
  assert.equal((await question())?.title, 'Leave without saving?')
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await question(), null)
  assert.equal(await where(), '/classes/a')
})

test('a clean page leaves without asking', { skip }, async () => {
  await edit('/classes/a', { dirty: false })
  await go('/things')
  assert.equal(await question(), null)
  assert.equal(await where(), '/things')
  assert.equal(await nativeAsked(), 0)
})

test('another path on the same editor asks, a query alone does not; the default words are "Discard changes?"', { skip }, async () => {
  await edit('/classes/a', { prompt: null })
  await go('/classes/a?tab=slots')
  assert.equal(await question(), null, 'a query change does not ask')
  assert.equal(await where(), '/classes/a?tab=slots')

  await go('/classes/b')
  const asked = await question()
  assert.equal(asked?.title, 'Discard changes?')
  assert.deepEqual(asked?.buttons, ['Keep editing', 'Discard'])
  await answer('Discard')
  assert.equal(await where(), '/classes/b')
})

test('a second ask while the question is open is a no at once, and one question shows', { skip }, async () => {
  await edit('/classes/a')
  const answers = page.evaluate(() => {
    window.firstAsk = window.guard.confirmDiscard()
    return window.guard.confirmDiscard()
  })
  assert.equal(await answers, false)
  await settle()
  assert.equal(await page.evaluate(() => document.querySelectorAll('dialog.ik-confirm[open]').length), 1)
  await answer('Leave')
  assert.equal(await page.evaluate(() => window.firstAsk), true)
})

test('useConfirmAction asks through the same host, one question at a time, oldest first', { skip }, async () => {
  await edit('/things', { dirty: false })
  await page.evaluate(() => {
    window.answers = []
    for (const title of ['Delete this thing?', 'Delete that one too?']) {
      void window.ask({ title, content: 'There is no undo.', confirmLabel: 'Delete', tone: 'danger' }).then(yes => window.answers.push([title, yes]))
    }
  })
  await settle()
  assert.equal(await page.evaluate(() => document.querySelectorAll('dialog.ik-confirm[open]').length), 1)
  assert.deepEqual((await question())?.buttons, ['Cancel', 'Delete'])
  assert.equal((await question())?.title, 'Delete this thing?')
  await answer('Delete')
  assert.equal((await question())?.title, 'Delete that one too?')
  await answer('Cancel')
  assert.equal(await question(), null)
  assert.deepEqual(await page.evaluate(() => window.answers), [['Delete this thing?', true], ['Delete that one too?', false]])
  assert.equal(await nativeAsked(), 0)
})

test('a question standing when the last host goes is Cancel, so nothing waits on it forever', { skip }, async () => {
  await edit('/things', { dirty: false })
  try {
    const answered = page.evaluate(async () => {
      const asked = window.ask({ title: 'Delete this thing?', content: 'There is no undo.' })
      await new Promise(resolve => setTimeout(resolve, 300))
      await window.mountBare()
      return asked
    })
    assert.equal(await answered, false)
    assert.equal(await nativeAsked(), 0)
  } finally {
    await page.evaluate(() => window.mountScaffold())
  }
})

test('reloading or closing the tab on a dirty page asks the browser; a clean one does not', { skip }, async () => {
  const cancelled = () => page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  })
  await edit('/classes/a')
  assert.equal(await cancelled(), true)
  await page.evaluate(() => { window.state.dirty = false })
  assert.equal(await cancelled(), false)
})

test('on no scaffold and no ConfirmHost, the browser\'s own confirm() asks', { skip }, async () => {
  await edit('/classes/a')
  await page.evaluate(() => window.mountBare())
  try {
    await page.evaluate(() => { window.state.dirty = true; window.state.nativeAnswer = false })
    await go('/things')
    assert.equal(await nativeAsked(), 1)
    assert.equal(await where(), '/classes/a', 'dismissed: stays')
    await page.evaluate(() => { window.state.nativeAnswer = true })
    await go('/things')
    assert.equal(await where(), '/things', 'accepted: goes')
  } finally {
    await page.evaluate(() => Object.assign(window.state, { nativeAnswer: null, nativeAsked: 0 }))
    await page.evaluate(() => window.mountScaffold())
  }
})
