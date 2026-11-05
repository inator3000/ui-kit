// Money kept a raw-src alias for @inator/ui-kit because dist/index.js was one
// module: an application that used three components shipped all ninety, +76 kB
// gzip of initial JavaScript (wave 3 of the kits fixes, 2026-10-12). The
// package now ships one module per source file and says which files have side
// effects, so an application build keeps only what it imports.
import assert from './support/assert.mjs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const { build } = await import('vite')
const { default: vue } = await import('@vitejs/plugin-vue')
const root = fileURLToPath(new URL('..', import.meta.url))

/** Build an application from `files` (entry.js first); its chunks by name. */
async function bundle(files) {
  const dir = mkdtempSync(join(tmpdir(), 'ui-kit-shake-'))
  try {
    for (const [name, source] of Object.entries(files)) writeFileSync(join(dir, name), source)
    const [{ output }] = await build({
      configFile: false,
      root,
      logLevel: 'silent',
      // An application's Vue plugin sees the published files too.
      plugins: [vue()],
      build: {
        write: false,
        minify: false,
        lib: { entry: join(dir, 'entry.js'), formats: ['es'], fileName: 'app' },
        rollupOptions: { external: ['vue', 'vue-router', 'naive-ui', '@vicons/ionicons5'] },
      },
    })
    return output.filter(chunk => chunk.type === 'chunk')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** The code the page loads before any lazy route: the entry and its static imports. */
function initialCode(chunks) {
  const byName = new Map(chunks.map(chunk => [chunk.fileName, chunk]))
  const seen = new Set()
  const visit = (name) => {
    if (seen.has(name)) return
    seen.add(name)
    for (const imported of byName.get(name)?.imports ?? []) visit(imported)
  }
  visit(chunks.find(chunk => chunk.isEntry).fileName)
  return [...seen].map(name => byName.get(name)?.code ?? '').join('\n')
}

const dist = new URL('../dist/', import.meta.url).href

test('a component only a lazy route uses stays out of the initial JavaScript', async () => {
  const chunks = await bundle({
    'entry.js': `import { SoftButton } from '${dist}index.js'\nexport const route = () => import('./route.js')\nexport default SoftButton\n`,
    'route.js': `export { MeasurementExplorer } from '${dist}index.js'\n`,
  })
  const initial = initialCode(chunks)
  assert.match(initial, /ak-soft-button/, 'the shell component is there')
  assert.doesNotMatch(initial, /inator-measurement-history/, 'the lazy route\'s component is not')
  assert.match(chunks.map(chunk => chunk.code).join('\n'), /inator-measurement-history/, 'it is in the lazy chunk')
})

test('an application that imports one component does not bundle the others', async () => {
  const code = initialCode(await bundle({ 'entry.js': `import { SoftButton } from '${dist}index.js'\nexport default SoftButton\n` }))
  assert.match(code, /ak-soft-button/)
  assert.doesNotMatch(code, /inator-measurement-history|createApiClient/)
})

test('the API entry alone carries no components', async () => {
  const code = initialCode(await bundle({ 'entry.js': `import { isApiError } from '${dist}api.js'\nexport default isApiError\n` }))
  assert.doesNotMatch(code, /defineComponent|ak-soft-button/)
})
