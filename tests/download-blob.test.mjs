import assert from './support/assert.mjs'
import test, { mock } from 'node:test'

import { closeDom } from './support/dom.mjs'

const { downloadBlob } = await import('../dist/runtime.js')

test.after(closeDom)

// Stands in for the browser's blob registry: which URLs are live, and which
// the page has revoked.
function fakeObjectUrls(t) {
  const live = new Set()
  let next = 0
  t.mock.method(URL, 'createObjectURL', () => {
    const url = `blob:http://localhost/${(next += 1)}`
    live.add(url)
    return url
  })
  t.mock.method(URL, 'revokeObjectURL', url => live.delete(url))
  return live
}

// What the anchor looked like when it was clicked. The default action is
// prevented: happy-dom would otherwise navigate the test window.
function recordClicks(t) {
  const clicks = []
  const onClick = event => {
    const link = event.target
    clicks.push({
      href: link.href,
      download: link.download,
      attached: link.isConnected,
      hidden: link.hidden,
    })
    event.preventDefault()
  }
  document.addEventListener('click', onClick)
  t.after(() => document.removeEventListener('click', onClick))
  return clicks
}

test('downloadBlob clicks an attached anchor named after the file and keeps its URL alive for a minute', t => {
  mock.timers.enable({ apis: ['setTimeout'] })
  t.after(() => mock.timers.reset())
  const live = fakeObjectUrls(t)
  const clicks = recordClicks(t)

  downloadBlob(new Blob(['login,password\n']), 'accounts.csv')

  assert.equal(clicks.length, 1)
  const [click] = clicks
  assert.equal(click.download, 'accounts.csv')
  assert.equal(click.attached, true)
  assert.equal(click.hidden, true)
  assert.equal(live.has(click.href), true, 'the URL was revoked while the save could still read it')
  assert.equal(document.querySelectorAll('a').length, 0, 'the anchor was left in the document')

  mock.timers.tick(59_999)
  assert.equal(live.has(click.href), true, 'the URL was revoked before a minute passed')
  mock.timers.tick(1)
  assert.equal(live.has(click.href), false, 'the URL was never revoked')
})

test('downloadBlob revokes after the delay the caller chose', t => {
  mock.timers.enable({ apis: ['setTimeout'] })
  t.after(() => mock.timers.reset())
  const live = fakeObjectUrls(t)
  const clicks = recordClicks(t)

  downloadBlob(new Blob(['{}']), 'export.json', { revokeAfterMs: 5_000 })

  const [click] = clicks
  assert.equal(click.download, 'export.json')
  mock.timers.tick(4_999)
  assert.equal(live.has(click.href), true)
  mock.timers.tick(1)
  assert.equal(live.has(click.href), false)
})

test('downloadBlob still removes the anchor and revokes the URL when the click throws', t => {
  mock.timers.enable({ apis: ['setTimeout'] })
  t.after(() => mock.timers.reset())
  const live = fakeObjectUrls(t)
  const onClick = () => {
    throw new Error('blocked')
  }
  // happy-dom reports a throwing listener instead of rethrowing it, so throw
  // from the click itself, as a browser that refuses the download may.
  t.mock.method(HTMLAnchorElement.prototype, 'click', onClick)

  assert.throws(() => downloadBlob(new Blob(['x']), 'x.txt'), /blocked/)
  assert.equal(document.querySelectorAll('a').length, 0)
  assert.equal(live.size, 1)
  mock.timers.tick(60_000)
  assert.equal(live.size, 0)
})

test('downloadBlob refuses a delay a browser would turn into an immediate revoke', t => {
  const live = fakeObjectUrls(t)
  const clicks = recordClicks(t)

  for (const revokeAfterMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 31]) {
    assert.throws(
      () => downloadBlob(new Blob(['x']), 'x.txt', { revokeAfterMs }),
      TypeError,
      `revokeAfterMs ${revokeAfterMs} was accepted`,
    )
  }
  assert.equal(clicks.length, 0)
  assert.equal(live.size, 0)
})
