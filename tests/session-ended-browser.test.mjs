import { readFileSync } from 'node:fs'
import assert from './support/assert.mjs'
import test, { after } from 'node:test'
import { browserUnavailable as skip, closeBrowser, openContext, until } from './support/browser.mjs'

// A session that ends while a changed form is open sent the page to sign-in:
// the browser's "Leave site?" was all the user saw, and staying left Save
// spinning with nothing said. The form says it now and keeps the text; after
// a sign-in in another tab the same Save works. With nothing to lose the page
// goes to sign-in as before. Two tabs of one Chromium, one cookie session.
after(closeBrowser)

async function open(t, path, user = 'aunt') {
  const { context, script } = await openContext('../fixtures/session-ended-page.mjs', [])
  t.after(() => context.close())
  const styles = readFileSync(new URL('../dist/core.css', import.meta.url), 'utf8')
  const html = `<!doctype html><style>${styles}</style><body style="margin:0"><div id="app"></div><script>${script.replaceAll('</script', '<\\/script')}</script>`
  const server = { session: 0, token: null, user: null, saves: [] }
  await context.route('https://kit.test/**', async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    if (!pathname.startsWith('/api/')) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const issue = () => {
      server.session += 1
      server.token = `token-${server.session}`
      return json(200, { access_token: server.token, token_type: 'bearer' })
    }
    if (pathname === '/api/auth/login') {
      server.user = request.postDataJSON().username
      return issue()
    }
    if (pathname === '/api/auth/refresh') return server.token ? issue() : json(401, { detail: 'Not authenticated' })
    if (pathname === '/api/public') return json(200, {})
    if (!server.token || request.headers().authorization !== `Bearer ${server.token}`) return json(401, { detail: 'Not authenticated' })
    if (pathname === '/api/auth/me') {
      const own = server.user === 'aunt' ? 'w1' : 'w2'
      return json(200, { ...(server.user === 'ghost' ? {} : { id: server.user }), workspaces: [{ id: own, name: own, kind: 'shared', role: 'owner' }], default_workspace_id: own })
    }
    if (request.method() === 'PUT') server.saves.push([server.user, request.headers()['x-workspace-id'], request.postDataJSON()])
    return json(200, { ok: true })
  })
  const page = await context.newPage()
  page.on('pageerror', error => t.diagnostic(String(error)))
  page.on('dialog', async (dialog) => { page.asked = (page.asked ?? 0) + 1; await dialog.dismiss() })
  await page.goto(`https://kit.test${path}`)
  await page.evaluate(user => window.login(user), user)
  return { context, page, server }
}
const notice = page => page.evaluate(() => document.querySelector('.ik-session-ended .ik-notice__text')?.textContent.trim() ?? null)
const ENDED = 'Your session has ended, so this is not saved yet. What you typed stays here: sign in in another tab, then save again.'
const RESTORED = 'You are signed in again. Save once more.'

for (const [what, path, prepare] of [
  ['a dialog', '/items', async (page) => { await page.click('#open') }],
  ['a full-page editor with the notice', '/editor', async () => {}],
]) {
  test(`${what}: the session ends on Save, the form says so and keeps the text, and saves after a sign-in in another tab`, { skip }, async (t) => {
    const { context, page, server } = await open(t, path)
    await prepare(page)
    await page.fill('#text', 'a long story')
    assert.equal(await notice(page), null)
    server.token = null
    await page.click('#save')
    assert.equal(await until(page, () => document.querySelector('.ik-session-ended .ik-notice__text')?.textContent.trim() ?? null, ENDED), ENDED)
    assert.deepEqual(await page.evaluate(() => ({ text: window.state.text, busy: window.state.busy, failure: window.state.failure, path: location.pathname, workspace: window.api.workspaceStore.getActiveWorkspaceId() })),
      { text: 'a long story', busy: false, failure: 'You are signed out.', path, workspace: 'w1' }, 'the workspace it saves to is kept')
    assert.equal(page.asked, undefined, 'no "Leave site?"')

    const [other] = await Promise.all([context.waitForEvent('page'), page.click('.ik-session-ended a')])
    await other.waitForSelector('#login')
    assert.equal(new URL(other.url()).search, `?next=${encodeURIComponent(path)}`, 'sign-in comes back to this page')
    await other.evaluate(() => window.login())
    await other.close()
    await page.bringToFront()
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    assert.equal(await until(page, () => document.querySelector('.ik-session-ended .ik-notice__text')?.textContent.trim() ?? null, RESTORED), RESTORED)

    await page.click('#save')
    await until(page, () => window.state.saved.length, 1)
    assert.deepEqual(server.saves, [['aunt', 'w1', { text: 'a long story' }]])
    await page.waitForTimeout(200)
    assert.equal(new URL(page.url()).pathname, path, 'the page stays')
    assert.equal(await notice(page), null)
  })
}

