import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const source = name => readFile(
  new URL(`../src/api/${name}`, import.meta.url),
  'utf8',
)

function moduleImports(contents, fileName) {
  const file = ts.createSourceFile(
    fileName,
    contents,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  )
  return file.statements
    .filter(ts.isImportDeclaration)
    .map(statement => statement.moduleSpecifier.text)
    .sort()
}

test('API client delegates immutable options, requests, refresh, and browser serialization to bounded internals', async () => {
  const [client, options, browser, request, refresh, publicApi] = await Promise.all([
    source('client.ts'),
    source('client-options.ts'),
    source('browser-session.ts'),
    source('request-attempt.ts'),
    source('client-refresh.ts'),
    source('index.ts'),
  ])

  assert.deepEqual(moduleImports(client, 'client.ts'), [
    './browser-session',
    './client-options',
    './client-refresh',
    './contracts',
    './request-attempt',
    './scope',
    './session-storage',
    './transport',
  ])
  assert.deepEqual(moduleImports(options, 'client-options.ts'), [
    './contracts',
    './session-storage',
    './transport',
  ])
  assert.deepEqual(moduleImports(browser, 'browser-session.ts'), [])
  assert.deepEqual(moduleImports(request, 'request-attempt.ts'), [
    './contracts',
    './scope',
    './transport',
  ])
  assert.deepEqual(moduleImports(refresh, 'client-refresh.ts'), [
    './browser-session',
    './contracts',
    './transport',
  ])

  assert.doesNotMatch(client, /storageNamespace\.trim/)
  assert.doesNotMatch(client, /Object\.prototype\.hasOwnProperty\.call/)
  assert.doesNotMatch(client, /async function performRefresh/)
  assert.doesNotMatch(client, /let cookieMutationTail/)
  assert.match(options, /function resolveApiClientOptions/)
  assert.match(request, /function prepareApiRequest/)
  assert.match(refresh, /function createApiRefreshController/)
  assert.match(browser, /function createCookieMutationQueue/)

  assert.ok(client.split('\n').length <= 800, 'src/api/client.ts must remain at or below 800 lines')
  assert.ok(options.split('\n').length <= 110, 'client-options.ts must remain at or below 110 lines')
  assert.ok(browser.split('\n').length <= 80, 'browser-session.ts must remain at or below 80 lines')
  assert.ok(request.split('\n').length <= 125, 'request-attempt.ts must remain at or below 125 lines')
  assert.ok(refresh.split('\n').length <= 330, 'client-refresh.ts must remain at or below 330 lines')

  assert.doesNotMatch(
    publicApi,
    /client-options|client-refresh|request-attempt|browser-session|ApiRefreshEnvironment/,
  )
})

test('API client keeps contracts and transport foundations out of its public implementation facade', async () => {
  const client = await source('client.ts')

  assert.doesNotMatch(client, /export interface ApiClientOptions/)
  assert.doesNotMatch(client, /export class ApiError/)
  assert.doesNotMatch(client, /const browserSessionMarkers =/)
})
