import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('stable release version and lock stay exact', async () => {
  const [manifest, lock] = await Promise.all([
    readFile(new URL('../package.json', import.meta.url), 'utf8').then(JSON.parse),
    readFile(new URL('../package-lock.json', import.meta.url), 'utf8').then(JSON.parse),
  ])

  assert.equal(manifest.version, '0.2.2')
  assert.equal(lock.version, manifest.version)
  assert.equal(lock.packages[''].version, manifest.version)
})

test('publisher refuses an existing immutable package version', async () => {
  const workflow = await readFile(
    new URL('../.gitea/workflows/publish.yml', import.meta.url),
    'utf8',
  )
  const preflight = workflow.indexOf('npm view "@inator/ui-kit" versions')
  const refusal = workflow.indexOf('already exists; refusing overwrite')
  const publish = workflow.indexOf('npm publish "$RUNNER_TEMP/inator-ui-kit.tgz"')

  assert.ok(preflight >= 0)
  assert.ok(refusal > preflight)
  assert.ok(publish > refusal)
})