test('closing the form instead goes to sign-in; with no form open the page goes at once', { skip }, async (t) => {
  const { page, server } = await open(t, '/items')
  await page.click('#open')
  await page.fill('#text', 'never mind')
  server.token = null
  assert.equal(await page.evaluate(() => window.poll()), 'ApiError', 'a request in the background is told too')
  assert.equal(new URL(page.url()).pathname, '/items')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Discard', exact: true }).click()
  await page.waitForSelector('#login')
  assert.equal(new URL(page.url()).search, '?next=%2Fitems')

  await page.goto('https://kit.test/items')
  await page.evaluate(() => window.login())
  server.token = null
  await page.click('#open')
  await page.evaluate(() => { void window.poll() })
  await page.waitForSelector('#login')
  assert.equal(page.asked, undefined)
})

test('another account signed in in the other tab: the form says so, and nothing is saved as it', { skip }, async (t) => {
  const { context, page, server } = await open(t, '/items')
  await page.click('#open')
  await page.fill('#text', 'a long story')
  server.token = null
  await page.click('#save')
  await page.waitForSelector('.ik-session-ended')
  const other = await context.newPage()
  await other.goto('https://kit.test/login')
  await other.evaluate(() => window.login('uncle'))
  // Save at once, before the page has had the focus back.
  await page.evaluate(() => document.querySelector('#save').click())
  const OTHER = 'Another account is signed in now, so this cannot be saved as yours. What you typed stays here: copy it, or sign in as yourself in another tab.'
  assert.equal(await until(page, () => document.querySelector('.ik-session-ended .ik-notice__text')?.textContent.trim() ?? null, OTHER), OTHER)
  assert.equal(await until(page, () => window.state.busy, false), false)
  assert.equal(await page.evaluate(() => window.put()), 'ApiError')
  assert.equal(await page.evaluate(() => window.publicPage()), 'ok', 'what needs no session is not held')
  assert.deepEqual(server.saves, [])
  assert.equal(await page.evaluate(() => window.state.text), 'a long story')

  // The first account again: the form is its own.
  await other.evaluate(() => window.login('aunt'))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  assert.equal(await until(page, () => document.querySelector('.ik-session-ended .ik-notice__text')?.textContent.trim() ?? null, RESTORED), RESTORED)
  await page.evaluate(() => document.querySelector('#save').click())
  await until(page, () => window.state.saved.length, 1)
  assert.deepEqual(server.saves, [['aunt', 'w1', { text: 'a long story' }]])
})

test('another account signed in: closing the form goes to sign-in and clears what the page knew', { skip }, async (t) => {
  const { context, page, server } = await open(t, '/items')
  await page.click('#open')
  await page.fill('#text', 'never mind')
  server.token = null
  await page.click('#save')
  await page.waitForSelector('.ik-session-ended')
  const other = await context.newPage()
  await other.goto('https://kit.test/login')
  await other.evaluate(() => window.login('uncle'))
  await page.bringToFront()
  await page.evaluate(() => { sessionStorage.removeItem('cleared'); window.dispatchEvent(new Event('focus')) })
  await page.waitForFunction(() => document.querySelector('.ik-session-ended')?.textContent.includes('Another account'))
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Discard', exact: true }).click()
  await page.waitForSelector('#login')
  assert.equal(await page.evaluate(() => sessionStorage.getItem('cleared')), '1')
})

test('a user the server gives no id cannot be told from another: the page goes to sign-in at once', { skip }, async (t) => {
  const { page, server } = await open(t, '/items', 'ghost')
  await page.click('#open')
  await page.fill('#text', 'typed')
  // The browser asks for the changed form, as it did before; leaving is accepted here.
  page.removeAllListeners('dialog')
  page.on('dialog', dialog => dialog.accept())
  server.token = null
  await page.evaluate(() => { void window.poll() })
  await page.waitForSelector('#login')
})
