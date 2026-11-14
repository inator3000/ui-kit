import assert from './support/assert.mjs'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

// The clean layer depends on nothing in the legacy root: a v2 module imports
// only v2 modules (relative paths that stay under src/v2) and the framework
// (`vue`, `vue-router`). The root may import v2 (a legacy composite taking a
// clean primitive is the way out); the other way round would grow v2 the
// workarounds it exists to leave.
const v2 = fileURLToPath(new URL('../src/v2/', import.meta.url))

async function files(dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...(await files(path)))
    else if (/\.(ts|vue|css)$/.test(entry.name)) found.push(path)
  }
  return found
}

// `lucide`: the drawings of `icons`, shapes as data (no framework of its
// own), bundled into the build, so the published v2 still imports only Vue.
const ALLOWED_PACKAGES = new Set(['vue', 'vue-router', 'lucide'])

/** Every module specifier a source file imports: `import … from`, `import '…'`, `@import`. */
function specifiers(source) {
  return [...source.matchAll(/(?:^|\n)\s*(?:import\s+[^'"]*?from\s*|import\s*|export\s+[^'"]*?from\s*|@import\s*(?:url\()?)['"]([^'"]+)['"]/g)]
    .map(match => match[1])
}

test('a v2 module imports only v2 modules, vue and vue-router', async () => {
  const offences = []
  for (const file of await files(v2)) {
    for (const specifier of specifiers(await readFile(file, 'utf8'))) {
      const name = relative(v2, file)
      if (specifier.startsWith('.')) {
        const target = join(file, '..', specifier)
        if (!target.startsWith(v2)) offences.push(`${name} → ${specifier} (outside src/v2)`)
      } else if (!ALLOWED_PACKAGES.has(specifier)) {
        offences.push(`${name} → ${specifier}`)
      }
    }
  }
  assert.deepEqual(offences, [])
})

test('the clean layer is its own entry and stylesheet', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.exports['./v2'].import, './dist/v2.js')
  assert.equal(pkg.exports['./v2.css'], './dist/v2.css')
})
