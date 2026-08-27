import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('API client keeps contracts, transport, and shared browser state outside the orchestration facade', async () => {
  const client = await readFile(new URL('../src/api/client.ts', import.meta.url), 'utf8')

  assert.match(client, /from '\.\/contracts'/)
  assert.match(client, /from '\.\/session-storage'/)
  assert.match(client, /from '\.\/transport'/)
  assert.doesNotMatch(client, /export interface ApiClientOptions/)
  assert.doesNotMatch(client, /export class ApiError/)
  assert.doesNotMatch(client, /const browserSessionMarkers =/)
  assert.ok(
    client.split('\n').length <= 1_100,
    'src/api/client.ts must remain an orchestration facade below 1,100 lines',
  )
})
