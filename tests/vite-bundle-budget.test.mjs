// `@inator3000/ui-kit/vite` (kits audit 2026-10-12, X8): five applications copied a
// chunk-size guard with the number from .ci/frontend-tooling.json typed in a
// second time. The plugin reads that file's budget and fails the build.
import assert from './support/assert.mjs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after } from 'node:test'
import { build } from 'vite'
import { inatorBundleBudget } from '../dist/vite.js'

const root = await mkdtemp(join(tmpdir(), 'inator-bundle-budget-'))
after(() => rm(root, { recursive: true, force: true }))
// About 3 kB of JavaScript that minification cannot shrink away.
await writeFile(join(root, 'entry.js'), `export const words = ${JSON.stringify(
  Array.from({ length: 300 }, (_, i) => `word-${i}-${(i * 7919).toString(36)}`),
)}\n`)

const buildWith = plugin => build({
  root,
  configFile: false,
  logLevel: 'silent',
  plugins: [plugin],
  build: { write: false, lib: { entry: join(root, 'entry.js'), formats: ['es'], fileName: 'entry' } },
})

const tooling = largest => ({ bundle_budget: { budgets: { largest_initial_chunk_bytes: largest } } })

test('a chunk over the configured budget fails the build and is named', async () => {
  await assert.rejects(buildWith(inatorBundleBudget(tooling(1000))), /JavaScript chunk budget of 1000 bytes exceeded: entry\.m?js: \d+ bytes/)
})

test('a build within the budget passes', async () => {
  await buildWith(inatorBundleBudget(tooling(100_000)))
})

test('largest_chunk_bytes, when the config has it, is the limit', async () => {
  const config = { bundle_budget: { budgets: { largest_initial_chunk_bytes: 100_000, largest_chunk_bytes: 1000 } } }
  await assert.rejects(buildWith(inatorBundleBudget(config)), /budget of 1000 bytes/)
})

test('a config without a chunk budget is refused instead of checking nothing', () => {
  assert.throws(() => inatorBundleBudget({ bundle_budget: { budgets: {} } }), /largest_chunk_bytes or largest_initial_chunk_bytes/)
})
