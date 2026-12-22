import http from 'node:http'
import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openContext, until } from './support/browser.mjs'

// On plain http (an installation on a LAN) a browser offers no Web Locks,
// and a server that rotates its refresh cookie strictly ends the session when
// two tabs send the same one. The tabs take turns there all the same.
after(closeBrowser)

const HOST = 'lan.test'
const launchArgs = ['--no-proxy-server', `--host-resolver-rules=MAP ${HOST} 127.0.0.1`]

/** The strict server: a refresh token works once, a used one ends the session. `delay(n)` is how long the n-th answer takes. */
async function serve(t, { delay = () => 40, contextOptions } = {}) {
  const { context, script } = await openContext('../fixtures/tab-turns-page.mjs', launchArgs, contextOptions)
  const state = { current: 1, ended: false, refreshes: [] }
  const server = http.createServer(async (request, response) => {
    if (request.url === '/api/auth/logout') {
      state.ended = true
      response.statusCode = 204
      response.end()
      return
    }
    if (request.url !== '/api/auth/refresh') {
      response.setHeader('Content-Type', 'text/html; charset=utf-8')
      if (request.url === '/start') response.setHeader('Set-Cookie', 'rt=1; HttpOnly; Path=/')
      response.end(`<!doctype html><title>tab</title><script>${script.replaceAll('</script', '<\\/script')}</script>`)
      return
    }
    const token = Number(/rt=(\d+)/.exec(request.headers.cookie ?? '')?.[1])
    const refresh = { token, from: Date.now(), to: null }
    state.refreshes.push(refresh)
    const good = !state.ended && token === state.current
    if (good) state.current += 1
    else state.ended = true
    const next = state.current
    await new Promise(resolve => setTimeout(resolve, delay(state.refreshes.length)))
    refresh.to = Date.now()
    response.statusCode = good ? 200 : 401
    if (good) response.setHeader('Set-Cookie', `rt=${next}; HttpOnly; Path=/`)
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify(good ? { access_token: `access-${next}` } : { detail: 'Invalid refresh token' }))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://${HOST}:${server.address().port}`
  t.after(async () => {
    await context.close()
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  })
  const tab = async (init) => {
    const page = await context.newPage()
    if (init) await page.addInitScript(init)
    await page.goto(`${origin}${state.refreshes.length || context.pages().length > 1 ? '/' : '/start'}`)
    return page
  }
  return { state, tab, context }
}

const refresh = page => page.evaluate(() => window.api.refreshTokens())
const signedIn = page => page.evaluate(() => window.api.restoreSession().then(() => Boolean(window.api.getAccessToken())))
const claims = page => page.evaluate(() => Object.keys(localStorage))
// What another tab removed is gone here a moment later: each tab is a process of its own.
const claimsLeft = page => until(page, () => Object.keys(localStorage), [])
const started = async (state, count) => {
  const deadline = Date.now() + 10_000
  while (state.refreshes.length < count && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
}

test('tabs on plain http that refresh together all stay signed in', { skip }, async (t) => {
  const { state, tab } = await serve(t)
  const tabs = [await tab(), await tab(), await tab()]
  assert.deepEqual(await tabs[0].evaluate(() => [isSecureContext, 'locks' in navigator]), [false, false])

  for (let round = 0; round < 3; round += 1) await Promise.all(tabs.map(refresh))

  assert.deepEqual(await Promise.all(tabs.map(signedIn)), [true, true, true])
  assert.equal(state.ended, false)
  // Each sent the cookie the one before it was given.
  assert.deepEqual(state.refreshes.map(one => one.token), state.refreshes.map((_, index) => index + 1))
  assert.deepEqual(await claimsLeft(tabs[0]), [])
})

test('a tab that waited knows the session was renewed however late the broadcast comes', { skip }, async (t) => {
  const { state, tab } = await serve(t, { delay: () => 400 })
  const late = () => {
    const listen = BroadcastChannel.prototype.addEventListener
    BroadcastChannel.prototype.addEventListener = function (type, run) {
      return listen.call(this, type, event => setTimeout(run, 200, { data: event.data }))
    }
  }
  const tabs = [await tab(late), await tab(late), await tab(late)]
  // The second and third are at the server when the first one's broadcast arrives.
  const slow = tabs.map(refresh)
  assert.deepEqual(await Promise.all(slow), [true, true, true])
  assert.equal(state.ended, false)
  assert.equal(state.refreshes.length, 3)
  assert.deepEqual(await claimsLeft(tabs[0]), [])
})

test('a tab taken for gone while it waited queues anew behind the others', { skip }, async (t) => {
  const { state, tab } = await serve(t, { delay: count => (count === 1 ? 2_500 : 40) })
  const [first, stalled, behind] = [await tab(), await tab(), await tab()]
  const done = []
  const run = async (page, name) => { if (await refresh(page)) done.push(name) }
  const queued = count => first.waitForFunction(wanted => localStorage.length === wanted, count, { polling: 20 })

  const all = [run(first, 'first')]
  await started(state, 1)
  all.push(run(stalled, 'stalled'))
  await queued(2)
  all.push(run(behind, 'behind'))
  await queued(3)
  // What the others do with a claim that showed no life for a whole lease.
  await first.evaluate(() => {
    const [key] = Object.entries(localStorage).map(([name, raw]) => [name, JSON.parse(raw)]).filter(([, claim]) => !claim.held).sort(([, a], [, b]) => a.ticket - b.ticket)[0]
    localStorage.removeItem(key)
  })
  await Promise.all(all)
  assert.deepEqual(done, ['first', 'behind', 'stalled'])
  assert.deepEqual(state.refreshes.map(one => one.token), [1, 2, 3])
  assert.equal(state.ended, false)
})

test('a sign-out heard while waiting outweighs what the tab before leaves', { skip }, async (t) => {
  const { state, tab } = await serve(t, { delay: count => (count === 4 ? 1_500 : 0) })
  // It hears of the sign-out only after its turn, so its note still says signed in.
  const deaf = () => {
    window.deaf = false
    const listen = BroadcastChannel.prototype.addEventListener
    BroadcastChannel.prototype.addEventListener = function (type, run) {
      return listen.call(this, type, (event) => { if (!window.deaf) run(event) })
    }
  }
  const [holder, waiting, leaving] = [await tab(deaf), await tab(), await tab()]
  for (const page of [holder, waiting, leaving]) assert.equal(await refresh(page), true)

  await holder.evaluate(() => { window.deaf = true })
  const held = refresh(holder)
  await started(state, 4)
  const waited = refresh(waiting)
  await holder.waitForFunction(() => localStorage.length === 2, null, { polling: 20 })
  const signedOut = leaving.evaluate(() => window.api.logout())
  await Promise.all([held, signedOut])

  assert.equal(await waited, false)
  assert.equal(await waiting.evaluate(() => window.api.getCredentialState()), 'absent')
  assert.equal(state.refreshes.length, 4, 'and asks for no new session')
})

test('two clients of one page take turns too', { skip }, async (t) => {
  const { state, tab } = await serve(t)
  const page = await tab()
  const refreshed = await page.evaluate(() => Promise.all([window.api, window.anotherClient()].map(api => api.refreshTokens())))
  assert.equal(refreshed.includes(true), true)
  assert.equal(state.ended, false)
})

test('a tab closed or reloaded in its turn holds nobody up', { skip }, async (t) => {
  const { state, tab } = await serve(t, { delay: count => (count === 1 ? 3_000 : 0) })
  const [first, second] = [await tab(), await tab()]
  void refresh(first).catch(() => {})
  await started(state, 1)
  assert.equal((await claims(second)).length, 1)
  await first.goto('about:blank')
  assert.deepEqual(await claimsLeft(second), [])
})

test('a tab that crashed in its turn is given up after its lease', { skip }, async (t) => {
  // The crashed tab's cookie never came back, so the server has the last word on the session: what counts is that the other tab asks at all.
  const { state, tab, context } = await serve(t, { delay: count => (count === 1 ? 60_000 : 0) })
  const [first, second] = [await tab(), await tab()]
  void refresh(first).catch(() => {})
  await started(state, 1)
  // The claim of a tab whose process died: nothing takes it away. Planted, as two pages of one context share a process.
  const [key, claim] = await second.evaluate(() => Object.entries(localStorage)[0])
  await first.close()
  await second.evaluate(([name, value]) => localStorage.setItem(name, value), [key, claim])
  const from = Date.now()
  await refresh(second)
  const waited = Date.now() - from
  assert.equal(state.refreshes.length, 2)
  assert.ok(waited > 5_000 && waited < 15_000, `waited ${waited} ms`)
  assert.deepEqual(await claimsLeft(second), [])

  // One left from yesterday costs a moment.
  await second.evaluate(name => localStorage.setItem(name, JSON.stringify({ ticket: 7, held: true, at: Date.now() - 86_400_000 })), key)
  const again = Date.now()
  await context.pages()[0].evaluate(() => window.anotherClient().refreshTokens())
  assert.ok(Date.now() - again < 4_000, `waited ${Date.now() - again} ms`)
})

test('a background tab whose timers hardly run neither loses its turn nor holds up the others', { skip }, async (t) => {
  // The first answer takes longer than a lease.
  const { state, tab } = await serve(t, { delay: count => (count === 1 ? 13_000 : 40) })
  const throttled = () => {
    const { setTimeout: later, setInterval: every } = window
    window.setTimeout = (run, ms, ...rest) => later(run, Math.max(ms ?? 0, 60_000), ...rest)
    window.setInterval = (run, ms, ...rest) => every(run, Math.max(ms ?? 0, 60_000), ...rest)
  }
  const [background, front] = [await tab(throttled), await tab()]
  // It claims first, and only the other tab's waiting can tell it that its time is up.
  const slow = refresh(background)
  await background.waitForFunction(() => localStorage.length === 1, null, { polling: 20 })
  assert.equal(await refresh(front), true)
  assert.equal(await slow, true)

  assert.deepEqual(state.refreshes.map(one => one.token), [1, 2])
  const [first, second] = state.refreshes
  assert.ok(second.from >= first.to, 'the second refresh waited for the first answer')
  assert.equal(state.ended, false)
})

for (const [what, block] of [
  ['blocked', () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError') } }) }],
  ['full', () => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') } }],
]) {
  test(`with the page's storage ${what} a refresh goes out as before`, { skip }, async (t) => {
    const { state, tab } = await serve(t)
    const page = await tab(block)
    assert.equal(await refresh(page), true)
    assert.equal(state.refreshes.length, 1)
  })
}
