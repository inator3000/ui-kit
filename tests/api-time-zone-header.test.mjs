// Every API request names the page's time zone in X-Timezone, so the server's
// "today" (backend-kit `request_time_zone`) is the viewer's: the zone chosen in
// Settings → Preferences, else the browser's.
import assert from './support/assert.mjs'
import test from 'node:test'

const values = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  },
  configurable: true,
  writable: true,
})
// The browser's own zone (Intl reads TZ on every call).
process.env.TZ = 'America/New_York'

const { createApiClient, createInatorApiContext } = await import('../dist/api.js')
const { useDateTimePreferences, requestTimeZone, TIME_ZONE_HEADER } = await import('../dist/v2.js')

function recordingClient(options = {}) {
  const calls = []
  const client = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'zone',
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: async (url, init = {}) => {
      calls.push(new Headers(init.headers))
      return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } })
    },
    ...options,
  })
  return { client, zone: () => calls.at(-1).get('X-Timezone') }
}

test('the header is named X-Timezone', () => {
  assert.equal(TIME_ZONE_HEADER, 'X-Timezone')
})

test('without a chosen zone every request names the browser zone', async () => {
  const { client, zone } = recordingClient()
  await client.get('/today', { auth: false })
  assert.equal(zone(), 'America/New_York')
  await client.post('/things', { name: 'x' }, { auth: false })
  assert.equal(zone(), 'America/New_York')
})

test('a chosen zone replaces the browser zone, from the next request on', async () => {
  const { client, zone } = recordingClient()
  const { timeZone } = useDateTimePreferences()
  timeZone.value = 'Asia/Tokyo'
  try {
    await client.get('/today', { auth: false })
    assert.equal(zone(), 'Asia/Tokyo')
    assert.equal(requestTimeZone(), 'Asia/Tokyo')
  } finally {
    timeZone.value = null
  }
  await client.get('/today', { auth: false })
  assert.equal(zone(), 'America/New_York')
})

test('the app context sends it too', async () => {
  const calls = []
  const { transport } = createInatorApiContext({
    baseUrl: '/api',
    storageNamespace: 'zonectx',
    authExpiry: false,
    fetch: async (url, init = {}) => {
      calls.push(new Headers(init.headers))
      return new Response(JSON.stringify([]), { headers: { 'Content-Type': 'application/json' } })
    },
  })
  await transport.get('/search?q=a', { auth: false })
  assert.equal(calls.at(-1).get('X-Timezone'), 'America/New_York')
})

test('an X-Timezone the app or the request names wins', async () => {
  const app = recordingClient({ defaultHeaders: () => ({ 'X-Timezone': 'Europe/Kyiv' }) })
  await app.client.get('/today', { auth: false })
  assert.equal(app.zone(), 'Europe/Kyiv')

  const request = recordingClient()
  await request.client.get('/today', { auth: false, headers: { 'X-Timezone': 'Europe/London' } })
  assert.equal(request.zone(), 'Europe/London')
})

test('an app can opt out', async () => {
  const { client, zone } = recordingClient({ timeZoneHeader: false })
  await client.get('/today', { auth: false })
  assert.equal(zone(), null)
})

test('a browser without an IANA zone sends none', async () => {
  const original = Intl.DateTimeFormat
  Intl.DateTimeFormat = function (...args) {
    const format = new original(...args)
    return { ...format, resolvedOptions: () => ({ ...format.resolvedOptions(), timeZone: '+02:00' }) }
  }
  try {
    const { client, zone } = recordingClient()
    await client.get('/today', { auth: false })
    assert.equal(zone(), null)
  } finally {
    Intl.DateTimeFormat = original
  }
})

test('the refresh call names the zone too', async () => {
  const values = new Map([['zonerefresh_access_token', 'old'], ['zonerefresh_refresh_token', 'r']])
  const zones = {}
  const client = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'zonerefresh',
    storage: { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) },
    fetch: async (url, init = {}) => {
      zones[url] = new Headers(init.headers).get('X-Timezone')
      if (url === '/api/auth/refresh') {
        return new Response(JSON.stringify({ access_token: 'new', refresh_token: 'r2' }), { headers: { 'Content-Type': 'application/json' } })
      }
      const fresh = new Headers(init.headers).get('authorization') === 'Bearer new'
      return new Response(JSON.stringify(fresh ? { ok: true } : { detail: 'Expired' }), {
        status: fresh ? 200 : 401,
        headers: { 'Content-Type': 'application/json' },
      })
    },
  })
  assert.deepEqual(await client.get('/today'), { ok: true })
  assert.equal(zones['/api/auth/refresh'], 'America/New_York')
  assert.equal(zones['/api/today'], 'America/New_York')
})

test('a foreign origin gets no zone', async () => {
  const { client, zone } = recordingClient({ baseUrl: 'https://money.example/api' })
  await client.get('https://api.thirdparty.example/rates', { auth: false, workspace: false })
  assert.equal(zone(), null)
  await client.get('/today', { auth: false })
  assert.equal(zone(), 'America/New_York')
})
