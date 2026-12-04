// A page whose load failed says why and offers «Try again» (familyinator audit
// 2026-10-22, C-P2-2: the person and tree pages showed the error and nothing
// to do about it; most applications wrote the same notice and button).
import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { button, closeDom, loadModule, mount, settle } from './support/dom.mjs'

// The root's and v2's (2.58.0) LoadFailure behave the same; each is checked.
const ENTRIES = [
  { name: 'root', LoadFailure: (await loadModule('/src/components/LoadFailure.vue')).default },
  { name: 'v2', LoadFailure: (await loadModule('/dist/v2.js')).LoadFailure },
]
after(closeDom)

for (const entry of ENTRIES) {
  test(`${entry.name} LoadFailure announces the message and «Try again» asks for the load again`, async () => {
    let retries = 0
    const view = mount(entry.LoadFailure, {
      message: 'Couldn’t reach the service. Check the connection and try again.',
      onRetry: () => { retries += 1 },
    })
    await settle()
    const alert = document.querySelector('[role="alert"]')
    assert.ok(alert, 'the failure is announced')
    assert.match(alert.textContent, /Couldn’t reach the service/)
    button('Try again', alert).click()
    await settle()
    assert.equal(retries, 1)
    view.unmount()
  })

  test(`${entry.name} LoadFailure cannot be retried again while its retry runs`, async () => {
    let retries = 0
    const view = mount(entry.LoadFailure, { message: 'Load failed', retrying: true, retryLabel: 'Reload', onRetry: () => { retries += 1 } })
    await settle()
    const retry = button('Reload')
    assert.ok(retry, "the label is the caller's")
    retry.click()
    await settle()
    assert.equal(retries, 0)
    view.unmount()
  })
}
