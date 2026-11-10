// An application on v2 alone may leave naive-ui (and @vicons/ionicons5) out
// of its package.json: both are optional peers, and nothing an application
// reaches through `@inator/ui-kit/v2`, `/api`, `/runtime` or the stylesheets
// imports them. A root import resolves them even when tree-shaking then drops
// every naive component, so such an application had to keep naive-ui
// installed (thinginator3000 on 1.44.0, with no naive-ui import of its own).
// The fixture is built as an application builds the published package:
// through its `exports`, from a node_modules of its own, with the two
// packages made unresolvable.
import assert from './support/assert.mjs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'

const { build } = await import('vite')
const kit = fileURLToPath(new URL('..', import.meta.url))
const NAIVE = /^(?:naive-ui|@vicons\/ionicons5)(?:\/|$)/

/** As if the application had not installed naive-ui or @vicons/ionicons5. */
function withoutNaive() {
  return {
    name: 'without-naive',
    enforce: 'pre',
    resolveId(source, importer) {
      if (NAIVE.test(source)) this.error(`${source} is not installed (imported by ${importer})`)
      return null
    },
  }
}

/** Build an application whose entry is `source`; resolves, or rejects with the build's error. */
async function buildApp(source) {
  const dir = mkdtempSync(join(tmpdir(), 'ui-kit-no-naive-'))
  try {
    mkdirSync(join(dir, 'node_modules', '@inator'), { recursive: true })
    symlinkSync(kit, join(dir, 'node_modules', '@inator', 'ui-kit'), 'dir')
    symlinkSync(join(kit, 'node_modules', 'vue'), join(dir, 'node_modules', 'vue'), 'dir')
    writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="app"></div><script type="module" src="/main.js"></script>\n')
    writeFileSync(join(dir, 'main.js'), source)
    const [{ output }] = [].concat(await build({
      configFile: false,
      root: dir,
      logLevel: 'silent',
      plugins: [withoutNaive()],
      build: { write: false, minify: false },
    }))
    return output
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// thinginator3000's last root imports (1.44.0), from v2, and the whole of
// each entry, so every module the three entries reach is resolved.
const V2_APP = `
import '@inator/ui-kit/style/core.css'
import '@inator/ui-kit/v2.css'
import { createApp, h } from 'vue'
import * as v2 from '@inator/ui-kit/v2'
import * as api from '@inator/ui-kit/api'
import * as runtime from '@inator/ui-kit/runtime'
import {
  Card,
  CardContent,
  SectionHeader,
  localDateKey,
  parseLocalDate,
  useCursorPager,
  usePolling,
  useScopedLoader,
  useStoredChoice,
} from '@inator/ui-kit/v2'

const helpers = [localDateKey, parseLocalDate, useCursorPager, usePolling, useScopedLoader, useStoredChoice]
createApp({
  render: () => [
    h(SectionHeader, { title: 'Parts & slots', hint: String(helpers.length), size: 'sm' }),
    h(Card, () => h(CardContent, { padding: 'compact' }, () => 'search')),
    h(Card, () => h(CardContent, { padding: 'even' }, () => 'form')),
  ],
}).mount('#app')
console.log(Object.keys(v2).length, Object.keys(api).length, Object.keys(runtime).length)
`

test('an application importing only /v2, /api, /runtime and the stylesheets builds without naive-ui', async () => {
  const output = await buildApp(V2_APP)
  const code = output.filter(file => file.type === 'chunk').map(chunk => chunk.code).join('\n')
  assert.match(code, /ik-section-header/, 'the v2 components are in the bundle')
  assert.match(code, /ik-card__content--compact/)
  assert.ok(output.some(file => file.fileName.endsWith('.css')), 'the stylesheets are in the bundle')
})

test('the same application importing the root does not build without naive-ui', async () => {
  await assert.rejects(
    buildApp(`import { PageCard } from '@inator/ui-kit'\nconsole.log(PageCard)\n`),
    /naive-ui|@vicons\/ionicons5/,
  )
})

test('naive-ui and @vicons/ionicons5 are optional peers', () => {
  const pkg = JSON.parse(readFileSync(join(kit, 'package.json'), 'utf8'))
  for (const name of ['naive-ui', '@vicons/ionicons5']) {
    assert.ok(pkg.peerDependencies[name], `${name} is still a peer for the root`)
    assert.equal(pkg.peerDependenciesMeta?.[name]?.optional, true, `${name} is optional`)
  }
})

/** Every module specifier a declaration file imports or re-exports. */
function declarationImports(source) {
  return [...source.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map(match => match[1])
}

test('the types of /v2, /api and /runtime reach no naive-ui declaration', () => {
  const pkg = JSON.parse(readFileSync(join(kit, 'package.json'), 'utf8'))
  const seen = new Set()
  const offences = []
  const visit = (file) => {
    if (seen.has(file)) return
    seen.add(file)
    for (const specifier of declarationImports(readFileSync(file, 'utf8'))) {
      if (NAIVE.test(specifier)) offences.push(`${file.slice(kit.length)} → ${specifier}`)
      if (!specifier.startsWith('.')) continue
      const base = join(dirname(file), specifier).replace(/\.(?:js|vue)$/, '')
      const candidates = [`${base}.d.ts`, `${base}.vue.d.ts`, join(base, 'index.d.ts')]
      const found = candidates.find(candidate => { try { readFileSync(candidate); return true } catch { return false } })
      if (found) visit(found)
    }
  }
  for (const entry of ['./v2', './api', './runtime']) visit(join(kit, pkg.exports[entry].types))
  assert.ok(seen.size > 50, `the walk followed the declarations (${seen.size} files)`)
  assert.deepEqual(offences, [])
})
