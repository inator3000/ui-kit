import assert from 'node:assert/strict'
import test from 'node:test'

import { handleAuthExpiry } from '../dist/api.js'

const setWindow = (pathname, {
  search = '',
  hash = '',
  replace = () => {},
} = {}) => {
  globalThis.window = {
    location: {
      pathname,
      search,
      hash,
      replace,
    },
  }
}

test.after(() => {
  delete globalThis.window
})

test('auth expiry resolves without redirecting when already on the login route', async () => {
  let clearCalls = 0
  let replaceCalls = 0
  setWindow('/login', {
    search: '?next=%2Fprivate',
    replace: () => { replaceCalls += 1 },
  })

  await handleAuthExpiry({
    clearTokens: () => { clearCalls += 1 },
  })

  assert.equal(clearCalls, 1)
  assert.equal(replaceCalls, 0)
})

test('auth expiry resolves in non-browser environments', async () => {
  delete globalThis.window
  let clearCalls = 0

  await handleAuthExpiry({
    clearTokens: () => { clearCalls += 1 },
  })

  assert.equal(clearCalls, 1)
})

test('auth expiry shares one pending hard redirect away from the login route', async () => {
  let clearCalls = 0
  const replacements = []
  setWindow('/settings', {
    search: '?tab=tokens',
    hash: '#active',
    replace: (location) => {
      replacements.push(location)
      globalThis.window.location.pathname = '/login'
    },
  })

  const first = handleAuthExpiry({
    clearTokens: () => { clearCalls += 1 },
  })
  const second = handleAuthExpiry({
    clearTokens: () => { clearCalls += 1 },
  })

  assert.equal(first, second)
  assert.equal(clearCalls, 2)
  assert.deepEqual(replacements, [
    '/login?next=%2Fsettings%3Ftab%3Dtokens%23active',
  ])

  const state = await Promise.race([
    first.then(() => 'resolved'),
    new Promise((resolve) => setTimeout(() => resolve('pending'), 10)),
  ])
  assert.equal(state, 'pending')
})
