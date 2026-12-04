import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'
import { withClipboard } from './support/clipboard.mjs'

// CopyButton says "<label> copied" or "Copy failed" through the v2 toasts:
// the queue is the module's own, so the button needs no provider above it,
// and one `Toaster` at the application's root shows it.
// The root's and v2's (2.58.0) CopyButton say the same; each is checked.
const root = await loadModule('/dist/index.js')
const v2 = await loadModule('/dist/v2.js')
const { Toaster, clearToasts, toasts, TOAST_DURATION } = v2
const ENTRIES = [
  { name: 'root', CopyButton: root.CopyButton, selector: '.inator-copy-button' },
  { name: 'v2', CopyButton: v2.CopyButton, selector: '.ik-copy-button' },
]
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await settle()
})

async function renderButton({ CopyButton, selector }, props) {
  mounted = mount({ render: () => [h(Toaster), h(CopyButton, props)] })
  await settle()
  return document.querySelector(selector)
}

const shownToasts = () => [...document.querySelectorAll('.ik-toast')]
  .map(el => ({ text: el.querySelector('.ik-toast__text').textContent, role: el.getAttribute('role'), tone: [...el.classList].find(c => c.startsWith('ik-toast--')) }))

for (const entry of ENTRIES) {
  test(`${entry.name}: a click copies the value and says the label was copied, as a timed success toast`, async () => {
    const copy = await renderButton(entry, { value: 'tok_123', label: 'Token', mask: true })
    const written = await withClipboard(async () => {
      copy.click()
      await settle()
    })
    assert.deepEqual(written, ['tok_123'], 'the value, not the masked display')
    assert.deepEqual(shownToasts(), [{ text: 'Token copied', role: 'status', tone: 'ik-toast--success' }])
    assert.equal(toasts[0].duration, TOAST_DURATION.success)
  })

  test(`${entry.name}: a clipboard that refuses the write is an error toast, an alert`, async () => {
    const copy = await renderButton(entry, { value: 'secret' })
    await withClipboard(async () => {
      copy.click()
      await settle()
    }, { refuse: true })
    assert.deepEqual(shownToasts(), [{ text: 'Copy failed', role: 'alert', tone: 'ik-toast--error' }])
    assert.equal(toasts[0].duration, TOAST_DURATION.error)
  })

  test(`${entry.name}: a toast raised before the application's Toaster mounts shows once it does`, async () => {
    mounted = mount(entry.CopyButton, { value: 'x', label: 'Code' })
    await settle()
    await withClipboard(async () => {
      document.querySelector(entry.selector).click()
      await settle()
    })
    assert.deepEqual(toasts.map(t => [t.tone, t.text]), [['success', 'Code copied']], 'queued without a Toaster')
    assert.equal(document.querySelector('.ik-toast'), null)
    mounted.unmount()
    mounted = mount(Toaster)
    await settle()
    assert.deepEqual(shownToasts(), [{ text: 'Code copied', role: 'status', tone: 'ik-toast--success' }])
  })

  test(`${entry.name}: it is named and titled by what it copies, masked for a secret, and off without a value`, async () => {
    const plain = await renderButton(entry, { value: 'misaka', label: 'Login' })
    assert.equal(plain.getAttribute('aria-label'), 'Copy Login: misaka')
    assert.equal(plain.getAttribute('title'), 'Copy Login: misaka')
    assert.equal(plain.textContent.trim(), 'misaka')
    mounted.unmount()
    const secret = await renderButton(entry, { value: 'hunter2', label: 'Password', mask: true })
    assert.equal(secret.textContent.trim(), '****')
    assert.equal(secret.getAttribute('aria-label'), 'Copy Password: masked')
    mounted.unmount()
    const shown = await renderButton(entry, { value: 'tok_123', display: 'tok_…', label: 'Token' })
    assert.equal(shown.textContent.trim(), 'tok_…')
    mounted.unmount()
    const empty = await renderButton(entry, { value: null, label: 'Login' })
    assert.equal(empty.disabled, true)
  })
}
