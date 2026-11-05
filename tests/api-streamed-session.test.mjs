import assert from './support/assert.mjs'
import test from 'node:test'

import { createApiClient } from '../dist/api.js'

function streamedResponse(status = 200, method = 'text') {
  let body
  let readStarted
  const started = new Promise(resolve => { readStarted = resolve })
  const response = new Response(new ReadableStream({
    start(controller) { body = controller },
  }), { status, headers: { 'Content-Type': 'application/json' } })
  const read = response[method].bind(response)
  response[method] = () => { readStarted(); return read() }
  return {
    response,
    started,
    finish(value = '{"id":"alice"}') {
      body.enqueue(new TextEncoder().encode(value))
      body.close()
    },
  }
}

function client(namespace, fetch) {
  return createApiClient({
    storageNamespace: namespace,
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    browserSession: true,
    fetch,
  })
}

test('a logout during a streamed body cancels delivery for every parsed response type', async t => {
  for (const [responseType, method] of [
    ['json', 'text'], ['text', 'text'], ['blob', 'blob'], ['arrayBuffer', 'arrayBuffer'],
  ]) {
    await t.test(responseType, async () => {
      const stream = streamedResponse(200, method)
      const api = client(`stream-logout-${responseType}`, async url => url.endsWith('/auth/logout')
        ? new Response(null, { status: 204 }) : stream.response)
      api.setTokens('fixture-alice-access')
      const pending = api.get('/profile', { responseType })
      await stream.started
      await api.logout()
      const rejection = assert.rejects(pending, { name: 'AbortError' })
      stream.finish()
      await rejection
      assert.equal(api.hasCredentials(), false)
    })
  }
})

test('an account switch cancels a streamed old-account response without clearing the new credentials', async () => {
  const stream = streamedResponse()
  const api = client('stream-account-switch', async () => stream.response)
  api.setTokens('fixture-alice-access')
  const pending = api.patch('/auth/me', { email: 'alice@example.test' })
  await stream.started
  api.setTokens('fixture-bob-access')
  const rejection = assert.rejects(pending, { name: 'AbortError' })
  stream.finish()
  await rejection
  assert.equal(api.getAccessToken(), 'fixture-bob-access')
})

test('a login response still streaming at logout cannot deliver credentials afterwards', async () => {
  const stream = streamedResponse()
  const api = client('stream-login-logout', async url => url.endsWith('/auth/logout')
    ? new Response(null, { status: 204 }) : stream.response)
  const pending = api.post('/auth/login', { username: 'alice' }, { auth: false, workspace: false })
  await stream.started
  await api.logout()
  const rejection = assert.rejects(pending, { name: 'AbortError' })
  stream.finish('{"access_token":"old-account-access"}')
  await rejection
  assert.equal(api.hasCredentials(), false)
})

test('cross-tab logout invalidates an already streaming protected response', async () => {
  const stream = streamedResponse()
  const first = client('stream-cross-tab', async () => stream.response)
  const other = client('stream-cross-tab', async () => new Response(null, { status: 204 }))
  first.setTokens('fixture-alice-access')
  const pending = first.get('/profile')
  await stream.started
  await other.logout()
  const rejection = assert.rejects(pending, { name: 'AbortError' })
  stream.finish()
  await rejection
  assert.equal(first.hasCredentials(), false)
})

test('old streamed error and malformed JSON bodies cannot leak into a replacement session', async t => {
  for (const [status, body] of [[503, '{"detail":"old account failure"}'], [200, '{broken']]) {
    await t.test(String(status), async () => {
      const stream = streamedResponse(status)
      const api = client(`stream-error-${status}`, async () => stream.response)
      api.setTokens('fixture-alice-access')
      const pending = api.get('/profile')
      await stream.started
      api.setTokens('fixture-bob-access')
      const rejection = assert.rejects(pending, { name: 'AbortError' })
      stream.finish(body)
      await rejection
      assert.equal(api.getAccessToken(), 'fixture-bob-access')
    })
  }
})

test('a current session and public requests still receive their streamed response', async t => {
  for (const auth of [true, false]) {
    await t.test(`auth=${auth}`, async () => {
      const stream = streamedResponse()
      const api = client(`stream-current-${auth}`, async () => stream.response)
      api.setTokens('fixture-access')
      const pending = api.get('/profile', { auth })
      await stream.started
      if (!auth) api.clearTokens()
      stream.finish()
      assert.deepEqual(await pending, { id: 'alice' })
    })
  }
})
